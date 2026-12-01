/* ============================================================
   نقش استودیو (Naqsh Studio) — frontend logic
   Free + open: image gen, prompt enhancer, bg remover,
   gif maker, chat assistant, multilingual gallery.
   ============================================================ */

const $ = (id) => document.getElementById(id);
const enc = (s) => encodeURIComponent(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- i18n ---------- */
const i18n = {
  fa: {
    htmlDir: "rtl", langBtn: "🌐 En",
    heroTitle: "استودیو خلاقیتت رو با هوش مصنوعی بساز",
    heroSub: "بدون کلید API، بدون اشتراک، بدون محدودیت دسکتاپ — همه‌چیز اوپن و رایگان، روی هر مرورگری.",
    tabs: ["🎨 تولید تصویر", "✏️ بهبود پرامپت", "🧹 حذف پس‌زمینه", "🎞️ سازنده گیف", "🎬 تولید ویدیو", "💬 دستیار", "🖼️ گالری"],
    lblPrompt: "پرامپت (توصیف تصویر)",
    phPrompt: "مثلاً: گربه‌ای فضایی با چشمان نئونی روی سیاره‌ای بنفش، نورپردازی سینمایی",
    lblNeg: "پرامپت منفی (چیزهایی که نمی‌خوای)",
    phNeg: "مثلاً: تار، بدفرم، متن، کپشن",
    lblModel: "مدل", lblRatio: "اندازه", lblSeed: "سید (برای تکرارپذیری، خالی=تصادفی)",
    lblCount: "تعداد (۱ تا ۴)", lblEnhance: "بهبود خودکار پرامپت توسط مدل",
    genBtn: "🚀 تولید تصویر", genRandomBtn: "🎲 ایده تصادفی",
    studioHint: "تصاویر با سرویس رایگان Pollinations ساخته می‌شن. اولین بار ممکنه چند ثانیه طول بکشه.",
    studioStatus: "نتیجه اینجا نمایش داده می‌شه", studioEmpty: "نتیجه اینجا نمایش داده می‌شه",
    lblEnIdea: "ایده کوتاهت رو بنویس", phEnIdea: "مثلاً: پوستر فستیوال موسیقی تابستانی",
    lblEnStyle: "سبک", enBtn: "✨ تبدیل به پرامپت حرفه‌ای",
    enHint: "خروجی رو می‌تونی مستقیم بفرستی به بخش تولید تصویر.",
    enStatus: "پرامپت حرفه‌ای اینجا ظاهر می‌شه", enCopyBtn: "📋 کپی", enUseBtn: "➡️ ببر به تولید تصویر",
    lblBgFile: "عکست رو انتخاب کن", bgBtn: "🧹 حذف پس‌زمینه",
    bgHint: "این ابزار کاملاً روی مرورگر شما و با مدل اوپن اجرا می‌شه (بدون آپلود). بار اول مدل ~۴۰ مگابایت دانلود می‌شه.",
    bgStatus: "نتیجه بدون پس‌زمینه اینجا نمایش داده می‌شه", bgDownloadBtn: "⬇️ دانلود PNG",
    lblGifPrompt: "پرامپت (ثابت برای همه فریم‌ها)", phGifPrompt: "مثلاً: منظره کوهستانی در طلوع آفتاب",
    lblGifFrames: "تعداد فریم", lblGifDelay: "فاصله (ms)", lblGifModel: "مدل",
    gifGenBtn: "🎞️ ساخت فریم‌ها", gifMakeBtn: "🧷 ساخت گیف",
    gifHint: "فریم‌های مستقل با سیدهای متفاوت؛ حرکت پیوسته یا ثبات سوژه تضمین نمی‌شود.",
    gifStatus: "فریم‌ها اینجا ظاهر می‌شن", gifDownloadBtn: "⬇️ دانلود گیف",
    chatSend: "ارسال", phChat: "سوال بپرس یا ایده بگیر... (Enter برای ارسال)",
    galleryTitle: "گالری من", galleryClear: "🗑️ پاک کردن همه",
    galleryEmpty: "هنوز چیزی ذخیره نکردی. وقتی تصویری تولید یا دانلود می‌کنی، اینجا می‌مونه (روی همین دستگاه).",
    lblVidPrompt: "توصیف صحنه (متن به ویدیو)",
    lblVidModel: "مدل", lblVidSize: "اندازه", lblVidFrames: "تعداد فریم (۶ تا ۲۴)",
    lblVidFps: "سرعت (FPS)", lblVidMotion: "حرکت بین فریم‌ها",
    vidGenBtn: "🎬 ساخت فریم‌ها", vidMakeBtn: "🎞️ تبدیل به ویدیو",
    vidHint: "هر فریم یک تصویر هوشمند رایگانه (بدون کلید). بعد فریم‌ها در مرورگر به ویدیوی واقعی تبدیل می‌شن. اگر مرورگرت WebCodecs نداشت، خروجی گیف می‌شه.",
    vidStatus: "فریم‌ها اینجا ظاهر می‌شن",
    systemPrompt: "تو یک دستیار خلاقیت ایرانی مهربان و باهوش به نام «نقش» هستی. به فارسی، کوتاه و کاربردی کمک می‌کنی: ایده بده، پرامپت بنویس، متن خلاصه یا بازنویسی کن. فقط متن پاسخ را برگردان."
  },
  en: {
    htmlDir: "ltr", langBtn: "🌐 فا",
    heroTitle: "Build your AI creative studio",
    heroSub: "No API key, no subscription, no desktop lock-in — everything open & free, on any browser.",
    tabs: ["🎨 Image Studio", "✏️ Prompt Enhancer", "🧹 BG Remover", "🎞️ GIF Maker", "🎬 Video", "💬 Assistant", "🖼️ Gallery"],
    lblPrompt: "Prompt (describe the image)",
    phPrompt: "e.g. a cosmic cat with neon eyes on a purple planet, cinematic lighting",
    lblNeg: "Negative prompt (what you don't want)",
    phNeg: "e.g. blurry, malformed, text, watermark",
    lblModel: "Model", lblRatio: "Size", lblSeed: "Seed (empty = random)",
    lblCount: "Count (1–4)", lblEnhance: "Auto-enhance prompt with model",
    genBtn: "🚀 Generate", genRandomBtn: "🎲 Random idea",
    studioHint: "Images are made with the free Pollinations service. First run may take a few seconds.",
    studioStatus: "Result shows here", studioEmpty: "Result shows here",
    lblEnIdea: "Write your short idea", phEnIdea: "e.g. summer music festival poster",
    lblEnStyle: "Style", enBtn: "✨ Make it a pro prompt",
    enHint: "You can send the output straight to the Image Studio.",
    enStatus: "Pro prompt appears here", enCopyBtn: "📋 Copy", enUseBtn: "➡️ Send to Image Studio",
    lblBgFile: "Pick your photo", bgBtn: "🧹 Remove background",
    bgHint: "Runs fully in your browser with an open model (no upload). First load downloads ~40MB.",
    bgStatus: "Background-free result shows here", bgDownloadBtn: "⬇️ Download PNG",
    lblGifPrompt: "Prompt (same for all frames)", phGifPrompt: "e.g. mountain landscape at sunrise",
    lblGifFrames: "Frames", lblGifDelay: "Delay (ms)", lblGifModel: "Model",
    gifGenBtn: "🎞️ Make frames", gifMakeBtn: "🧷 Build GIF",
    gifHint: "Independent frames with different seeds; continuous motion and subject consistency are not guaranteed.",
    gifStatus: "Frames appear here", gifDownloadBtn: "⬇️ Download GIF",
    chatSend: "Send", phChat: "Ask anything or get ideas... (Enter to send)",
    galleryTitle: "My Gallery", galleryClear: "🗑️ Clear all",
    galleryEmpty: "Nothing saved yet. When you generate or download an image it stays here (on this device).",
    lblVidPrompt: "Describe the scene (text to video)",
    lblVidModel: "Model", lblVidSize: "Size", lblVidFrames: "Frames (6–24)",
    lblVidFps: "Speed (FPS)", lblVidMotion: "Motion between frames",
    vidGenBtn: "🎬 Build frames", vidMakeBtn: "🎞️ Make video",
    vidHint: "Each frame is a free AI image (no key). Frames are then encoded into a real video in your browser. If WebCodecs is unsupported, output becomes a GIF.",
    vidStatus: "Frames appear here",
    systemPrompt: "You are a friendly, smart creative assistant named 'Naqsh'. Help concisely in English: give ideas, write prompts, summarize or rewrite text. Return only the response text."
  }
};

registerLocales(i18n);
registerRenderLocales(i18n);
let lang = "fa";
function applyLang() {
  const t = i18n[lang];
  const option=(id, values)=>{Array.from($(id).options).forEach(o=>{if(values[o.value]) o.textContent=values[o.value];});};
  for(const id of ['studioRatio','vidSize']) Array.from($(id).options).forEach(o=>{const [w,h]=o.value.split('x').map(Number);o.textContent=(w===h?t.square:w>h?t.wide:t.portrait)+' · '+w+'×'+h;});
  option('vidMode',{free:t.freeMode,pro:t.proMode});
  option('vidMotion',{seed:t.seedMotion,zoom:t.zoomMotion,pan:t.panMotion});
  option('vidProvider',{'':t.disabledProvider,custom:t.customProvider});
  option('enStyle',{'photorealistic':t.stylePhoto,cinematic:t.styleCinema,'oil painting':t.styleOil,'minimal flat illustration':t.styleFlat});
  $('vidPrompt').placeholder=t.lblVidPrompt;
  $('renderPrompt').placeholder=t.renderPromptLabel;
  $('studioSeed').placeholder=t.lblSeed;
  $('vidEndpoint').placeholder='https://…';$('vidResp').placeholder='video.url';
  $('enResult').placeholder=t.enStatus;
  document.documentElement.lang = lang;
  document.documentElement.dir = t.htmlDir;
  $("langSelect").value = lang;
  for (const [key,value] of Object.entries(t)) {const el=$(key); if(el && typeof value==='string' && !key.startsWith('ph')) el.textContent=value;}
  document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=t[el.dataset.i18n] || el.textContent;});
  for(const id of ['settingsBtn','accountBtn']) $(id).title = t[id==='settingsBtn'?'settingsTitle':'accountTitle'];
  if (typeof updateAccount === 'function') updateAccount();
  updateRenderUI();
  $("heroTitle").textContent = t.heroTitle;
  $("heroSub").textContent = t.heroSub;
  document.querySelectorAll("#tabs .tab").forEach((el, i) => { el.textContent = t.tabs[i]; });
  // labels + buttons by id
  const map = {
    lblPrompt: t.lblPrompt, lblNeg: t.lblNeg, lblModel: t.lblModel, lblRatio: t.lblRatio,
    lblSeed: t.lblSeed, lblCount: t.lblCount, lblEnhance: t.lblEnhance,
    genBtn: t.genBtn, genRandomBtn: t.genRandomBtn, studioHint: t.studioHint,
    studioStatus: t.studioStatus, lblEnIdea: t.lblEnIdea, lblEnStyle: t.lblEnStyle,
    enBtn: t.enBtn, enHint: t.enHint, enStatus: t.enStatus, enCopyBtn: t.enCopyBtn,
    enUseBtn: t.enUseBtn, lblBgFile: t.lblBgFile, bgBtn: t.bgBtn, bgHint: t.bgHint,
    bgStatus: t.bgStatus, bgDownloadBtn: t.bgDownloadBtn, lblGifPrompt: t.lblGifPrompt,
    lblGifFrames: t.lblGifFrames, lblGifDelay: t.lblGifDelay, lblGifModel: t.lblGifModel,
    gifGenBtn: t.gifGenBtn, gifMakeBtn: t.gifMakeBtn, gifHint: t.gifHint,
    gifStatus: t.gifStatus, gifDownloadBtn: t.gifDownloadBtn, chatSend: t.chatSend,
    lblVidPrompt: t.lblVidPrompt, lblVidModel: t.lblVidModel, lblVidSize: t.lblVidSize,
    lblVidFrames: t.lblVidFrames, lblVidFps: t.lblVidFps, lblVidMotion: t.lblVidMotion,
    vidGenBtn: t.vidGenBtn, vidMakeBtn: t.vidMakeBtn, vidHint: t.vidHint, vidStatus: t.vidStatus,
    galleryTitle: t.galleryTitle, galleryClear: t.galleryClear, galleryEmpty: t.galleryEmpty
  };
  for (const [id, v] of Object.entries(map)) { if ($(id)) $(id).textContent = v; }
  const ph = {
    studioPrompt: t.phPrompt, studioNeg: t.phNeg, enIdea: t.phEnIdea,
    gifPrompt: t.phGifPrompt, chatInput: t.phChat
  };
  for (const [id, v] of Object.entries(ph)) { if ($(id)) $(id).placeholder = v; }
}

