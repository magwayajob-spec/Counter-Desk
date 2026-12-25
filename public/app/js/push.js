(()=>{
 if(window.CD_DEMO)return;
 const info=document.getElementById('pushInfo');
 const say=t=>info.textContent=t;
 const bytes=v=>Uint8Array.from(atob(v.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
 async function api(url,body){
  const r=await fetch('/api/push/'+url,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Desk-Owner':encodeURIComponent(window.cdEmail)},body:body?JSON.stringify(body):undefined,cache:'no-store'});
  const j=await r.json();if(!r.ok)throw Error(j.message||'Please sign in again.');return j;
 }
 async function configure(enable){
  try{
   if(!window.cdEmail||!navigator.onLine)throw Error('Sign in online first.');
   if(!window.PushManager||!navigator.serviceWorker||!window.Notification)throw Error('Push unavailable. On iPhone, install the app on your Home Screen first.');
   if(enable&&await Notification.requestPermission()!=='granted')throw Error('Allow notifications in your browser settings.');
   say('Checking this device…');
   const reg=await navigator.serviceWorker.getRegistration();
   if(!reg?.active)throw Error('Wait for installation to finish, then reload.');
   let sub=await reg.pushManager.getSubscription();
   if(enable&&!sub){
    const k=await api('key');
    sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:new Uint8Array([4,...bytes(k.x),...bytes(k.y)])});
   }
   if(sub)await api('device',{subscription:sub.toJSON(),remove:!enable});
   if(!enable&&sub)await sub.unsubscribe();
   say(enable?'Registered. Delivery needs a current operator price file and synced targets. Disable before sharing this device.':'Disabled on this device.');
  }catch(e){say(e.message)}
 }
 document.getElementById('pushOn').onclick=()=>configure(true);
 document.getElementById('pushOff').onclick=()=>configure(false);
 document.getElementById('prefsBtn').addEventListener('click',async()=>{
  try{
   const sub=await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription();
   let detail='External feed configured. Timing depends on provider updates.';
   if(!(await api('source')).external){
    const feed=await (await fetch('/closing-prices.json',{cache:'no-store'})).json();
    detail=daysOld(feed.asOf)>=0&&daysOld(feed.asOf)<=3&&Object.keys(feed.prices||{}).length
      ?'Operator file dated '+feed.asOf+' · '+Object.keys(feed.prices).length+' tickers.'
      :'Paused. No current closing prices published by the operator.';
   }
   say((sub?'Browser subscribed. ':'Delivery off. ')+detail);
  }catch{say('Push unavailable on this device.')}
 });
})();
