document.documentElement.classList.add('cd-gate');
if('scrollRestoration' in history)history.scrollRestoration='manual';
window.startupIssue=function(){
 const f=document.getElementById('gateFail');
 if(!f)return;
 f.classList.add('show');
 f.querySelector('strong').textContent=window.CD_DEMO?'The demo is taking longer than expected.':'Sign-in is taking longer than expected.';
 f.querySelector('span').textContent='Check your connection and reload. Your saved research stays on this device.';
};
setTimeout(()=>{if(!window.cdAccountReady)startupIssue()},10000);
window.reloadDesk=async function(){
 try{await navigator.serviceWorker?.getRegistration().then(r=>r?.update())}catch{}
 location.replace((window.CD_DEMO?'/app/?demo=1&check=':'/app/?check=')+Date.now());
};
