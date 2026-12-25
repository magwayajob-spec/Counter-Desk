/* ============ READING PICTURES ============
   Plenty of what you need can't be copied: a scanned results page, a table the NSE
   rendered as an image, a photo of a printed report, a screenshot off a phone. So the
   desk runs an OCR engine (Tesseract) inside your browser. Nothing is uploaded, no key,
   no tokens, no account. The engine and its English data are fetched once from a CDN
   (~8MB) and then cached by the browser; after that it works offline.

   It is not to be trusted blindly. OCR confuses 5 with S, 0 with O, 1 with l, 8 with B —
   and on a balance sheet that is not a typo, it is a wrong answer. So it never fills a
   field by itself: it puts the text in the box, shows you every number it thinks it saw,
   and waits for you to press Lift. */
const OCRV={eng:'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',
            wrk:'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js',
            core:'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.0',
            lang:'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int'};
let ocrLib=null;
function ensureOCR(){
  if(ocrLib) return ocrLib;
  ocrLib=new Promise((res,rej)=>{
    if(window.Tesseract) return res(window.Tesseract);
    const sc=document.createElement('script');
    sc.src=OCRV.eng;
    sc.onload=()=>res(window.Tesseract);
    sc.onerror=()=>{ ocrLib=null; rej(new Error('could not fetch the reader')); };
    document.head.appendChild(sc);
  });
  return ocrLib;
}
/* Screenshots are small and soft. Upscaling and hardening the contrast before OCR is
   the difference between reading a figure and inventing one. */
