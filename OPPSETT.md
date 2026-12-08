# Oppsett av egen nettside

Appen i `site/` publiseres automatisk til GitHub Pages hver gang `main` endres. Lappene leses i telefonen. Uten Firebase kjører appen i **demomodus**, og da lagres turene bare på telefonen. Stegene under gir felles lagring og eget domene.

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

## Daglig bruk

- **Admin** åpner appen, trykker **Logg inn som admin** og logger inn med e-post og passord. Øverst på forsiden ligger **Admin og lageroversikt** med telleverket, sjåførkodene og status for alle sjåførene.
- **Sjåførlisten** ligger under Admin. Legg inn navn og mobil (én og én, eller mange på en gang), og hver sjåfør får sin egen kode.
- **SMS:** trykk **Send SMS** på en sjåfør, eller **Send SMS til alle som ikke har fått**. Meldingen åpnes ferdig utfylt i meldingsappen på din telefon, med lenke som logger sjåføren rett inn, koden og en kort instruks. Teksten kan endres under **SMS-teksten**. Appen viser hvem som har fått SMS.
- **Deaktiver** en kode for å stenge ute alle telefoner som har brukt den.
- **Fakturagrunnlag:** knappen under Telleverk laster ned en fil som åpnes i Excel. Den har én linje per blomst og totalt, levert og ikke levert nederst.

## Lenker i SMS til sjåførene

Innloggingslenken (`?kode=...`) lages fra adressen admin-siden er åpnet på. Åpne derfor admin-siden på `https://blomst.uhg.no/` før du sender SMS, så får sjåførene lenker til det nye domenet. Lenker som allerede er sendt med github.io-adressen virker fortsatt, fordi GitHub sender dem videre.
