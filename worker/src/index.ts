// Cloudflare Worker som lar Claude lese kjørelappene på blomstene.
//
// Appen sender ett bilde og Firebase-innloggingen til sjåføren (ID-token).
// Workeren slipper bare inn sjåfører og admins som Firestore-reglene gir tilgang
// til dataene, begrenser hvor mange bilder hver bruker kan sende per minutt,
// spør Claude og sender tilbake en liste med lapper.
import Anthropic from "@anthropic-ai/sdk";

export interface Env {
  ANTHROPIC_API_KEY: string; // hemmelighet, legges inn i Cloudflare under Settings → Variables and Secrets
  TILLATT_OPPRINNELSE: string; // f.eks. "https://blomst.uhg.no" (kommaseparert ved flere)
  FIREBASE_PROSJEKT: string; // "blomsterkjoring"
  BEGRENSNING: RateLimit; // maks bilder per bruker per minutt (wrangler.toml)
}

interface RateLimit {
  limit(o: { key: string }): Promise<{ success: boolean }>;
}

export type Lapp = {
  ordrenr: string;
  mottaker: string;
  bedrift: string;
  co: string;
  adresse: string;
  postnr: string;
  poststed: string;
  telefon: string;
  dor: string;
  nabo: string;
  dor_nabo: string;
  levinfo: string;
  usikker: boolean;
};

const FELT = ["ordrenr", "mottaker", "bedrift", "co", "adresse", "postnr", "poststed", "telefon", "dor", "nabo", "dor_nabo", "levinfo"] as const;

const SCHEMA = {
  type: "object",
  properties: {
    lapper: {
      type: "array",
      items: {
        type: "object",
        properties: {
          ...Object.fromEntries(FELT.map((f) => [f, { type: "string" }])),
          usikker: { type: "boolean" },
        },
        required: [...FELT, "usikker"],
        additionalProperties: false,
      },
    },
  },
  required: ["lapper"],
  additionalProperties: false,
};

const PROMPT = `Bildet er tatt med mobil på et blomsterlager, ofte i dårlig lys, skrått eller opp ned. Det viser én eller flere kjørelapper («KJØRELAPP») fra Interflora som henger på blomster som skal kjøres ut i Grenland og Telemark (Porsgrunn, Skien, Bamble, Siljan, Kragerø).

Lappen har felt med navn foran verdien. Blokken «Utfører» øverst er butikken som sender blomstene (for eksempel Bryns Blomster, Stridsklev Ring 32, 3929 Porsgrunn). Den er IKKE en mottaker: ikke ta med noe fra Utfører-blokken.

Lag én post per kjørelapp du ser, med disse feltene fra mottakerdelen:
- ordrenr: tallet etter «Ordrenr», bare sifre
- mottaker: navnet etter «Mottaker»
- bedrift: verdien etter «Bedrift», ellers tom
- co: verdien etter «C/O», ellers tom
- adresse: gatenavn og husnummer med eventuell bokstav, slik det står etter «Adresse»
- postnr: de fire sifrene i «Postnr/sted»
- poststed: stedsnavnet i «Postnr/sted»
- telefon: mottakerens telefonnummer, bare sifre og eventuell +
- dor: om blomsten kan leveres på døra uten at noen er hjemme («Dør» eller «Levering på dør»): «Ja» eller «Nei». Står både JA og NEI, velg det som er krysset av, ringet rundt eller understreket. Tom hvis det ikke står eller ikke kan avgjøres
- nabo: om blomsten kan leveres til en nabo («Nabo» eller «Levering til nabo»): «Ja» eller «Nei», på samme måte som dor
- dor_nabo: hele linjen eller linjene om dør og nabo slik de står på lappen, ellers tom
- levinfo: teksten etter «Lev.info» (beskjed om leveringen), ellers tom
- usikker: true hvis noe av mottaker, adresse eller postnr var vanskelig å lese eller kan være feil, ellers false

Skriv nøyaktig det som står på lappen, med æ, ø og å. Ikke rett på gatenavn og ikke finn på noe. Er et felt uleselig eller tomt, la det være tomt. Er bare en del av en lapp synlig, ta den med og sett usikker til true. Viser bildet ingen kjørelapp, gi en tom liste.`;

const MEDIA = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAKS_BASE64 = 7_000_000; // ca. 5 MB bilde

// Brukere som allerede er sjekket mot Firestore: uid -> gyldig til (ms). Lever så lenge workeren er varm.
const godkjent = new Map<string, number>();

function cors(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const tillatt = env.TILLATT_OPPRINNELSE.split(",").map((s) => s.trim());
  return tillatt.includes(origin)
    ? {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Max-Age": "86400",
        Vary: "Origin",
      }
    : {};
}

function svar(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

function jwtInnhold(token: string): { sub?: string; aud?: string; exp?: number } | null {
  try {
    const del = token.split(".")[1];
    const b64 = del.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)));
  } catch {
    return null;
  }
}

/** Slipper inn den som Firestore-reglene gir lesetilgang til data/hoved (aktiv sjåfør eller admin).
 *  Google sjekker selve tokenet, så et falskt eller utløpt token blir avvist der. */
