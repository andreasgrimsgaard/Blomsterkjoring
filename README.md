# Blomsterkjøring

Sjåførapp for Urædd Håndballs blomsterkjøring for Bryns Blomster i førjulen.

Sjåføren tar bilde av merkelappene på blomstene. Appen leser navn og adresse, lager den korteste ruten, åpner den i Google Maps og registrerer hver blomst som levert eller ikke hjemme.

## Innhold

| Mappe | Hva |
|---|---|
| `site/` | Appen som egen nettside (GitHub Pages). Oppsett: se [OPPSETT.md](OPPSETT.md) |
| `worker/` | Cloudflare Worker som lar Claude lese lappene (oppsett: OPPSETT.md, steg 5) |
| `firestore.rules` | Tilgangsregler for Firebase |
| `app/index.html` | Den første versjonen, som kjører som en claude.ai-artifact |
| `app/adresser.txt`, `site/adresser.txt` | Kartverkets adresser med koordinater for Porsgrunn, Skien, Bamble, Siljan og Kragerø |
| `testlapper/` | 10 testlapper med ekte adresser i 3929 Porsgrunn (navn og telefon er oppdiktet) |
| `verktoy/lag-testlapper.js` | Skript som lager testlappene (Playwright) |

## Slik virker appen

0. **Mottak på lager:** når blomstene kommer inn, trykker en på «Mottak på lager» og holder lappen under kameraet. Kameraet står på hele tiden. QR-koden gir ordrenummeret, lappen leses for å finne postnummeret, og appen viser sonen med stort nummer i sonens farge. Blomsten registreres som mottatt (samlingen `mottak`, ett dokument per ordrenummer). Skannes samme lapp igjen, vises sonen med en gang. Får appen ikke lest postnummeret, skriver man det inn.
   Sonene er nabopostnumre slått sammen til omtrent én billast, nummerert i kartrekkefølge fra Siljan i nord til Kragerø i sør. Admin endrer navn, farge, postnumre og rekkefølge under **Admin → Soner og lager** (lagres i `innstillinger/soner`), ser hvor mange blomster som ligger i hver sone, og kan skrive ut ett skilt per sone.
   Inndelingen er regnet ut fra adressene: simulerte sesonger med 200–1300 blomster på tilfeldige adresser, der sonene er justert til færrest kilometer og turer (luftlinje). Sonene står fast på gulvet. **Forslag til turer** setter sammen billaster ut fra hvor mange blomster som ligger i hver sone: en sone med mer enn én billast deles på postnummer, og resten slås sammen med nærmeste nabosoner (maks 8 km mellom midtpunktene), med start i sonen lengst fra lageret. Antall blomster per bil settes på samme side. «Klargjør tur» lager turen med alle blomstene fra mottaket, så lappene ikke må leses på nytt.

1. **Ny tur:** sjåføren skriver inn navnet sitt og eventuelt området.
2. **Lapper:** sjåføren tar bilde av lappene. Kjørelappene fra Interflora/Bryns leses etter feltnavnene (Mottaker, Adresse, Postnr/sted, Telefon, Dør/Nabo, Lev.info), og blokken «Utfører» (butikken) hoppes over. QR-koden på lappen gir ordrenummeret, så samme lapp ikke legges inn to ganger. Alt kan rettes eller skrives inn for hånd.
3. **Adresseoppslag:** adressen slås opp i `adresser.txt`. Søket tåler vanlige forkortelser som «gt.» og «vn.», og små skrivefeil. Finnes ikke gaten, velges den gaten med samme postnummer som ligner mest og har husnummeret, merket «sjekk gatenavnet».
4. **Rute:** appen finner nærmeste stopp først og forbedrer rekkefølgen med 2-opt. Når sjåføren trykker «Lag rute», henter appen posisjonen til telefonen og starter ruten der. Får den ikke posisjonen (eller sjåføren er over 60 km unna), starter ruten ved stoppet som gir kortest kjøring.
5. **Kjør:** appen viser neste stopp med knappene «Naviger hit», «Levert» og «Ikke levert». Hele ruten kan åpnes i Google Maps i etapper på 9 stopp, eller 3 stopp hvis telefonen ikke klarer 9.
   Når sjåføren trykker «Levert» eller «Ikke hjemme», åpnes kameraet for å skanne QR-koden på blomsten. Koden lagres på blomsten, og hvis den er en lenke, kan sjåføren åpne Bryns Blomsters registrering med ett trykk. Admin ser hvor mange som er skannet, og hvilke som mangler.
6. **Oversikt:** appen viser leverte blomster per postnummer og en liste over dem som ikke var hjemme.

## Egen nettside

Versjonen i `site/` krever ingen Claude-konto for sjåførene. Lagring skjer i Firebase. Admin logger inn med e-post og passord og lager sjåførkoder, og sjåførene logger inn med koden sin. Admin har også et telleverk og kan laste ned fakturagrunnlag. Lappene leses av Claude via en Cloudflare Worker (`worker/`), som bare slipper inn innloggede sjåfører og admins. Uten den, eller hvis Claude ikke svarer, leses lappene i telefonen med Tesseract, og da sendes ingen bilder ut av telefonen. Uten oppsett kjører siden i demomodus. Se [OPPSETT.md](OPPSETT.md).

## claude.ai-versjonen

Versjonen i `app/` kjører som en artifact i claude.ai og bruker plattformens egne funksjoner:

- `db`: felles lagring. Samlingene er `turer` og `blomster`. Startpunktet for ruten lagres på turen (`start`).
- `sample` med bilder: Claude leser lappene, og det går av kvoten til den som bruker appen.
- `user`: kobler en tur til den som opprettet den.

Det betyr at hver sjåfør trenger en claude.ai-konto og tilgang til artifacten. Skal frivillige uten Claude-konto kunne bruke appen, må lagringen og bildelesingen byttes ut med noe annet. Det kan være en egen database og en annen OCR-løsning, og appen må da ligge på en vanlig nettside, for eksempel GitHub Pages.

## Format på adresser.txt

Én linje per gate per postnummer:

```
postnr|gatenavn|husnr:lat*1e5:lon*1e5,husnr:lat*1e5:lon*1e5,...
```

Kilde: Kartverkets adresse-API (ws.geonorge.no/adresser/v1), hentet desember 2026. Postnumrene er 3711–3747 (Skien), 3910–3950 (Porsgrunn), 3960–3970 (Bamble), 3748 (Siljan) og 3766–3790 (Kragerø). Dataene er åpne under CC BY 4.0 © Kartverket.
