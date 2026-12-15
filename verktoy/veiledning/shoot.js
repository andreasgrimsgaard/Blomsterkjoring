const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const SITE = process.argv[2], OUT = process.argv[3], SITE_DIR = process.argv[4];
const STUB = fs.readFileSync(path.join(__dirname, 'fakefb.js'), 'utf8');
const IFR = `<!doctype html><meta name=viewport content="width=device-width"><body style="font:16px system-ui;margin:0;padding:18px;background:#f2f2f2;color:#333">
<p style="margin:0 0 14px;font-size:13px;color:#777">Illustrasjon av registreringssiden. Knappene kan se litt annerledes ut.</p>
<div style="display:grid;gap:10px">${['Mottaker','Nabo','Dør','Annen måte','Begravelse','Returnert'].map(t=>`<div style="background:#fff;border:1px solid #bbb;border-radius:8px;padding:14px;font-weight:600">${t}</div>`).join('')}</div></body>`;
const now = new Date('2026-12-18T10:05:00');
const SEED = {
  'koder/K7RM2X': { navn: 'Kari Nordmann', aktiv: true, telefon: '91234567' },
  'data/hoved/turer/forbered': { sjafor: 'Kari Nordmann', eier: 'K7RM2X', tildelt: true, turNr: 1, av: 'admin1', rutet: false, opprettet: '2026-12-18T08:00:00Z' },
};
const NAVN = ['Anne Berg','Ola Hansen','Liv Johansen','Per Olsen','Ingrid Larsen','Knut Andersen','Siri Pedersen','Hans Nilsen','Marit Kristiansen','Tor Jensen','Eva Karlsen','Jon Halvorsen'];
const ADR = ['Baumannsgate 3','Bjørntvedtgata 12','Bjørnåsvegen 1','Bånnåsen 10','Eidangergata 10A','Grensegata 11','Hestehavna 12','Jernbanegata 10','Kammerherreløkka 4','Lilleåsvegen 10A','Louis Vauverts gate 11','Løvenskioldsgate 12'];
['Gunn Moen','Arne Lie','Berit Dahl'].forEach((n,i)=>SEED['data/hoved/blomster/f'+i]={tur:'forbered',navn:n,adresse:['Olavsgate 10','Skolegata 1','Stangsgate 11'][i],postnr:'3916',poststed:'Porsgrunn',telefon:'',merknad:'',lat:null,lon:null,geo:'',ordrenr:String(200100+i),lappQr:'',status:'venter',rek:null,tid:'',opprettet:'2026-12-18T08:0'+i+':00Z'});

const ANN = `window.__ann=(items)=>{document.querySelectorAll('.ann').forEach(e=>e.remove());
 const find=it=>{if(it.sel)return document.querySelector(it.sel);return [...document.querySelectorAll(it.tag||'button,a')].find(e=>e.textContent.trim().includes(it.t)&&e.offsetParent!==null)};
 items.forEach((it,i)=>{const el=find(it);if(!el){console.log('MISSING '+JSON.stringify(it));return}const r=el.getBoundingClientRect();
  const box=document.createElement('div');box.className='ann';const p=it.pad??5;
  Object.assign(box.style,{position:'fixed',left:(r.left-p)+'px',top:(r.top-p)+'px',width:(r.width+2*p)+'px',height:(r.height+2*p)+'px',border:'4px solid #ffc400',borderRadius:'14px',zIndex:9998,pointerEvents:'none',boxShadow:'0 0 0 3px rgba(0,0,0,.35)'});
  document.body.appendChild(box);
  const b=document.createElement('div');b.className='ann';b.innerHTML='<span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:#ffc400;color:#1d1413;font-weight:800;margin-right:8px;flex:none">'+(it.n??i+1)+'</span><span>'+it.txt+'</span>';
  Object.assign(b.style,{position:'fixed',zIndex:9999,background:'#1d1413',color:'#fff',font:'600 15px/1.3 Barlow,system-ui,sans-serif',padding:'9px 12px',borderRadius:'12px',display:'flex',alignItems:'center',maxWidth:(it.w||330)+'px',boxShadow:'0 6px 20px rgba(0,0,0,.35)',pointerEvents:'none'});
  document.body.appendChild(b);const bh=b.getBoundingClientRect();
  let left=Math.min(Math.max(12,r.left+r.width/2-bh.width/2),innerWidth-bh.width-12);if(it.left!=null)left=it.left;
  let top=it.pos==='over'?r.top-p-bh.height-12:it.pos==='inni'?r.top+r.height/2-bh.height/2:r.bottom+p+12;if(it.dy)top+=it.dy;
  b.style.left=left+'px';b.style.top=top+'px'})}`;