/* ---------- toast ---------- */
let toastTimer;
function toast(msg, ms = 2600) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), ms);
}

/* ---------- tabs ---------- */
document.querySelectorAll("#tabs .tab").forEach(tab => {
  tab.addEventListener("click", () => {
    document.querySelectorAll("#tabs .tab").forEach(t => t.classList.remove("active"));
    document.querySelectorAll(".panel").forEach(p => p.classList.remove("active"));
    tab.classList.add("active");
    $("panel-" + tab.dataset.tab).classList.add("active");
    try { history.replaceState(null,"", "#"+tab.dataset.tab); } catch {}
  });
});

$("langSelect").addEventListener("change", () => {
  lang = i18n[$("langSelect").value] ? $("langSelect").value : "fa";
  applyLang();
  localStorage.setItem("naqsh_lang", lang);
});

/* ---------- models ---------- */
async function loadModels() {
  try {
    const r = await fetch("/api/models");
    const data = await r.json();
    const fill = (sel, obj, def) => {
      sel.innerHTML = "";
      for (const [k, v] of Object.entries(obj)) {
        const o = document.createElement("option");
        o.value = k; o.textContent = v;
        if (k === def) o.selected = true;
        sel.appendChild(o);
      }
    };
    fill($("studioModel"), data.image, "sana");
    fill($("gifModel"), data.image, "sana");
    fill($("vidModel"), data.image, "sana");
    fill($("chatModel"), data.text, "openai");
  } catch (e) { toast(t("error")); }
}

