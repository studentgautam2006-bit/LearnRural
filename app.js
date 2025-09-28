// LearnRural PWA core (simplified UI)
// - Multilingual lessons
// - Quiz with instant feedback
// - Offline-first with IndexedDB + Service Worker
// - Audio TTS

const state = {
  lang: localStorage.getItem('lr.lang') || 'en',
  lessons: [],
  quizzes: [],
  deferredPrompt: null,
};

// UI i18n strings
const I18N = {
  lessons_title: { en: 'Micro-lessons', hi: 'सूक्ष्म पाठ', te: 'చిన్న పాఠాలు', bn: 'ক্ষুদ্র পাঠ', mr: 'सूक्ष्म धडे', ta: 'சிறு பாடங்கள்' },
  quiz_title: { en: 'Interactive Quiz', hi: 'पारस्परिक प्रश्नोत्तरी', te: 'ఇంటరాక్టివ్ క్విజ్', bn: 'ইন্টারঅ্যাক্টিভ কুইজ', mr: 'संवादी प्रश्नमंजुषा', ta: 'உடனடி வினாடி வினா' },
  mentorship: { en: 'Mentorship', hi: 'मार्गदर्शन', te: 'మార్గదర్శకం', bn: 'মেন্টরশিপ', mr: 'मार्गदर्शन', ta: 'வழிகாட்டுதல்' },
  cta_lessons: { en: 'Start Lessons', hi: 'पाठ शुरू करें', te: 'పాఠాలు ప్రారంభించండి', bn: 'পাঠ শুরু করুন', mr: 'धडे सुरू करा', ta: 'பாடங்களை தொடங்குங்கள்' },
  cta_quiz: { en: 'Quick Quiz', hi: 'त्वरित प्रश्नोत्तरी', te: 'త్వరిత క్విజ్', bn: 'দ্রুত কুইজ', mr: 'द्रुत प्रश्नमंजुषा', ta: 'விரைவு வினா' },
  cta_mentor: { en: 'Ask Mentor', hi: 'मार्गदर्शक से पूछें', te: 'మెంటర్‌ను అడగండి', bn: 'মেন্টরকে জিজ্ঞাসা করুন', mr: 'मार्गदर्शकाला विचारा', ta: 'வழிகாட்டியிடம் கேளுங்கள்' },
  cta_live: { en: 'Live Class', hi: 'लाइव कक्षा', te: 'లైవ్ క్లాస్', bn: 'লাইভ ক্লাস', mr: 'लाईव्ह वर्ग', ta: 'நேரலை வகுப்பு' },
};

function t(key){ const v = I18N[key]; return v ? (v[state.lang] || v.en) : key; }

function applyUIStrings(){
  const el = (id)=>document.getElementById(id);
  el('lessons-title') && (el('lessons-title').textContent = t('lessons_title'));
  el('quiz-title') && (el('quiz-title').textContent = t('quiz_title'));
  el('cta-lessons') && (el('cta-lessons').textContent = t('cta_lessons'));
  el('cta-quiz') && (el('cta-quiz').textContent = t('cta_quiz'));
  el('cta-mentor') && (el('cta-mentor').textContent = t('cta_mentor'));
  el('cta-live') && (el('cta-live').textContent = t('cta_live'));
}

// IndexedDB minimal wrapper
const idb = (()=>{
  const DB='learnrural'; const VERSION=1; let dbp;
  function open(){ if(dbp) return dbp; dbp=new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB,VERSION);
    req.onupgradeneeded=()=>{ const db=req.result;
      if(!db.objectStoreNames.contains('outbox')) db.createObjectStore('outbox',{keyPath:'id',autoIncrement:true});
      if(!db.objectStoreNames.contains('quizAttempts')) db.createObjectStore('quizAttempts',{keyPath:'id',autoIncrement:true});
      if(!db.objectStoreNames.contains('schedule')) db.createObjectStore('schedule',{keyPath:'key'});
    };
    req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
  }); return dbp; }
  async function tx(name,mode='readonly'){ const db=await open(); return db.transaction(name,mode).objectStore(name); }
  return {
    async add(store,val){ return new Promise(async(res,rej)=>{ const r=(await tx(store,'readwrite')).add(val); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); },
    async getAll(store){ return new Promise(async(res,rej)=>{ const r=(await tx(store)).getAll(); r.onsuccess=()=>res(r.result||[]); r.onerror=()=>rej(r.error); }); },
    async put(store,val){ return new Promise(async(res,rej)=>{ const r=(await tx(store,'readwrite')).put(val); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); },
    async delete(store,key){ return new Promise(async(res,rej)=>{ const r=(await tx(store,'readwrite')).delete(key); r.onsuccess=()=>res(); r.onerror=()=>rej(r.error); }); },
  };
})();

