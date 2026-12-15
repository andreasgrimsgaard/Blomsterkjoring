# Skjermbilder til sjåførveiledningen

Lager bildene i `site/veiledning/` på nytt med eksempeldata (ingen ekte mottakere).
Firebase byttes ut med en falsk lagring i nettleseren (`fakefb.js`), så ingenting skrives til databasen.

```
cd site && python3 -m http.server 8765 &
node verktoy/veiledning/shoot.js http://localhost:8765 /tmp/bilder site
```
Bildene blir PNG i full størrelse; nettsiden bruker JPG på 600 px bredde.