/* ---------- studio generation ---------- */
const RANDOM_IDEAS = [
  "گربه‌ای فضایی با چشمان نئونی روی سیاره بنفش، نورپردازی سینمایی",
  "شهر سایبرپانک زیر باران نئون، سبک بلید رانر",
  "کوهستان افسانه‌ای در طلوع، نقاشی رنگ روغن",
  "ربات کوچک چوبی در جنگل جادویی، انیمه",
  "پرتره پادشاه بیومکانیک، رندر ۳بعدی",
  "زیردریایی کریستالی در اقیانوس شفق‌قطبی"
];
function randomIdea() { $("studioPrompt").value = RANDOM_IDEAS[Math.floor(Math.random() * RANDOM_IDEAS.length)]; }

function buildImageUrl(prompt, model, w, h, seed, neg, enhance) {
  let u = `/api/image?prompt=${enc(prompt)}&model=${model}&seed=${seed}&width=${w}&height=${h}&nologo=true&enhance=${enhance}`;
  if (neg) u += `&negative=${enc(neg)}`;
  return u;
}

function loadStudioItem(it) {
  const img = new Image();
  img.onload = () => {
    it.div.innerHTML = "";
    it.div.appendChild(img);
    const acts = document.createElement("div");
    acts.className = "item-actions";
    acts.innerHTML = `<button data-act="dl">⬇️</button><button data-act="save">💾</button><button data-act="regen">🔁</button>`;
    it.div.appendChild(acts);
    acts.querySelector('[data-act="dl"]').title=t("download");
    acts.querySelector('[data-act="save"]').title=t("saved");
    acts.querySelector('[data-act="dl"]').onclick = () => downloadUrl(it.url, `naqsh-${it.seed}.png`);
    acts.querySelector('[data-act="save"]').onclick = () => saveToGallery(it.url, it.prompt, it.model);
    acts.querySelector('[data-act="regen"]').onclick = () => {
      it.seed = Math.floor(Math.random() * 1e9);
      it.url = buildImageUrl(it.prompt, it.model, it.w, it.h, it.seed, it.neg, it.enhance);
      it.div.innerHTML = `<div class="loading"></div>`;
      loadStudioItem(it);
    };
    it.onready && it.onready();
  };
  img.onerror = () => { it.div.replaceChildren(Object.assign(document.createElement("p"),{textContent:t("networkError")})); };
  img.src = it.url;
}

