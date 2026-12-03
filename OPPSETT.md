# Oppsett av egen nettside

Appen i `site/` publiseres automatisk til GitHub Pages hver gang `main` endres. Lappene leses i telefonen. Uten Firebase kjører appen i **demomodus**, og da lagres turene bare på telefonen. Stegene under gir felles lagring og eget domene.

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
4. Legg domenet til i Firebase under **Authentication → Settings → Authorized domains** (se steg 3).

## 3. Felles lagring med Firebase (10 min, gratis)

1. Gå til <https://console.firebase.google.com>, velg **Opprett prosjekt** og gi det et navn, f.eks. `blomsterkjoring`. Google Analytics trengs ikke.
2. **Build → Authentication → Kom i gang → Sign-in method**: slå på **Anonymous**.
3. **Build → Firestore Database → Opprett database**: velg lokasjon `eur3 (europe-west)` og **produksjonsmodus**.
4. Åpne fanen **Regler**, lim inn innholdet i `firestore.rules` fra repoet og trykk **Publiser**.
5. Åpne **Prosjektinnstillinger** (tannhjulet) og velg **Dine apper → Web (</>)**. Registrer appen. Firebase Hosting trengs ikke.
6. Kopier objektet `firebaseConfig` og lim det inn i `site/config.js` som `firebase: { ... }`.
7. **Authentication → Settings → Authorized domains**: legg til domenet ditt og `andreasgrimsgaard.github.io`.

8. **Authentication → Sign-in method**: slå også på **E-post/passord**.

## 4. Lag admin-brukeren (5 min)

1. **Authentication → Users → Add user**: skriv inn e-post og et sterkt passord for admin.
2. Kopier **User UID** for brukeren du nettopp laget.
3. **Firestore Database → Data → Start collection**: kall samlingen `admins`. Lim inn UID-en som **Document ID**, og legg til feltet `navn` med navnet til admin. Lagre.
4. Lim inn reglene fra `firestore.rules` på nytt under **Regler**, og trykk **Publiser**.

Flere admins legges til på samme måte.

## Daglig bruk

- **Admin** åpner appen, trykker **Logg inn som admin** og logger inn med e-post og passord. Øverst på forsiden ligger **Admin og lageroversikt** med telleverket, sjåførkodene og status for alle sjåførene.
- **Sjåførkoder** lager du under Admin. Skriv hvem eller hvilken bil koden er til, og trykk **Lag ny kode**. Sjåføren skriver koden inn første gang, og telefonen husker den.
- **Deaktiver** en kode for å stenge ute alle telefoner som har brukt den.
- **Fakturagrunnlag:** knappen under Telleverk laster ned en fil som åpnes i Excel. Den har én linje per blomst og totalt, levert og ikke levert nederst.
