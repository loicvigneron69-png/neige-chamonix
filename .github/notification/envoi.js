// Envoie la notification du soir, après la mise à jour de 19 h (ou à la demande, pour un test).
const fs=require('fs');
function csv(t){const R=[[]];let c='',q=false;t=t.replace(/^\ufeff/,'').replace(/\r/g,'').trimEnd();
 for(let i=0;i<t.length;i++){const x=t[i];if(q){if(x==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=x}
 else if(x==='"')q=true;else if(x===','){R.at(-1).push(c);c=''}else if(x==='\n'){R.at(-1).push(c);c='';R.push([])}else c+=x}
 R.at(-1).push(c);const k=R.shift();return R.map(r=>Object.fromEntries(k.map((n,i)=>[n,(r[i]||'').trim()])))}
const lis=f=>fs.readFileSync('data/'+f,'utf8');
function message(){
 const top=csv(lis('top.csv')).map(x=>x.station),mb=csv(lis('risque.csv')).find(x=>x.massif==='Mont-Blanc');
 const f=csv(lis('stations.csv')).filter(s=>+s.neige_24h_cm>0).sort((a,b)=>b.neige_24h_cm-a.neige_24h_cm);
 const n=f.slice(0,3).map(s=>`${s.station} +${s.neige_24h_cm.replace('.',',')} cm`).join(', ')+(f.length>3?'…':'');
 const r=mb&&/^[1-5]$/.test(mb.niveau)?`${mb.niveau}/5 (valable le ${mb.valable})`:'non disponible';
 return {title:'Neige : les spots pour demain',body:`${top.join(', ')}\nNeige fraîche 24 h : ${n||'aucune signalée'}\nAvalanche Mont-Blanc : ${r}`};
}
function soir(at,now=new Date()){
 const p=d=>Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).map(x=>[x.type,x.value]));
 const a=p(new Date(at)),b=p(now);return a.year+a.month+a.day===b.year+b.month+b.day&&a.hour*60+ +a.minute>=18*60+30}
// Un secret par téléphone : NOTIF_NEIGE, puis NOTIF_PROCHE_1 à NOTIF_PROCHE_8. Il peut contenir le message reçu en entier.
function decode(texte){
 for(const t of [texte,texte.replace(/\s/g,'')])for(const m of t.match(/[A-Za-z0-9+/=]{100,}/g)||[])
  try{const c=JSON.parse(Buffer.from(m,'base64').toString());if(c.abo?.endpoint&&c.pub&&c.priv)return c}catch{}
 return null}
const telephones=secrets=>Object.entries(secrets).filter(([n,v])=>/^NOTIF_(NEIGE|PROCHE_\d)$/.test(n)&&v).sort(([a],[b])=>a<b?-1:1).map(([,v])=>decode(v));
module.exports={message,soir,decode,telephones};
// Le journal est public : ni nom de secret, ni adresse d'abonnement.
if(require.main===module)(async()=>{
 if(!process.env.TEST&&!soir(JSON.parse(lis('maj.json')).at))return console.log('Pas la mise à jour du soir : aucune notification.');
 const T=telephones(process.env);
 if(!T.length)return console.log('Aucun secret NOTIF_… : aucune notification.');
 const [proprio,depot]=process.env.GITHUB_REPOSITORY.split('/'),site=`https://${proprio.toLowerCase()}.github.io/${depot}/`;
 // Attend que l'application en ligne affiche ces relevés (6 minutes au plus).
 const at=JSON.parse(lis('maj.json')).at;let pret=false;
 for(let i=0;i<36&&!pret;i++){try{const x=await fetch(site+'data/maj.json?'+Date.now());pret=x.ok&&new Date((await x.json()).at)>=new Date(at)}catch{}if(!pret)await new Promise(f=>setTimeout(f,10000))}
 console.log(pret?'Application à jour en ligne.':'Application pas encore à jour en ligne : envoi quand même.');
 let echec=false;
 for(const [i,c] of T.entries()){const qui=`Téléphone ${i+1}/${T.length} :`;
  if(!c){echec=true;console.error(qui,'code illisible, à recopier en entier.');continue}
  try{const r=await require('web-push').sendNotification(c.abo,JSON.stringify(message()),{TTL:14400,urgency:'high',vapidDetails:{subject:site,publicKey:c.pub,privateKey:c.priv}});
   console.log(qui,'notification envoyée, code',r.statusCode)}
  catch(e){if(e.statusCode===404||e.statusCode===410)console.log(qui,'désabonné, son secret peut être supprimé.');else{echec=true;console.error(qui,'échec',e.statusCode||e.name)}}}
 if(echec)process.exit(1);
})().catch(e=>{console.error('Échec :',e.message);process.exit(1)});