$("genBtn").addEventListener("click", generateStudio);
$("genRandomBtn").addEventListener("click", randomIdea);

function generateStudio() {
  const prompt = $("studioPrompt").value.trim();
  if (!prompt) { toast(t("lblPrompt")); return; }
  const neg = $("studioNeg").value.trim();
  const model = $("studioModel").value;
  const [w, h] = $("studioRatio").value.split("x").map(Number);
  const count = clamp(parseInt($("studioCount").value) || 1, 1, 4);
  const enhance = $("studioEnhance").checked;
  const baseSeed = $("studioSeed").value.trim() ? parseInt($("studioSeed").value) : null;

  const box = $("studioResults");
  box.innerHTML = "";
  $("downloadAllBtn").style.display = "none";
  const items = [];
  for (let i = 0; i < count; i++) {
    const seed = baseSeed != null ? baseSeed + i : Math.floor(Math.random() * 1e9);
    const url = buildImageUrl(prompt, model, w, h, seed, neg, enhance);
    const div = document.createElement("div");
    div.className = "result-item";
    div.innerHTML = `<div class="loading"></div>`;
    box.appendChild(div);
    const it = { div, url, prompt, model, seed, neg, w, h, enhance, done: false };
    items.push(it);
  }
  $("studioStatus").textContent = (t("working")+" "+count);
  let ready = 0;
  items.forEach(it => {
    it.onready = () => {
      ready++;
      if (ready === items.length) {
        $("studioStatus").textContent = ("✅ "+t("ready")+" "+ready);
        if (ready > 1) $("downloadAllBtn").style.display = "inline-block";
      }
    };
    loadStudioItem(it);
  });
}

