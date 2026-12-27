// Réseau d'abord, dernière copie enregistrée si hors ligne.
const C='neige-v1';
const F=['./','manifest.webmanifest','apple-touch-icon.png','icone-192.png','data/stations.csv','data/top.csv','data/risque.csv','data/meteo.csv','data/maj.json'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('neige-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith((async()=>{
    const c=await caches.open(C), ctl=new AbortController(), t=setTimeout(()=>ctl.abort(),6000);
    try{
      const n=await fetch(r.url,{cache:'no-cache',signal:ctl.signal});
      if(!n.ok)throw 0;
      await c.put(r.url,n.clone()); return n;
    }catch(_){return (await c.match(r.url,{ignoreSearch:true}))||(r.mode==='navigate'&&await c.match('./'))||Response.error()}
    finally{clearTimeout(t)}
  })());
});
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(_){}
  e.waitUntil(self.registration.showNotification(d.title||'Neige Chamonix',{body:d.body||'Les relevés du soir sont arrivés.',icon:'icone-192.png',tag:'soir'}))});
self.addEventListener('notificationclick',e=>{e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window'}).then(l=>l.length?l[0].focus():self.clients.openWindow('./')))});
