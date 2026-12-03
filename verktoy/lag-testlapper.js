const {chromium}=require('playwright');
const L=[
['Kari Nordmann','Bokfinkvegen 12','','412 34 567','Bukett, rød'],
['Ole Haugen','Humlebakken 19','','','Juleblomst'],
['Ingrid Solberg','Liljevegen 14','','900 11 222','Ring på'],
['Per og Anne Lie','Kløvervegen 11B','','','Bukett, hvit'],
['Marit Dahl','Åkervegen 7','','481 22 333','Amaryllis'],
['Jonas Berg','Flåtten terrasse 13','','','Julestjerne'],
['Sigrid Moen','Einervegen 4C','','930 44 555','Legg ved døra hvis ikke hjemme'],
['Erik Hansen','Viervegen 16','','','Bukett, rød'],
['Astrid Johansen','Soleievegen 3B','','467 55 666','Amaryllis'],
['Lars Kristiansen','Stridsklev ring 34','','','Julestjerne']];
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:900,height:620}});
for(let i=0;i<L.length;i++){const[n,a,,t,m]=L[i];const rot=(i%2?1:-1)*(1+i%3);
await p.setContent(`<body style="margin:0;height:620px;display:grid;place-items:center;background:linear-gradient(135deg,#8a6a4a,#6f5238);font-family:DejaVu Sans,Arial">
<div style="transform:rotate(${rot}deg);width:640px;background:#fffdf7;border-radius:10px 26px 26px 10px;box-shadow:0 12px 30px #0006;padding:34px 40px 34px 96px;position:relative;color:#1a1a1a">
<div style="position:absolute;left:30px;top:50%;width:30px;height:30px;margin-top:-15px;border-radius:50%;background:#6f5238;box-shadow:inset 0 2px 4px #0008"></div>
<div style="font-size:15px;letter-spacing:.05em;color:#b0102a;font-weight:bold">BRYNS BLOMSTER · Ordre ${2401+i}</div>
<div style="font-size:15px;color:#666;margin-bottom:14px">Utkjøring: Urædd Håndball</div>
<div style="font-size:34px;font-weight:bold">${n}</div>
<div style="font-size:28px;margin-top:6px">${a}</div>
<div style="font-size:28px">3929 PORSGRUNN</div>
${t?`<div style="font-size:20px;margin-top:12px">Tlf: ${t}</div>`:''}
<div style="font-size:18px;margin-top:12px;color:#444;border-top:1px dashed #bbb;padding-top:10px">${m}</div></div></body>`);
await p.screenshot({path:`testlapper/lapp-${String(i+1).padStart(2,'0')}.png`});}
await b.close()})();