$("downloadAllBtn").addEventListener("click", async () => {
  if (typeof JSZip === "undefined") { toast(t("error")+": JSZip"); return; }
  const urls = [...$("studioResults").querySelectorAll("img")].map((img, i) => img.src);
  if (!urls.length) return;
  toast(t("working"));
  const zip = new JSZip();
  for (let i = 0; i < urls.length; i++) {
    try {
      const blob = await (await fetch(urls[i])).blob();
      zip.file(`naqsh-${i + 1}.png`, blob);
    } catch (e) {}
  }
  const content = await zip.generateAsync({ type: "blob" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(content);
  a.download = "naqsh-images.zip";
  a.click();
});

function downloadUrl(url, name) {
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
}

/* ---------- prompt enhancer ---------- */
$("enBtn").addEventListener("click", async () => {
  const idea = $("enIdea").value.trim();
  if (!idea) { toast(t("lblEnIdea")); return; }
  const style = $("enStyle").value;
  const styleFa = { "photorealistic": "عکس‌واقع‌گرایانه", "cinematic": "سینمایی", "anime": "انیمه", "3d render": "رندر ۳بعدی", "oil painting": "نقاشی رنگ روغن", "cyberpunk": "سایبرپانک", "minimal flat illustration": "ایلوستریشن مسطح مینیمال" }[style] || style;
  const sys = lang === "fa"
    ? `تو یک متخصص نویسندگی پرامپت تصویری هستی. ایده کوتاه کاربر را به یک پرامپت انگلیسی غنی، با جزئیات نور، کادر، سبک (${styleFa}) و کیفیت تبدیل کن. فقط پرامپت را برگردان، بدون توضیح اضافه.`
    : `You are an expert image-prompt writer. Turn the user's short idea into a rich English prompt with lighting, framing, style (${style}) and quality details. Return only the prompt, no extra talk.`;
  $("enStatus").textContent = t("working");
  try {
    const r = await fetch(`/api/chat?msg=${enc(idea)}&model=openai&system=${enc(sys)}`);
    if(!r.ok) throw new Error(`HTTP ${r.status}`);
    const txt = await r.text();
    $("enResult").value = txt.trim();
    $("enStatus").textContent = "✅ "+t("ready");
  } catch (e) { toast(t("error")); }
});
$("enCopyBtn").addEventListener("click", () => {
  navigator.clipboard.writeText($("enResult").value);
  toast(t("copied"));
});
$("enUseBtn").addEventListener("click", () => {
  $("studioPrompt").value = $("enResult").value;
  document.querySelector('#tabs .tab[data-tab="studio"]').click();
  toast(t("enUseBtn"));
});

/* ---------- background remover ---------- */
let bgBlob = null;
$("bgFile").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  bgBlob = file;
  const url = URL.createObjectURL(file);
  $("bgOriginal").src = url; $("bgOriginal").style.display = "block";
  $("bgBtn").disabled = false;
});
$("bgBtn").addEventListener("click", async () => {
  if (!bgBlob) return;
  $("bgStatus").textContent = t("working");
  $("bgBtn").disabled = true;
  try {
    // Load the open background-removal model on demand (ESM, no API key).
    const mod = await import("https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.1/+esm");
    const removeBackground = mod.removeBackground || mod.default?.removeBackground;
    if (!removeBackground) throw new Error("module load failed");
    $("bgStatus").textContent = t("working");
    const out = await removeBackground(bgBlob, { output: { format: "image/png" } });
    const url = URL.createObjectURL(out);
    $("bgResult").src = url; $("bgResult").style.display = "block";
    $("bgDownloadBtn").style.display = "inline-block";
    $("bgStatus").textContent = "✅ "+t("ready");
    $("bgDownloadBtn").onclick = () => downloadUrl(url, "naqsh-nobg.png");
  } catch (err) {
    toast(t("error")+": "+err.message);
    $("bgStatus").textContent = t("error");
  } finally { $("bgBtn").disabled = false; }
});

