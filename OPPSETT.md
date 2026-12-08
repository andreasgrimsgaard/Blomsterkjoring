# Oppsett av egen nettside

Appen i `site/` publiseres automatisk til GitHub Pages hver gang `main` endres. Lappene leses av Claude når steg 5 er gjort, ellers av telefonen selv. Uten Firebase kjører appen i **demomodus**, og da lagres turene bare på telefonen. Stegene under gir felles lagring og eget domene.

## 1. Slå på GitHub Pages (2 min)

1. Gå til repoet på GitHub og velg **Settings → Pages**.
2. Under **Build and deployment → Source** velger du **GitHub Actions**.
3. Gå til **Actions**, velg **Publiser appen** og trykk **Run workflow**.

Appen ligger da på `https://andreasgrimsgaard.github.io/Blomsterkjoring/`, og etter steg 2 på `https://blomst.uhg.no/`.

## 2. Eget domene (5 min + venting på DNS)

Domenet er `blomst.uhg.no`.

1. Hos den som styrer DNS for domenet: lag en **CNAME**-post fra `blomst` til `andreasgrimsgaard.github.io`.
2. I **Settings → Pages → Custom domain** skriver du `blomst.uhg.no` og trykker **Save**. Gjør dette først når DNS-posten virker, ellers slutter også github.io-adressen å virke (den sender videre til det nye domenet).
3. Når sjekken er grønn (kan ta opptil en time), krysser du av for **Enforce HTTPS**.
4. Legg `blomst.uhg.no` til i Firebase under **Authentication → Settings → Authorized domains** (se steg 3).

## 3. Felles lagring med Firebase (10 min, gratis)

1. Gå til <https://console.firebase.google.com>, velg **Opprett prosjekt** og gi det et navn, f.eks. `blomsterkjoring`. Google Analytics trengs ikke.
2. **Build → Authentication → Kom i gang → Sign-in method**: slå på **Anonymous**.
3. **Build → Firestore Database → Opprett database**: velg lokasjon `eur3 (europe-west)` og **produksjonsmodus**.
4. Åpne fanen **Regler**, lim inn innholdet i `firestore.rules` fra repoet og trykk **Publiser**.
5. Åpne **Prosjektinnstillinger** (tannhjulet) og velg **Dine apper → Web (</>)**. Registrer appen. Firebase Hosting trengs ikke.
6. Kopier objektet `firebaseConfig` og lim det inn i `site/config.js` som `firebase: { ... }`.
7. **Authentication → Settings → Authorized domains**: legg til `blomst.uhg.no` og `andreasgrimsgaard.github.io`.

8. **Authentication → Sign-in method**: slå også på **E-post/passord**.

## 4. Lag admin-brukeren (5 min)

1. **Authentication → Users → Add user**: skriv inn e-post og et sterkt passord for admin.
2. Kopier **User UID** for brukeren du nettopp laget.
3. **Firestore Database → Data → Start collection**: kall samlingen `admins`. Lim inn UID-en som **Document ID**, og legg til feltet `navn` med navnet til admin. Lagre.
4. Lim inn reglene fra `firestore.rules` på nytt under **Regler**, og trykk **Publiser**.

Flere admins legger du til fra admin-siden under **Administratorer**: skriv navn, mobil og e-post. Trykk **Send SMS**: lenken i SMS-en logger dem inn med et midlertidig passord og ber dem velge sitt eget. Lenken gjelder i 4 timer fra SMS-en sendes. Etter det må de trykke «Glemt passord?» og får lenke på e-post. Legg gjerne inn mobilnummer, så kan du sende en SMS med lenke og kort instruks, akkurat som til sjåførene. **Slett** fjerner admin-tilgangen helt; personen kan legges til igjen senere med samme e-post. Husk å publisere `firestore.rules` på nytt når reglene endres.

## 5. La Claude lese lappene (15 min)

