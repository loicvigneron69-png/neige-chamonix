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
module.exports={message,soir};
if(require.main===module)(async()=>{
 if(!process.env.TEST&&!soir(JSON.parse(lis('maj.json')).at))return console.log('Pas la mise à jour du soir : aucune notification.');
 if(!process.env.NOTIF_NEIGE)return console.log('Secret NOTIF_NEIGE absent : aucune notification.');
 let c;try{c=JSON.parse(Buffer.from(process.env.NOTIF_NEIGE.trim(),'base64').toString())}catch{throw Error('Le secret NOTIF_NEIGE est illisible : recopie le code en entier.')}
 // Attend que l'application en ligne affiche ces relevés (6 minutes au plus).
 const at=JSON.parse(lis('maj.json')).at,url='https://loicvigneron69-png.github.io/neige-chamonix/data/maj.json?';let pret=false;
 for(let i=0;i<36&&!pret;i++){try{const x=await fetch(url+Date.now());pret=x.ok&&new Date((await x.json()).at)>=new Date(at)}catch{}if(!pret)await new Promise(f=>setTimeout(f,10000))}
 console.log(pret?'Application à jour en ligne.':'Application pas encore à jour en ligne : envoi quand même.');
 const r=await require('web-push').sendNotification(c.abo,JSON.stringify(message()),{TTL:14400,urgency:'high',vapidDetails:{subject:'https://loicvigneron69-png.github.io/neige-chamonix/',publicKey:c.pub,privateKey:c.priv}});
 console.log('Notification envoyée, code',r.statusCode);
})().catch(e=>{console.error('Échec :',e.statusCode||'',e.statusCode?String(e.body||'').slice(0,200):e.message);process.exit(1)});