async function sjekkBruker(token: string, env: Env): Promise<string | null> {
  const p = jwtInnhold(token);
  if (!p?.sub || p.aud !== env.FIREBASE_PROSJEKT) return null;
  const naa = Date.now();
  if ((godkjent.get(p.sub) ?? 0) > naa) return p.sub;
  const url = `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROSJEKT}/databases/(default)/documents/data/hoved/innstillinger/lager?mask.fieldPaths=adresse`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  // 200: dokumentet finnes og brukeren har tilgang. 404: tilgang, men ingen lageradresse satt ennå.
  // Kvote brukt opp eller feil hos Google er ikke det samme som manglende tilgang.
  if (res.status === 429 || res.status >= 500) throw new Error(`Firestore ${res.status}`);
  if (res.status !== 200 && res.status !== 404) return null;
  godkjent.set(p.sub, Math.min(naa + 10 * 60_000, (p.exp ?? 0) * 1000));
  return p.sub;
}

const tekst = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const h = cors(req, env);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (req.method !== "POST" || new URL(req.url).pathname !== "/les") return svar({ feil: "Ukjent adresse" }, 404, h);
    if (!h["Access-Control-Allow-Origin"]) return svar({ feil: "Ikke tillatt fra denne siden" }, 403, h);

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    let uid: string | null;
    try {
      uid = token ? await sjekkBruker(token, env) : null;
    } catch (e) {
      console.error("Innloggingssjekk feilet:", String(e));
      return svar({ feil: "Fikk ikke sjekket innloggingen hos Firebase" }, 503, h);
    }
    if (!uid) return svar({ feil: "Ikke innlogget som sjåfør eller admin" }, 401, h);

    const { success } = await env.BEGRENSNING.limit({ key: uid });
    if (!success) return svar({ feil: "For mange bilder på kort tid, vent litt" }, 429, h);

    let bilde: string, mediaType: string;
    try {
      const body = (await req.json()) as { bilde?: unknown; media_type?: unknown };
      bilde = String(body.bilde ?? "");
      mediaType = String(body.media_type ?? "");
    } catch {
      return svar({ feil: "Ugyldig forespørsel" }, 400, h);
    }
    if (!bilde || !MEDIA.has(mediaType)) return svar({ feil: "Mangler bilde" }, 400, h);
    if (bilde.length > MAKS_BASE64) return svar({ feil: "Bildet er for stort" }, 413, h);

    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 0 });
    const spor = (model: string, timeout: number) =>
      client.beta.messages.create(
        {
          model,
          max_tokens: 16000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "image",
                  source: { type: "base64", media_type: mediaType as "image/jpeg" | "image/png" | "image/webp", data: bilde },
                },
                { type: "text", text: PROMPT },
              ],
            },
          ],
        },
        { timeout },
      );
    try {
      let res;
      try {
        res = await spor("claude-opus-5-5", 14_000);
      } catch (e) {
        // Travelt (fartsgrense / overbelastet) eller tregt: prøv en annen modell, som har egne grenser.
        const travelt =
          e instanceof Anthropic.RateLimitError ||
          e instanceof Anthropic.APIConnectionError ||
          e instanceof Anthropic.InternalServerError ||
          (e instanceof Anthropic.APIError && (e.status === 529 || e.status === 503));
        if (!travelt) throw e;
        console.log("Opus feilet, prøver Sonnet:", e instanceof Anthropic.APIError ? e.status : String(e));
        res = await spor("claude-sonnet-5-5", 12_000);
      }
      if (res.stop_reason === "refusal") return svar({ feil: "Claude ville ikke lese bildet" }, 422, h);
      if (res.stop_reason === "max_tokens") return svar({ feil: "Svaret ble for langt" }, 502, h);
      const json = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
      const data = JSON.parse(json) as { lapper?: Partial<Lapp>[] };
      const lapper = (data.lapper ?? []).map((l) => ({
        ...Object.fromEntries(FELT.map((f) => [f, tekst(l[f])])),
        usikker: l.usikker === true,
      }));
      return svar({ lapper }, 200, h);
    } catch (e) {
      console.error("Lesing feilet:", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : String(e));
      // Tom saldo eller nådd forbruksgrense hjelper det ikke å prøve igjen på. Appen gir seg på 402.
      if (e instanceof Anthropic.APIError && (e.status === 402 || /credit balance|usage limits/i.test(e.message)))
        return svar({ feil: "Claude-kontoen er tom for kreditt eller har nådd forbruksgrensen" }, 402, h);
      if (e instanceof Anthropic.RateLimitError) return svar({ feil: "Claude har for mye å gjøre, prøv igjen om litt" }, 429, h);
      if (e instanceof Anthropic.AuthenticationError) return svar({ feil: "API-nøkkelen til Claude er feil" }, 500, h);
      if (e instanceof Anthropic.PermissionDeniedError) return svar({ feil: "Claude-kontoen mangler tilgang eller kreditt" }, 500, h);
      if (e instanceof Anthropic.APIConnectionError) return svar({ feil: "Fikk ikke kontakt med Claude" }, 502, h);
      if (e instanceof Anthropic.APIError) return svar({ feil: `Claude svarte med feil ${e.status}` }, 502, h);
      if (e instanceof SyntaxError) return svar({ feil: "Fikk ikke tolket svaret" }, 502, h);
      return svar({ feil: "Noe gikk galt" }, 500, h);
    }
  },
};