(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'nb-NO', timezoneId: 'Europe/Oslo',
    geolocation: { latitude: 59.1405, longitude: 9.6560 }, permissions: ['geolocation','camera'], colorScheme: 'light' });
  await ctx.addInitScript(`window.__SEED=${JSON.stringify(SEED)};` + ANN);
  await ctx.route(/gstatic\.com\/firebasejs\//, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await ctx.route(/gstatic\.com\/firebasejs\/.*app-compat/, r => r.fulfill({ contentType: 'text/javascript', body: STUB }));
  await ctx.route(/config\.js$/, r => r.fulfill({ contentType: 'text/javascript', body: 'window.BLOMST_CONFIG={lappLeser:"",firebase:{apiKey:"x"}}' }));
  await ctx.route(/index\.html$/, r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(SITE_DIR,'index.html'),'utf8').replace('render();init();\n}','window.__d={S,tur,geocode,ordered,render,qrSkann};render();init();\n}') }));
  await ctx.route(/drv\.interflora/, r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: IFR }));
  await ctx.route(/jsdelivr|maps\.google|google\.com\/maps/, r => r.abort());
  const page = await ctx.newPage();
  page.on('console', m => { if (m.text().startsWith('MISSING')) console.log(m.text()) });
  page.on('pageerror', e => console.log('ERR', e.message));
  const shot = async (name, items) => { await page.evaluate(it => __ann(it), items || []); await page.waitForTimeout(150); await page.screenshot({ path: path.join(OUT, name + '.png') }); await page.evaluate(() => document.querySelectorAll('.ann').forEach(e => e.remove())); };
  const top = async () => page.evaluate(() => scrollTo(0, 0));
  const scrollTo = async (sel, off = 120) => page.evaluate(([s, o]) => { const el = typeof s === 'string' ? document.querySelector(s) : null; if (el) window.scrollTo(0, el.getBoundingClientRect().top + scrollY - o) }, [sel, off]);

  await page.goto(SITE + '/index.html');
  await page.waitForSelector('#kode');
  await shot('01-logg-inn', [{ sel: '#kode', pos: 'under', dy: 165, txt: 'Trykk på lenken i SMS-en, så er du logget inn med en gang. Ellers: skriv koden fra SMS-en her.' }, { t: 'Fortsett', tag: 'button', pos: 'inni', left: 140, w: 230, txt: 'Trykk «Fortsett».' }]);
  await page.fill('#kode', 'K7R-M2X'); await page.click('text=Fortsett');
  await page.waitForSelector('#nyTur'); await page.waitForFunction(() => __d.S.adrState === 'ok', null, { timeout: 30000 }).catch(() => console.log('adr not ok'));
  await page.waitForTimeout(400);
  await shot('02-start', [{ t: 'Start ny tur', tag: 'button', txt: 'Trykk «Start ny tur» når du har lastet blomster i bilen.' },
    { sel: '[data-open="forbered"]', pos: 'over', txt: 'Har admin gjort klar en tur til deg, står den her. Trykk på den i stedet.' }]);
  await page.click('text=Start ny tur'); await page.waitForSelector('.qrhint');
  await page.waitForTimeout(300);
  await shot('03-ta-bilde', [{ sel: '.qrhint', txt: 'Hver blomst har to lapper. Ta bilde av den med QR-kode.' },
    { t: 'Ta bilde', tag: 'button', txt: 'Ett bilde per lapp. Telefonen leser navn og adresse selv.' }]);
  // legg inn 12 blomster på den nye turen, slik de ville blitt lest av lappene
  await page.evaluate(async ([navn, adr]) => { const t = __d.tur(); for (let i = 0; i < navn.length; i++) { const g = __d.geocode(adr[i], '3916'); const o = String(100201 + i);
    await __d.S.db.collection('blomster').add({ tur: t.id, navn: navn[i], adresse: adr[i], postnr: '3916', poststed: 'Porsgrunn', telefon: '', merknad: '', lat: g?.lat ?? null, lon: g?.lon ?? null, geo: g?.geo || '', ordrenr: o,
      lappQr: 'https://drv.interflora.custompublish.com/interflora/drv.php?oid=1&order/' + o + '/', status: 'venter', rek: null, tid: '', opprettet: new Date(Date.now() + i * 1000).toISOString() }) } }, [NAVN, ADR]);
  await page.waitForTimeout(400);
  await scrollTo('[data-act="route"]', 90);
  await shot('04-sjekk-lapper', [{ t: 'Lag rute', tag: 'button', pos: 'over', left: 40, txt: 'Når alle blomstene i bilen er tatt bilde av: trykk «Lag rute».' },
    { sel: '.swipe [data-act="edit"]', pos: 'under', left: 40, txt: 'Sjekk navn og adresse mot lappen. Feil? Trykk «Rett».' }]);
  await page.click('[data-act="route"]'); await page.waitForSelector('.rutebtn', { timeout: 20000 }); await page.waitForTimeout(400); await top();
  await shot('05-google-maps', [{ sel: '.rutebtn', txt: 'Åpner Google Maps med de neste 9 stoppene i riktig rekkefølge.' }]);
  await scrollTo('.next', 20);
  await shot('06-ved-doren', [{ sel: '.next .big', pos: 'over', dy: -30, left: 20, txt: 'Her står alltid neste stopp.' }, { sel: '.next .ok', txt: 'Ga du blomsten til noen? Trykk «Levert».' , pos: 'under', dy: 40, left: 16},
    { sel: '.next .warn', txt: 'Ingen hjemme? Trykk «Ikke levert». Blomsten blir med tilbake.', pos: 'under', dy: 112, left: 40 }]);
  await page.click('.next .ok'); await page.waitForSelector('#ifFerdig'); await page.waitForTimeout(600);
  await shot('07-registrer', [{ sel: '.ifov iframe', pos: 'inni', pad: 2, dy: 150, left: 30, txt: 'Registreringssiden åpner seg. Trykk det som passer, f.eks. «Mottaker», «Nabo» eller «Dør».' },
    { sel: '#ifFerdig', pos: 'over', txt: 'Trykk «Ferdig» for å kjøre videre.' }]);
  await page.click('#ifFerdig'); await page.waitForTimeout(400);
  // kjør resten av etappe 1: 8 levert, 1 ikke levert
  await page.evaluate(async () => { const l = __d.ordered(__d.tur().id); const n = new Date().toISOString();
    for (let i = 1; i < 9; i++) await __d.S.db.doc('blomster/' + l[i].id).update({ status: i === 5 ? 'ikkehjemme' : 'levert', tid: n, qr: l[i].lappQr, qrTid: n }); __d.S.retur = null; __d.render() });
  await page.waitForTimeout(400); await top();
  await shot('08-neste-etappe', [{ sel: '.etpok', pos: 'under', txt: 'Etappe 1 er ferdig. Trykk den røde knappen for neste etappe.' },
    { sel: '.strip', pos: 'under', txt: 'Grønn = levert, gul = ikke levert, rød = neste stopp.' }]);
  await page.evaluate(async () => { const l = __d.ordered(__d.tur().id); const n = new Date().toISOString();
    for (let i = 9; i < l.length; i++) await __d.S.db.doc('blomster/' + l[i].id).update({ status: 'levert', tid: n, qr: l[i].lappQr, qrTid: n }); __d.render() });
  await page.waitForTimeout(400); await scrollTo('.next', 20);
  await shot('09-avslutt', [{ sel: '.next .retur', pos: 'under', dy: 150, left: 20, txt: 'Blomster som ikke ble levert kjører du tilbake til hentestedet.' },
    { sel: '[data-act="lastur"]', pos: 'under', dy: 150, left: 20, txt: 'Trykk «Avslutt tur» til slutt. Da er du ferdig!' }]);
  // QR-skanning (når lappen uten QR-kode ble fotografert)
  await page.evaluate(async () => { const s = __d.ordered(__d.tur().id)[0]; __d.qrSkann({ ...s, lappQr: '' }, 'levert') });
  await page.waitForTimeout(2500);
  await shot('10-skann-qr', [{ sel: '.qrov .ramme', pos: 'inni', txt: 'Hold QR-koden på lappen inni rammen. Telefonen skanner av seg selv.' },
    { sel: '#qrUten', pos: 'over', txt: 'Virker ikke kameraet? Trykk her, og si fra til admin.' }]);
  await browser.close();
})();