// SW
if('serviceWorker' in navigator){ window.addEventListener('load',()=>{ navigator.serviceWorker.register('./sw.js'); }); }

// Install prompt
window.addEventListener('beforeinstallprompt',(e)=>{ e.preventDefault(); state.deferredPrompt=e; });

// Navigation
const views=['home','lessons','quiz','mentor','schedule'];
function showView(v){ document.querySelectorAll('.view').forEach(el=>el.classList.remove('active')); document.getElementById(`view-${v}`).classList.add('active'); window.scrollTo({top:0,behavior:'smooth'}); }
const byId=(id)=>document.getElementById(id);
byId('cta-lessons')?.addEventListener('click',()=>showView('lessons'));
byId('cta-quiz')?.addEventListener('click',()=>showView('quiz'));
byId('cta-mentor')?.addEventListener('click',()=>showView('mentor'));
byId('cta-live')?.addEventListener('click',()=>showView('schedule'));

document.querySelectorAll('.back-home').forEach(b=>b.addEventListener('click',()=>showView('home')));

// Language
const langSelect=document.getElementById('lang-select');
if(langSelect){
  langSelect.value=state.lang;
  applyUIStrings();
  langSelect.addEventListener('change',()=>{
    state.lang=langSelect.value; localStorage.setItem('lr.lang',state.lang);
    applyUIStrings();
    renderLessons();
    renderQuiz();
  });
}

// Load content
async function loadContent(){
  try{
    const [lessons,quizzes]=await Promise.all([
      fetch('./content/lessons.json').then(r=>r.json()).catch(()=>[]),
      fetch('./content/quizzes.json').then(r=>r.json()).catch(()=>[]),
    ]);
    state.lessons=lessons; state.quizzes=quizzes; renderLessons(); renderQuiz();
  }catch(e){ console.error('Content load failed',e); }
}

