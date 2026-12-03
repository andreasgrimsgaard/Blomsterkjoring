# Oppsett av egen nettside

Appen i `site/` publiseres automatisk til GitHub Pages hver gang `main` endres. Uten noe oppsett kjører den i **demomodus**: turene lagres bare på telefonen, og lappene leses i telefonen. Stegene under gir felles lagring, lesing med Claude og eget domene.

## 1. Slå på GitHub Pages (2 min)

1. Gå til repoet på GitHub og velg **Settings → Pages**.
2. Under **Build and deployment → Source** velger du **GitHub Actions**.
3. Gå til **Actions**, velg **Publiser appen** og trykk **Run workflow**.

Appen ligger da på `https://andreasgrimsgaard.github.io/Blomsterkjoring/`.

## 2. Eget domene (5 min + venting på DNS)

Eksempel: `blomster.uraedd.no`.

1. Hos den som styrer DNS for domenet: lag en **CNAME**-post fra `blomster` til `andreasgrimsgaard.github.io`.
2. I **Settings → Pages → Custom domain** skriver du `blomster.uraedd.no` og trykker **Save**.
3. Når sjekken er grønn, krysser du av for **Enforce HTTPS**.
4. Sett domenet inn i `worker/wrangler.toml` under `TILLATT_OPPRINNELSE` (se steg 4).

## 3. Felles lagring med Firebase (10 min, gratis)

1. Gå til <https://console.firebase.google.com>, velg **Opprett prosjekt** og gi det et navn, f.eks. `blomsterkjoring`. Google Analytics trengs ikke.
2. **Build → Authentication → Kom i gang → Sign-in method**: slå på **Anonymous**.
3. **Build → Firestore Database → Opprett database**: velg lokasjon `eur3 (europe-west)` og **produksjonsmodus**.
4. Åpne fanen **Regler**, lim inn innholdet i `firestore.rules` fra repoet og trykk **Publiser**.
5. Åpne **Prosjektinnstillinger** (tannhjulet) og velg **Dine apper → Web (</>)**. Registrer appen. Firebase Hosting trengs ikke.
6. Kopier objektet `firebaseConfig` og lim det inn i `site/config.js` som `firebase: { ... }`.
7. **Authentication → Settings → Authorized domains**: legg til domenet ditt og `andreasgrimsgaard.github.io`.

Første gang du åpner appen, skriver du inn en lagkode du finner på selv og trykker **Opprett nytt lag**. Gi den samme koden til sjåførene. Velg en kode som ikke er lett å gjette, gjerne tre ord, for den beskytter navn og adresser.

## 4. Claude leser lappene (10 min)

1. Lag en API-nøkkel på <https://platform.claude.com> under **API Keys**, og legg inn betaling. Hvert bilde koster omtrent 10–20 øre.
2. Lag en gratis konto på <https://dash.cloudflare.com>.
3. På PC-en, i mappen `worker/`:

   ```bash
   npm install
   npx wrangler login
   npx wrangler secret put ANTHROPIC_API_KEY   # lim inn API-nøkkelen
   npx wrangler secret put LAGKODE             # samme lagkode som i appen
   npx wrangler deploy
   ```

4. Wrangler skriver ut en adresse som `https://blomsterkjoring-lapp-leser.<navn>.workers.dev`. Sett den inn i `site/config.js` som `leser: "..."`.
5. Kontroller at `TILLATT_OPPRINNELSE` i `worker/wrangler.toml` inneholder domenet appen ligger på, og kjør `npx wrangler deploy` på nytt hvis du endret den.

Tjenesten godtar bare bilder fra domenet ditt, og bare når lagkoden stemmer. Hvis den ikke svarer, leser appen lappen i telefonen i stedet.

## Bytte lagkode

Endre `LAGKODE` med `npx wrangler secret put LAGKODE`. Be sjåførene trykke **Bytt lagkode** nederst på forsiden. En ny kode gir et nytt, tomt lag.
