/* Image-to-image UI. File selection is local; rendering requires upload consent. */
const renderState = {image:null, frame:null, output:null, lastPrompt:'', busy:false, started:0, job:null};
function renderText(key){return i18n[lang][key] || i18n.en[key] || key;}
function updateRenderUI(){
  $('renderRun').textContent=renderText(renderState.busy?'renderWorking':'renderRun');
  $('renderRun').disabled=renderState.busy || !renderState.image || !$('renderPrompt').value.trim() || !$('renderConsent').checked;
  $('renderFile').disabled=$('renderRemove').disabled=$('renderSave').disabled=renderState.busy;
  $('renderStrengthValue').textContent=new Intl.NumberFormat(lang).format(Number($('renderStrength').value))+'%';
  if(renderState.busy) $('renderStatus').textContent=renderText('renderWorking');
  else if(renderState.output) $('renderStatus').textContent=renderText('renderReady');
}
function renderCompare(){
  const v=Number($('renderCompareRange').value);
  $('renderBeforeClip').style.clipPath=`inset(0 ${100-v}% 0 0)`;
  $('renderDivider').style.left=v+'%';
}
function clearRenderOutput(){
  renderState.output=null;
  $('renderOutputWrap').hidden=true; $('renderEmpty').hidden=false;
  $('renderAfter').removeAttribute('src'); $('renderBefore').removeAttribute('src');
  $('renderError').textContent=''; $('renderStatus').textContent=renderText('renderStatus');
}
async function selectRenderFile(file){
  if(renderState.busy || !file) return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type) || !file.size || file.size>10*1024*1024){
    $('renderError').textContent=renderText('renderBadFile');$('renderFile').value='';return;
  }
  const url=URL.createObjectURL(file);
  try {
    const img=new Image(); await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error(renderText('renderBadFile')));img.src=url;});
    if(img.naturalWidth*img.naturalHeight>40_000_000) throw new Error(renderText('renderBadFile'));
    // Letterbox rather than stretch: upstream always processes a square 512 image.
    const scale=512/Math.max(img.naturalWidth,img.naturalHeight);
    const w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));
    const x=Math.floor((512-w)/2),y=Math.floor((512-h)/2);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#dedede';ctx.fillRect(0,0,512,512);ctx.drawImage(img,x,y,w,h);
    renderState.image=canvas.toDataURL('image/jpeg',0.92);renderState.frame={x,y,w,h};
    const source=document.createElement('canvas');source.width=w;source.height=h;source.getContext('2d').drawImage(canvas,x,y,w,h,0,0,w,h);
    $('renderSource').src=source.toDataURL('image/jpeg',0.95);
    $('renderFileInfo').textContent=`${file.name} · ${img.naturalWidth}×${img.naturalHeight} → ${w}×${h}`;
    $('renderSourceWrap').hidden=false;clearRenderOutput();
    $('renderConsent').checked=false;updateRenderUI();
  }catch(e){$('renderError').textContent=e.message;}
  finally{URL.revokeObjectURL(url);}
}
async function cropRender(data,frame){
  const im=new Image();await new Promise((res,rej)=>{im.onload=res;im.onerror=()=>rej(new Error(renderText('renderBadResult')));im.src=data;});
  const c=document.createElement('canvas');c.width=frame.w;c.height=frame.h;
  c.getContext('2d').drawImage(im,frame.x/512*im.width,frame.y/512*im.height,frame.w/512*im.width,frame.h/512*im.height,0,0,frame.w,frame.h);
  return c.toDataURL('image/png');
}
async function runRender(){
  if(renderState.busy || $('renderRun').disabled) return;
  const {image,frame}=renderState, before=$('renderSource').src;
  const prompt=$('renderPrompt').value.trim();
  // Keep the model's short context focused: instructions are supplementary, not a geometry lock.
  const finalPrompt=($('renderKeep').checked?'Preserve the input shape, composition and camera viewpoint. ':'')+prompt;
  renderState.busy=true;renderState.started=Date.now();renderState.lastPrompt=prompt;clearRenderOutput();updateRenderUI();
  $('renderProgress').hidden=false; $('renderRun').textContent=renderText('renderWorking');
  const elapsed=()=>{$('renderElapsed').textContent=renderText('renderWait')+' · '+Math.floor((Date.now()-renderState.started)/1000)+' s';};
  elapsed();const timer=setInterval(elapsed,1000);
  try{
    const job=await api('/api/img2img','POST',{image,prompt:finalPrompt,strength:Number($('renderStrength').value)/100,consent:$('renderConsent').checked});
    renderState.job=job.id;
    const deadline=Date.now()+360000;
    while(Date.now()<deadline){
      await new Promise(r=>setTimeout(r,1800));
      const result=await api('/api/img2img/jobs/'+encodeURIComponent(job.id));
      if(result.status==='failed') throw new Error(result.error||renderText('renderBadResult'));
      if(result.status==='complete'){
        if(typeof result.image!=='string' || !/^data:image\/(png|jpeg|webp);base64,/.test(result.image)) throw new Error(renderText('renderBadResult'));
        const output=await cropRender(result.image,frame);renderState.output=output;
        $('renderAfter').src=output;$('renderBefore').src=before;
        $('renderCompare').style.aspectRatio=`${frame.w} / ${frame.h}`;
        $('renderCompareRange').value='50';renderCompare();
        $('renderOutputWrap').hidden=false;$('renderEmpty').hidden=true;
        $('renderStatus').textContent=renderText('renderReady');
        $('renderUsedPrompt').textContent=result.prompt||finalPrompt;
        return;
      }
    }
    throw new Error(renderText('renderTimeout'));
  }catch(e){$('renderError').textContent=renderText('error')+': '+e.message;$('renderStatus').textContent=renderText('renderFailed');}
  finally{
    clearInterval(timer);renderState.busy=false;$('renderProgress').hidden=true;
    $('renderRun').textContent=renderText('renderRun');updateRenderUI();
  }
}
function initRender(){
  $('renderFile').addEventListener('change',e=>selectRenderFile(e.target.files[0]));
  $('renderRemove').onclick=()=>{if(renderState.busy)return;renderState.image=null;renderState.frame=null;$('renderSource').removeAttribute('src');$('renderSourceWrap').hidden=true;$('renderFile').value='';$('renderConsent').checked=false;clearRenderOutput();updateRenderUI();};
  for(const id of ['renderConsent','renderPrompt','renderStrength']) $(id).addEventListener('input',updateRenderUI);
  const drop=$('renderDrop');
  ['dragover','dragenter'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('dragover');}));
  ['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('dragover');if(ev==='drop')selectRenderFile(e.dataTransfer.files[0]);}));
  $('renderRun').onclick=runRender;
  $('renderDownload').onclick=()=>{if(renderState.output)downloadUrl(renderState.output,'naqsh-render.png');};
  $('renderSave').onclick=()=>{if(renderState.output)saveToGallery(renderState.output,renderState.lastPrompt,'SDXL Turbo · img2img');};
  $('renderCompareRange').oninput=renderCompare;
  const prompts={
    architecture:{fa:'رندر معماری واقع‌گرایانه، بتن اکسپوز و چوب گردو، نور گرم غروب، محوطه سبز طبیعی، سایه‌های واقعی',en:'Photorealistic architectural visualization, exposed concrete and walnut wood, warm golden hour sunlight, natural landscaping, realistic shadows'},
    product:{fa:'رندر حرفه‌ای محصول، متریال باکیفیت، نور نرم استودیو، پس‌زمینه ساده روشن، سایه تماس طبیعی، جزئیات دقیق',en:'Professional photorealistic product rendering, premium materials, soft studio lighting, clean light background, natural contact shadows, fine details'},
    interior:{fa:'رندر واقع‌گرایانه فضای داخلی، چوب بلوط و سنگ طبیعی، نور روز از پنجره، نورپردازی غیرمستقیم گرم، رنگ‌های خنثی',en:'Photorealistic interior rendering, oak wood and natural stone, soft window daylight, warm indirect lighting, neutral color palette'}
  };
  document.querySelectorAll('[data-render-preset]').forEach(b=>b.onclick=()=>{$('renderPrompt').value=prompts[b.dataset.renderPreset][lang==='fa'?'fa':'en'];updateRenderUI();});
  updateRenderUI();
}