// TTS
function speak(text,lang){
  if(!('speechSynthesis' in window)) return;
  const map = { en:'en-US', hi:'hi-IN', te:'te-IN', bn:'bn-IN', mr:'mr-IN', ta:'ta-IN' };
  const u=new SpeechSynthesisUtterance(text);
  u.lang = map[lang] || 'en-US';
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
// Lessons
function renderLessons(){
  const list=document.getElementById('lessons-list');
  if(!list) return;
  list.innerHTML='';
  const lang=state.lang;
  state.lessons.forEach(lsn=>{
    const title = (lsn.title?.[lang] || lsn.title?.en || '');
    const body = (lsn.body?.[lang] || lsn.body?.en || '');
    const card=document.createElement('article');
    card.className='card';
    card.innerHTML=`<h3>${title}</h3><p>${body}</p><div class="audio-controls"><button aria-label="Play audio">🔊 Play</button></div>`;
    card.querySelector('button').addEventListener('click',()=>speak(`${title}. ${body}`, lang));
    list.appendChild(card);
  });
}

// Quiz
let quizIndex=0;
function renderQuiz(){
  const c=document.getElementById('quiz-container');
  if(!c) return;
  const lang=state.lang;
  const q=state.quizzes[quizIndex]||state.quizzes[0];
  if(!q){ c.innerHTML='<p>No quiz available.</p>'; return; }
  const question=q.q?.[lang]||q.q?.en || '';
  const options=(q.o||[]).map(o=>o[lang]||o.en);
  c.innerHTML=`<h3>${question}</h3><div>${options.map((opt,i)=>`<button class="quiz-option" data-i="${i}">${opt}</button>`).join('')}</div><div class="audio-controls"><button id="q-tts">🔊 Listen</button></div><div style="margin-top:.5rem;display:flex;gap:.5rem;"><button id="prev-q">Prev</button><button id="next-q">Next</button></div>`;
  c.querySelector('#q-tts').addEventListener('click',()=>speak(question,lang));
  c.querySelectorAll('.quiz-option').forEach(b=>b.addEventListener('click',async()=>{
    const chosen=Number(b.dataset.i);
    const correct=chosen===q.a;
    b.classList.add(correct?'correct':'incorrect');
    if(!correct){
      b.classList.add('shake');
      setTimeout(()=>b.classList.remove('shake'), 450);
    }
    await idb.add('quizAttempts',{ts:Date.now(),qid:q.id,chosen,correct});
    if(!navigator.onLine){ await idb.add('outbox',{type:'quizAttempt',ts:Date.now(),payload:{qid:q.id,chosen,correct}}); }
  }));
  c.querySelector('#prev-q').onclick=()=>{ quizIndex=Math.max(0,quizIndex-1); renderQuiz(); };
  c.querySelector('#next-q').onclick=()=>{ quizIndex=Math.min(state.quizzes.length-1,quizIndex+1); renderQuiz(); };
}

// Mentor form
const mentorForm=document.getElementById('mentor-form');
mentorForm?.addEventListener('submit',async(e)=>{ e.preventDefault(); const msg={type:'mentorship',ts:Date.now(),name:document.getElementById('m-name').value,region:document.getElementById('m-region').value,question:document.getElementById('m-question').value}; await idb.add('outbox',msg); mentorForm.reset(); renderOutbox(); if(navigator.onLine) attemptSync(); });

async function attemptSync(){ const items=await idb.getAll('outbox'); if(!items.length||!navigator.onLine) return; for(const item of items){ try{ let endpoint=''; if(item.type==='mentorship') endpoint='/.netlify/functions/mentorship'; else if(item.type==='quizAttempt'||item.type==='attempt') endpoint='/.netlify/functions/attempts'; else endpoint='/.netlify/functions/mentorship'; const payload=item.payload?item.payload:item; const resp=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}); if(!resp.ok) throw new Error('sync '+resp.status); await idb.delete('outbox',item.id); }catch(e){ console.warn('Sync failed',e.message); break; } } renderOutbox(); }

document.getElementById('btn-sync')?.addEventListener('click',attemptSync);
window.addEventListener('online',attemptSync);

// Schedule
async function saveSchedule(){ const date=document.getElementById('live-date').value; const time=document.getElementById('live-time').value; const link=document.getElementById('live-link').value; await idb.put('schedule',{key:'next',date,time,link}); renderSchedule(); if('Notification' in window){ if(Notification.permission==='default') await Notification.requestPermission(); } }

document.getElementById('save-live')?.addEventListener('click',saveSchedule);

async function renderSchedule(){ const s=(await idb.getAll('schedule')).find(x=>x.key==='next'); const el=document.getElementById('live-summary'); if(!el) return; if(!s){ el.innerHTML='<p>No session set.</p>'; return; } el.innerHTML=`<p><strong>Next session:</strong> ${s.date||''} ${s.time||''}<br/><a href="${s.link||'#'}">Join link</a></p>`; }

setInterval(async()=>{ const s=(await idb.getAll('schedule')).find(x=>x.key==='next'); if(!s||!('Notification' in window)||Notification.permission!=='granted') return; const today=new Date(); const ds=new Date(`${s.date}T${s.time||'09:00'}:00`); if(today.toDateString()===ds.toDateString()){ new Notification('Live class today',{ body:`Starts at ${s.time}. Tap to open link.`}); }
},60*1000);

// Init
loadContent(); renderOutbox(); renderSchedule();