/* ---------- gif maker ---------- */
let gifFrames = [];
$("gifGenBtn").addEventListener("click", generateGifFrames);
function generateGifFrames() {
  const prompt = $("gifPrompt").value.trim();
  if (!prompt) { toast(t("lblPrompt")); return; }
  const n = clamp(parseInt($("gifFrames").value) || 5, 2, 10);
  const model = $("gifModel").value;
  const box = $("gifFramesBox");
  box.innerHTML = "";
  gifFrames = [];
  $("gifMakeBtn").disabled = true;
  $("gifResult").style.display = "none";
  $("gifDownloadBtn").style.display = "none";
  $("gifStatus").textContent = (t("working")+" "+n);
  let ready = 0;
  for (let i = 0; i < n; i++) {
    const seed = Math.floor(Math.random() * 1e9);
    const url = `/api/image?prompt=${enc(prompt)}&model=${model}&seed=${seed}&width=512&height=512&nologo=true`;
    const img = new Image();
    img.onload = () => {
      box.appendChild(img);
      gifFrames.push({ url, seed });
      ready++;
      if (ready === n) {
        $("gifMakeBtn").disabled = false;
        $("gifStatus").textContent = ("✅ "+t("ready")+" "+n);
      }
    };
    img.onerror = () => { ready++; };
    img.src = url;
  }
}
$("gifMakeBtn").addEventListener("click", buildGif);
function buildGif() {
  if (!gifFrames.length || typeof GIF === "undefined") { toast(t("error")+": GIF.js"); return; }
  const delay = clamp(parseInt($("gifDelay").value) || 500, 100, 2000);
  const gif = new GIF({ workers: 2, quality: 10, width: 512, height: 512, workerScript: "/static/vendor/gif.worker.js" });
  $("gifStatus").textContent = t("working");
  let loaded = 0;
  gifFrames.forEach(f => {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => {
      const c = document.createElement("canvas");
      c.width = 512; c.height = 512;
      c.getContext("2d").drawImage(im, 0, 0, 512, 512);
      gif.addFrame(c, { delay, copy: true });
      if (++loaded === gifFrames.length) gif.render();
    };
    im.src = f.url;
  });
  gif.on("finished", (blob) => {
    const url = URL.createObjectURL(blob);
    $("gifResult").src = url; $("gifResult").style.display = "block";
    $("gifDownloadBtn").style.display = "inline-block";
    $("gifDownloadBtn").onclick = () => downloadUrl(url, "naqsh.gif");
    $("gifStatus").textContent = "✅ "+t("ready");
  });
}

/* ---------- video maker ---------- */
let vidFrames = []; // array of canvases

$("vidGenBtn").addEventListener("click", async () => {
  if ($('vidMode').value === 'pro') return genProVideo();
  $('vidGenBtn').disabled=true;
  try {await genVideoFrames();} catch(e) {$('vidStatus').textContent=t('error')+': '+(e.message||t('networkError'));}
  finally {$('vidGenBtn').disabled=false;}
});
$("vidMakeBtn").addEventListener("click", buildVideo);

function makeTransformed(base, w, h, idx, total, motion) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  const t = total > 1 ? idx / (total - 1) : 0;
  if (motion === "zoom") {
    const s = 1 + t * 0.25;
    const dw = w * s, dh = h * s;
    ctx.drawImage(base, (w - dw) / 2, (h - dh) / 2, dw, dh);
  } else if (motion === "pan") {
    const dx = (t - 0.5) * 0.2 * w;
    ctx.drawImage(base, dx, 0, w, h);
  } else {
    ctx.drawImage(base, 0, 0, w, h);
  }
  return c;
}

