/* Optional providers and account-backed gallery. No provider key is persisted. */
let sessionToken = sessionStorage.getItem('naqsh_token') || '';
let currentUser = null;
let cloudItems = [];
let providerKey = '';
const t = key => i18n[lang][key] || i18n.en[key] || key;
async function api(path, method = 'GET', body) {
  const r = await fetch(path, {method, headers:{'Content-Type':'application/json', ...(sessionToken ? {'X-Token':sessionToken} : {})}, ...(body === undefined ? {} : {body:JSON.stringify(body)})});
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
  return d;
}
function modal(id, open = true) { $(id).classList.toggle('open', open); if(open) $(id).querySelector('input,button')?.focus(); }
function updateAccount() {
  $('accountName').textContent = currentUser ? currentUser.username : t('accountTitle');
  $('accountForm').style.display = currentUser ? 'none' : 'block';
  $('accountInfo').style.display = currentUser ? 'block' : 'none';
  $('accWelcome').textContent = currentUser ? `${t('signedIn')}: ${currentUser.username}` : '';
  $('galleryTitle').textContent = t('galleryTitle') + (currentUser ? ' ☁️' : '');
}
async function syncCloud() { cloudItems = (await api('/api/gallery')).items; renderGallery(); }
async function authenticate(action) {
  $('accStatus').textContent = t('working');
  $('accLogin').disabled = $('accSignup').disabled = true;
  try {
    const d = await api('/api/auth/' + action, 'POST', {username:$('accUser').value.trim(),password:$('accPass').value});
    sessionToken = d.token; sessionStorage.setItem('naqsh_token', sessionToken);
    currentUser = {username:d.username}; $('accPass').value = ''; $('accStatus').textContent = '';
    updateAccount(); await syncCloud(); modal('accountModal', false); toast(t('signedIn'));
  } catch(e) { $('accStatus').textContent = `${t('error')}: ${e.message}`; }
  finally { $('accLogin').disabled = $('accSignup').disabled = false; }
}
async function initFeatures() {
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => modal(b.dataset.close, false));
  document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', e => {if(e.target === m) modal(m.id,false);}));
  document.addEventListener('keydown', e => {if(e.key==='Escape') document.querySelectorAll('.modal.open').forEach(m=>modal(m.id,false));});
  $('accountBtn').onclick = () => modal('accountModal');
  $('settingsBtn').onclick = () => {loadVideoSettings(); modal('settingsModal');};
  $('accLogin').onclick = () => authenticate('login');
  $('accSignup').onclick = () => authenticate('signup');
  $('accPass').addEventListener('keydown',e=>{if(e.key==='Enter') authenticate('login');});
  $('accLogout').onclick = async () => {
    try { await api('/api/auth/logout','POST',{}); } catch {}
    sessionToken=''; sessionStorage.removeItem('naqsh_token'); currentUser=null; cloudItems=[];
    updateAccount(); renderGallery(); modal('accountModal',false);
  };
  $('galleryUpload').onclick = async () => {
    if(!currentUser) {modal('accountModal'); return;}
    const pending = getGallery();
    if(!pending.length || !confirm(t('uploadConfirm'))) return;
    $('galleryUpload').disabled=true;
    try {
      for(const item of pending) {await api('/api/gallery','POST',item);setGallery(getGallery().filter(x=>x.id!==item.id));}
      await syncCloud(); toast(t('saved'));
    } catch(e) {toast(t('error')+': '+e.message);}
    finally {$('galleryUpload').disabled=false;}
  };
  $('settingsSave').onclick = () => {
    try {
      const c = readVideoSettings(); JSON.parse(c.template || '{}');
      if(c.endpoint && !c.endpoint.startsWith('https://')) throw new Error('HTTPS required');
      providerKey=$('vidKey').value.trim();
      localStorage.setItem('naqsh_video',JSON.stringify(c));
      modal('settingsModal',false); toast(t('saved'));
    } catch(e) {toast(t('error')+': '+e.message);}
  };
  $('vidProvider').onchange = () => {
    const p=$('vidProvider').value;
    if(p==='fal') {$('vidEndpoint').value='https://queue.fal.run/fal-ai/kling-video/v1/standard/text-to-video'; $('vidTpl').value='{"prompt":"{prompt}","duration":"5","aspect_ratio":"16:9"}'; $('vidResp').value='video.url';}
    if(p==='replicate') {$('vidEndpoint').value='https://api.replicate.com/v1/predictions'; $('vidTpl').value='{"version":"REPLACE_WITH_MODEL_VERSION","input":{"prompt":"{prompt}"}}'; $('vidResp').value='output';}
  };
  if(sessionToken) {
    try {currentUser=await api('/api/auth/me'); await syncCloud();}
    catch(e) {sessionToken='';sessionStorage.removeItem('naqsh_token');}
  }
  updateAccount(); renderGallery();
}
function readVideoSettings() {return {provider:$('vidProvider').value,endpoint:$('vidEndpoint').value.trim(),template:$('vidTpl').value.trim(),response:$('vidResp').value.trim()};}
function loadVideoSettings() {
  let c={}; try{c=JSON.parse(localStorage.getItem('naqsh_video')||'{}');}catch{}
  $('vidProvider').value=c.provider||''; $('vidEndpoint').value=c.endpoint||'';
  $('vidKey').value=providerKey; $('vidTpl').value=c.template||'{"prompt":"{prompt}"}'; $('vidResp').value=c.response||'video.url';
}
const pathValue=(o,path)=>path ? path.split('.').reduce((a,k)=>a?.[k],o) : o;
async function genProVideo() {
  let c;try {c=JSON.parse(localStorage.getItem('naqsh_video')||'{}');}catch{c={};}
  if(!c.endpoint || !providerKey) {loadVideoSettings();modal('settingsModal');toast(t('needKey'));return;}
  const prompt=$('vidPrompt').value.trim(); if(!prompt){toast(t('phPrompt'));return;}
  if(!confirm(t('paidConfirm'))) return;
  $('vidGenBtn').disabled=true; $('vidMakeBtn').disabled=true; $('vidStatus').textContent=t('working');
  $('vidResult').style.display='none'; $('vidDownloadBtn').style.display='none';
  $('vidResult').parentElement.querySelectorAll('img.preview-img').forEach(im=>im.remove());
  const headers={Authorization:(c.provider==='fal'?'Key ':'Bearer ')+providerKey};
  const proxy=(url,method='GET',body)=>api('/api/proxy','POST',{url,method,headers,body});
  try {
    const [w,h]=$('vidSize').value.split('x').map(Number);
    const vars={prompt,seed:Math.floor(Math.random()*1e9),w,h,sec:5};
    const replace=v=>typeof v==='string'?v.replace(/\{(prompt|seed|w|h|sec)\}/g,(_,k)=>String(vars[k])):Array.isArray(v)?v.map(replace):v && typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,replace(x)])):v;
    const body=replace(JSON.parse(c.template||'{"prompt":"{prompt}"}'));
    let result=await proxy(c.endpoint,'POST',body);
    const job=result;
    for(let attempt=0;attempt<120;attempt++) {
      let url=pathValue(result,c.response||'video.url');
      if(Array.isArray(url)) url=url.find(v=>typeof v==='string' && v.startsWith('https://'));
      if(typeof url==='string' && /^https:\/\//.test(url)) {
        $('vidResult').src=url; $('vidResult').style.display='block';
        $('vidDownloadBtn').style.display='inline-block'; $('vidDownloadBtn').onclick=()=>window.open(url,'_blank','noopener');
        $('vidStatus').textContent=t('ready'); return;
      }
      if(result.error || ['failed','canceled','FAILED'].includes(result.status)) throw new Error(JSON.stringify(result.error||result));
      if(!job.status_url && !job.urls?.get) {throw new Error(t('noVideo')+' '+JSON.stringify(result).slice(0,240));}
      $('vidStatus').textContent=`${t('working')} (${attempt+1}/120)`;
      await new Promise(r=>setTimeout(r,5000));
      if(job.status_url) {
        const status=await proxy(job.status_url);
        if(status.status==='COMPLETED') result=await proxy(job.response_url);
        else if(status.status==='FAILED') throw new Error(JSON.stringify(status));
      } else result=await proxy(job.urls.get);
    }
    throw new Error(t('timeout'));
  } catch(e) {$('vidStatus').textContent=t('error')+': '+e.message;}
  finally {$('vidGenBtn').disabled=false;}
}