Claude leser kjørelappene mye sikrere enn telefonen, også i dårlig lys og skjeve bilder. Bildet går via en liten tjeneste hos Cloudflare (gratis), slik at API-nøkkelen aldri ligger i appen. Tjenesten slipper bare inn innloggede sjåfører og admins, og hver bruker kan sende maks 20 bilder i minuttet. Svarer ikke Claude, leser telefonen lappen selv som før.

**Pris:** ca. 20–30 øre per bilde med Claude Opus 5.5, altså rundt 200–300 kr per 1000 lapper. Betales til Anthropic etter bruk, adskilt fra Claude-abonnementet.

**A. Anthropic (Claude API)**
1. Gå til <https://console.anthropic.com> og lag en konto (egen konto, ikke den du bruker på claude.ai).
2. **Settings → Billing**: legg inn kort og kjøp kreditt, f.eks. 20 dollar.
3. **Settings → Limits**: sett en månedlig grense for bruk, f.eks. 50 dollar.
4. **API keys → Create key**: kall den `blomsterkjoring` og kopier nøkkelen (starter med `sk-ant-`). Den vises bare én gang.

**B. Cloudflare**
1. Gå til <https://dash.cloudflare.com/sign-up> og lag en gratis konto.
2. Åpne **Workers & Pages** én gang, og velg et navn for `workers.dev`-adressen hvis du blir spurt.
3. Kopier **Account ID** (står i høyre kolonne på **Workers & Pages**, eller under kontonavnet).
4. Gå til **My Profile → API Tokens → Create Token**, velg malen **Edit Cloudflare Workers**, velg kontoen din under **Account Resources**, og trykk **Continue to summary → Create Token**. Kopier tokenet.

**C. GitHub**
1. I repoet: **Settings → Secrets and variables → Actions → New repository secret**. Legg inn tre hemmeligheter:
   - `ANTHROPIC_API_KEY`: nøkkelen fra A4
   - `CLOUDFLARE_ACCOUNT_ID`: fra B3
   - `CLOUDFLARE_API_TOKEN`: fra B4
2. Gå til **Actions → Publiser lappleseren (Cloudflare) → Run workflow**.
3. Når den er grønn, står adressen til lappleseren øverst i kjøringen, f.eks. `https://blomst-lapp-leser.ditt-navn.workers.dev`. Lim den inn som `lappLeser` i `site/config.js`.

Bytter du API-nøkkel, oppdaterer du hemmeligheten `ANTHROPIC_API_KEY` og kjører arbeidsflyten på nytt. Fjerner du `lappLeser` fra `config.js`, leser telefonen lappene selv igjen.

## Daglig bruk

- **Admin** åpner appen, trykker **Logg inn som admin** og logger inn med e-post og passord. Øverst på forsiden ligger **Admin og lageroversikt** med telleverket, sjåførkodene og status for alle sjåførene.
- **Sjåførlisten** ligger under Admin. Legg inn navn og mobil (én og én, eller mange på en gang), og hver sjåfør får sin egen kode.
- **SMS:** trykk **Send SMS** på en sjåfør, eller **Send SMS til alle som ikke har fått**. Meldingen åpnes ferdig utfylt i meldingsappen på din telefon, med lenke som logger sjåføren rett inn, koden og en kort instruks. Teksten kan endres under **SMS-teksten**. Appen viser hvem som har fått SMS.
- **Deaktiver** en kode for å stenge ute alle telefoner som har brukt den.
- **Fakturagrunnlag:** knappen under Telleverk laster ned en fil som åpnes i Excel. Den har én linje per blomst og totalt, levert og ikke levert nederst.

## Lenker i SMS til sjåførene

Innloggingslenken (`?kode=...`) lages fra adressen admin-siden er åpnet på. Åpne derfor admin-siden på `https://blomst.uhg.no/` før du sender SMS, så får sjåførene lenker til det nye domenet. Lenker som allerede er sendt med github.io-adressen virker fortsatt, fordi GitHub sender dem videre.
