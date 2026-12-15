(function(){
const KEY='bk_fake';let data={};try{data=JSON.parse(localStorage.getItem(KEY)||'null')||JSON.parse(JSON.stringify(window.__SEED||{}))}catch{}
const subs=new Set();const save=()=>{localStorage.setItem(KEY,JSON.stringify(data));subs.forEach(f=>f())};
const rid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36);
function snap(p){return{exists:!!data[p],id:p.split('/').pop(),data:()=>data[p]?JSON.parse(JSON.stringify(data[p])):undefined,ref:docRef(p),metadata:{fromCache:false}}}
function docRef(p){return{id:p.split('/').pop(),path:p,collection:c=>collRef(p+'/'+c),
  set:async d=>{data[p]={...d};save()},update:async d=>{if(!data[p])throw new Error('not found');data[p]={...data[p],...d};save()},
  delete:async()=>{delete data[p];save()},get:async()=>snap(p),
  onSnapshot(cb){const f=()=>cb(snap(p));subs.add(f);setTimeout(f,0);return()=>subs.delete(f)}}}
function collRef(p){const depth=p.split('/').length+1;const q=()=>{const docs=Object.keys(data).filter(k=>k.startsWith(p+'/')&&k.split('/').length===depth).map(k=>snap(k));return{docs,size:docs.length,empty:!docs.length,metadata:{fromCache:false}}};
  return{doc:id=>docRef(p+'/'+(id||rid())),add:async d=>{const r=docRef(p+'/'+rid());await r.set(d);return r},get:async()=>q(),
  onSnapshot(cb){const f=()=>cb(q());subs.add(f);setTimeout(f,0);return()=>subs.delete(f)}}}
const user={uid:'u1',isAnonymous:true,getIdToken:async()=>'x'};
const auth={currentUser:user,languageCode:'no',onAuthStateChanged(cb){setTimeout(()=>cb(user),0)},signInAnonymously:async()=>({user}),signOut:async()=>{},setPersistence:async()=>{}};
const fs={collection:collRef,doc:docRef};
const fb={apps:[],initializeApp(){fb.apps.push({auth:()=>auth});return fb.apps.at(-1)},auth:()=>auth,firestore:()=>fs};
fb.auth.Auth={Persistence:{NONE:'none'}};window.firebase=fb;window.__fbdata=()=>data;window.__fbsave=save;
})();