async function genVideoFrames() {
  const prompt = $("vidPrompt").value.trim();
  if (!prompt) { toast(t("lblVidPrompt")); return; }
  const model = $("vidModel").value;
  const [w, h] = $("vidSize").value.split("x").map(Number);
  const n = clamp(parseInt($("vidFrames").value) || 12, 6, 24);
  const motion = $("vidMotion").value;
  const box = $("vidFramesBox");
  box.innerHTML = "";
  vidFrames = [];
  $("vidMakeBtn").disabled = true;
  $("vidResult").style.display = "none";
  $("vidDownloadBtn").style.display = "none";
  $("vidStatus").textContent = (t("working")+" "+n);

  const canvases = [];
  if (motion === "seed") {
    const seeds = Array.from({ length: n }, () => Math.floor(Math.random() * 1e9));
    for (let i = 0; i < n; i += 4) {
      const batch = seeds.slice(i, i + 4);
      const res = await Promise.all(batch.map(async (seed) => {
        const url = `/api/image?prompt=${enc(prompt)}&model=${model}&seed=${seed}&width=${w}&height=${h}&nologo=true`;
        const img = new Image();
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        return { img, c };
      }));
      res.forEach(({ img, c }) => { canvases.push(c); box.appendChild(img); });
    }
  } else {
    const seed = Math.floor(Math.random() * 1e9);
    const url = `/api/image?prompt=${enc(prompt)}&model=${model}&seed=${seed}&width=${w}&height=${h}&nologo=true`;
    const baseImg = new Image();
    await new Promise((res, rej) => { baseImg.onload = res; baseImg.onerror = rej; baseImg.src = url; });
    const bc = document.createElement("canvas");
    bc.width = w; bc.height = h;
    bc.getContext("2d").drawImage(baseImg, 0, 0, w, h);
    box.appendChild(baseImg);
    for (let i = 0; i < n; i++) canvases.push(makeTransformed(bc, w, h, i, n, motion));
  }
  vidFrames = canvases;
  $("vidMakeBtn").disabled = false;
  $("vidStatus").textContent = ("✅ "+t("ready")+" "+n);
}

async function makeEncoder(w, h, fps) {
  const mod = await import("https://cdn.jsdelivr.net/npm/webm-muxer@5.0.3/+esm");
  const { Muxer, ArrayBufferTarget } = mod;
  for (const [codec, muxCodec] of [["vp09.00.10.08", "V_VP9"], ["vp8", "V_VP8"]]) {
    try {
      const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: muxCodec, width: w, height: h, frameRate: fps } });
      const encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: () => {} });
      encoder.configure({ codec, width: w, height: h, bitrate: 2000000, framerate: fps });
      return { muxer, encoder };
    } catch (e) { /* try next codec */ }
  }
  return null;
}

async function buildVideo() {
  if (!vidFrames.length) return;
  const fps = clamp(parseInt($("vidFps").value) || 8, 2, 15);
  const w = vidFrames[0].width, h = vidFrames[0].height;
  $("vidStatus").textContent = (t("working"));
  try {
    if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") throw new Error("no-webcodecs");
    const enc = await makeEncoder(w, h, fps);
    if (!enc) throw new Error("no-codec");
    const frameDur = 1e6 / fps;
    for (let i = 0; i < vidFrames.length; i++) {
      const frame = new VideoFrame(vidFrames[i], { timestamp: Math.round(i * frameDur) });
      enc.encoder.encode(frame, { keyFrame: i % fps === 0 });
      frame.close();
      $("vidStatus").textContent = (t("working")+" "+(i+1)+"/"+vidFrames.length);
    }
    await enc.encoder.flush();
    enc.muxer.finalize();
    enc.encoder.close();
    const { buffer } = enc.muxer.target;
    const blob = new Blob([buffer], { type: "video/webm" });
    showVideoResult(blob, "naqsh-video.webm", true);
  } catch (e) {
    toast(t("gifFallback"));
    buildGifFromFrames(vidFrames, fps);
  }
}

function showVideoResult(blob, name, isVideo) {
  const url = URL.createObjectURL(blob);
  const wrap = $("vidResult").parentElement;
  const old = wrap.querySelector("img.preview-img");
  if (old) old.remove();
  if (isVideo) {
    const v = $("vidResult"); v.src = url; v.style.display = "block";
  } else {
    $("vidResult").style.display = "none";
    const im = document.createElement("img");
    im.className = "preview-img"; im.src = url; im.style.display = "block";
    wrap.appendChild(im);
  }
  $("vidDownloadBtn").style.display = "inline-block";
  $("vidDownloadBtn").onclick = () => downloadUrl(url, name);
  $("vidStatus").textContent = (t("working"));
}