function prepImage(file){
  return new Promise((res,rej)=>{
    const img=new Image();
    img.onerror=()=>rej(new Error('not an image'));
    img.onload=()=>{
      const sc=Math.min(3,Math.max(1,1500/Math.max(img.width,1)));
      const cv=document.createElement('canvas');
      cv.width=Math.round(img.width*sc); cv.height=Math.round(img.height*sc);
      const cx=cv.getContext('2d',{willReadFrequently:true});
      cx.imageSmoothingEnabled=true; cx.imageSmoothingQuality='high';
      cx.drawImage(img,0,0,cv.width,cv.height);
      try{
        const im=cx.getImageData(0,0,cv.width,cv.height), a=im.data;
        for(let i=0;i<a.length;i+=4){
          let g=0.299*a[i]+0.587*a[i+1]+0.114*a[i+2];
          g = g<125 ? g*0.55 : 255-(255-g)*0.55;      // harden the contrast
          a[i]=a[i+1]=a[i+2]=g<0?0:g>255?255:g;
        }
        cx.putImageData(im,0,0);
      }catch(e){ /* tainted canvas: OCR the raw image instead */ }
      cv.toBlob(b=>res(b||file),'image/png');
    };
    img.src=URL.createObjectURL(file);
  });
}
function ocrStatus(boxId,html,cls){
  const el=$('ocr-'+boxId); if(!el) return;
  el.className='ocrbar'+(cls?' '+cls:'');
  el.innerHTML=html;
}
async function readShot(boxId,file){
  const box=$(boxId); if(!box||!file) return;
  if(!/^image\//.test(file.type)) return toast('That is not an image');
  ocrStatus(boxId,`<b>Fetching the reader</b><div style="color:var(--ink-2);margin-top:3px">First time only — about 8MB, then it is cached and works offline.</div><div class="obar"><i style="width:6%"></i></div>`);
  let worker;
  try{
    const T=await ensureOCR();
    const img=await prepImage(file);
    worker=await T.createWorker('eng',1,{
      workerPath:OCRV.wrk, corePath:OCRV.core, langPath:OCRV.lang,
      logger:m=>{
        if(m.status==='recognizing text'){
          const pc=Math.round(m.progress*100);
          ocrStatus(boxId,`<b>Reading the picture — ${pc}%</b><div class="obar"><i style="width:${pc}%"></i></div>`);
        } else ocrStatus(boxId,`<b>${m.status||'working'}</b><div class="obar"><i style="width:${Math.round((m.progress||0)*100)}%"></i></div>`);
      }
    });
    const {data}=await worker.recognize(img);
    const text=(data.text||'').replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim();
    if(!text) throw new Error('nothing legible in that image');
    box.value = box.value ? box.value+'\n'+text : text;
    const conf=Math.round(data.confidence||0);
    const nums=[...new Set((text.match(/-?\d[\d,]*\.?\d*%?/g)||[]))].slice(0,24);
    ocrStatus(boxId,
      `<b>Read it — check every figure before you Lift</b>
       <div style="color:var(--ink-2);margin-top:4px">Confidence ${conf}%. ${conf<70?'That is low. ':''}An OCR engine will read 5 as S and 0 as O, and on a balance sheet that is a wrong answer, not a typo. The text is in the box — fix anything wrong, then press Lift.</div>
       ${nums.length?`<div style="color:var(--ink-3);margin-top:7px;font-size:11.5px">Numbers it thinks it saw:</div><div class="nums">${nums.map(x=>`<span>${esc(x)}</span>`).join('')}</div>`:''}
       <div style="margin-top:8px"><button class="ghost" style="padding:3px 9px" onclick="$('ocr-${boxId}').classList.add('hide')">Dismiss</button></div>`,
      conf<70?'warn':'');
    box.focus();
    toast('Picture read — check the figures, then Lift');
  }catch(e){
    ocrStatus(boxId,
      `<b>Could not read that</b>
       <div style="color:var(--ink-2);margin-top:4px">${esc(e.message)}. The reader is fetched from the internet the first time you use it — if you are offline, that is why. Everything else on this page still works without it, and you can always type the figures in by hand.</div>
       <div style="margin-top:8px"><button class="ghost" style="padding:3px 9px" onclick="$('ocr-${boxId}').classList.add('hide')">Dismiss</button></div>`,'warn');
  } finally { try{ if(worker) await worker.terminate(); }catch(e){} }
}
function shotFor(boxId){
  const f=document.createElement('input');
  f.type='file'; f.accept='image/*';
  f.onchange=()=>{ if(f.files[0]) readShot(boxId,f.files[0]); };
  f.click();
}
/* paste or drop a picture straight onto any box */
function wireShots(){
  document.querySelectorAll('.pastebar[data-ocr] textarea, #bulk, #evText').forEach(ta=>{
    const id=ta.id;
    ta.addEventListener('paste',ev=>{
      const im=[...(ev.clipboardData?.items||[])].filter(i=>i.type.startsWith('image/'));
      if(im.length){
        ev.preventDefault();
        const f=im[0].getAsFile();
        if(id==='evText'){ pickImgs([f]); toast('Picture attached — now reading the text out of it'); }
        readShot(id,f);
      }
    });
    ['dragover','dragenter'].forEach(e=>ta.addEventListener(e,ev=>{ev.preventDefault();ta.parentElement.classList.add('drag')}));
    ['dragleave','dragend'].forEach(e=>ta.addEventListener(e,ev=>ta.parentElement.classList.remove('drag')));
    ta.addEventListener('drop',ev=>{
      const f=ev.dataTransfer?.files?.[0];
      ta.parentElement.classList.remove('drag');
      if(f&&/^image\//.test(f.type)){ ev.preventDefault(); readShot(id,f); }
    });
    if(id!=='evText' && !ta.placeholder.includes('screenshot')) ta.placeholder += '  — or paste a screenshot straight in.';
  });
}

/* ============ PASTE-AND-LIFT ============ */
const PATTERNS=[
  ['price',   /(?:share\s*price|closing\s*price|market\s*price|price\s*per\s*share)\D{0,18}([\d,]+\.?\d*)/i],
  ['eps',     /(?:earnings?\s*per\s*share|basic\s*eps|\beps\b)\D{0,18}([\-\d,]+\.?\d*)/i],
  ['dps',     /(?:dividend\s*per\s*share|\bdps\b|total\s*dividend)\D{0,18}([\d,]+\.?\d*)/i],
  ['bvps',    /(?:book\s*value\s*per\s*share|net\s*asset\s*value\s*per\s*share|\bnavps\b)\D{0,18}([\d,]+\.?\d*)/i],
  ['rev',     /(?:total\s*revenue|revenue|turnover|total\s*operating\s*income|gross\s*written\s*premium|net\s*sales)\D{0,18}([\d,]+\.?\d*\s*(?:bn|billion|m|mn|million)?)/i],
  ['ni',      /(?:profit\s*after\s*tax|net\s*(?:profit|income|earnings)|\bpat\b)\D{0,18}([\-\d,]+\.?\d*\s*(?:bn|billion|m|mn|million)?)/i],
  ['eq',      /(?:total\s*(?:shareholders?'?\s*)?(?:equity|funds)|net\s*assets)\D{0,18}([\d,]+\.?\d*\s*(?:bn|billion|m|mn|million)?)/i],
  ['debt',    /(?:total\s*(?:debt|borrowings)|long[\s-]*term\s*(?:debt|borrowings)|interest[\s-]*bearing)\D{0,18}([\d,]+\.?\d*\s*(?:bn|billion|m|mn|million)?)/i],
  ['ca',      /current\s*assets\D{0,18}([\d,]+\.?\d*\s*(?:bn|billion|m|mn|million)?)/i],
  ['cl',      /current\s*liabilit\w*\D{0,18}([\d,]+\.?\d*\s*(?:bn|billion|m|mn|million)?)/i],
  ['ta',      /total\s*assets\D{0,18}([\d,]+\.?\d*\s*(?:bn|billion|m|mn|million)?)/i],
  ['shares',  /(?:shares?\s*(?:in\s*issue|issued|outstanding)|issued\s*shares?)\D{0,18}([\d,]+\.?\d*\s*(?:bn|billion|m|mn|million)?)/i],
  ['npl',     /(?:non[\s-]*performing\s*loans?|\bnpl\b)\s*(?:ratio)?\D{0,14}([\d,]+\.?\d*)\s*%/i],
  ['car',     /(?:capital\s*adequacy|total\s*capital)\s*(?:ratio)?\D{0,14}([\d,]+\.?\d*)\s*%/i],
  ['cti',     /cost[\s\-\/]*to[\s\-\/]*income\D{0,14}([\d,]+\.?\d*)\s*%/i],
  ['nim',     /net\s*interest\s*margin\D{0,14}([\d,]+\.?\d*)\s*%/i],
  ['cr_',     /combined\s*ratio\D{0,14}([\d,]+\.?\d*)\s*%/i],
  ['solv',    /solvency\s*(?:ratio|margin)?\D{0,14}([\d,]+\.?\d*)\s*%/i],
];
PATTERNS.push(
  ['o_pe',   /(?:^|[^\/\w])(?:p\s*\/\s*e|price[\s-]*(?:to|\/)[\s-]*earnings|pe\s*ratio)\D{0,14}([\d,]+\.?\d*)/i],
  ['o_pb',   /(?:^|[^\/\w])(?:p\s*\/\s*b|price[\s-]*(?:to|\/)[\s-]*book|pb\s*ratio)\D{0,14}([\d,]+\.?\d*)/i],
  ['o_yld',  /(?:dividend\s*yield|div\.?\s*yield|yield)\D{0,14}([\d,]+\.?\d*)\s*%/i],
  ['o_roe',  /(?:return\s*on\s*equity|\broe\b)\D{0,14}([\d,]+\.?\d*)\s*%/i],
  ['o_de',   /(?:debt[\s-]*(?:to|\/)[\s-]*equity|gearing)\D{0,14}([\d,]+\.?\d*)/i],
  ['o_marg', /(?:net\s*(?:profit\s*)?margin)\D{0,14}([\d,]+\.?\d*)\s*%/i],
  ['o_mcap', /(?:market\s*cap\w*)\D{0,18}([\d,]+\.?\d*\s*(?:bn|billion|m|mn|million)?)/i]
);
const SCALED=['rev','ni','eq','debt','ca','cl','ta','shares'];
function toM(raw,key){
  let s=String(raw).toLowerCase().replace(/,/g,'').trim();
  let mult=1;
  if(/bn|billion/.test(s)) mult=1000;
  else if(/\bm\b|mn|million/.test(s)) mult=1;
  s=s.replace(/[^\d.\-]/g,'');
  const v=parseFloat(s);
  if(!isFinite(v)) return null;
  if(key==='o_mcap'){ if(/\bm\b|mn|million/.test(s)) return v/1000; return v; }   // desk holds market cap in bn
  if(!SCALED.includes(key)) return v;
  if(mult===1 && v>1e6) return v/1e6;   // looks like raw shillings
  return v*mult;
}
function lift(boxId){
  const box=$(boxId||'p-accounts');
  const txt=box?box.value:'';
  if(!txt.trim()) return toast('Paste something into that box first');
  const c=d(CUR); let got=[];
  PATTERNS.forEach(([k,re])=>{
    const m=txt.match(re);
    if(m){ const v=toM(m[1],k); if(v!==null){ c[k]=v; got.push(k); } }
  });
  const dt=txt.match(/\b(20\d\d[-\/]\d{1,2}[-\/]\d{1,2})\b/); if(dt){ c.asOf=dt[1]; got.push('asOf'); }
  const pr=txt.match(/\b(FY\s?20\d\d|H1\s?20\d\d|Q[1-4]\s?20\d\d|20\d\d\s?full[\s-]?year)\b/i); if(pr){ c.period=pr[1]; got.push('period'); }
  fillForm(); drawAll();
  if(got.length){
    box.value='';
    const names=got.map(k=>FLD[k]||k);
    toast('Lifted: '+names.slice(0,4).join(', ')+(names.length>4?` and ${names.length-4} more`:'')+' — check them');
  } else toast('Nothing recognised. The labels need to be in the text, like "EPS 2.11".');
}

