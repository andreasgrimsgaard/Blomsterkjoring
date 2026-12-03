// Cloudflare Worker som lar Claude lese merkelappene på blomstene.
// Appen sender ett bilde (base64) og lagnøkkelen. Workeren sjekker nøkkelen,
// spør Claude og sender tilbake en liste med lapper.
import Anthropic from "@anthropic-ai/sdk";

export interface Env {
  ANTHROPIC_API_KEY: string; // hemmelighet: wrangler secret put ANTHROPIC_API_KEY
  LAGKODE: string; // hemmelighet: samme lagkode som sjåførene skriver i appen
  TILLATT_OPPRINNELSE: string; // f.eks. "https://blomster.uraedd.no" (kommaseparert ved flere)
}

type Lapp = {
  navn: string;
  adresse: string;
  postnr: string;
  poststed: string;
  telefon: string;
  merknad: string;
};

const SCHEMA = {
  type: "object",
  properties: {
    lapper: {
      type: "array",
      items: {
        type: "object",
        properties: {
          navn: { type: "string" },
          adresse: { type: "string" },
          postnr: { type: "string" },
          poststed: { type: "string" },
          telefon: { type: "string" },
          merknad: { type: "string" },
        },
        required: ["navn", "adresse", "postnr", "poststed", "telefon", "merknad"],
        additionalProperties: false,
      },
    },
  },
  required: ["lapper"],
  additionalProperties: false,
};

const PROMPT = `Bildet viser en eller flere merkelapper som henger på blomsterbuketter som skal kjøres ut i Grenland (Porsgrunn, Skien, Bamble). Les av hver lapp du ser, én post per lapp.

Felter:
- navn: mottakerens navn
- adresse: gatenavn og husnummer med eventuell bokstav
- postnr: fire siffer
- poststed: stedsnavnet etter postnummeret
- telefon: mottakerens telefonnummer, ellers tom
- merknad: annen nyttig info til sjåføren, for eksempel leilighet, etasje, firma, c/o eller beskjed om levering, ellers tom. Ta ikke med butikknavn, ordrenummer eller hva slags blomst det er.

Skriv nøyaktig det som står på lappen. Ikke finn på noe. Er et felt uleselig, la det være tomt. Viser bildet ingen lapp, gi en tom liste.`;

const MEDIA = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAKS_BASE64 = 7_000_000; // ca. 5 MB bilde

async function sha(s: string): Promise<string> {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

function cors(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const tillatt = env.TILLATT_OPPRINNELSE.split(",").map((s) => s.trim());
  return tillatt.includes(origin)
    ? {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, X-Lag",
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

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const h = cors(req, env);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (req.method !== "POST" || new URL(req.url).pathname !== "/les") return svar({ feil: "Ukjent adresse" }, 404, h);
    if (!h["Access-Control-Allow-Origin"]) return svar({ feil: "Ikke tillatt fra denne siden" }, 403, h);

    const nokkel = req.headers.get("X-Lag") ?? "";
    if (!env.LAGKODE || nokkel !== (await sha("blomsterkjoring:" + env.LAGKODE.trim().toLowerCase()))) {
      return svar({ feil: "Feil lagkode" }, 401, h);
    }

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

    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    try {
      const res = await client.beta.messages.create({
        model: "claude-opus-5-5",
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
                source: {
                  type: "base64",
                  media_type: mediaType as "image/jpeg" | "image/png" | "image/webp" | "image/gif",
                  data: bilde,
                },
              },
              { type: "text", text: PROMPT },
            ],
          },
        ],
      });
      if (res.stop_reason === "refusal") return svar({ feil: "Claude ville ikke lese bildet" }, 422, h);
      if (res.stop_reason === "max_tokens") return svar({ feil: "Svaret ble for langt" }, 502, h);
      const tekst = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
      const data = JSON.parse(tekst) as { lapper: Lapp[] };
      return svar({ lapper: data.lapper ?? [] }, 200, h);
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) return svar({ feil: "For mange bilder på en gang, prøv igjen om litt" }, 429, h);
      if (e instanceof Anthropic.AuthenticationError) return svar({ feil: "API-nøkkelen til Claude er feil" }, 500, h);
      if (e instanceof Anthropic.APIError) return svar({ feil: `Claude svarte med feil ${e.status}` }, 502, h);
      if (e instanceof SyntaxError) return svar({ feil: "Fikk ikke tolket svaret" }, 502, h);
      return svar({ feil: "Noe gikk galt" }, 500, h);
    }
  },
};