function buildGifFromFrames(canvases, fps) {
  if (typeof GIF === "undefined") { toast(t("error")+": GIF.js"); return; }
  const delay = Math.max(40, Math.round(1000 / fps));
  const gif = new GIF({ workers: 2, quality: 10, width: canvases[0].width, height: canvases[0].height, workerScript: "/static/vendor/gif.worker.js" });
  canvases.forEach(c => gif.addFrame(c, { delay, copy: true }));
  $("vidStatus").textContent = (t("working"));
  gif.on("finished", (blob) => showVideoResult(blob, "naqsh-video.gif", false));
  gif.render();
}

/* ---------- chat ---------- */
const chatBox = $("chatBox");
function addMsg(text, who) {
  const d = document.createElement("div");
  d.className = "msg " + who;
  d.textContent = text;
  chatBox.appendChild(d);
  chatBox.scrollTop = chatBox.scrollHeight;
  return d;
}
async function sendChat() {
  const v = $("chatInput").value.trim();
  if (!v) return;
  $("chatInput").value = "";
  addMsg(v, "user");
  const sys = i18n[lang].systemPrompt;
  const typing = addMsg(t("working"), "bot typing");
  try {
    const r = await fetch(`/api/chat?msg=${enc(v)}&model=${$("chatModel").value}&system=${enc(sys)}`);
    if(!r.ok) throw new Error(`HTTP ${r.status}`);
    const txt = await r.text();
    typing.remove();
    addMsg(txt.trim(), "bot");
  } catch (e) {
    typing.remove();
    addMsg(t("error"), "bot");
  }
}
$("chatSend").addEventListener("click", sendChat);
$("chatInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); }
});

/* ---------- gallery (localStorage) ---------- */
const GKEY = "naqsh_gallery";
function getGallery() { try { return JSON.parse(localStorage.getItem(GKEY) || "[]"); } catch { return []; } }
function setGallery(arr) { localStorage.setItem(GKEY, JSON.stringify(arr.slice(0, 80))); }
async function saveToGallery(url, prompt, model) {
  try {
    const img = new Image(); img.crossOrigin='anonymous';
    await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error(t('networkError')));img.src=url;});
    const c=document.createElement('canvas'); c.width=400;c.height=Math.round(img.height/img.width*400);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    const item={thumb:c.toDataURL('image/jpeg',0.8),prompt:prompt.slice(0,500),model,kind:'image',ts:Date.now(),id:Date.now()};
    if(currentUser) {await api('/api/gallery','POST',item);await syncCloud();}
    else {const arr=getGallery();arr.unshift(item);setGallery(arr);renderGallery();}
    toast(t('saved'));
  } catch(e) {toast(t('error')+': '+e.message);}
}
function renderGallery() {
  const grid=$('galleryGrid'), arr=currentUser?cloudItems:getGallery();grid.replaceChildren();
  $('galleryEmpty').style.display=arr.length?'none':'block';
  arr.forEach(item=>{
    const d=document.createElement('div');d.className='gallery-item';
    const im=document.createElement('img');
    im.src=/^data:image\/(jpeg|png|webp);base64,/.test(item.thumb||'') ? item.thumb : '';
    im.alt=im.title=item.prompt||'';
    const acts=document.createElement('div');acts.className='g-actions';
    const dl=document.createElement('button');dl.textContent='⬇️';dl.title=t('download');
    dl.onclick=()=>downloadUrl(im.src,`naqsh-${item.id}.jpg`);
    const del=document.createElement('button');del.textContent='🗑️';del.title=t('delete');
    del.onclick=async()=>{
      try {if(currentUser) {await api('/api/gallery/'+item.id,'DELETE');await syncCloud();}
      else {setGallery(getGallery().filter(x=>x.id!==item.id));renderGallery();}}
      catch(e){toast(t('error')+': '+e.message);}
    };
    acts.append(dl,del);d.append(im,acts);grid.append(d);
  });
}
$('galleryClear').addEventListener('click',async()=>{
  if(!confirm(t('clearConfirm'))) return;
  try {if(currentUser){for(const item of cloudItems) await api('/api/gallery/'+item.id,'DELETE');await syncCloud();}
  else {setGallery([]);renderGallery();}}catch(e){toast(t('error')+': '+e.message);}
});

/* ---------- init ---------- */
(function init() {
  lang = localStorage.getItem("naqsh_lang") || "fa";
  if(!i18n[lang]) lang="fa";
  applyLang();
  loadModels();
  renderGallery();
  initFeatures();
  initRender();
  [...document.querySelectorAll("#tabs .tab")].find(tab=>tab.dataset.tab===location.hash.slice(1))?.click();
  // welcome message in chat
  addMsg(t("chatTitle")+" 🎨", "bot");
})();
