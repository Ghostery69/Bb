// KASHHAM v7 — app.js
// Firebase Realtime DB (chargement paresseux) + Cloudinary + KashBot IA
// Tall Abdoul Souaibou · Anony'x Dev 🇧🇫

// ── FIREBASE — CHARGEMENT PARESSEUX (compatible partout) ──────
// Important: Firebase n'est JAMAIS chargé au démarrage de l'app.
// On injecte les scripts Firebase "compat" (classiques, non-module)
// uniquement au moment où une fonctionnalité réseau est utilisée
// (synchronisation). Cette approche par balise <script> classique
// est compatible avec tous les environnements, y compris les
// aperçus d'éditeurs de code qui ne supportent pas import() dynamique.
let _fbApp=null, _db=null, _fbLoading=null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error('Échec chargement: ' + src));
    document.head.appendChild(s);
  });
}

async function ensureFirebase() {
  if (_db) return _db;
  if (_fbLoading) return _fbLoading;
  _fbLoading = (async () => {
    if (!window.firebase) {
      await loadScript('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
      await loadScript('https://www.gstatic.com/firebasejs/10.12.0/firebase-database-compat.js');
    }
    const FB = { apiKey:'AIzaSyC-W_gAWPdGcDrNclZvH5Aa0YCHAuWTdMQ', authDomain:'kash-ham.firebaseapp.com',
      databaseURL:'https://kash-ham-default-rtdb.firebaseio.com', projectId:'kash-ham',
      storageBucket:'kash-ham.firebasestorage.app', messagingSenderId:'488935960441',
      appId:'1:488935960441:web:7e12f36ca51d53b527c9a8' };
    _fbApp = window.firebase.initializeApp(FB);
    _db = window.firebase.database();
    return _db;
  })();
  return _fbLoading;
}

// Wrappers compatibles avec l'API modulaire utilisée dans le reste du code
async function ref(dbArg, path) { await ensureFirebase(); return _db.ref(path); }
async function set(refArg, val) { const r=await refArg; return r.set(val); }
async function get(refArg)      { const r=await refArg; return r.get(); }
async function update(refArg, val) { const r=await refArg; return r.update(val); }
async function remove(refArg)   { const r=await refArg; return r.remove(); }
async function onValue(refArg, cb, errCb) {
  const r=await refArg;
  r.on('value', cb, errCb);
  return () => r.off('value', cb);
}
// db est un placeholder utilisé seulement comme 1er argument de ref(db, path)
const db = null;

const CL_CLOUD  = 'dixeuspmt';
const CL_PRESET = 'kashham_unsigned';
const CL_URL    = 'https://api.cloudinary.com/v1_1/' + CL_CLOUD + '/image/upload';

// ── PAYS ─────────────────────────────────────────────────────
const COUNTRIES = [
  {f:'🇧🇫',c:'+226',n:'Burkina Faso'},{f:'🇸🇳',c:'+221',n:'Sénégal'},{f:'🇨🇮',c:'+225',n:"Côte d'Ivoire"},
  {f:'🇲🇱',c:'+223',n:'Mali'},{f:'🇳🇪',c:'+227',n:'Niger'},{f:'🇬🇳',c:'+224',n:'Guinée'},
  {f:'🇬🇭',c:'+233',n:'Ghana'},{f:'🇳🇬',c:'+234',n:'Nigeria'},{f:'🇨🇲',c:'+237',n:'Cameroun'},
  {f:'🇧🇯',c:'+229',n:'Bénin'},{f:'🇹🇬',c:'+228',n:'Togo'},{f:'🇲🇦',c:'+212',n:'Maroc'},
  {f:'🇩🇿',c:'+213',n:'Algérie'},{f:'🇫🇷',c:'+33',n:'France'},{f:'🇧🇪',c:'+32',n:'Belgique'},
  {f:'🇺🇸',c:'+1',n:'États-Unis'},{f:'🇨🇭',c:'+41',n:'Suisse'},
];

const ACCENTS = {
  green:  {c:'#00e5a0',dim:'rgba(0,229,160,.15)',glow:'rgba(0,229,160,.40)',dark:'#00b87d',text:'#001a0f'},
  blue:   {c:'#5b8def',dim:'rgba(91,141,239,.15)',glow:'rgba(91,141,239,.40)',dark:'#3a6fd4',text:'#fff'},
  gold:   {c:'#f5c842',dim:'rgba(245,200,66,.15)',glow:'rgba(245,200,66,.40)',dark:'#c9a000',text:'#1a0f00'},
  purple: {c:'#9d7cfc',dim:'rgba(157,124,252,.15)',glow:'rgba(157,124,252,.40)',dark:'#7b56e0',text:'#fff'},
  orange: {c:'#ff8c42',dim:'rgba(255,140,66,.15)',glow:'rgba(255,140,66,.40)',dark:'#d96a1a',text:'#fff'},
};

const CATICONS = {
  'Salaire':'fa-briefcase','Commerce':'fa-cart-shopping','Freelance':'fa-laptop-code','Investissement':'fa-chart-line','Famille':'fa-people-roof',
  'Remboursement':'fa-rotate-left','Bourse':'fa-graduation-cap','Orange Money':'fa-mobile-screen','Moov Money':'fa-mobile-screen','Tontine':'fa-handshake',
  'Informel':'fa-person-digging','Nourriture':'fa-utensils','Transport':'fa-bus','Santé':'fa-briefcase-medical','Communication':'fa-tower-broadcast',
  'Éducation':'fa-book','Loisirs':'fa-gamepad','Logement':'fa-house','Vêtements':'fa-shirt','SONABEL':'fa-bolt',
  'ONEA':'fa-faucet','Cérémonie':'fa-champagne-glasses','Tontine versée':'fa-handshake','Carburant':'fa-gas-pump','Réparation':'fa-wrench',
  'Don religieux':'fa-mosque','Envoi Mobile Money':'fa-mobile-screen','Épargne':'fa-piggy-bank','Autre':'fa-box',
};

// ── STATE ─────────────────────────────────────────────────────
let uid_ = null, user = null;
let data = { transactions:[], goals:[], budgets:[], reminders:[], shops:[], products:[], ventes:[], tontines:[] };
let listeners = [], lastSync = null;
let currentShopId = null, currentTontineId = null;
let selCC = COUNTRIES[0];
let tempPin = '', confirmPin = '', loginPin = '';
let newPhone = '', newProfile = 'particulier';
let newDetail = {};
let tonMembers = [], shopColor = 'green', prodImgUrl = '', shopImgUrl = '';
let aiHistory = [], aiLoading = false, charts = {};
let histFilter = 'all', goalEmoji = '🎯';

// ── UTILS ─────────────────────────────────────────────────────
const el   = id => document.getElementById(id);
const setV = (id, v) => { const e = el(id); if (e) e.textContent = v; };
const setH = (id, v) => { const e = el(id); if (e) e.innerHTML   = v; };
const uid  = () => Date.now().toString(36) + Math.random().toString(36).slice(2,6);
const today= () => new Date().toISOString().split('T')[0];
const greet= () => { const h=new Date().getHours(); return h<12?'Bonjour':h<18?'Bon après-midi':'Bonsoir'; };
const fmtN = n => new Intl.NumberFormat('fr-BF').format(Math.round(n||0));
const fmt  = n => fmtN(n) + ' ' + (user?.currency||'FCFA');
const fmtD = d => { try { return new Date(d+'T00:00:00').toLocaleDateString('fr-BF',{day:'2-digit',month:'short',year:'numeric'}); } catch(e){ return d||'—'; } };
const moPfx= () => { const n=new Date(); return n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0'); };
const isComm=()=> user && (user.profile==='commercant'||user.profile==='entreprise');
const uRef = async p => ref(db, 'users/'+uid_+(p?'/'+p:''));
const destroyChart = k => { if(charts[k]){try{charts[k].destroy();}catch(e){} charts[k]=null;} };

// Data getters
const getTxns = ()     => data.transactions||[];
const getGoals= ()     => data.goals||[];
const getBudgets=()    => data.budgets||[];
const getReminders=()  => data.reminders||[];
const getShops=()      => data.shops||[];
const getProds=()      => data.products||[];
const getVentes=()     => data.ventes||[];
const getTontines=()   => data.tontines||[];

function getTotalBalance() {
  const t=getTxns();
  return t.filter(x=>x.type==='revenu').reduce((s,x)=>s+(x.amount||0),0)
       - t.filter(x=>x.type==='depense').reduce((s,x)=>s+(x.amount||0),0);
}

function getMonthlyStats() {
  const p=moPfx(), t=getTxns();
  return {
    income:  t.filter(x=>x.type==='revenu' &&x.date?.startsWith(p)).reduce((s,x)=>s+(x.amount||0),0),
    expense: t.filter(x=>x.type==='depense'&&x.date?.startsWith(p)).reduce((s,x)=>s+(x.amount||0),0),
  };
}

function getCatExpense(cat) {
  const p=moPfx();
  return getTxns().filter(t=>t.type==='depense'&&t.date?.startsWith(p)&&t.category===cat).reduce((s,t)=>s+(t.amount||0),0);
}

// ── LOADING ───────────────────────────────────────────────────
function setLoad(pct, txt) {
  const b=el('load-bar'), t=el('load-txt');
  if(b) b.style.width=pct+'%';
  if(t) t.textContent=txt;
}

// ── SYNC ──────────────────────────────────────────────────────
function showSync(msg, err) {
  const b=el('sync-badge'), d=el('sync-dot'), t=el('sync-txt');
  if(!b) return;
  if(d) d.className='sync-dot'+(err?' err':'');
  if(t) t.textContent=msg;
  b.classList.add('show');
  clearTimeout(window._syncT);
  window._syncT=setTimeout(()=>b.classList.remove('show'), 2500);
}

// ── TOAST ─────────────────────────────────────────────────────
function toast(msg, type='success', dur=3200) {
  const icons = {success:'fa-check',error:'fa-xmark',warning:'fa-triangle-exclamation',info:'fa-info'};
  const t = document.createElement('div');
  t.className='toast '+type;
  t.innerHTML='<div class="toast-ico"><i class="fas '+(icons[type]||'fa-info')+'"></i></div><div class="toast-msg">'+msg+'</div>';
  el('toasts').appendChild(t);
  requestAnimationFrame(()=>requestAnimationFrame(()=>t.classList.add('show')));
  // Vocal: pas de lecture systématique des toasts (trop bruyant), seules les actions clés parlent (voir KashVoice.txn, etc.)
  setTimeout(()=>{ t.classList.remove('show'); setTimeout(()=>t.parentNode?.removeChild(t),420); }, dur);
}

// ── MODALS ────────────────────────────────────────────────────
function openModal(id) {
  document.querySelectorAll('.modal-ov.open').forEach(o=>{ if(o.id!==id) o.classList.remove('open'); });
  const o=el(id); if(!o) return;
  o.classList.add('open'); document.body.classList.add('modal-open');
  if(window.KashVoice&&KashVoice.isOn()){
    const ti=o.querySelector('.mtitle'); if(ti) KashVoice.speak(ti.textContent.trim());
  }
}
function closeModal(id) {
  const o=el(id); if(o) o.classList.remove('open');
  if(!document.querySelector('.modal-ov.open')) document.body.classList.remove('modal-open');
}
document.addEventListener('click', e=>{ if(e.target.classList.contains('modal-ov')) e.target.classList.remove('open'); });

// ── COUNTRY PICKER ────────────────────────────────────────────
function buildCountries() {
  const list=el('country-list'); if(!list) return;
  list.innerHTML=COUNTRIES.map((c,i)=>
    '<div class="country-opt'+(i===0?' sel':'')+'" onclick="pickCountry('+i+')" style="display:flex;align-items:center;gap:9px;padding:11px 14px;cursor:pointer;font-size:13px;">'+
    '<span>'+c.f+'</span><span style="flex:1;">'+c.n+'</span><span style="color:var(--text3);font-size:11px;">'+c.c+'</span></div>'
  ).join('');
}
function filterCountries() {
  const q=(el('country-search')?.value||'').toLowerCase();
  document.querySelectorAll('.country-opt').forEach((o,i)=>{
    const c=COUNTRIES[i];
    o.style.display=(c.n.toLowerCase().includes(q)||c.c.includes(q))?'':'none';
  });
}
function pickCountry(i) {
  selCC=COUNTRIES[i];
  setV('sel-flag', selCC.f); setV('sel-code', selCC.c);
  document.querySelectorAll('.country-opt').forEach((o,j)=>o.classList.toggle('sel',j===i));
  el('country-dd').style.display='none';
}
function toggleCountryDD() {
  const dd=el('country-dd');
  dd.style.display=dd.style.display==='none'?'block':'none';
  if(dd.style.display==='block') el('country-search')?.focus();
}
document.addEventListener('click', e=>{
  if(!e.target.closest('#flag-btn')&&!e.target.closest('#country-dd')){
    const dd=el('country-dd'); if(dd) dd.style.display='none';
  }
});

// ── PIN ───────────────────────────────────────────────────────
function pinPress(ctx, num) {
  const M = {
    create:  {get:()=>tempPin,    set:v=>{tempPin=v;},    dots:'dots-create',  err:null},
    confirm: {get:()=>confirmPin, set:v=>{confirmPin=v;}, dots:'dots-confirm', err:'err-confirm'},
    login:   {get:()=>loginPin,   set:v=>{loginPin=v;},   dots:'dots-login',   err:'err-login'},
  };
  const m=M[ctx]; if(!m||m.get().length>=4) return;
  m.set(m.get()+String(num));
  updateDots(m.dots, m.get().length);
  if(m.get().length===4) setTimeout(()=>handlePin(ctx,m), 180);
}
function pinDelete(ctx) {
  const M = { create:{get:()=>tempPin,set:v=>{tempPin=v;},dots:'dots-create'}, confirm:{get:()=>confirmPin,set:v=>{confirmPin=v;},dots:'dots-confirm'}, login:{get:()=>loginPin,set:v=>{loginPin=v;},dots:'dots-login'} };
  const m=M[ctx]; if(!m||!m.get()) return;
  m.set(m.get().slice(0,-1)); updateDots(m.dots, m.get().length);
}
function updateDots(id, n) {
  document.querySelectorAll('#'+id+' .pin-dot').forEach((d,i)=>d.classList.toggle('filled',i<n));
}
function shakeDots(id) {
  const e=el(id); if(!e) return;
  let t=0,dir=1;
  const fn=()=>{ if(t++>8){e.style.transform='';return;} e.style.transform='translateX('+(dir*8)+'px)'; dir*=-1; setTimeout(fn,48); };
  fn();
}
async function hashPin(pin) {
  const buf=await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pin));
  return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
}

// ── AUTH STEPS ────────────────────────────────────────────────
function showStep(id) {
  document.querySelectorAll('.step').forEach(s=>s.classList.remove('active'));
  el(id)?.classList.add('active');
}

function stepPhone() {
  const raw=(el('phone-number')?.value||'').trim().replace(/\s/g,'');
  const full=selCC.c+raw;
  if(raw.length<6) { setV('err-phone','Numéro invalide.'); return; }
  setV('err-phone','');
  // Vérification 100% locale, instantanée, aucun appel réseau
  const existing=loadLocalUser(full);
  if(existing) {
    uid_=full; user=existing;
    loginPin=''; updateDots('dots-login',0); setV('err-login','');
    setV('login-greeting','Bon retour '+user.name+' 👋');
    showStep('step-login');
  } else {
    newPhone=full; selectProfile('particulier'); showStep('step-profile');
  }
}

// ── STOCKAGE LOCAL (offline-first) ───────────────────────────
function localKey(phone) { return 'kash_user_'+phone; }
function saveLocalUser(phone, userData) {
  try { localStorage.setItem(localKey(phone), JSON.stringify(userData)); } catch(e) {}
}
function loadLocalUser(phone) {
  try { const raw=localStorage.getItem(localKey(phone)); return raw?JSON.parse(raw):null; } catch(e) { return null; }
}
function localDataKey(phone) { return 'kash_data_'+phone; }
function saveLocalData(phone) {
  try { localStorage.setItem(localDataKey(phone), JSON.stringify(data)); } catch(e) {}
}
function loadLocalData(phone) {
  try { const raw=localStorage.getItem(localDataKey(phone)); return raw?JSON.parse(raw):null; } catch(e) { return null; }
}

function selectProfile(p) {
  newProfile=p;
  document.querySelectorAll('[data-profile]').forEach(o=>o.classList.toggle('sel',o.dataset.profile===p));
}
function stepProfile() {
  if(!newProfile){setV('err-profile','Sélectionnez un profil.');return;}
  setV('err-profile','');
  buildDetailForm(); showStep('step-detail');
}

function buildDetailForm() {
  // INSCRIPTION : seulement les questions ESSENTIELLES (2-3 max)
  // Le reste sera demandé progressivement via KashBot après connexion
  const titles={
    particulier:'Une dernière chose…',
    commercant:'Votre activité en bref',
    entreprise:'Votre entreprise en bref',
    famille:'Votre famille en bref',
    etudiant:'Votre situation en bref',
  };
  const subs={
    particulier:'2 infos pour que KashBot démarre avec vos données réelles.',
    commercant:'2 infos essentielles, KashBot vous posera d\'autres questions plus tard.',
    entreprise:'2 infos essentielles pour commencer.',
    famille:'2 infos pour adapter Kashham à votre foyer.',
    etudiant:'2 infos pour commencer — le reste en cours d\'utilisation.',
  };
  setV('detail-title',titles[newProfile]||'Dernières infos');
  setV('detail-sub',subs[newProfile]||'KashBot affinera votre profil progressivement.');
  // Seulement 2-3 questions prioritaires par profil
  const FM = {
    particulier:[
      {id:'d-rev',l:'Votre revenu mensuel approximatif (FCFA)',t:'number',ph:'150000'},
      {id:'d-vil',l:'Votre ville',t:'text',ph:'Bobo-Dioulasso'},
    ],
    famille:[
      {id:'d-mem',l:'Nombre de personnes dans le foyer',t:'number',ph:'5',mn:2},
      {id:'d-rev',l:'Revenus mensuels du foyer (FCFA)',t:'number',ph:'300000'},
    ],
    commercant:[
      {id:'d-typ',l:'Que vendez-vous ? (en quelques mots)',t:'text',ph:'Épicerie, téléphones, tissus…'},
      {id:'d-ca',l:'CA mensuel approximatif (FCFA)',t:'number',ph:'500000'},
    ],
    entreprise:[
      {id:'d-secteur',l:'Secteur d\'activité',t:'select',opts:['BTP / Construction','Restauration','Transport / Logistique','Tech / Services','Agro-industrie / Élevage','Commerce de gros','Autre']},
      {id:'d-ca',l:'CA mensuel approximatif (FCFA)',t:'number',ph:'2000000'},
    ],
    etudiant:[
      {id:'d-bou',l:'Votre bourse mensuelle (FCFA, 0 si pas de bourse)',t:'number',ph:'30000'},
      {id:'d-vil',l:'Votre ville d\'études',t:'text',ph:'Ouagadougou'},
    ],
  };
  var list=FM[newProfile]||FM.particulier;
  var h='';
  list.forEach(function(f){
    h+='<div class="fg"><label class="flbl" for="'+f.id+'">'+f.l+'</label>';
    if(f.t==='select'){
      h+='<select class="fs" id="'+f.id+'">';
      f.opts.forEach(function(o){h+='<option>'+o+'</option>';});
      h+='</select>';
    } else {
      h+='<input class="fi" id="'+f.id+'" type="'+f.t+'" placeholder="'+(f.ph||'')+'"';
      if(f.mn!==undefined) h+=' min="'+f.mn+'"';
      if(f.mx!==undefined) h+=' max="'+f.mx+'"';
      h+=' inputmode="'+(f.t==='number'?'decimal':'text')+'">';
    }
    h+='</div>';
  });
  el('detail-fields').innerHTML=h;
}

function stepDetail(skip) {
  if(!skip) {
    document.querySelectorAll('#detail-fields input,#detail-fields select').forEach(inp=>{
      if(inp.value) newDetail[inp.id.replace('d-','')]=inp.value;
    });
  }
  // Aller au prénom d'abord
  showStep('step-name');
}

function stepName() {
  const v=el('auth-name')?.value.trim();
  if(!v){setV('err-name','Prénom requis.');return;}
  setV('err-name',''); window._newName=v; tempPin=''; updateDots('dots-create',0); showStep('step-pin-create');
}

async function handlePin(ctx, m) {
  if(ctx==='create') {
    confirmPin=''; updateDots('dots-confirm',0);
    showStep('step-pin-confirm');
  } else if(ctx==='confirm') {
    if(confirmPin!==tempPin){
      setV('err-confirm','Les PIN ne correspondent pas.');
      confirmPin=''; updateDots('dots-confirm',0); shakeDots('dots-confirm'); return;
    }
    await finishSignup();
  } else if(ctx==='login') {
    const hash=await hashPin(loginPin);
    if(hash!==user.pin){
      setV('err-login','Code PIN incorrect.');
      loginPin=''; updateDots('dots-login',0); shakeDots('dots-login'); return;
    }
    await launchApp();
  }
}

// ── CRÉATION DE COMPTE — 100% LOCALE, INSTANTANÉE ─────────────
async function finishSignup() {
  const ph=await hashPin(tempPin);
  const userData={
    name:window._newName||'Utilisateur', profile:newProfile, phone:newPhone,
    pin:ph, currency:'FCFA', theme:'dark', accent:'green', avatar:'',
    profileDetail:newDetail, createdAt:Date.now(),
    synced:false, lastSyncAt:null,
  };
  uid_=newPhone; user=userData;
  data={transactions:[],goals:[],budgets:[],reminders:[],shops:[],products:[],ventes:[],tontines:[]};
  saveLocalUser(uid_, user);
  saveLocalData(uid_);
  await launchApp();
}

function doReset() {
  setV('conf-txt','Réinitialiser et supprimer toutes les données locales ?');
  el('conf-btn').onclick=()=>{
    if(uid_) { try{ localStorage.removeItem(localKey(uid_)); localStorage.removeItem(localDataKey(uid_)); }catch(e){} }
    closeModal('modal-confirm'); location.reload();
  };
  openModal('modal-confirm');
}

function doLogout() {
  listeners.forEach(u=>{ try{u();}catch(e){} }); listeners=[];
  loginPin=''; updateDots('dots-login',0); setV('err-login','');
  if(user) setV('login-greeting','Bon retour '+user.name+' 👋');
  localStorage.removeItem('kash_uid');
  el('app').style.display='none'; el('auth').style.display='flex';
  showStep('step-login');
}

// ── DB WRITES (LOCAL-FIRST, OPTIMISTIC) ───────────────────────
async function dbPush(col, dat) {
  const id=uid(), rec={...dat,id};
  if(!data[col]) data[col]=[];
  data[col].push(rec);
  saveLocalData(uid_);
  trackPendingChange();
  // Moteur d'analyse comportementale : observe chaque nouvelle donnée
  checkSurveyTriggers(col, rec);
  // Si déjà synchronisé au moins une fois, pousser en arrière-plan vers Firebase
  if(user.synced) {
    showSync('Sauvegarde…');
    try {
      await set(ref(db,'users/'+uid_+'/'+col+'/'+id), rec);
      showSync('Synchronisé ✓');
    } catch(e) {
      showSync('Sauvegardé localement',true);
    }
  }
  return id;
}

async function dbUpdate(col, id, dat) {
  const idx=(data[col]||[]).findIndex(x=>x.id===id);
  if(idx>=0) data[col][idx]={...data[col][idx],...dat};
  saveLocalData(uid_);
  trackPendingChange();
  if(user.synced) {
    showSync('Sauvegarde…');
    try {
      await update(ref(db,'users/'+uid_+'/'+col+'/'+id), dat);
      showSync('Synchronisé ✓');
    } catch(e) {
      showSync('Sauvegardé localement',true);
    }
  }
}

async function dbRemove(col, id) {
  data[col]=(data[col]||[]).filter(x=>x.id!==id);
  saveLocalData(uid_);
  trackPendingChange();
  if(user.synced) {
    showSync('Suppression…');
    try {
      await remove(ref(db,'users/'+uid_+'/'+col+'/'+id));
      showSync('Synchronisé ✓');
    } catch(e) {
      showSync('Sauvegardé localement',true);
    }
  }
}

// ── SYSTÈME DE SYNCHRONISATION (local-first) ──────────────────
const SYNC_SUGGEST_THRESHOLD = 5;   // bannière après 5 changements
const SYNC_FORCE_THRESHOLD   = 15;  // blocage après 15 changements
const SYNC_FORCE_HOURS       = 48;  // ou après 48h sans sync

function pendingKey(phone) { return 'kash_pending_'+phone; }
function getPendingCount() {
  try { return parseInt(localStorage.getItem(pendingKey(uid_))||'0'); } catch(e) { return 0; }
}
function setPendingCount(n) {
  try { localStorage.setItem(pendingKey(uid_), String(n)); } catch(e) {}
}
function trackPendingChange() {
  if(!uid_) return;
  const n=getPendingCount()+1;
  setPendingCount(n);
  checkSyncSuggestion();
}
function resetPendingCount() { setPendingCount(0); }

function checkSyncSuggestion() {
  if(!user || user.synced===undefined) return;
  const pending=getPendingCount();
  const hoursSinceCreate=(Date.now()-(user.createdAt||Date.now()))/3600000;

  if(!user.synced && (pending>=SYNC_FORCE_THRESHOLD || hoursSinceCreate>=SYNC_FORCE_HOURS)) {
    showForceSyncModal();
    return;
  }
  if(pending>0 && pending%SYNC_SUGGEST_THRESHOLD===0) {
    showSyncBanner(pending);
  }
  updatePendingDisplay();
}

function showSyncBanner(pending) {
  const b=el('sync-banner'); if(!b||user.synced===false&&pending<SYNC_FORCE_THRESHOLD===false) {}
  if(b) {
    setV('sync-banner-txt', pending+' changement(s) en attente. Synchronisez pour ne pas les perdre.');
    b.style.display='flex';
  }
}
function dismissSyncBanner() { const b=el('sync-banner'); if(b) b.style.display='none'; }

function showForceSyncModal() {
  // Pré-remplir avec le numéro existant si déjà connu
  if(uid_) {
    const code=COUNTRIES.find(c=>uid_.startsWith(c.c));
    if(code) {
      setV('fs-sel-flag',code.f); setV('fs-sel-code',code.c);
      const e=el('fs-phone'); if(e) e.value=uid_.replace(code.c,'');
    }
  }
  openModal('modal-force-sync');
}

function updatePendingDisplay() {
  const pending=getPendingCount();
  setV('stg-pending-count', pending+' changement'+(pending>1?'s':''));
  setV('stg-sync-status', user?.synced ? '☁️ Synchronisé' : '📴 Jamais synchronisé');
  setV('stg-last-sync', user?.lastSyncAt ? new Date(user.lastSyncAt).toLocaleString('fr-BF') : '—');
}

// Première synchronisation (depuis la bannière, sans re-saisir le téléphone)
async function doFirstSync() {
  dismissSyncBanner();
  await performSync();
}

// Synchronisation forcée (modal bloquant, demande le numéro pour confirmer identité)
let fsCountry = COUNTRIES[0];
function toggleFsCountryDD() {
  const dd=el('fs-country-dd');
  dd.style.display=dd.style.display==='none'?'block':'none';
}
function filterFsCountries() {
  const q=(el('fs-country-search')?.value||'').toLowerCase();
  document.querySelectorAll('#fs-country-list .country-opt').forEach((o,i)=>{
    const c=COUNTRIES[i];
    o.style.display=(c.n.toLowerCase().includes(q)||c.c.includes(q))?'':'none';
  });
}
function buildFsCountries() {
  const list=el('fs-country-list'); if(!list) return;
  list.innerHTML=COUNTRIES.map((c,i)=>
    '<div class="country-opt" onclick="pickFsCountry('+i+')" style="display:flex;align-items:center;gap:9px;padding:11px 14px;cursor:pointer;font-size:13px;">'+
    '<span>'+c.f+'</span><span style="flex:1;">'+c.n+'</span><span style="color:var(--text3);font-size:11px;">'+c.c+'</span></div>'
  ).join('');
}
function pickFsCountry(i) {
  fsCountry=COUNTRIES[i];
  setV('fs-sel-flag',fsCountry.f); setV('fs-sel-code',fsCountry.c);
  el('fs-country-dd').style.display='none';
}
async function doForcedSync() {
  const raw=(el('fs-phone')?.value||'').trim().replace(/\s/g,'');
  if(raw.length<6 && !uid_) { setV('force-sync-err','Numéro invalide.'); return; }
  setV('force-sync-err','');
  await performSync();
  closeModal('modal-force-sync');
}

// Synchronisation manuelle depuis les paramètres
async function doManualSync() { await performSync(); }

async function performSync() {
  if(!uid_ || !user) { toast('Erreur: utilisateur non identifié.','error'); return; }
  showSync('Synchronisation…');
  try {
    // 1. Pousser le profil (toujours, la 1ère fois ou pour mise à jour)
    await set(ref(db,'users/'+uid_+'/profile'), user);
    // 2. Pousser toutes les collections locales
    const cols=['transactions','goals','budgets','reminders','shops','products','ventes','tontines'];
    for(const col of cols) {
      const items=data[col]||[];
      for(const item of items) {
        await set(ref(db,'users/'+uid_+'/'+col+'/'+item.id), item);
      }
    }
    // 3. Pousser l'historique de chat
    if(aiHistory.length) {
      for(let i=0;i<aiHistory.length;i++) {
        const msg=aiHistory[i];
        await set(ref(db,'users/'+uid_+'/chatHistory/'+i), {role:msg.role,content:msg.content,createdAt:Date.now()});
      }
    }
    // 4. Marquer comme synchronisé
    user.synced=true; user.lastSyncAt=Date.now();
    saveLocalUser(uid_, user);
    resetPendingCount();
    lastSync=new Date();
    showSync('Synchronisé ✓');
    toast('Données synchronisées avec succès ☁️','success');
    updatePendingDisplay();
    // 5. Maintenant qu'on est synchronisé, attacher les listeners temps réel
    attachListeners();
  } catch(e) {
    showSync('Erreur de sync',true);
    toast('Erreur de synchronisation. Réessayez plus tard.','error');
  }
}

// ── FIREBASE LISTENERS ────────────────────────────────────────
async function attachListeners() {
  if(!user.synced) return; // Pas de listeners tant que pas synchronisé une 1ère fois
  const cols=['transactions','goals','budgets','reminders','shops','products','ventes','tontines'];
  for (const col of cols) {
    const unsub = await onValue(ref(db,'users/'+uid_+'/'+col), snap=>{
      const d=snap.val();
      data[col]=d?Object.entries(d).map(([k,v])=>({...v,id:k})):[];
      saveLocalData(uid_);
      refreshPage(col);
    }, ()=>showSync('Erreur de synchronisation',true));
    listeners.push(unsub);
  }
}

function refreshPage(col) {
  const pg=document.querySelector('.page.active'); if(!pg) return;
  const id=pg.id.replace('page-','');
  const map={transactions:['dashboard','history','bilan','planning'],goals:['goals','dashboard'],budgets:['planning'],reminders:['planning'],shops:['boutiques','dashboard'],products:['boutiques'],ventes:['boutiques','dashboard'],tontines:['tontines','dashboard']};
  if(!map[col]?.includes(id)) return;
  const R={dashboard:renderDash,history:renderHistory,bilan:renderBilan,planning:renderPlanning,goals:renderGoals,boutiques:renderShops,tontines:renderTontines};
  if(R[id]) R[id]();
}

// ── CLOUDINARY ────────────────────────────────────────────────
async function cloudUpload(file, onPct) {
  const fd=new FormData();
  fd.append('file',file); fd.append('upload_preset',CL_PRESET); fd.append('folder','kashham');
  return new Promise((res,rej)=>{
    const xhr=new XMLHttpRequest();
    xhr.open('POST',CL_URL,true);
    xhr.upload.onprogress=e=>{if(e.lengthComputable&&onPct)onPct(Math.round(e.loaded/e.total*100));};
    xhr.onload=()=>{if(xhr.status===200)res(JSON.parse(xhr.responseText).secure_url);else rej(new Error('Upload error '+xhr.status));};
    xhr.onerror=()=>rej(new Error('Network error'));
    xhr.send(fd);
  });
}

async function uploadAvatar(input) {
  const file=input.files[0]; if(!file) return;
  toast('Upload avatar…','info');
  try {
    const url=await cloudUpload(file);
    user.avatar=url; await update(uRef('profile'),{avatar:url});
    const av=el('stg-av'); if(av) av.innerHTML='<img src="'+url+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">';
    updateAvatars(); toast('Avatar mis à jour ✅','success');
  } catch(e){toast('Erreur upload: '+e.message,'error');}
}

async function uploadShopImg(input) {
  const file=input.files[0]; if(!file) return;
  const wrap=el('shop-uprog-wrap'), fill=el('shop-uprog-fill'), txt=el('shop-uprog-txt');
  if(wrap) wrap.style.display='block';
  el('shop-img-prev').innerHTML='<i class="fas fa-spinner fa-spin"></i><span>Upload…</span>';
  try {
    shopImgUrl=await cloudUpload(file, pct=>{if(fill)fill.style.width=pct+'%';if(txt)txt.textContent=pct+'%';});
    el('shop-img-prev').innerHTML='<img src="'+shopImgUrl+'" style="max-height:60px;border-radius:8px;"><span>Logo uploadé ✓</span>';
    toast('Logo uploadé ✅','success');
  } catch(e){toast('Erreur: '+e.message,'error'); el('shop-img-prev').innerHTML='<i class="fas fa-store"></i><span>Toucher pour ajouter un logo</span>';}
  if(wrap) wrap.style.display='none';
}

async function uploadProdImg(input) {
  const file=input.files[0]; if(!file) return;
  const wrap=el('prod-uprog-wrap'), fill=el('prod-uprog-fill'), txt=el('prod-uprog-txt');
  if(wrap) wrap.style.display='block';
  el('prod-img-prev').innerHTML='<i class="fas fa-spinner fa-spin"></i><span>Upload…</span>';
  try {
    prodImgUrl=await cloudUpload(file, pct=>{if(fill)fill.style.width=pct+'%';if(txt)txt.textContent=pct+'%';});
    el('prod-img-prev').innerHTML='<img src="'+prodImgUrl+'" style="max-height:60px;border-radius:8px;"><span>Image uploadée ✓</span>';
    toast('Image uploadée ✅','success');
  } catch(e){toast('Erreur: '+e.message,'error'); el('prod-img-prev').innerHTML='<i class="fas fa-image"></i><span>Toucher pour ajouter une image</span>';}
  if(wrap) wrap.style.display='none';
}

// ── NOTIFICATIONS ─────────────────────────────────────────────
async function initNotifs() {
  if(!('Notification' in window)) return;
  if(Notification.permission==='default') try{await Notification.requestPermission();}catch(e){}
}

function sendNotif(title, body) {
  if(!('Notification' in window)||Notification.permission!=='granted') return;
  try { new Notification(title,{body,icon:'https://i.postimg.cc/NFcxZM9K/20260412-033957.png',tag:'kash-'+Date.now()}); } catch(e){}
}

function checkNotifs() {
  if(!user) return;
  getBudgets().forEach(b=>{
    const sp=getCatExpense(b.category);
    if(sp>b.limit) sendNotif('Budget dépassé — '+b.category,'Dépensé: '+fmt(sp)+' / Budget: '+fmt(b.limit));
  });
  const td=new Date().getDate();
  getReminders().forEach(r=>{
    const d=r.day-td;
    if(d>=0&&d<=1) sendNotif('Rappel: '+r.label,(d===0?'Aujourd\'hui':'Demain')+' — '+fmt(r.amount));
  });
  getGoals().filter(g=>g.current>=g.target&&!g.notified).forEach(g=>{
    sendNotif('Objectif atteint 🎉','"'+g.name+'" — '+fmt(g.target));
  });
  const bal=getTotalBalance();
  if(bal<0) sendNotif('⚠️ Solde négatif','Solde: '+fmt(bal));
  checkProfileInsights();
}

// ═══════════════════════════════════════════════════════════════
//  MOTEUR DE SONDAGE COMPORTEMENTAL
//  Observe les actions réelles de l'utilisateur et pose des
//  questions ciblées pour enrichir le profil utilisé par KashBot.
//  Ce n'est pas un formulaire figé : les données s'accumulent
//  avec l'usage réel de l'app.
// ═══════════════════════════════════════════════════════════════

// État des sondages déjà posés/répondus, persistant par utilisateur
function surveyStateKey() { return 'kash_survey_'+uid_; }
function getSurveyState() {
  try { return JSON.parse(localStorage.getItem(surveyStateKey())||'{}'); } catch(e) { return {}; }
}
function saveSurveyState(state) {
  try { localStorage.setItem(surveyStateKey(), JSON.stringify(state)); } catch(e) {}
}
function markSurveyAsked(ruleId) {
  const st=getSurveyState(); st[ruleId]={asked:true,askedAt:Date.now()}; saveSurveyState(st);
}
function markSurveyAnswered(ruleId, answer) {
  const st=getSurveyState(); st[ruleId]={asked:true,answered:true,answer,answeredAt:Date.now()}; saveSurveyState(st);
}
function surveyAlready(ruleId) {
  const st=getSurveyState(); return !!(st[ruleId]&&st[ruleId].asked);
}

// File d'attente : un seul sondage affiché à la fois pour ne pas saturer l'utilisateur
let surveyQueue=[];
let surveyShowing=false;

function queueSurvey(rule) {
  if(surveyAlready(rule.id)) return;
  if(surveyQueue.find(r=>r.id===rule.id)) return;
  surveyQueue.push(rule);
  processSurveyQueue();
}

function processSurveyQueue() {
  if(surveyShowing || !surveyQueue.length) return;
  const rule=surveyQueue.shift();
  surveyShowing=true;
  markSurveyAsked(rule.id);
  if(rule.format==='popup') showSurveyPopup(rule);
  else showSurveyChat(rule);
}

// ── FORMAT 1: Popup à réponse rapide (boutons) ────────────────
function showSurveyPopup(rule) {
  const overlay=document.createElement('div');
  overlay.className='modal-ov open';
  overlay.id='survey-popup-'+rule.id;
  const optsHtml=rule.options.map((o,i)=>
    '<button class="btn btn-g btn-block mb8" style="text-align:left;justify-content:flex-start;" onclick="answerSurveyPopup(\''+rule.id+'\','+i+')">'+o.label+'</button>'
  ).join('');
  overlay.innerHTML=
    '<div class="modal" style="max-width:420px;">'+
      '<div class="mhead"><span class="mtitle"><i class="fas fa-comment-dots" style="color:var(--accent);margin-right:8px;"></i>KashBot</span>'+
        '<button class="mclose" onclick="dismissSurveyPopup(\''+rule.id+'\')">×</button></div>'+
      '<p class="conf-txt">'+rule.question+'</p>'+
      '<div style="margin-top:14px;">'+optsHtml+'</div>'+
      '<button class="auth-skip" style="width:100%;margin-top:4px;" onclick="dismissSurveyPopup(\''+rule.id+'\')">Plus tard</button>'+
    '</div>';
  document.body.appendChild(overlay);
  document.body.classList.add('modal-open');
}
function answerSurveyPopup(ruleId, optIndex) {
  const rule=ALL_SURVEY_RULES.find(r=>r.id===ruleId);
  if(rule) {
    const opt=rule.options[optIndex];
    markSurveyAnswered(ruleId, opt.value);
    applySurveyAnswer(rule, opt.value);
    toast('Merci, c\'est noté ✅','success');
  }
  closeSurveyPopup(ruleId);
}
function dismissSurveyPopup(ruleId) { closeSurveyPopup(ruleId); }
function closeSurveyPopup(ruleId) {
  const o=el('survey-popup-'+ruleId); if(o) o.remove();
  document.body.classList.remove('modal-open');
  surveyShowing=false;
  setTimeout(processSurveyQueue, 600);
}

// ── FORMAT 2: Question dans le chat KashBot ───────────────────
function showSurveyChat(rule) {
  // Si on n'est pas sur la page assistant, on notifie discrètement plutôt que d'interrompre
  const onAssistant=document.querySelector('.page.active')?.id==='page-assistant';
  if(!onAssistant) {
    sendNotif('💬 KashBot a une question', rule.question);
    // La question sera posée au prochain passage sur la page Assistant
    pendingChatSurvey=rule;
    surveyShowing=false;
    return;
  }
  injectChatSurvey(rule);
}
let pendingChatSurvey=null;
function injectChatSurvey(rule) {
  const optsHtml=rule.options.map((o,i)=>
    '<div class="ai-sugg" onclick="answerSurveyChat(\''+rule.id+'\','+i+')" style="margin-bottom:6px;">'+o.label+'</div>'
  ).join('');
  addAiMsg('bot', rule.question+'<div style="margin-top:10px;display:flex;flex-direction:column;gap:6px;">'+optsHtml+'</div>');
  surveyShowing=true;
}
function answerSurveyChat(ruleId, optIndex) {
  const rule=ALL_SURVEY_RULES.find(r=>r.id===ruleId);
  if(!rule) return;
  const opt=rule.options[optIndex];
  markSurveyAnswered(ruleId, opt.value);
  applySurveyAnswer(rule, opt.value);
  addAiMsg('user', opt.label);
  addAiMsg('bot', rule.thanksMsg||'Merci, je vais en tenir compte dans mes conseils 👍');
  surveyShowing=false;
  setTimeout(processSurveyQueue, 600);
}

// ── APPLICATION DE LA RÉPONSE: enrichit le profil réellement ──
function applySurveyAnswer(rule, value) {
  if(!user.profileDetail) user.profileDetail={};
  user.profileDetail[rule.field]=value;
  saveLocalUser(uid_, user);
  if(user.synced) { try{ update(uRef('profile'),{profileDetail:user.profileDetail}); }catch(e){} }
}

// Affiche un sondage en attente si on arrive sur la page Assistant
function checkPendingChatSurvey() {
  if(pendingChatSurvey && !surveyShowing) {
    const rule=pendingChatSurvey; pendingChatSurvey=null;
    injectChatSurvey(rule);
  }
}

// ── RÈGLES DÉCLENCHÉES PAR ACTION PRÉCISE ──────────────────────
// Chaque règle observe une collection ('col') et un enregistrement ('rec')
// fraîchement ajouté, et décide si elle doit se déclencher.
const ACTION_RULES = [
  // COMMERÇANT — 1ère vente jamais enregistrée
  {
    id:'com-premiere-vente', col:'ventes', profiles:['commercant','entreprise'],
    when:(rec)=> getVentes().length===1,
    format:'popup', field:'produit_phare',
    question:'Félicitations pour votre première vente enregistrée ! Quel est le produit que vous vendez le plus dans votre boutique ?',
    options:(rec)=>{
      const prods=getProds().slice(0,4).map(p=>({label:p.name,value:p.name}));
      prods.push({label:'Autre / je préciserai plus tard',value:'non précisé'});
      return prods.length>1?prods:[{label:'Oui, je le préciserai',value:'à définir'},{label:'Pas encore défini',value:'non défini'}];
    },
    thanksMsg:'Parfait, je vais suivre vos ventes de ce produit en priorité.',
  },
  // COMMERÇANT — stock à 0 détecté sur un produit (rupture)
  {
    id:'com-rupture-stock', col:'products', profiles:['commercant','entreprise'],
    when:(rec)=> rec.stock<=0,
    format:'popup', field:'fournisseur_type',
    question:'Un produit est en rupture de stock. Comment réapprovisionnez-vous généralement votre boutique ?',
    options:()=>[
      {label:'Marché local',value:'Marché local'},
      {label:'Import (Ghana, Togo…)',value:'Import (Ghana, Togo…)'},
      {label:'Grossiste national',value:'Grossiste national'},
      {label:'Production propre',value:'Production propre'},
    ],
    thanksMsg:'Merci, je pourrai mieux anticiper vos besoins de réapprovisionnement.',
  },
  // COMMERÇANT — 5 ventes enregistrées, comprendre le rythme
  {
    id:'com-rythme-ventes', col:'ventes', profiles:['commercant','entreprise'],
    when:(rec)=> getVentes().length===5,
    format:'chat', field:'rythme_ventes',
    question:'Je vois que vous enregistrez vos ventes régulièrement, c\'est excellent 👍 Vos ventes sont-elles plutôt stables toute l\'année, ou avez-vous des périodes plus fortes (saisons, fêtes) ?',
    options:()=>[
      {label:'Stables toute l\'année',value:'stable'},
      {label:'Forte saisonnalité (fêtes, récoltes…)',value:'saisonnier'},
      {label:'Ça varie selon les jours de la semaine',value:'hebdomadaire'},
    ],
    thanksMsg:'Bien noté ! Cela m\'aidera à vous donner de meilleures projections.',
  },
  // COMMERÇANT — première boutique créée, comprendre l'ambition
  {
    id:'com-premiere-boutique', col:'shops', profiles:['commercant','entreprise'],
    when:(rec)=> getShops().length===1,
    format:'chat', field:'ambition_expansion',
    question:'Bienvenue dans la gestion de boutique avec Kashham ! Avez-vous le projet d\'ouvrir d\'autres points de vente prochainement ?',
    options:()=>[
      {label:'Oui, c\'est prévu bientôt',value:'expansion_prevue'},
      {label:'Peut-être, à voir selon les résultats',value:'expansion_possible'},
      {label:'Non, je me concentre sur celle-ci',value:'pas_expansion'},
    ],
    thanksMsg:'Compris, j\'adapterai mes conseils en fonction de cet objectif.',
  },
  // FAMILLE — première dépense scolarité catégorisée
  {
    id:'fam-premiere-scolarite', col:'transactions', profiles:['famille'],
    when:(rec)=> rec.category==='Éducation' && getTxns().filter(t=>t.category==='Éducation').length===1,
    format:'popup', field:'nb_enfants_scolarises',
    question:'Vous venez d\'enregistrer une dépense d\'éducation. Combien de vos enfants sont actuellement scolarisés ?',
    options:()=>[
      {label:'1 enfant',value:'1'},{label:'2 enfants',value:'2'},
      {label:'3 enfants ou plus',value:'3+'},{label:'Aucun pour le moment',value:'0'},
    ],
    thanksMsg:'Merci, je pourrai mieux estimer votre budget scolarité.',
  },
  // ÉTUDIANT — première dépense logement
  {
    id:'etu-premier-loyer', col:'transactions', profiles:['etudiant'],
    when:(rec)=> rec.category==='Logement' && getTxns().filter(t=>t.category==='Logement').length===1,
    format:'popup', field:'type_logement',
    question:'Première dépense logement enregistrée. Vivez-vous seul(e) ou en colocation ?',
    options:()=>[
      {label:'Seul(e)',value:'seul'},{label:'En colocation',value:'colocation'},
      {label:'Chez la famille',value:'famille'},{label:'Cité universitaire',value:'cite_u'},
    ],
    thanksMsg:'Merci, ça m\'aide à comprendre votre situation.',
  },
];

// ── RÈGLES DÉCLENCHÉES PAR RYTHME (compteurs globaux) ──────────
const RHYTHM_RULES = [
  {
    id:'rythme-10-transactions', profiles:['*'],
    every:10, counterCol:'transactions',
    format:'chat', field:'satisfaction_usage',
    question:'Vous avez enregistré 10 transactions avec Kashham, bravo pour cette régularité ! Comment trouvez-vous l\'application jusqu\'ici ?',
    options:()=>[
      {label:'Très utile, je continue comme ça',value:'tres_satisfait'},
      {label:'Bien, mais j\'aimerais plus de conseils',value:'veut_conseils'},
      {label:'Je galère un peu à m\'organiser',value:'difficulte'},
    ],
    thanksMsg:'Merci pour ce retour, je vais m\'adapter !',
  },
  {
    id:'rythme-3-jours-budget', profiles:['*'],
    every:0, special:'budgets_vides_3j',
    format:'popup', field:'interet_budgets',
    question:'Je remarque que vous n\'avez pas encore défini de budget. Voulez-vous que je vous aide à en créer un selon vos habitudes de dépenses ?',
    options:()=>[
      {label:'Oui, aide-moi à en créer un',value:'oui_aide'},
      {label:'Pas pour le moment',value:'non_merci'},
    ],
    thanksMsg:'Très bien, dites-moi quand vous serez prêt.',
  },
];

const ALL_SURVEY_RULES=[...ACTION_RULES, ...RHYTHM_RULES];

// ── DÉCLENCHEUR PRINCIPAL — appelé à chaque dbPush ────────────
function checkSurveyTriggers(col, rec) {
  if(!user) return;
  const profile=user.profile;

  // Règles déclenchées par action précise
  ACTION_RULES.forEach(rule=>{
    if(rule.col!==col) return;
    if(!rule.profiles.includes(profile)) return;
    if(surveyAlready(rule.id)) return;
    let triggered=false;
    try { triggered=rule.when(rec); } catch(e) { triggered=false; }
    if(!triggered) return;
    const options=typeof rule.options==='function'?rule.options(rec):rule.options;
    queueSurvey({...rule, options});
  });

  // Règles de rythme basées sur compteur
  RHYTHM_RULES.forEach(rule=>{
    if(!rule.profiles.includes('*') && !rule.profiles.includes(profile)) return;
    if(surveyAlready(rule.id)) return;
    if(rule.every>0 && rule.counterCol) {
      const count=(data[rule.counterCol]||[]).length;
      if(count!==rule.every) return;
    } else if(rule.special==='budgets_vides_3j') {
      const hoursSinceCreate=(Date.now()-(user.createdAt||Date.now()))/3600000;
      if(getBudgets().length>0 || hoursSinceCreate<72 || getTxns().length<5) return;
    } else { return; }
    const options=typeof rule.options==='function'?rule.options(rec):rule.options;
    queueSurvey({...rule, options});
  });
}

// ── ALERTES PROACTIVES BASÉES SUR LE PROFIL ───────────────────
// KashBot analyse les données déclarées au profil vs les dépenses réelles
function checkProfileInsights() {
  if(!user?.profileDetail) return;
  const pd=user.profileDetail, pr=user.profile, s=getMonthlyStats();
  const key='kash_insight_'+moPfx()+'_'+uid_;
  let shown; try{shown=JSON.parse(localStorage.getItem(key)||'[]');}catch(e){shown=[];}
  function notifyOnce(id, title, body) {
    if(shown.includes(id)) return;
    sendNotif(title, body);
    shown.push(id);
    try{localStorage.setItem(key, JSON.stringify(shown));}catch(e){}
  }

  if(pr==='famille' && pd.rev) {
    const declaredIncome=parseFloat(pd.rev)||0;
    if(declaredIncome>0 && s.income < declaredIncome*0.5 && s.income>0) {
      notifyOnce('fam-rev-bas','📊 Revenus en baisse','Vos revenus ce mois ('+fmt(s.income)+') sont bien en dessous de votre revenu familial habituel ('+fmt(declaredIncome)+').');
    }
    const fixedCharges=(parseFloat(pd.sco)||0)+(parseFloat(pd.loy)||0)+(parseFloat(pd.elec)||0)+(parseFloat(pd.eau)||0)+(parseFloat(pd.transp)||0)+(parseFloat(pd.sante)||0);
    if(fixedCharges>0 && s.expense>0 && fixedCharges > s.expense*1.3) {
      notifyOnce('fam-charges','💡 Charges fixes élevées','Vos charges fixes déclarées ('+fmt(fixedCharges)+') dépassent vos dépenses enregistrées ce mois. Pensez à les ajouter dans Kashham.');
    }
  }

  if((pr==='commercant'||pr==='entreprise') && pd.ca) {
    const declaredCA=parseFloat(pd.ca)||0;
    const shopCA=getVentes().filter(v=>v.date?.startsWith(moPfx())).reduce((a,v)=>a+(v.total||0),0);
    if(declaredCA>0 && shopCA>0 && shopCA < declaredCA*0.4) {
      notifyOnce('com-ca-bas','📉 Chiffre d\'affaires en baisse','Votre CA enregistré ce mois ('+fmt(shopCA)+') est largement inférieur à votre CA habituel ('+fmt(declaredCA)+'). Voulez-vous en parler à KashBot ?');
    }
    if(pd.chg) {
      const declaredCharges=parseFloat(pd.chg)||0;
      const margin=declaredCA-declaredCharges;
      if(margin>0 && margin < declaredCA*0.15) {
        notifyOnce('com-marge','⚠️ Marge faible','Vos charges déclarées représentent plus de 85% de votre CA. Votre marge est très réduite.');
      }
    }
  }

  if(pr==='etudiant' && pd.bou) {
    const totalIncome=(parseFloat(pd.bou)||0)+(parseFloat(pd.aut)||0);
    if(totalIncome>0 && s.expense > totalIncome) {
      notifyOnce('etu-depasse','🎓 Dépenses au-dessus du budget','Vos dépenses ce mois ('+fmt(s.expense)+') dépassent vos revenus habituels ('+fmt(totalIncome)+').');
    }
  }

  // Taux d'épargne très faible avec rappel adapté au profil
  const rate=s.income>0?Math.round((s.income-s.expense)/s.income*100):null;
  if(rate!==null && rate<5 && s.income>0) {
    notifyOnce('rate-faible','💰 Épargne quasi nulle','Votre taux d\'épargne est de '+rate+'% ce mois. KashBot peut vous proposer un plan adapté à votre situation.');
  }
}

// ── LAUNCH ────────────────────────────────────────────────────
async function launchApp() {
  el('auth').style.display='none';
  el('loading').style.display='flex';
  setLoad(50,'Chargement local…');
  // Toujours recharger le user depuis localStorage pour avoir les dernières modifications
  const freshUser = loadLocalUser(uid_);
  if(freshUser) user = freshUser;

  // Charger les données depuis le stockage local (instantané, aucun réseau)
  const localData=loadLocalData(uid_);
  if(localData) data=localData;
  else data={transactions:[],goals:[],budgets:[],reminders:[],shops:[],products:[],ventes:[],tontines:[]};

  // Charger l'historique de chat local
  try { const ch=localStorage.getItem('kash_chat_'+uid_); if(ch) aiHistory=JSON.parse(ch); } catch(e) {}

  applyTheme(user.theme||'dark');
  applyAccent(user.accent||'green');
  setLoad(90,'Prêt !');
  await new Promise(r=>setTimeout(r,200));

  el('loading').style.display='none';
  el('app').style.display='block';
  buildNav(); buildBotNav();
  updateAvatars();
  setV('dash-name', user.name||'—');
  setV('dash-date', greet()+' — '+new Date().toLocaleDateString('fr-BF',{weekday:'long',day:'numeric',month:'long'}));
  const t=today();
  ['inc-date','exp-date','ton-start'].forEach(id=>{const e=el(id);if(e)e.value=t;});
  buildHistMonths(); updateOaiStatus(); showPage('dashboard');
  updatePendingDisplay();
  buildFsCountries();
  applyFabVisibility();
  applyVoiceFabVisibility();

  // Si déjà synchronisé une 1ère fois, écouter les mises à jour temps réel en arrière-plan
  if(user.synced) {
    attachListeners();
    if(user.lastSyncAt) lastSync=new Date(user.lastSyncAt);
  } else {
    // Sinon, vérifier si on doit suggérer/forcer une synchronisation
    checkSyncSuggestion();
  }

  // Notifications
  await initNotifs(); setTimeout(checkNotifs,3000);
  // Vocal — initialisé silencieusement mais bouton FAB caché par défaut
  // L'utilisateur l'active dans Paramètres
  if(window.KashVoice) {
    KashVoice.init();
    // Afficher le bouton vocal uniquement si l'utilisateur l'a explicitement activé avant
    const voiceEnabled = localStorage.getItem('kash_voice_enabled_'+uid_) === 'true';
    const vfw=el('voice-fab-wrap');
    if(vfw) vfw.style.display = voiceEnabled ? 'block' : 'none';
    if(!voiceEnabled && KashVoice.isOn()) KashVoice.toggle(); // S'assurer que c'est OFF
  }
  // Suggestion d'activer le vocal (une seule fois, non intrusive)
  const voiceSuggested = localStorage.getItem('kash_voice_suggested_'+uid_);
  if(!voiceSuggested && getTxns().length >= 5) {
    setTimeout(()=>suggestVoice(), 3000);
  }
  window.getTotalBalance=getTotalBalance;
  window.getMonthlyStats=getMonthlyStats;
  window.dbPush=dbPush;
  window.appData=data;
  window.currentUserData=user;
  window.renderDashboard=renderDash;
  window.showPage=showPage;
  localStorage.setItem('kash_uid', uid_);
}

// ── NAVIGATION ────────────────────────────────────────────────
const NAV=[
  {id:'dashboard', l:'Accueil',      ic:'fa-house'},
  {id:'income',    l:'Revenus',       ic:'fa-circle-plus'},
  {id:'expense',   l:'Dépenses',      ic:'fa-circle-minus'},
  {id:'history',   l:'Historique',    ic:'fa-clock-rotate-left'},
  {id:'bilan',     l:'Bilan',         ic:'fa-chart-pie'},
  {id:'planning',  l:'Planification', ic:'fa-calendar-check'},
  {id:'goals',     l:'Objectifs',     ic:'fa-bullseye'},
  {id:'tontines',  l:'Tontines',      ic:'fa-people-group'},
  {id:'boutiques', l:'Boutiques',     ic:'fa-store',comm:true},
  {id:'assistant', l:'Assistant',     ic:'fa-robot'},
  {id:'parametres',l:'Paramètres',   ic:'fa-gear'},
];

function buildNav() {
  const nav=el('sb-nav'); if(!nav) return;
  nav.innerHTML='';
  NAV.forEach(item=>{
    if(item.comm&&!isComm()) return;
    const d=document.createElement('div');
    d.className='nav-item'; d.dataset.page=item.id;
    d.addEventListener('click',()=>showPage(item.id));
    d.innerHTML='<span class="nav-icon"><i class="fas '+item.ic+'"></i></span><span class="nav-lbl">'+item.l+'</span>';
    nav.appendChild(d);
  });
}

function buildBotNav() {
  const bn=el('bn-inner'); if(!bn) return;
  const items=isComm()
    ?[{id:'dashboard',ic:'fa-house',l:'Accueil'},{id:'history',ic:'fa-clock-rotate-left',l:'Historique'},{id:'boutiques',ic:'fa-store',l:'Boutiques'},{id:'bilan',ic:'fa-chart-pie',l:'Bilan'},{id:'tontines',ic:'fa-people-group',l:'Tontines'}]
    :[{id:'dashboard',ic:'fa-house',l:'Accueil'},{id:'history',ic:'fa-clock-rotate-left',l:'Historique'},{id:'bilan',ic:'fa-chart-pie',l:'Bilan'},{id:'goals',ic:'fa-bullseye',l:'Objectifs'},{id:'tontines',ic:'fa-people-group',l:'Tontines'}];
  bn.innerHTML='';
  items.forEach(item=>{
    const d=document.createElement('div');
    d.className='bn-item'; d.dataset.bnPage=item.id;
    d.addEventListener('click',()=>showPage(item.id));
    d.innerHTML='<i class="fas '+item.ic+'"></i><span>'+item.l+'</span>';
    bn.appendChild(d);
  });
}

function showPage(id) {
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.toggle('active',n.dataset.page===id));
  document.querySelectorAll('.bn-item').forEach(n=>n.classList.toggle('active',n.dataset.bnPage===id));
  closeSidebar();
  const cur=document.querySelector('.page.active');
  if(cur&&cur.id==='page-'+id) return;
  if(cur){cur.classList.add('out');setTimeout(()=>{cur.classList.remove('active','out');activatePage(id);},130);}
  else activatePage(id);
}

function activatePage(id) {
  const pg=el('page-'+id); if(!pg) return;
  pg.classList.add('active');
  const R={dashboard:renderDash,history:renderHistory,bilan:renderBilan,planning:renderPlanning,goals:renderGoals,boutiques:renderShops,tontines:renderTontines,assistant:renderAssistant,parametres:renderSettings};
  if(R[id]) R[id]();
  if(window.KashVoice&&KashVoice.isOn()) KashVoice.page(id);
}

function openSidebar()  { el('sidebar')?.classList.add('open'); el('sb-ov')?.classList.add('active'); }
function closeSidebar() { el('sidebar')?.classList.remove('open'); el('sb-ov')?.classList.remove('active'); }

// ── THEME / ACCENT ────────────────────────────────────────────
function applyTheme(t) {
  document.body.className=t==='light'?'light':'dark';
  document.querySelectorAll('.theme-opt').forEach(o=>o.classList.toggle('active',o.dataset.theme===t));
}
function applyAccent(a) {
  const ac=ACCENTS[a]||ACCENTS.green, r=document.documentElement.style;
  r.setProperty('--accent',ac.c); r.setProperty('--accent-dim',ac.dim);
  r.setProperty('--accent-glow',ac.glow); r.setProperty('--accent-dark',ac.dark); r.setProperty('--accent-text',ac.text);
  document.querySelectorAll('.acc-opt').forEach(o=>o.classList.toggle('active',o.dataset.accent===a));
}
async function setTheme(t) { if(!user) return; user.theme=t; applyTheme(t); await update(uRef('profile'),{theme:t}); }
async function setAccent(a) { if(!user) return; user.accent=a; applyAccent(a); await update(uRef('profile'),{accent:a}); }

function updateAvatars() {
  if(!user) return;
  const init=(user.name||'K').charAt(0).toUpperCase();
  ['sb-av-init','mob-av-init'].forEach(id=>setV(id,init));
  const pr={particulier:'👤 Particulier',commercant:'🏪 Commerçant',entreprise:'🏢 Entreprise',famille:'👨‍👩‍👧 Famille',etudiant:'🎓 Étudiant'};
  setV('sb-uname',user.name||'—'); setV('sb-urole',pr[user.profile]||'—');
  if(user.avatar) {
    ['sb-av','mob-av'].forEach(id=>{const e=el(id);if(e)e.innerHTML='<img src="'+user.avatar+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%;"></img>';});
    const stgAv=el('stg-av'); if(stgAv) stgAv.innerHTML='<img src="'+user.avatar+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">';
  }
  setV('stg-av-init',init);
}

// ── DASHBOARD ─────────────────────────────────────────────────
function renderDash() {
  const s=getMonthlyStats(), bal=getTotalBalance(), cur=user?.currency||'FCFA';
  setV('bal-amt', fmtN(Math.abs(bal)));
  setV('bal-cur', (bal<0?'- ':'')+cur);
  setV('chip-inc', fmt(s.income));
  setV('chip-exp', fmt(s.expense));
  // alerts
  const alerts=[];
  getBudgets().forEach(b=>{const sp=getCatExpense(b.category);if(sp>b.limit)alerts.push({t:'danger',m:'Budget "'+b.category+'" dépassé : '+fmt(sp)+' / '+fmt(b.limit)});});
  const td2=new Date().getDate();
  getReminders().forEach(r=>{const d=r.day-td2;if(d>=0&&d<=2)alerts.push({t:'warn',m:'Rappel dans '+d+'j : '+r.label+' ('+fmt(r.amount)+')'}); if(d<0&&d>=-2)alerts.push({t:'danger',m:'Rappel en retard : '+r.label});});
  setH('dash-alerts', alerts.map(a=>'<div class="abanner '+a.t+'"><i class="fas fa-'+(a.t==='danger'?'circle-exclamation':'triangle-exclamation')+'"></i>'+a.m+'</div>').join(''));
  // stats
  const mV=getVentes().filter(v=>v.date?.startsWith(moPfx()));
  const ca=mV.reduce((a,v)=>a+(v.total||0),0);
  const actG=getGoals().filter(g=>!g.completed).length;
  const actT=getTontines().filter(t=>t.status==='actif').length;
  const stats=[
    {ic:'si-g','fa':'fa-arrow-trend-up',l:'Revenus mois',v:fmt(s.income)},
    {ic:'si-r','fa':'fa-arrow-trend-down',l:'Dépenses mois',v:fmt(s.expense)},
    {ic:'si-gold','fa':'fa-bullseye',l:'Objectifs actifs',v:actG},
    isComm()?{ic:'si-b','fa':'fa-store',l:'Ventes mois',v:fmt(ca)}:{ic:'si-p','fa':'fa-people-group',l:'Tontines actives',v:actT},
  ];
  setH('dash-stats', stats.map(s=>'<div class="stat-card"><div class="s-icon '+s.ic+'"><i class="fas '+s.fa+'"></i></div><div class="s-lbl">'+s.l+'</div><div class="s-val">'+s.v+'</div></div>').join(''));
  // quick
  const qActions=[
    {ic:'fa-circle-plus',bg:'si-g',l:'Revenu',fn:"showPage('income')"},
    {ic:'fa-circle-minus',bg:'si-r',l:'Dépense',fn:"showPage('expense')"},
    {ic:'fa-bullseye',bg:'si-gold',l:'Objectif',fn:"openModal('modal-goal')"},
    {ic:'fa-people-group',bg:'si-p',l:'Tontine',fn:"openModal('modal-new-ton')"},
  ];
  if(isComm()) qActions.push({ic:'fa-cart-shopping',bg:'si-b',l:'Vente',fn:"openModal('modal-vente')"});
  setH('dash-quick', qActions.map(a=>'<div class="qbtn" onclick="'+a.fn+'"><div class="qbtn-icon '+a.bg+'"><i class="fas '+a.ic+'"></i></div><div class="qbtn-lbl">'+a.l+'</div></div>').join(''));
  // recent txns
  const recent=getTxns().slice().sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,5);
  setH('dash-txns', recent.length?recent.map(txnRow).join(''):emptyState('fa-receipt','Aucune transaction','Ajoutez un revenu ou une dépense'));
  // savings rate
  const rate=s.income>0?Math.max(0,Math.round((s.income-s.expense)/s.income*100)):0;
  setV('savings-rate', rate+'%');
  const bar=el('savings-bar'); if(bar){bar.style.width=Math.min(rate,100)+'%';bar.className='prog-bar'+(rate>=20?'':rate>=10?' gold':' danger');}
  // goals mini
  const goals=getGoals().filter(g=>!g.completed).slice(0,2);
  setH('dash-goals', goals.length?goals.map(g=>{
    const pct=g.target>0?Math.min(Math.round(g.current/g.target*100),100):0;
    return '<div class="card mb8"><div class="jb mb6"><span class="f12 fw7">'+(g.emoji||'🎯')+' '+g.name+'</span><span class="f11 fw8 cg">'+pct+'%</span></div><div class="prog-wrap"><div class="prog-bar gold" style="width:'+pct+'%"></div></div></div>';
  }).join(''):emptyState('fa-bullseye','Aucun objectif','Créez un objectif'));
  // week chart
  renderWeekChart();
  // update blind header if active
  checkNotifs();
}

function txnRow(t) {
  const ico=CATICONS[t.category]||(t.type==='revenu'?'fa-coins':'fa-arrow-down');
  const cls=t.type==='revenu'?'inc':'exp', sign=t.type==='revenu'?'+':'-';
  return '<div class="txn"><div class="txn-ico '+cls+'"><i class="fas '+ico+'"></i></div><div class="txn-info"><div class="txn-name">'+(t.source||t.description||t.category||'—')+'</div><div class="txn-meta">'+fmtD(t.date)+' · '+(t.category||'—')+'</div></div><div class="txn-amt '+cls+'">'+sign+fmt(t.amount)+'</div><div class="txn-acts"><button class="txn-btn edit" onclick="event.stopPropagation();editTxn(\''+t.id+'\')"><i class="fas fa-pen"></i></button><button class="txn-btn" onclick="event.stopPropagation();deleteTxn(\''+t.id+'\')"><i class="fas fa-trash"></i></button></div></div>';
}

function emptyState(ic,title,desc,btnLabel,btnAction) {
  var btn=btnLabel&&btnAction?'<button class="btn btn-p mt16" onclick="'+btnAction+'"><i class="fas fa-plus"></i> '+btnLabel+'</button>':'';
  return '<div class="empty-state"><div class="empty-ico"><i class="fas '+ic+'"></i></div><div class="empty-title">'+title+'</div><div class="empty-desc">'+desc+'</div>'+btn+'</div>';
}

// ── CHART.JS — CHARGEMENT PARESSEUX ──────────────────────────
// Même principe que Firebase : aucun CDN au démarrage.
// Chart.js est injecté via loadScript() seulement quand on veut afficher un graphique.
let _chartJsLoading = null;
async function ensureChartJs() {
  if (window.Chart) return; // Déjà chargé
  if (_chartJsLoading) return _chartJsLoading;
  _chartJsLoading = loadScript('https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js');
  return _chartJsLoading;
}

function chartTextColor() {
  return getComputedStyle(document.documentElement).getPropertyValue('--text3').trim() || '#8a9bbf';
}
function chartGridColor() {
  return document.body.classList.contains('light') ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.06)';
}

async function renderWeekChart() {
  await ensureChartJs();
  const lbs=[],inc=[],exp=[];
  for(let i=6;i>=0;i--){
    const d=new Date(); d.setDate(d.getDate()-i);
    const ds=d.toISOString().split('T')[0];
    lbs.push(d.toLocaleDateString('fr-BF',{weekday:'short'}));
    const dt=getTxns().filter(t=>t.date===ds);
    inc.push(dt.filter(t=>t.type==='revenu').reduce((s,t)=>s+(t.amount||0),0));
    exp.push(dt.filter(t=>t.type==='depense').reduce((s,t)=>s+(t.amount||0),0));
  }
  const ctx=el('week-chart'); if(!ctx) return;
  destroyChart('week');
  charts.week=new Chart(ctx,{type:'bar',data:{labels:lbs,datasets:[{label:'Revenus',data:inc,backgroundColor:'rgba(0,229,160,.75)',borderRadius:5},{label:'Dépenses',data:exp,backgroundColor:'rgba(255,77,106,.75)',borderRadius:5}]},options:{responsive:true,maintainAspectRatio:false,animation:{duration:700},plugins:{legend:{display:false}},scales:{x:{grid:{display:false},ticks:{color:chartTextColor(),font:{size:9}}},y:{grid:{color:chartGridColor()},ticks:{color:chartTextColor(),font:{size:9},callback:v=>v>999?Math.round(v/1000)+'k':v}}}}});
}

// ── INCOME / EXPENSE ──────────────────────────────────────────
async function addIncome() {
  const amount=parseFloat(el('inc-amount')?.value), source=el('inc-source')?.value.trim();
  const date=el('inc-date')?.value||today(), cat=el('inc-category')||el('inc-cat'), note=el('inc-note')?.value;
  const category=cat?.value||'Autre';
  if(!amount||amount<=0){toast('Montant invalide.','error');return;}
  if(!source){toast('Source requise.','error');return;}
  try {
    await dbPush('transactions',{type:'revenu',amount,source,date,category,note,createdAt:Date.now()});
    ['inc-amount','inc-source','inc-note'].forEach(id=>{const e=el(id);if(e)e.value='';});
    el('inc-date').value=today(); buildHistMonths();
    if(window.KashVoice&&KashVoice.isOn()) KashVoice.txn('revenu',amount,category);
    toast('Revenu enregistré ✅','success');
    renderDash(); showPage('dashboard');
  } catch(e){toast('Erreur: '+e.message,'error');}
}

async function addExpense() {
  const amount=parseFloat(el('exp-amount')?.value), desc=el('exp-desc')?.value.trim();
  const date=el('exp-date')?.value||today(), cat=el('exp-cat'), note=el('exp-note')?.value;
  const category=cat?.value||'Autre';
  if(!amount||amount<=0){toast('Montant invalide.','error');return;}
  try {
    await dbPush('transactions',{type:'depense',amount,category,description:desc,date,note,createdAt:Date.now()});
    ['exp-amount','exp-desc','exp-note'].forEach(id=>{const e=el(id);if(e)e.value='';});
    el('exp-date').value=today(); buildHistMonths();
    if(window.KashVoice&&KashVoice.isOn()) KashVoice.txn('depense',amount,category);
    toast('Dépense enregistrée ✅','success');
    renderDash(); showPage('dashboard');
  } catch(e){toast('Erreur: '+e.message,'error');}
}

// ── HISTORY ───────────────────────────────────────────────────
function buildHistMonths() {
  const sel=el('hist-month'); if(!sel) return;
  const months=[]; getTxns().forEach(t=>{if(t.date){const m=t.date.slice(0,7);if(!months.includes(m))months.push(m);}});
  months.sort().reverse();
  const cur=sel.value;
  sel.innerHTML='<option value="">Tous les mois</option>';
  months.forEach(m=>{const d=new Date(m+'-01'),opt=document.createElement('option');opt.value=m;opt.textContent=d.toLocaleDateString('fr-BF',{month:'long',year:'numeric'});if(m===cur)opt.selected=true;sel.appendChild(opt);});
}

function setFilter(f, elem) {
  histFilter=f;
  document.querySelectorAll('#page-history .fchip').forEach(c=>c.classList.remove('active'));
  if(elem) elem.classList.add('active');
  renderHistory();
}

function renderHistory() {
  let txns=getTxns();
  const q=(el('search-inp')?.value||'').toLowerCase().trim();
  const mf=el('hist-month')?.value||'';
  if(histFilter!=='all') txns=txns.filter(t=>t.type===histFilter);
  if(mf) txns=txns.filter(t=>t.date?.startsWith(mf));
  if(q) txns=txns.filter(t=>(t.source||'').toLowerCase().includes(q)||(t.description||'').toLowerCase().includes(q)||(t.category||'').toLowerCase().includes(q)||String(t.amount).includes(q));
  txns=txns.slice().sort((a,b)=>new Date(b.date)-new Date(a.date));
  setH('hist-list', txns.length?txns.map(txnRow).join(''):emptyState('fa-receipt','Aucune transaction','Modifiez vos filtres'));
  const inc=txns.filter(t=>t.type==='revenu').reduce((s,t)=>s+(t.amount||0),0);
  const exp=txns.filter(t=>t.type==='depense').reduce((s,t)=>s+(t.amount||0),0);
  setV('hist-totals', txns.length+' transaction(s) — Rev: '+fmt(inc)+' — Dép: '+fmt(exp));
}

function editTxn(id) {
  const t=getTxns().find(x=>x.id===id); if(!t) return;
  el('edit-txn-id').value=id; el('edit-txn-amt').value=t.amount;
  el('edit-txn-desc').value=t.source||t.description||''; el('edit-txn-date').value=t.date;
  openModal('modal-edit-txn');
}

async function saveEditTxn() {
  const id=el('edit-txn-id').value, amt=parseFloat(el('edit-txn-amt').value);
  const desc=el('edit-txn-desc').value, date=el('edit-txn-date').value;
  if(!amt||amt<=0){toast('Montant invalide.','error');return;}
  const t=getTxns().find(x=>x.id===id); if(!t) return;
  const upd={amount:amt,date};
  if(t.type==='revenu') upd.source=desc; else upd.description=desc;
  try { await dbUpdate('transactions',id,upd); closeModal('modal-edit-txn'); toast('Transaction modifiée ✅','success'); renderHistory(); renderDash(); }
  catch(e){toast('Erreur: '+e.message,'error');}
}

async function deleteTxn(id) {
  setV('conf-txt','Supprimer cette transaction ?');
  el('conf-btn').onclick=async()=>{ await dbRemove('transactions',id); closeModal('modal-confirm'); toast('Transaction supprimée','warning'); renderHistory(); renderDash(); };
  openModal('modal-confirm');
}

function exportCSV() {
  const rows=[['ID','Type','Montant','Source/Description','Catégorie','Date','Note']];
  getTxns().forEach(t=>rows.push([t.id,t.type,t.amount,t.source||t.description||'',t.category||'',t.date||'',t.note||'']));
  const csv=rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(',')).join('\n');
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'})); a.download='kashham_'+today()+'.csv'; a.click();
  toast('Export CSV ✅','success');
}

// ── BILAN ─────────────────────────────────────────────────────
async function renderBilan() {
  await ensureChartJs();
  const txns=getTxns();
  const totalInc=txns.filter(t=>t.type==='revenu').reduce((s,t)=>s+(t.amount||0),0);
  const totalExp=txns.filter(t=>t.type==='depense').reduce((s,t)=>s+(t.amount||0),0);
  const net=totalInc-totalExp, rate=totalInc>0?Math.round((totalInc-totalExp)/totalInc*100):0;
  setH('bilan-stats',[
    {ic:'si-g',fa:'fa-arrow-trend-up',l:'Total revenus',v:fmt(totalInc)},
    {ic:'si-r',fa:'fa-arrow-trend-down',l:'Total dépenses',v:fmt(totalExp)},
    {ic:net>=0?'si-g':'si-r',fa:'fa-coins',l:'Solde net',v:fmt(net)},
  ].map(s=>'<div class="stat-card"><div class="s-icon '+s.ic+'"><i class="fas '+s.fa+'"></i></div><div class="s-lbl">'+s.l+'</div><div class="s-val">'+s.v+'</div></div>').join(''));
  const expByCat={};
  txns.filter(t=>t.type==='depense').forEach(t=>{const k=t.category||'Autre';expByCat[k]=(expByCat[k]||0)+(t.amount||0);});
  const cats=Object.entries(expByCat).sort((a,b)=>b[1]-a[1]);
  const colors=['#00e5a0','#5b8def','#f5c842','#9d7cfc','#ff8c42','#ff4d6a','#00b87d','#3a6fd4'];
  setH('bilan-cats', cats.slice(0,8).map((e,i)=>{
    const pct=totalExp>0?Math.round(e[1]/totalExp*100):0;
    return '<div class="bitem"><div class="bcat"><div class="bdot" style="background:'+colors[i%8]+'"></div><div class="bcname"><i class="fas '+(CATICONS[e[0]]||'fa-box')+'" style="margin-right:6px;opacity:.7;"></i>'+e[0]+'</div></div><div style="text-align:right"><div class="bspent">'+fmt(e[1])+'</div><div class="blimit">'+pct+'%</div></div></div>';
  }).join(''));
  const ctxD=el('donut-chart');
  if(ctxD&&cats.length){destroyChart('donut');charts.donut=new Chart(ctxD,{type:'doughnut',data:{labels:cats.slice(0,8).map(c=>c[0]),datasets:[{data:cats.slice(0,8).map(c=>c[1]),backgroundColor:colors.slice(0,Math.min(cats.length,8)),borderWidth:2,borderColor:'var(--bg)'}]},options:{responsive:true,maintainAspectRatio:false,cutout:'65%',animation:{duration:700},plugins:{legend:{position:'bottom',labels:{color:chartTextColor(),font:{size:9},padding:8,boxWidth:9}}}}});}
  const ctxM=el('monthly-chart');
  if(ctxM){
    const lbs=[],iD=[],eD=[];
    for(let i=5;i>=0;i--){const d=new Date();d.setMonth(d.getMonth()-i);const p=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');lbs.push(d.toLocaleDateString('fr-BF',{month:'short'}));iD.push(txns.filter(t=>t.type==='revenu'&&t.date?.startsWith(p)).reduce((s,t)=>s+(t.amount||0),0));eD.push(txns.filter(t=>t.type==='depense'&&t.date?.startsWith(p)).reduce((s,t)=>s+(t.amount||0),0));}
    destroyChart('monthly');charts.monthly=new Chart(ctxM,{type:'bar',data:{labels:lbs,datasets:[{label:'Revenus',data:iD,backgroundColor:'rgba(0,229,160,.75)',borderRadius:5},{label:'Dépenses',data:eD,backgroundColor:'rgba(255,77,106,.75)',borderRadius:5}]},options:{responsive:true,maintainAspectRatio:false,animation:{duration:700},plugins:{legend:{labels:{color:chartTextColor(),font:{size:9}}}},scales:{x:{grid:{display:false},ticks:{color:chartTextColor(),font:{size:9}}},y:{grid:{color:chartGridColor()},ticks:{color:chartTextColor(),font:{size:9},callback:v=>v>999?Math.round(v/1000)+'k':v}}}}});
  }
  const now=new Date(),tm=now.toISOString().slice(0,7),pm=new Date(now);pm.setMonth(pm.getMonth()-1);const pmS=pm.toISOString().slice(0,7);
  const tI=txns.filter(t=>t.type==='revenu'&&t.date?.startsWith(tm)).reduce((s,t)=>s+(t.amount||0),0);
  const pI=txns.filter(t=>t.type==='revenu'&&t.date?.startsWith(pmS)).reduce((s,t)=>s+(t.amount||0),0);
  const tE=txns.filter(t=>t.type==='depense'&&t.date?.startsWith(tm)).reduce((s,t)=>s+(t.amount||0),0);
  const pE=txns.filter(t=>t.type==='depense'&&t.date?.startsWith(pmS)).reduce((s,t)=>s+(t.amount||0),0);
  const iD2=pI>0?Math.round((tI-pI)/pI*100):null,eD2=pE>0?Math.round((tE-pE)/pE*100):null;
  setH('bilan-compare','<div class="brow"><span class="blbl">Revenus vs mois préc.</span><span class="bval '+(iD2==null?'':(iD2>=0?'ca':'cr'))+'">'+(iD2==null?'—':(iD2>=0?'▲':'▼')+Math.abs(iD2)+'%')+'</span></div><div class="brow nb"><span class="blbl">Dépenses vs mois préc.</span><span class="bval '+(eD2==null?'':(eD2<=0?'ca':'cr'))+'">'+(eD2==null?'—':(eD2>=0?'▲':'▼')+Math.abs(eD2)+'%')+'</span></div>');
}

// ── PLANNING ──────────────────────────────────────────────────
function renderPlanning() {
  const txns=getTxns(),now=new Date(),total=new Date(now.getFullYear(),now.getMonth()+1,0).getDate(),past=now.getDate(),left=total-past;
  const p=moPfx();
  const mI=txns.filter(t=>t.type==='revenu'&&t.date?.startsWith(p)).reduce((s,t)=>s+(t.amount||0),0);
  const mE=txns.filter(t=>t.type==='depense'&&t.date?.startsWith(p)).reduce((s,t)=>s+(t.amount||0),0);
  const proj=getTotalBalance()+(past>0?(mI/past-mE/past)*left:0);
  setV('proj-val', fmt(proj));
  const pv=el('proj-val');if(pv)pv.className='proj-val '+(proj>=0?'ca':'cr');
  setV('proj-sub', proj>=0?'Bon rythme 👍':'Attention, réduisez vos dépenses ⚠️');
  setH('budgets-list', getBudgets().length?getBudgets().map(b=>{
    const sp=getCatExpense(b.category),pct=Math.min(Math.round(sp/b.limit*100),100),cls=pct>=100?'danger':pct>=80?'gold':'';
    return '<div class="card mb8"><div class="jb mb6"><span class="f12 fw7">'+b.category+'</span><button class="btn btn-g btn-sm" style="padding:4px 8px;min-height:36px;" onclick="delBudget(\''+b.id+'\')"><i class="fas fa-trash"></i></button></div><div class="jb mb4"><span class="f11 cm">'+fmt(sp)+'</span><span class="f11 fw8">/'+fmt(b.limit)+'</span></div><div class="prog-wrap"><div class="prog-bar '+cls+'" style="width:'+pct+'%"></div></div></div>';
  }).join(''):emptyState('fa-calendar-check','Aucun budget','Définissez vos limites'));
  const td2=new Date().getDate();
  setH('reminders-list', getReminders().length?getReminders().slice().sort((a,b)=>Math.abs(a.day-td2)-Math.abs(b.day-td2)).map(r=>{
    const d=r.day-td2,cls=d===0?'tag-r':d>0?'tag-b':'tag-r',lbl=d===0?'Aujourd\'hui !':d>0?'Dans '+d+'j':'En retard';
    return '<div class="card mb8"><div class="jb"><div><div class="f12 fw7">'+r.label+'</div><div class="f11 cf">Le '+r.day+' du mois</div></div><div style="text-align:right"><div class="f13 fw8">'+fmt(r.amount)+'</div><div class="tag '+cls+' mt8">'+lbl+'</div></div></div><button class="btn btn-d btn-sm btn-block mt8" onclick="delReminder(\''+r.id+'\')"><i class="fas fa-trash"></i> Supprimer</button></div>';
  }).join(''):emptyState('fa-bell','Aucun rappel','Ajoutez vos échéances'));
}

async function addBudget() {
  const cat=el('budget-cat')?.value, limit=parseFloat(el('budget-limit')?.value);
  if(!limit||limit<=0){toast('Montant invalide.','error');return;}
  const ex=getBudgets().find(b=>b.category===cat);
  try{if(ex)await dbUpdate('budgets',ex.id,{limit});else await dbPush('budgets',{category:cat,limit});closeModal('modal-budget');if(el('budget-limit'))el('budget-limit').value='';toast('Budget défini ✅','success');renderPlanning();}
  catch(e){toast('Erreur: '+e.message,'error');}
}
async function delBudget(id){await dbRemove('budgets',id);toast('Budget supprimé','warning');renderPlanning();}
async function addReminder() {
  const label=el('rem-label')?.value.trim(),amount=parseFloat(el('rem-amount')?.value)||0,day=parseInt(el('rem-day')?.value);
  if(!label){toast('Libellé requis.','error');return;}if(!day||day<1||day>31){toast('Jour invalide.','error');return;}
  try{await dbPush('reminders',{label,amount,day});closeModal('modal-reminder');['rem-label','rem-amount','rem-day'].forEach(id=>{const e=el(id);if(e)e.value='';});toast('Rappel ajouté ✅','success');renderPlanning();}
  catch(e){toast('Erreur: '+e.message,'error');}
}
async function delReminder(id){await dbRemove('reminders',id);toast('Rappel supprimé','warning');renderPlanning();}

// ── GOALS ─────────────────────────────────────────────────────
function setGoalEmoji(btn,emoji){
  document.querySelectorAll('#modal-goal .pkey').forEach(b=>b.style.background='');
  btn.style.background='var(--accent-dim)'; goalEmoji=emoji; if(el('goal-emoji')) el('goal-emoji').value=emoji;
}

async function saveGoal() {
  const name=el('goal-name')?.value.trim(),target=parseFloat(el('goal-target')?.value);
  const current=parseFloat(el('goal-current')?.value)||0,deadline=el('goal-deadline')?.value;
  const emoji=el('goal-emoji')?.value||'🎯',editId=el('goal-edit-id')?.value;
  if(!name){toast('Nom requis.','error');return;}if(!target||target<=0){toast('Montant cible invalide.','error');return;}
  try{
    if(editId)await dbUpdate('goals',editId,{name,target,current:Math.min(current,target),deadline,emoji});
    else await dbPush('goals',{name,target,current:Math.min(current,target),deadline,emoji,completed:false,createdAt:Date.now()});
    closeModal('modal-goal');
    if(el('goal-edit-id'))el('goal-edit-id').value='';
    setV('goal-modal-title','Nouvel objectif');setV('goal-btn-lbl','Créer');
    ['goal-name','goal-target','goal-current','goal-deadline'].forEach(id=>{const e=el(id);if(e)e.value='';});
    if(el('goal-emoji'))el('goal-emoji').value='🎯';
    if(window.KashVoice&&KashVoice.isOn()) KashVoice.speak('Objectif '+name+' '+(editId?'modifié':'créé')+'.');
    toast('Objectif '+(editId?'modifié':'créé')+' ✅','success');renderGoals();renderDash();
  }catch(e){toast('Erreur: '+e.message,'error');}
}

function renderGoals() {
  const goals=getGoals();
  if(!goals.length){setH('goals-list',emptyState('fa-bullseye','Aucun objectif','Définissez votre premier objectif financier.','Créer un objectif',"openModal('modal-goal')"));return;}
  setH('goals-list', goals.map(g=>{
    const pct=g.target>0?Math.min(Math.round(g.current/g.target*100),100):0;
    const completed=g.current>=g.target;
    const dL=g.deadline?Math.ceil((new Date(g.deadline)-new Date())/86400000):null;
    const late=dL!==null&&dL<0&&!completed;
    const badge=completed?'<span class="gbadge c"><i class="fas fa-trophy"></i> Atteint</span>':late?'<span class="gbadge l"><i class="fas fa-triangle-exclamation"></i> Retard</span>':'<span class="gbadge a">En cours</span>';
    const bc=completed?'gold':late?'danger':'';
    return '<div class="goal-card"><div class="goal-head"><div class="goal-title">'+(g.emoji||'🎯')+' '+g.name+'</div>'+badge+'</div><div class="goal-amts"><div class="gcur">'+fmt(g.current)+'</div><div class="gpct">'+pct+'%</div><div class="gtgt">/ '+fmt(g.target)+'</div></div><div class="prog-wrap"><div class="prog-bar '+bc+'" style="width:'+pct+'%"></div></div><div class="jb mt12"><span class="f11 cf">'+(g.deadline?fmtD(g.deadline)+(dL!==null?' · '+(dL>=0?dL+'j':'Dépassé'):''):'Pas de date')+'</span><div style="display:flex;gap:5px;"><button class="btn btn-p btn-sm" onclick="openGoalAdd(\''+g.id+'\',\''+encodeURIComponent(g.name)+'\')"><i class="fas fa-plus"></i> Alimenter</button><button class="btn btn-g btn-sm" onclick="editGoal(\''+g.id+'\')"><i class="fas fa-pen"></i></button><button class="btn btn-d btn-sm" onclick="delGoal(\''+g.id+'\')"><i class="fas fa-trash"></i></button></div></div></div>';
  }).join(''));
}

function openGoalAdd(id,name){el('goal-add-id').value=id;setV('goal-add-title','Alimenter : '+decodeURIComponent(name));if(el('goal-add-amt'))el('goal-add-amt').value='';openModal('modal-goal-add');}
async function addToGoal(){
  const id=el('goal-add-id').value,amount=parseFloat(el('goal-add-amt')?.value);
  if(!amount||amount<=0){toast('Montant invalide.','error');return;}
  const g=getGoals().find(x=>x.id===id);if(!g) return;
  const nc=Math.min((g.current||0)+amount,g.target);
  try{await dbUpdate('goals',id,{current:nc,completed:nc>=g.target});closeModal('modal-goal-add');toast('Objectif alimenté ✅','success');renderGoals();if(nc>=g.target){toast('🎉 Objectif "'+g.name+'" atteint !','success');sendNotif('Objectif atteint 🎉','"'+g.name+'" — '+fmt(g.target));}}
  catch(e){toast('Erreur: '+e.message,'error');}
}
function editGoal(id){
  const g=getGoals().find(x=>x.id===id);if(!g)return;
  el('goal-edit-id').value=id;setV('goal-modal-title','Modifier objectif');setV('goal-btn-lbl','Sauvegarder');
  el('goal-name').value=g.name;el('goal-target').value=g.target;el('goal-current').value=g.current;
  el('goal-deadline').value=g.deadline||'';if(el('goal-emoji'))el('goal-emoji').value=g.emoji||'🎯';
  openModal('modal-goal');
}
async function delGoal(id){
  setV('conf-txt','Supprimer cet objectif ?');
  el('conf-btn').onclick=async()=>{await dbRemove('goals',id);closeModal('modal-confirm');toast('Objectif supprimé','warning');renderGoals();renderDash();};
  openModal('modal-confirm');
}

// ── TONTINES ──────────────────────────────────────────────────
let tonMembersNew=[];
function addTonMember(){
  const inp=el('ton-member-inp'),name=inp?.value.trim();
  if(!name) return;
  if(tonMembersNew.includes(name)){toast('Membre déjà ajouté.','warning');return;}
  tonMembersNew.push(name);if(inp)inp.value='';renderTonPreview();
}
function renderTonPreview(){
  setH('ton-members-preview', tonMembersNew.map((m,i)=>'<div class="memb-row" style="margin-bottom:5px;"><div class="memb-av">'+m.charAt(0).toUpperCase()+'</div><div class="memb-name">'+m+'</div><button class="btn btn-g btn-sm" onclick="tonMembersNew.splice('+i+',1);renderTonPreview()"><i class="fas fa-xmark"></i></button></div>').join(''));
}
async function createTontine(){
  const name=el('ton-name')?.value.trim(),amount=parseFloat(el('ton-amount')?.value),freq=el('ton-freq')?.value,start=el('ton-start')?.value;
  if(!name){toast('Nom requis.','error');return;}if(!amount||amount<=0){toast('Montant invalide.','error');return;}if(!start){toast('Date requise.','error');return;}
  try{await dbPush('tontines',{name,amount,freq,start,status:'actif',members:[...tonMembersNew],tours:[],currentTour:0,createdAt:Date.now()});
  tonMembersNew=[];closeModal('modal-new-ton');['ton-name','ton-amount','ton-start'].forEach(id=>{const e=el(id);if(e)e.value='';});setH('ton-members-preview','');
  toast('Tontine créée ✅','success');renderTontines();renderDash();}
  catch(e){toast('Erreur: '+e.message,'error');}
}
function renderTontines(){
  const tons=getTontines();
  if(!tons.length){setH('tontines-list',emptyState('fa-people-group','Aucune tontine','Gérez vos tontines et cotisations collectives.','Créer une tontine',"openModal('modal-new-ton')"));return;}
  const fL={hebdo:'Hebdomadaire',mensuel:'Mensuel',autre:'Autre'};
  setH('tontines-list', tons.map(t=>{
    const cag=t.amount*(t.members?.length||0);
    return '<div class="ton-card" onclick="openTonDetail(\''+t.id+'\')"><div class="ton-head"><div style="display:flex;gap:10px;align-items:center;flex:1;"><div class="ton-ico"><i class="fas fa-people-group"></i></div><div><div class="ton-name">'+t.name+'</div><div class="ton-freq">'+(fL[t.freq]||t.freq)+' · '+fmt(t.amount)+'/membre</div></div></div><span class="ton-badge '+(t.status||'actif')+'">'+({actif:'Actif',pause:'Pause',termine:'Terminé'}[t.status]||'Actif')+'</span></div><div class="ton-stats"><div class="tstt"><div class="tsv">'+(t.members?.length||0)+'</div><div class="tsl">Membres</div></div><div class="tstt"><div class="tsv">'+fmt(cag)+'</div><div class="tsl">Cagnotte</div></div><div class="tstt"><div class="tsv">'+((t.currentTour||0)+1)+'/'+(t.members?.length||'?')+'</div><div class="tsl">Tour</div></div></div></div>';
  }).join(''));
}
function openTonDetail(id){currentTontineId=id;el('ton-list-view').style.display='none';el('ton-detail-view').style.display='';renderTonDetail();}
function backToTontines(){currentTontineId=null;el('ton-list-view').style.display='';el('ton-detail-view').style.display='none';}
function renderTonDetail(){
  const t=getTontines().find(x=>x.id===currentTontineId);if(!t)return;
  const cag=t.amount*(t.members?.length||0);
  setV('ton-dname',t.name);setV('ton-dsub',fmt(t.amount)+'/membre · '+(t.freq==='hebdo'?'Hebdomadaire':'Mensuel'));
  setV('ton-smem',t.members?.length||0);setV('ton-scag',fmt(cag));setV('ton-stour',((t.currentTour||0)+1)+'/'+(t.members?.length||'?'));
  const members=t.members||[];
  setH('ton-members', members.length?members.map((m,i)=>{
    const tourEntry=(t.tours||[]).find(tr=>tr.beneficiary===m);
    const isPaid=!!tourEntry;
    const tc=isPaid?'done':'wait';
    const tl=isPaid?'✓ Payé':'En attente';
    const payBtn=isPaid?'':'<button class="btn btn-p btn-sm" style="margin-left:8px;padding:4px 10px;min-height:32px;" onclick="payTonMember(\''+m.replace(/'/g,"\\'")+'\')"><i class="fas fa-check"></i> Payer</button>';
    return '<div class="memb-row"><div class="memb-av">'+m.charAt(0).toUpperCase()+'</div><div class="memb-name">'+m+'</div><span class="memb-tour '+tc+'">'+tl+'</span>'+payBtn+'</div>';
  }).join(''):'<div class="f12 cf" style="padding:16px;">Aucun membre</div>');
  const tours=t.tours||[];
  setH('ton-tours', tours.length?tours.map(tour=>'<div class="tour-row"><span class="fw6">Tour '+tour.num+' — '+tour.beneficiary+'</span><span style="color:'+(tour.paid?'var(--accent)':'var(--text3)')+';">'+(tour.paid?'✓ '+fmt(cag):'En attente')+'</span></div>').join(''):'<div class="f12 cf" style="padding:16px;">Aucun tour enregistré.</div>');
}
async function addTonMemberDB(){
  const name=el('new-member-name')?.value.trim();if(!name){toast('Nom requis.','error');return;}
  const t=getTontines().find(x=>x.id===currentTontineId);if(!t)return;
  const members=[...(t.members||[]),name];
  try{await dbUpdate('tontines',currentTontineId,{members});closeModal('modal-ton-member');toast('Membre ajouté ✅','success');renderTonDetail();}
  catch(e){toast('Erreur: '+e.message,'error');}
}
async function saveVersement(){
  const amount=parseFloat(el('vers-amount')?.value),note=el('vers-note')?.value;
  if(!amount||amount<=0){toast('Montant invalide.','error');return;}
  try{await dbPush('transactions',{type:'depense',amount,category:'Tontine versée',description:note||'Versement tontine',date:today(),createdAt:Date.now()});closeModal('modal-ton-vers');toast('Versement enregistré ✅','success');renderDash();}
  catch(e){toast('Erreur: '+e.message,'error');}
}
async function payTonMember(memberName){
  const t=getTontines().find(x=>x.id===currentTontineId);if(!t)return;
  const members=t.members||[];
  const alreadyPaid=(t.tours||[]).some(tr=>tr.beneficiary===memberName);
  if(alreadyPaid){toast(memberName+' a déjà été payé.','warning');return;}
  const cag=t.amount*members.length;
  const tourNum=(t.tours||[]).length+1;
  const tours=[...(t.tours||[]),{num:tourNum,beneficiary:memberName,paid:true,date:today(),amount:cag}];
  const allPaid=tours.length>=members.length;
  try{
    await dbUpdate('tontines',currentTontineId,{tours,currentTour:tours.length,status:allPaid?'termine':t.status});
    if(memberName.toLowerCase().includes('moi')||memberName.toLowerCase().includes('vous')){
      await dbPush('transactions',{type:'revenu',amount:cag,source:'Tontine '+t.name+' — '+memberName,category:'Tontine',date:today(),createdAt:Date.now()});
      toast('Tour payé pour vous — Revenu enregistré ✅','success');
    }else{ toast('Tour payé pour '+memberName+' ✅','success'); }
    renderTonDetail();renderDash();
  }catch(e){toast('Erreur: '+e.message,'error');}
}
// Conservé pour compatibilité: paie le premier membre non encore payé
async function markTonTourPaid(){
  const t=getTontines().find(x=>x.id===currentTontineId);if(!t)return;
  const members=t.members||[];
  const paidNames=(t.tours||[]).map(tr=>tr.beneficiary);
  const next=members.find(m=>!paidNames.includes(m));
  if(!next){toast('Tous les membres ont déjà été payés.','info');return;}
  await payTonMember(next);
}

// ── BOUTIQUES ─────────────────────────────────────────────────
function selShopColor(c){shopColor=c;document.querySelectorAll('.col-opt').forEach(o=>o.classList.toggle('sel',o.dataset.color===c));}
async function createShop(){
  const name=el('shop-name')?.value.trim(),desc=el('shop-desc')?.value.trim();
  if(!name){toast('Nom requis.','error');return;}
  try{
    await dbPush('shops',{name,desc,color:shopColor,img:shopImgUrl,createdAt:Date.now()});
    shopImgUrl='';const prev=el('shop-img-prev');if(prev)prev.innerHTML='<i class="fas fa-store"></i><span>Toucher pour ajouter un logo</span>';
    closeModal('modal-new-shop');['shop-name','shop-desc'].forEach(id=>{const e=el(id);if(e)e.value='';});
    toast('Boutique créée ✅','success');renderShops();
  }catch(e){toast('Erreur: '+e.message,'error');}
}
function renderShops(){
  const shops=getShops(),grid=el('shops-grid');if(!grid)return;
  if(!shops.length){grid.innerHTML=emptyState('fa-store','Aucune boutique','Suivez les ventes, stocks et performances de vos boutiques.','Créer une boutique',"openModal('modal-new-shop')");return;}
  grid.innerHTML=shops.map(s=>{
    const prods=getProds().filter(p=>p.shopId===s.id);
    const low=prods.filter(p=>p.stock<=(p.threshold||5)&&p.stock>0).length;
    const rupture=prods.filter(p=>p.stock<=0).length;
    const ventes=getVentes().filter(v=>v.shopId===s.id);
    const caMois=ventes.filter(v=>v.date?.startsWith(moPfx())).reduce((a,v)=>a+(v.total||0),0);
    const icoEl=s.img?'<img src="'+s.img+'" style="width:100%;height:100%;object-fit:cover;border-radius:var(--r-md);">':'<i class="fas fa-store"></i>';
    const alert=rupture?'<span class="tag tag-r" style="font-size:9px;"><i class="fas fa-xmark"></i> '+rupture+' rupture</span>':
                low?'<span class="tag" style="font-size:9px;background:var(--gold-dim);color:var(--gold);border:1px solid rgba(245,200,66,.2)"><i class="fas fa-triangle-exclamation"></i> '+low+'</span>':'';
    return '<div class="shop-card" onclick="openShopDetail(\''+s.id+'\')" style="cursor:pointer;">'+
      '<div class="shop-card-top">'+
        '<div class="shop-ico '+(s.color||'green')+'" style="'+(s.img?'overflow:hidden;padding:0;':'')+'">'+icoEl+'</div>'+
        '<div class="shop-acts">'+alert+
          '<div class="shop-act" onclick="event.stopPropagation();delShop(\''+s.id+'\')"><i class="fas fa-trash"></i></div>'+
        '</div>'+
      '</div>'+
      '<div class="shop-name">'+s.name+'</div>'+
      '<div class="shop-desc cf f11">'+(s.desc||'—')+'</div>'+
      '<div class="shop-stats">'+
        '<div class="sstt"><div class="ssv">'+prods.length+'</div><div class="ssl">Produits</div></div>'+
        '<div class="sstt"><div class="ssv">'+ventes.length+'</div><div class="ssl">Ventes</div></div>'+
        '<div class="sstt"><div class="ssv">'+fmtN(caMois)+'</div><div class="ssl">CA mois</div></div>'+
      '</div>'+
      '<div style="text-align:center;margin-top:10px;padding-top:8px;border-top:1px solid var(--gb);font-size:10px;font-weight:700;color:var(--accent);">'+
        'Ouvrir la boutique <i class="fas fa-arrow-right" style="font-size:9px;"></i>'+
      '</div>'+
    '</div>';
  }).join('');
}
function openShopDetail(id){
  // Ouvrir la page boutique dédiée
  window.location.href = 'boutique.html?id=' + encodeURIComponent(id);
}
function backToShops(){currentShopId=null;el('shops-list-view').style.display='';el('shop-detail-view').style.display='none';}
function renderShopDetail(){
  if(!currentShopId)return;
  const shop=getShops().find(s=>s.id===currentShopId);if(!shop)return;
  setV('shop-dname',shop.name);setV('shop-dsub',shop.desc||'—');
  const prods=getProds().filter(p=>p.shopId===currentShopId);
  const ventes=getVentes().filter(v=>v.shopId===currentShopId);
  const mVentes=ventes.filter(v=>v.date?.startsWith(moPfx()));
  const low=prods.filter(p=>p.stock<=(p.threshold||5)).length;
  const ca=mVentes.reduce((s,v)=>s+(v.total||0),0);
  const ben=ventes.reduce((s,v)=>{const p=prods.find(x=>x.id===v.productId);return s+(v.total||0)-(p?(v.qty||1)*(p.cost||0):0);},0);
  setV('sh-prods',prods.length);setV('sh-low',low);setV('sh-ca',fmt(ca));setV('sh-ben',fmt(ben));
  const sel=el('vente-prod');
  if(sel){sel.innerHTML='<option value="">— Vente libre —</option>';prods.forEach(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.name+' ('+fmt(p.price)+')';sel.appendChild(o);});}
  setH('products-list', prods.length?prods.map(p=>{
    const sc=p.stock<=0?'empty':p.stock<=(p.threshold||5)?'low':'ok';
    const sl=p.stock<=0?'Épuisé':p.stock+' pcs'+(p.stock<=(p.threshold||5)?' <i class="fas fa-triangle-exclamation" style="font-size:9px;"></i>':'');
    return '<div class="prod-row"><div class="prod-ico" style="background:var(--gold-dim);color:var(--gold);">'+(p.img?'<img src="'+p.img+'" alt="">':'<i class="fas fa-box"></i>')+'</div><div class="prod-info"><div class="prod-name">'+p.name+'</div><div class="prod-meta f10 cf">'+fmt(p.price)+' · coût: '+fmt(p.cost||0)+'</div></div><span class="stk '+sc+'">'+sl+'</span><button class="btn btn-g btn-sm" onclick="openStock(\''+p.id+'\',\''+p.name.replace(/'/g,'&#39;')+'\')" style="padding:4px 8px;"><i class="fas fa-pen"></i></button></div>';
  }).join(''):emptyState('fa-box','Aucun produit','Ajoutez votre premier produit'));
  setH('ventes-list', ventes.slice().sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,8).map(v=>{
    const p=prods.find(x=>x.id===v.productId);
    return '<div class="txn"><div class="txn-ico inc"><i class="fas fa-cart-shopping"></i></div><div class="txn-info"><div class="txn-name">'+(p?p.name:v.label||'Vente libre')+'</div><div class="txn-meta f10 cf">'+fmtD(v.date)+' · '+(v.qty||1)+' · '+(v.payment||'Espèces')+'</div></div><div class="txn-amt inc">+'+fmt(v.total)+'</div></div>';
  }).join(''));
  renderShopChart(ventes);
}
async function renderShopChart(ventes){
  await ensureChartJs();
  const lb=[],dt=[];
  for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const ds=d.toISOString().split('T')[0];lb.push(d.toLocaleDateString('fr-BF',{weekday:'short'}));dt.push(ventes.filter(v=>v.date===ds).reduce((s,v)=>s+(v.total||0),0));}
  const ctx=el('shop-chart');if(!ctx)return;
  destroyChart('shop');charts.shop=new Chart(ctx,{type:'bar',data:{labels:lb,datasets:[{label:'Ventes',data:dt,backgroundColor:'rgba(0,229,160,.75)',borderRadius:5}]},options:{responsive:true,maintainAspectRatio:false,animation:{duration:600},plugins:{legend:{display:false}},scales:{x:{grid:{display:false},ticks:{color:chartTextColor(),font:{size:9}}},y:{grid:{color:chartGridColor()},ticks:{color:chartTextColor(),font:{size:9}}}}}});
}
function openStock(id,name){if(el('stock-prod-id'))el('stock-prod-id').value=id;setV('stock-modal-title','Stock : '+name);if(el('stock-qty'))el('stock-qty').value='';openModal('modal-stock');}
async function updateStock(){
  const id=el('stock-prod-id')?.value,op=el('stock-op')?.value,qty=parseInt(el('stock-qty')?.value)||0;
  const p=getProds().find(x=>x.id===id);if(!p)return;
  let ns=p.stock||0;
  if(op==='add')ns+=qty;else if(op==='remove')ns=Math.max(0,ns-qty);else ns=Math.max(0,qty);
  try{await dbUpdate('products',id,{stock:ns});closeModal('modal-stock');toast('Stock mis à jour ✅','success');renderShopDetail();}
  catch(e){toast('Erreur: '+e.message,'error');}
}
async function addProduct(){
  if(!currentShopId){toast('Ouvrez une boutique.','error');return;}
  const name=el('prod-name')?.value.trim(),price=parseFloat(el('prod-price')?.value)||0;
  const cost=parseFloat(el('prod-cost')?.value)||0,stock=parseInt(el('prod-stock')?.value)||0;
  const threshold=parseInt(el('prod-threshold')?.value)||5;
  if(!name){toast('Nom requis.','error');return;}
  try{
    await dbPush('products',{shopId:currentShopId,name,price,cost,stock,threshold,img:prodImgUrl,createdAt:Date.now()});
    prodImgUrl='';if(el('prod-img-prev'))el('prod-img-prev').innerHTML='<i class="fas fa-image"></i><span>Toucher pour ajouter une image</span>';
    closeModal('modal-product');['prod-name','prod-price','prod-cost','prod-stock','prod-threshold'].forEach(id=>{const e=el(id);if(e)e.value='';});
    toast('Produit ajouté ✅','success');renderShopDetail();
  }catch(e){toast('Erreur: '+e.message,'error');}
}
function autoFillVente(){const id=el('vente-prod')?.value;if(!id){if(el('vente-price'))el('vente-price').value='';calcVente();return;}const p=getProds().find(x=>x.id===id);if(p){if(el('vente-price'))el('vente-price').value=p.price||0;calcVente();}}
function calcVente(){const q=parseFloat(el('vente-qty')?.value)||0,p=parseFloat(el('vente-price')?.value)||0;setV('vente-total',fmt(q*p));}
async function addVente(){
  if(!currentShopId){toast('Ouvrez une boutique.','error');return;}
  const productId=el('vente-prod')?.value,qty=parseInt(el('vente-qty')?.value)||1;
  const price=parseFloat(el('vente-price')?.value)||0,payment=el('vente-pay')?.value,client=el('vente-client')?.value.trim();
  if(qty<1){toast('Quantité invalide.','error');return;}if(price<=0){toast('Prix invalide.','error');return;}
  const total=qty*price;
  try{
    if(productId){const p=getProds().find(x=>x.id===productId);if(p)await dbUpdate('products',productId,{stock:Math.max(0,(p.stock||0)-qty)});}
    await dbPush('ventes',{shopId:currentShopId,productId,qty,price,total,payment,client,date:today(),createdAt:Date.now()});
    await dbPush('transactions',{type:'revenu',amount:total,source:'Vente boutique',category:'Commerce',date:today(),createdAt:Date.now()});
    closeModal('modal-vente');['vente-qty','vente-price','vente-client'].forEach(id=>{const e=el(id);if(e)e.value='';});
    if(window.KashVoice&&KashVoice.isOn()) KashVoice.speak('Vente de '+fmtN(total)+' francs enregistrée.');
    toast('Vente enregistrée ✅','success');renderShopDetail();renderDash();
  }catch(e){toast('Erreur: '+e.message,'error');}
}
async function delShop(id){
  setV('conf-txt','Supprimer cette boutique et ses données ?');
  el('conf-btn').onclick=async()=>{
    await dbRemove('shops',id);
    for(const p of getProds().filter(x=>x.shopId===id)) await dbRemove('products',p.id);
    for(const v of getVentes().filter(x=>x.shopId===id)) await dbRemove('ventes',v.id);
    closeModal('modal-confirm');toast('Boutique supprimée','warning');
    if(currentShopId===id){currentShopId=null;el('shops-list-view').style.display='';el('shop-detail-view').style.display='none';}
    renderShops();
  };
  openModal('modal-confirm');
}

// ── ASSISTANT IA ──────────────────────────────────────────────
function buildPrompt() {
  const s=getMonthlyStats(), bal=getTotalBalance(), rate=s.income>0?Math.round((s.income-s.expense)/s.income*100):0;
  const expByCat={};
  getTxns().filter(t=>t.type==='depense').forEach(t=>{const k=t.category||'Autre';expByCat[k]=(expByCat[k]||0)+(t.amount||0);});
  const topCats=Object.entries(expByCat).sort((a,b)=>b[1]-a[1]).slice(0,3).map(e=>e[0]+'('+fmt(e[1])+')').join(', ');
  const pd=user?.profileDetail||{}, pr=user?.profile||'particulier';
  let ctx='';
  if(pr==='famille'){
    ctx='Famille de '+(pd.mem||'?')+' personnes dont '+(pd.enf||'0')+' enfants'+(pd.age?' (ages: '+pd.age+')':'')+'. ';
    if(pd.ecole) ctx+='Scolarisation: '+pd.ecole+'. ';
    if(pd.rev) ctx+='Revenus familiaux totaux: '+fmt(pd.rev)+(pd.revsrc?' ('+pd.revsrc+')':'')+'. ';
    if(pd.sco) ctx+='Budget scolarite mensuel: '+fmt(pd.sco)+'. ';
    if(pd.loy) ctx+='Loyer: '+fmt(pd.loy)+'. ';
    if(pd.elec) ctx+='Electricite: '+fmt(pd.elec)+'/mois. ';
    if(pd.eau) ctx+='Eau: '+fmt(pd.eau)+'/mois. ';
    if(pd.transp) ctx+='Transport enfants: '+fmt(pd.transp)+'/mois. ';
    if(pd.sante) ctx+='Sante famille: '+fmt(pd.sante)+'/mois. ';
    if(pd.vil) ctx+='Ville: '+pd.vil+'. ';
  } else if(pr==='commercant'){
    ctx='Commerce: '+(pd.typ||'?')+(pd.secteur?' ('+pd.secteur+')':'')+'. ';
    ctx+=(pd.nbboutiques||1)+' boutique(s)/point(s) de vente. '+(pd.emp||0)+' salarie(s). ';
    if(pd.an) ctx+=(pd.an)+' ans en activite. ';
    if(pd.ca) ctx+='CA mensuel: '+fmt(pd.ca)+'. ';
    if(pd.chg) ctx+='Charges: '+fmt(pd.chg)+'. ';
    if(pd.loyboutique) ctx+='Loyer boutique: '+fmt(pd.loyboutique)+'. ';
    if(pd.stock) ctx+='Valeur stock: '+fmt(pd.stock)+'. ';
    if(pd.fournisseur) ctx+='Approvisionnement: '+pd.fournisseur+'. ';
    if(pd.paiement) ctx+='Paiement clients: '+pd.paiement+'. ';
    if(pd.vil) ctx+='Localisation: '+pd.vil+'. ';
    // Données collectées via sondages comportementaux (observation reelle, pas declarative)
    if(pd.produit_phare) ctx+='Produit phare observe: '+pd.produit_phare+'. ';
    if(pd.fournisseur_type) ctx+='Mode reapprovisionnement: '+pd.fournisseur_type+'. ';
    if(pd.rythme_ventes) ctx+='Rythme de ventes: '+({stable:'stable toute annee',saisonnier:'forte saisonnalite',hebdomadaire:'varie selon jours semaine'}[pd.rythme_ventes]||pd.rythme_ventes)+'. ';
    if(pd.ambition_expansion) ctx+='Projet expansion: '+({expansion_prevue:'oui, prevu bientot',expansion_possible:'possible selon resultats',pas_expansion:'non, concentre sur boutique actuelle'}[pd.ambition_expansion]||pd.ambition_expansion)+'. ';
  } else if(pr==='entreprise'){
    ctx='Secteur: '+(pd.secteur||'?')+(pd.statut?' ('+pd.statut+')':'')+'. '+(pd.emp||0)+' employe(s). ';
    if(pd.an) ctx+=(pd.an)+' ans existence. ';
    if(pd.ca) ctx+='CA mensuel: '+fmt(pd.ca)+'. ';
    if(pd.chg) ctx+='Charges totales: '+fmt(pd.chg)+'. ';
    if(pd.masse) ctx+='Masse salariale: '+fmt(pd.masse)+'. ';
    if(pd.cap) ctx+='Capital: '+fmt(pd.cap)+'. ';
    if(pd.dette) ctx+='Dettes en cours: '+fmt(pd.dette)+'. ';
    if(pd.vil) ctx+='Siege: '+pd.vil+'. ';
  } else if(pr==='etudiant'){
    ctx='Etudiant'+(pd.niveau?' niveau '+pd.niveau:'')+', '+(pd.age||'?')+' ans. ';
    if(pd.bou) ctx+='Bourse: '+fmt(pd.bou)+'. ';
    if(pd.aut) ctx+='Autres revenus: '+fmt(pd.aut)+'. ';
    if(pd.loy) ctx+='Loyer: '+fmt(pd.loy)+'. ';
    if(pd.transp) ctx+='Transport: '+fmt(pd.transp)+'. ';
    if(pd.vil) ctx+='Ville: '+pd.vil+'. ';
  } else {
    if(pd.age) ctx+='Age: '+pd.age+' ans. ';
    if(pd.sit) ctx+='Situation: '+pd.sit+'. ';
    if(pd.rev) ctx+='Revenu estime: '+fmt(pd.rev)+'. ';
    if(pd.chg) ctx+='Charges fixes: '+fmt(pd.chg)+'. ';
    if(pd.loy) ctx+='Loyer: '+fmt(pd.loy)+'. ';
    if(pd.elec) ctx+='Electricite: '+fmt(pd.elec)+'/mois. ';
    if(pd.vil) ctx+='Ville: '+pd.vil+'. ';
  }
  if(pd.obj) ctx+='Objectif: '+pd.obj+'. ';
  const overBudget=getBudgets().filter(b=>getCatExpense(b.category)>b.limit);
  return 'Tu es KashBot, assistant financier pour utilisateurs Burkinabe et Ouest-Africains.\n\n'+
    'UTILISATEUR: '+(user?.name||'—')+' | Profil: '+pr+'\n'+
    'CONTEXTE: '+ctx+'\n\n'+
    'DONNEES FINANCIERES:\n'+
    '  Solde: '+fmt(bal)+(bal<0?' [NEGATIF - URGENT]':'')+'\n'+
    '  Revenus ce mois: '+fmt(s.income)+'\n'+
    '  Depenses ce mois: '+fmt(s.expense)+'\n'+
    '  Taux epargne: '+rate+'%'+(rate<10?' [FAIBLE]':rate>=20?' [BON]':' [ACCEPTABLE]')+'\n'+
    '  Top depenses: '+(topCats||'aucune')+'\n'+
    '  Objectifs actifs: '+getGoals().filter(g=>!g.completed).length+'\n'+
    '  Tontines actives: '+getTontines().filter(t=>t.status==='actif').length+'\n'+
    '  Boutiques: '+getShops().length+'\n'+
    (overBudget.length?'  Budgets depasses: '+overBudget.map(b=>b.category).join(', ')+'\n':'')+
    '\nREGLES:\n'+
    '1. Reponds TOUJOURS en francais chaleureux et adapte au contexte Burkinabe\n'+
    '2. Utilise les VRAIS chiffres dans tes reponses\n'+
    '3. Adapte tes conseils au profil '+pr+'\n'+
    '4. Unite: FCFA. References locales: SONABEL, ONEA, Orange Money, Moov Money, tontine\n'+
    '5. Si solde negatif: plan concret en 3 etapes\n'+
    '6. Si budget depasse: identifie et propose des solutions\n'+
    '7. Sois proactif: mentionne les problemes detectes\n'+
    '8. Reponds en 4 phrases max sauf demande explicite de plus de details.';
}

function renderAssistant(){updateAiAlerts();updateAiSuggs();updateOaiStatus();setTimeout(checkPendingChatSurvey,800);}

function updateAiSuggs(){
  const bal=getTotalBalance(),pr=user?.profile||'particulier';
  let chips;
  if(bal<0) chips=['🚨 Analyser mes dépenses','💡 Plan urgence','📉 Comment économiser','🆘 Redresser mes finances'];
  else if(pr==='famille') chips=['👨‍👩‍👧 Budget familial','📚 Scolarité enfants','🏥 Santé famille','🏠 Objectif logement'];
  else if(pr==='commercant'||pr==='entreprise') chips=['📦 Analyse mon stock','💰 Améliorer mes ventes','📈 Développer mon activité','🧾 Bilan boutique'];
  else if(pr==='etudiant') chips=['💰 Gérer ma bourse','📚 Budget étudiant','💡 Économiser','🎯 Mon premier objectif'];
  else chips=['📊 Analyse mes dépenses','💡 Conseils épargne','📅 Bilan du mois','🎯 Atteindre mon objectif'];
  setH('ai-suggs', chips.map(c=>'<div class="ai-sugg" onclick="aiQ(\''+c.replace(/'/g,'&#39;')+'\')">'+c+'</div>').join(''));
}

function updateAiAlerts(){
  const alerts=[];
  const s=getMonthlyStats();
  if(s.income>0&&s.expense/s.income>0.8) alerts.push({t:'warn',m:'Dépenses > 80% des revenus ce mois.'});
  getBudgets().forEach(b=>{const sp=getCatExpense(b.category);if(sp>b.limit)alerts.push({t:'danger',m:'Budget "'+b.category+'" dépassé de '+fmt(sp-b.limit)});});
  getGoals().filter(g=>g.deadline&&!g.completed).forEach(g=>{const d=Math.ceil((new Date(g.deadline)-new Date())/86400000);if(d<7&&d>=0)alerts.push({t:'warn',m:'Objectif "'+g.name+'" : '+d+'j restants !'});});
  setH('ai-alerts', alerts.length?alerts.map(a=>'<div class="alert-item '+a.t+'"><span style="font-size:14px;"><i class="fas '+(a.t==='danger'?'fa-circle-exclamation':'fa-triangle-exclamation')+'"></i></span><span class="alert-txt">'+a.m+'</span></div>').join(''):'<div class="f12 cf" style="padding:10px;"><i class="fas fa-circle-check"></i> Aucune alerte</div>');
}

function addAiMsg(role,text){
  const chat=el('ai-chat'),isBot=role==='bot';
  const div=document.createElement('div');div.className='ai-msg'+(isBot?'':' user');
  div.innerHTML='<div class="ai-mav '+(isBot?'bot':'usr')+'">'+(isBot?'<i class="fas fa-robot"></i>':'<i class="fas fa-user"></i>')+'</div><div class="ai-bubble">'+text+'</div>';
  chat.appendChild(div);chat.scrollTop=chat.scrollHeight;
  aiHistory.push({role:isBot?'assistant':'user',content:text.replace(/<[^>]+>/g,'')});
  if(aiHistory.length>40) aiHistory=aiHistory.slice(-40);
  try { localStorage.setItem('kash_chat_'+uid_, JSON.stringify(aiHistory)); } catch(e) {}
  if(isBot&&window.KashVoice&&KashVoice.isOn()) KashVoice.speak(text.replace(/<[^>]+>/g,''));
}

function showTyping(){
  const chat=el('ai-chat'),div=document.createElement('div');div.className='ai-msg';div.id='ai-typing';
  div.innerHTML='<div class="ai-mav bot"><i class="fas fa-robot"></i></div><div class="ai-bubble"><div class="ai-typing"><div class="ai-td"></div><div class="ai-td"></div><div class="ai-td"></div></div></div>';
  chat.appendChild(div);chat.scrollTop=chat.scrollHeight;
}
function removeTyping(){const e=el('ai-typing');if(e)e.remove();}

async function sendAiMsg(){
  if(aiLoading)return;
  const inp=el('ai-inp'),msg=inp?.value.trim();if(!msg)return;
  if(inp)inp.value='';addAiMsg('user',msg);await callAI(msg);
}
async function aiQ(q){if(el('ai-inp'))el('ai-inp').value=q;await sendAiMsg();}

async function getOaiKey(){
  // Local d'abord (fonctionne hors ligne)
  try { const local=localStorage.getItem('kash_oai_'+uid_); if(local) return atob(local); } catch(e){}
  // Sinon, si synchronisé, vérifier Firebase
  if(!user?.synced) return '';
  try{const snap=await get(ref(db,'users/'+uid_+'/openaiKey'));return snap.exists()?atob(snap.val()):'';}catch(e){return '';}
}

async function callAI(userMsg){
  const apiKey=await getOaiKey();
  if(!apiKey){addAiMsg('bot','⚠️ Clé API OpenAI non configurée. Allez dans <strong>Paramètres → OpenAI</strong>.');return;}
  aiLoading=true;showTyping();
  const sendBtn=el('ai-send');if(sendBtn)sendBtn.disabled=true;
  try{
    const messages=[{role:'system',content:buildPrompt()},...aiHistory.slice(-18),{role:'user',content:userMsg}];
    const resp=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+apiKey},body:JSON.stringify({model:'gpt-4o',max_tokens:600,messages})});
    if(!resp.ok){const m=resp.status===401?'❌ Clé API invalide.':resp.status===429?'⏳ Limite atteinte, patientez.':'❌ Erreur '+resp.status;removeTyping();addAiMsg('bot',m);}
    else{const d=await resp.json();const txt=(d.choices?.[0]?.message?.content)||'Désolé, réessayez.';removeTyping();addAiMsg('bot',txt.replace(/\n/g,'<br>'));}
  }catch(e){removeTyping();addAiMsg('bot','🌐 Connexion échouée. Vérifiez internet.');}
  aiLoading=false;if(sendBtn)sendBtn.disabled=false;
}

async function loadInsights(){
  const apiKey=await getOaiKey();
  if(!apiKey){setH('ai-insights','<div class="f12 cf">Clé OpenAI requise pour générer des insights.</div>');return;}
  setH('ai-insights','<div class="f12 cf">Analyse de vos données en cours… ⏳</div>');

  const pd=user?.profileDetail||{}, pr=user?.profile||'particulier';
  const s=getMonthlyStats(), bal=getTotalBalance();
  const rate=s.income>0?Math.round((s.income-s.expense)/s.income*100):0;

  // Top catégories de dépenses avec montants réels
  const expByCat={};
  getTxns().filter(t=>t.type==='depense').forEach(t=>{const k=t.category||'Autre';expByCat[k]=(expByCat[k]||0)+(t.amount||0);});
  const topCats=Object.entries(expByCat).sort((a,b)=>b[1]-a[1]).slice(0,5)
    .map(e=>e[0]+': '+fmt(e[1])).join(', ');

  // Budgets et dépassements concrets
  const budgetLines=getBudgets().map(b=>{
    const sp=getCatExpense(b.category);
    const pct=Math.round(sp/b.limit*100);
    return b.category+': '+fmt(sp)+'/'+fmt(b.limit)+' ('+pct+'%)';
  }).join(', ');

  // Objectifs avec progression réelle
  const goalLines=getGoals().map(g=>{
    const pct=g.target>0?Math.round(g.current/g.target*100):0;
    return g.name+': '+fmt(g.current)+'/'+fmt(g.target)+' ('+pct+'%)';
  }).join(', ');

  // Comparaison mois précédent (chiffres réels)
  const now=new Date(),tm=now.toISOString().slice(0,7);
  const pm=new Date(now);pm.setMonth(pm.getMonth()-1);const pmS=pm.toISOString().slice(0,7);
  const prevExp=getTxns().filter(t=>t.type==='depense'&&t.date?.startsWith(pmS)).reduce((a,t)=>a+(t.amount||0),0);
  const expTrend=prevExp>0?Math.round((s.expense-prevExp)/prevExp*100):null;

  // Données boutique si commerçant
  let shopData='';
  if(pr==='commercant'||pr==='entreprise'){
    const ventes=getVentes().filter(v=>v.date?.startsWith(tm));
    const ca=ventes.reduce((a,v)=>a+(v.total||0),0);
    const lowStock=getProds().filter(p=>p.stock<=(p.threshold||5)).length;
    shopData='Donnees boutique: CA ce mois='+fmt(ca)+', '+ventes.length+' ventes, '+lowStock+' produit(s) stock bas. ';
    if(pd.produit_phare) shopData+='Produit phare observe: '+pd.produit_phare+'. ';
    if(pd.rythme_ventes) shopData+='Rythme ventes: '+pd.rythme_ventes+'. ';
  }

  // Contexte profil détaillé (toutes les données déclarées + observées)
  let profileCtx='';
  Object.entries(pd).forEach(([k,v])=>{ if(v) profileCtx+=k+'='+v+'; '; });

  const prompt=
    'Tu es KashBot, analyste financier pour un '+pr+' Burkinabe. Analyse ces VRAIES donnees et donne 3 a 4 insights CONCRETS avec des CHIFFRES PRECIS (pas de generalites).\n\n'+
    'SOLDE ACTUEL: '+fmt(bal)+'\n'+
    'CE MOIS — Revenus: '+fmt(s.income)+' | Depenses: '+fmt(s.expense)+' | Taux epargne: '+rate+'%\n'+
    (expTrend!==null?'EVOLUTION DEPENSES vs mois precedent: '+(expTrend>=0?'+':'')+expTrend+'% (etait '+fmt(prevExp)+')\n':'')+
    'TOP CATEGORIES DEPENSES: '+(topCats||'aucune donnee')+'\n'+
    (budgetLines?'BUDGETS DEFINIS: '+budgetLines+'\n':'')+
    (goalLines?'OBJECTIFS EPARGNE: '+goalLines+'\n':'')+
    shopData+
    'PROFIL DETAILLE: '+(profileCtx||'non renseigne')+'\n\n'+
    'INSTRUCTIONS:\n'+
    '- Chaque insight DOIT citer un chiffre exact tire des donnees ci-dessus (montant, pourcentage, categorie)\n'+
    '- Pas de conseil generique du type "essayez d\'economiser" sans chiffre\n'+
    '- Si une categorie domine les depenses, le dire avec le montant\n'+
    '- Si un budget est proche/depasse, le signaler avec le pourcentage exact\n'+
    '- Si la tendance vs mois precedent est notable, la mentionner avec le %\n'+
    'Reponds UNIQUEMENT en JSON valide sans markdown: [{"icon":"emoji","titre":"titre court avec chiffre","texte":"analyse precise 1-2 phrases avec chiffres"}]';

  try{
    const resp=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+apiKey},body:JSON.stringify({model:'gpt-4o',max_tokens:600,messages:[{role:'user',content:prompt}]})});
    if(!resp.ok)throw new Error('err');
    const d=await resp.json();
    const txt=(d.choices?.[0]?.message?.content||'[]').replace(/```json|```/g,'').trim();
    const insights=JSON.parse(txt);
    setH('ai-insights', insights.map(i=>'<div class="insight-card"><div style="font-size:20px;margin-bottom:6px;">'+i.icon+'</div><div class="fw7 f12 mb8">'+i.titre+'</div><div class="f11 cm" style="line-height:1.5;">'+i.texte+'</div></div>').join(''));
  }catch(e){setH('ai-insights','<div class="f12 cf">Impossible de générer les insights. Vérifiez votre connexion et votre clé OpenAI.</div>');}
}

function clearAiChat(){aiHistory=[];setH('ai-chat','<div class="ai-msg"><div class="ai-mav bot"><i class="fas fa-robot"></i></div><div class="ai-bubble">Conversation effacée. Prêt pour vos questions ! 😊</div></div>');toast('Conversation effacée','info');}

// ── PARAMÈTRES ────────────────────────────────────────────────
function renderSettings(){
  if(!user)return;
  if(el('stg-name'))el('stg-name').value=user.name||'';
  if(el('stg-cur'))el('stg-cur').value=user.currency||'FCFA';
  if(el('stg-profile'))el('stg-profile').value=user.profile||'particulier';
  setV('stg-av-init',(user.name||'K').charAt(0).toUpperCase());
  const profileBadges={particulier:'👤 Particulier',commercant:'🏪 Commerçant',entreprise:'🏢 Entreprise',famille:'👨‍👩‍👧 Famille',etudiant:'🎓 Étudiant'};
  setV('stg-profile-badge', profileBadges[user.profile]||'—');
  setV('stg-cnt-txn',getTxns().length);setV('stg-cnt-shop',getShops().length);setV('stg-cnt-goal',getGoals().length);
  updateOaiStatus();applyTheme(user.theme||'dark');applyAccent(user.accent||'green');
  getOaiKey().then(k=>{const e=el('stg-oai');if(e&&k)e.value=k;});
  updatePendingDisplay();
  if(window.KashVoice){
    const on=KashVoice.isOn();
    const icon=el('voice-icon');if(icon)icon.className='fas '+(on?'fa-volume-high':'fa-volume-xmark');
    const icon2=el('voice-icon2');if(icon2)icon2.className='fas '+(on?'fa-volume-high':'fa-volume-xmark');
    setV('voice-label',on?'Vocal ON':'Vocal OFF');setV('voice-btn-lbl',on?'Désactiver':'Activer');
    const panel=el('voice-panel');if(panel)panel.style.display=on?'block':'none';
  }
  applyFabVisibility();
  applyVoiceFabVisibility();
}

async function saveSettings(){
  if(!user)return;
  const sn=el('stg-name');if(sn&&sn.value.trim())user.name=sn.value.trim();
  const sc=el('stg-cur');if(sc)user.currency=sc.value;
  const sp=el('stg-profile');if(sp)user.profile=sp.value;
  saveLocalUser(uid_, user);
  updateAvatars();setV('dash-name',user.name);buildNav();buildBotNav();
  if(user.synced){
    try{await update(uRef('profile'),{name:user.name,currency:user.currency,profile:user.profile});}catch(e){}
  }
  toast('Paramètres sauvegardés ✅','success');
}

async function changePIN(){
  const n=el('new-pin')?.value||'',c=el('conf-pin')?.value||'';
  if(n.length!==4){toast('PIN doit avoir 4 chiffres.','error');return;}if(n!==c){toast('Les PIN ne correspondent pas.','error');return;}
  const h=await hashPin(n);
  user.pin=h; saveLocalUser(uid_, user);
  if(user.synced){ try{await update(uRef('profile'),{pin:h});}catch(e){} }
  if(el('new-pin'))el('new-pin').value='';if(el('conf-pin'))el('conf-pin').value='';
  toast('PIN changé ✅','success');
}

async function saveOaiKey(){
  const k=el('stg-oai')?.value.trim()||'';if(!k){toast('Clé vide.','error');return;}
  try{
    // Stocker localement aussi pour usage hors-ligne
    localStorage.setItem('kash_oai_'+uid_, btoa(k));
    if(user.synced) await set(ref(db,'users/'+uid_+'/openaiKey'),btoa(k));
    toast('Clé sauvegardée ✅','success');updateOaiStatus();
  } catch(e){toast('Erreur: '+e.message,'error');}
}

function toggleOaiKey(){const inp=el('stg-oai'),icon=el('oai-eye-icon');if(!inp)return;if(inp.type==='password'){inp.type='text';if(icon)icon.className='fas fa-eye-slash';}else{inp.type='password';if(icon)icon.className='fas fa-eye';}}

async function testOaiKey(){
  const key=el('stg-oai')?.value.trim()||await getOaiKey();if(!key){toast('Saisissez une clé.','error');return;}
  toast('Test en cours…','info');
  try{const r=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},body:JSON.stringify({model:'gpt-4o',max_tokens:5,messages:[{role:'user',content:'Hi'}]})});
  if(r.ok){setOaiStatus('ok','✅ Clé valide');toast('Clé API valide ✅','success');}else{setOaiStatus('err','❌ Clé invalide');toast('Clé invalide.','error');}}
  catch(e){setOaiStatus('err','❌ Erreur réseau');toast('Erreur réseau.','error');}
}

function setOaiStatus(state,txt){const d=el('oai-dot'),t=el('oai-txt');if(d)d.className='oai-dot '+state;if(t)t.textContent=txt;}
async function updateOaiStatus(){const k=await getOaiKey();if(k)setOaiStatus('ok','Clé configurée ✓');else setOaiStatus('unk','Non configurée');const bs=el('bot-status');if(bs)bs.textContent=k?'● En ligne':'● Clé requise';}

function confirmReset(){
  setV('conf-txt','Supprimer TOUTES vos données locales ? Action irréversible.');
  el('conf-btn').onclick=async()=>{
    if(user.synced){
      const cols=['transactions','goals','budgets','reminders','shops','products','ventes','tontines'];
      for(const col of cols){try{await remove(ref(db,'users/'+uid_+'/'+col));}catch(e){}}
    }
    closeModal('modal-confirm');toast('Données réinitialisées','warning');
    data={transactions:[],goals:[],budgets:[],reminders:[],shops:[],products:[],ventes:[],tontines:[]};
    saveLocalData(uid_); resetPendingCount();
    renderDash();renderSettings();
  };
  openModal('modal-confirm');
}

function exportJSON(){
  const d={user,transactions:getTxns(),goals:getGoals(),budgets:getBudgets(),reminders:getReminders(),shops:getShops(),products:getProds(),ventes:getVentes(),tontines:getTontines(),exportedAt:new Date().toISOString()};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:'application/json'}));a.download='kashham_backup_'+today()+'.json';a.click();toast('Export JSON ✅','success');
}

// ── VOCAL ─────────────────────────────────────────────────────
function setVoiceRate(val){
  if(window.KashVoice) KashVoice.setRate(parseFloat(val));
}

// ── CHART ENGINE (built-in, no deps) ─────────────────────────
(function(G){
  'use strict';
  var inst=[];
  function Chart(canvas,config){
    this.canvas=canvas;this.config=config;this.ctx=canvas.getContext('2d');this._af=null;
    inst.push(this);this._draw(true);
  }
  Chart.prototype.destroy=function(){
    if(this._af)cancelAnimationFrame(this._af);
    var i=inst.indexOf(this);if(i>-1)inst.splice(i,1);
    this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
  };
  Chart.prototype._draw=function(animate){
    var self=this,cfg=this.config,type=cfg.type,dur=(cfg.options?.animation?.duration)||700;
    var prog=animate?0:1,start=null;
    var step=function(ts){
      if(!start)start=ts;
      prog=Math.min((ts-start)/dur,1);
      var p=1-Math.pow(1-prog,4);
      if(type==='bar')self._bar(p);else if(type==='doughnut')self._donut(p);
      if(prog<1)self._af=requestAnimationFrame(step);
    };
    if(animate)requestAnimationFrame(step);
    else{if(type==='bar')this._bar(1);else if(type==='doughnut')this._donut(1);}
  };
  Chart.prototype._bar=function(p){
    var cv=this.canvas,ctx=this.ctx,cfg=this.config,data=cfg.data;
    var dpr=window.devicePixelRatio||1;
    var W=cv.clientWidth||cv.offsetWidth||300,H=cv.clientHeight||cv.offsetHeight||120;
    if(cv.width!==W*dpr){cv.width=W*dpr;cv.height=H*dpr;ctx.scale(dpr,dpr);}
    ctx.clearRect(0,0,W,H);
    var labels=data.labels||[],datasets=data.datasets||[],nG=labels.length;if(!nG)return;
    var all=[];datasets.forEach(function(ds){(ds.data||[]).forEach(function(v){all.push(v||0);});});
    var maxV=Math.max.apply(null,all)||1;
    var pL=32,pR=6,pT=6,pB=18,cW=W-pL-pR,cH=H-pT-pB;
    var textColor=getComputedStyle(document.documentElement).getPropertyValue('--text3').trim()||'#4d617a';
    ctx.fillStyle=textColor;ctx.font='9px Plus Jakarta Sans,sans-serif';ctx.textAlign='right';ctx.textBaseline='middle';
    for(var s2=0;s2<=4;s2++){var yv=maxV*s2/4,yp=pT+cH-cH*s2/4;ctx.fillText(yv>999?Math.round(yv/1000)+'k':Math.round(yv)+'',pL-4,yp);ctx.strokeStyle='rgba(255,255,255,.04)';ctx.beginPath();ctx.moveTo(pL,yp);ctx.lineTo(pL+cW,yp);ctx.stroke();}
    var nDS=datasets.length,gW=cW/nG,gap=4,bW=Math.max(4,(gW-gap*(nDS+1))/nDS);
    datasets.forEach(function(ds,di){
      ctx.fillStyle=ds.backgroundColor||'rgba(0,229,160,.75)';
      for(var gi=0;gi<nG;gi++){var v=(ds.data[gi]||0)*p,bH=cH*v/maxV,x=pL+gi*gW+gap*(di+1)+di*bW,y=pT+cH-bH,r=Math.min(ds.borderRadius||4,bH/2);
      if(bH<1)continue;
      ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+bW-r,y);ctx.quadraticCurveTo(x+bW,y,x+bW,y+r);ctx.lineTo(x+bW,y+bH);ctx.lineTo(x,y+bH);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();ctx.fill();}
    });
    ctx.fillStyle=textColor;ctx.textAlign='center';ctx.textBaseline='top';
    for(var gi2=0;gi2<nG;gi2++)ctx.fillText(labels[gi2]||'',pL+gi2*gW+gW/2,pT+cH+3);
  };
  Chart.prototype._donut=function(p){
    var cv=this.canvas,ctx=this.ctx,cfg=this.config,data=cfg.data;
    var dpr=window.devicePixelRatio||1;
    var W=cv.clientWidth||cv.offsetWidth||200,H=cv.clientHeight||cv.offsetHeight||200;
    if(cv.width!==W*dpr){cv.width=W*dpr;cv.height=H*dpr;ctx.scale(dpr,dpr);}
    ctx.clearRect(0,0,W,H);
    var ds=data.datasets||[];if(!ds.length||!ds[0].data.length)return;
    var vals=ds[0].data,colors=ds[0].backgroundColor||[];
    var total=vals.reduce(function(a,b){return a+(b||0);},0);if(!total)return;
    var cx=W/2,cy=H/2-8,R=Math.min(cx,cy)*0.82;
    var cut=cfg.options?.cutout||'65%';
    var rr=typeof cut==='string'&&cut.endsWith('%')?R*parseFloat(cut)/100:cut;
    var angle=-Math.PI/2;
    vals.forEach(function(v,i){
      var sl=(v/total)*Math.PI*2*p;
      ctx.beginPath();ctx.arc(cx,cy,R,angle,angle+sl);ctx.arc(cx,cy,rr,angle+sl,angle,true);ctx.closePath();
      ctx.fillStyle=colors[i]||'#888';ctx.fill();
      if(ds[0].borderWidth){ctx.strokeStyle=ds[0].borderColor||'var(--bg)';ctx.lineWidth=ds[0].borderWidth;ctx.stroke();}
      angle+=sl;
    });
    var lo=cfg.options?.plugins?.legend;
    if(lo&&lo.position==='bottom'){
      var lbs=data.labels||[],cols=Math.ceil(lbs.length/2),lH=14;
      ctx.font='9px Plus Jakarta Sans,sans-serif';ctx.textBaseline='middle';
      var textColor2=lo.labels?.color||'#8a9bbf';
      lbs.forEach(function(lbl,i){var row=Math.floor(i/cols),col=i%cols,bx=6+col*(W/cols),by=H-20+row*lH;ctx.fillStyle=colors[i]||'#888';ctx.fillRect(bx,by-3,8,8);ctx.fillStyle=textColor2;ctx.fillText(lbl,bx+12,by+1);});
    }
  };
  G.Chart=Chart;
})(window);

// ── INIT ──────────────────────────────────────────────────────
// ── RACCOURCIS CLAVIER (Desktop uniquement) ───────────────────
document.addEventListener('keydown', function(e) {
  // Ignorer si on tape dans un champ
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
  // Ignorer si un modal est ouvert
  if (document.querySelector('.modal-ov.open')) {
    if (e.key === 'Escape') document.querySelectorAll('.modal-ov.open').forEach(function(m){ m.classList.remove('open'); });
    return;
  }
  switch(e.key) {
    case 'h': case 'H': if(!e.ctrlKey&&!e.metaKey) showPage('dashboard'); break;
    case 'r': case 'R': if(!e.ctrlKey&&!e.metaKey) showPage('income'); break;
    case 'd': case 'D': if(!e.ctrlKey&&!e.metaKey) showPage('expense'); break;
    case 'i': case 'I': if(!e.ctrlKey&&!e.metaKey) showPage('history'); break;
    case 'b': case 'B': if(!e.ctrlKey&&!e.metaKey) showPage('bilan'); break;
    case 'o': case 'O': if(!e.ctrlKey&&!e.metaKey) showPage('goals'); break;
    case 'p': case 'P': if(!e.ctrlKey&&!e.metaKey) showPage('planning'); break;
    case 'a': case 'A': if(!e.ctrlKey&&!e.metaKey) showPage('assistant'); break;
    case 'n': case 'N': if(!e.ctrlKey&&!e.metaKey) openModal('modal-qa'); break;
    case '?':
      toast('Raccourcis: H=Accueil R=Revenu D=Dépense I=Historique B=Bilan O=Objectifs P=Planning A=Assistant N=Nouveau', 'info', 5000);
      break;
  }
});

document.addEventListener('DOMContentLoaded', async function(){
  buildCountries();
  setLoad(60,'Chargement…');

  // Vérifier la session locale en cours (instantané, aucun réseau)
  const savedId=localStorage.getItem('kash_uid');
  if(savedId){
    const localUser=loadLocalUser(savedId);
    if(localUser){
      uid_=savedId; user=localUser;
      el('loading').style.display='none'; el('auth').style.display='flex';
      loginPin='';updateDots('dots-login',0);setV('err-login','');
      setV('login-greeting','Bon retour '+user.name+' 👋');
      showStep('step-login'); return;
    }
  }
  setLoad(100,'Prêt !');
  await new Promise(r=>setTimeout(r,150));
  el('loading').style.display='none';el('auth').style.display='flex';
  showStep('step-phone');
});

// ── EXPOSE ────────────────────────────────────────────────────
Object.assign(window,{
  stepPhone,selectProfile,stepProfile,stepDetail,stepName,
  handlePin,doReset,doLogout,
  pinPress,pinDelete,toggleCountryDD,filterCountries,pickCountry,
  showPage,openSidebar,closeSidebar,openModal,closeModal,
  setTheme,setAccent,
  addIncome,addExpense,
  setFilter,renderHistory,editTxn,saveEditTxn,deleteTxn,exportCSV,
  addBudget,delBudget,addReminder,delReminder,
  setGoalEmoji,saveGoal,openGoalAdd,addToGoal,editGoal,delGoal,
  addTonMember,renderTonPreview,createTontine,openTonDetail,backToTontines,addTonMemberDB,saveVersement,markTonTourPaid,payTonMember,
  selShopColor,createShop,openShopDetail,backToShops,openStock,updateStock,addProduct,autoFillVente,calcVente,addVente,delShop,
  uploadAvatar,uploadShopImg,uploadProdImg,
  sendAiMsg,aiQ,loadInsights,clearAiChat,
  saveSettings,changePIN,saveOaiKey,toggleOaiKey,testOaiKey,confirmReset,exportJSON,
  toggleVoice,setVoiceRate,
  doFirstSync,dismissSyncBanner,doForcedSync,doManualSync,
  toggleFsCountryDD,filterFsCountries,pickFsCountry,
  toggleFabVisible,toggleVoiceFabVisible,
  answerSurveyPopup,dismissSurveyPopup,answerSurveyChat,
  suggestVoice,
});
function suggestVoice() {
  // Suggestion douce une seule fois - toast avec bouton action
  if(!uid_) return;
  localStorage.setItem('kash_voice_suggested_'+uid_, 'true');
  const t=document.createElement('div');
  t.className='toast info show';
  t.style.cssText='pointer-events:auto;cursor:pointer;max-width:320px;';
  t.innerHTML='<div class="toast-ico"><i class="fas fa-volume-high"></i></div><div class="toast-msg"><strong>Lecture vocale disponible</strong><br><small>Activez-la dans Paramètres → Accessibilité</small></div><button onclick="this.parentNode.remove()" style="background:none;border:none;color:var(--text3);padding:4px 8px;cursor:pointer;font-size:16px;">×</button>';
  el('toasts').appendChild(t);
  setTimeout(()=>{ t.classList.remove('show'); setTimeout(()=>t.parentNode?.removeChild(t),400); }, 6000);
}

function toggleVoice() {
  if (!window.KashVoice) return;
  var on = KashVoice.toggle();
  // Persister l'état dans localStorage
  if(uid_) localStorage.setItem('kash_voice_enabled_'+uid_, on ? 'true' : 'false');
  // Afficher/masquer le bouton FAB vocal
  var vfw = document.getElementById('voice-fab-wrap');
  if(vfw) vfw.style.display = on ? 'block' : 'none';
  var icon  = document.getElementById('voice-icon');  if (icon)  icon.className  = 'fas ' + (on ? 'fa-volume-high' : 'fa-volume-xmark');
  var icon2 = document.getElementById('voice-icon2'); if (icon2) icon2.className = 'fas ' + (on ? 'fa-volume-high' : 'fa-volume-xmark');
  var fab   = document.getElementById('voice-fab');   if (fab)   fab.classList.toggle('on', on);
  var lbl   = document.getElementById('voice-label');    if (lbl)   lbl.textContent   = on ? 'Vocal ON' : 'Vocal OFF';
  var blbl  = document.getElementById('voice-btn-lbl');  if (blbl)  blbl.textContent  = on ? 'Désactiver' : 'Activer';
  var panel = document.getElementById('voice-panel');    if (panel) panel.style.display = on ? 'block' : 'none';
  toast(on ? 'Lecture vocale activée 🔊' : 'Lecture vocale désactivée', on ? 'success' : 'info');
}

// ── VISIBILITÉ DES BOUTONS FLOTTANTS ──────────────────────────
function isFabVisible()      { return localStorage.getItem('kash_fab_visible')   !== 'false'; }
function isVoiceFabVisible() { return localStorage.getItem('kash_voicefab_visible') !== 'false'; }

function applyFabVisibility() {
  const fab=document.querySelector('.fab');
  const on=isFabVisible();
  if(fab) fab.classList.toggle('hidden', !on);
  const icon=el('fab-toggle-icon'); if(icon) icon.className='fas '+(on?'fa-eye':'fa-eye-slash');
}
function applyVoiceFabVisibility() {
  const wrap=el('voice-fab-wrap');
  const on=isVoiceFabVisible();
  if(wrap) wrap.classList.toggle('hidden', !on);
  const icon=el('voice-fab-toggle-icon'); if(icon) icon.className='fas '+(on?'fa-eye':'fa-eye-slash');
}
function toggleFabVisible() {
  const on=!isFabVisible();
  localStorage.setItem('kash_fab_visible', on);
  applyFabVisibility();
  toast(on?'Bouton ajout rapide affiché':'Bouton ajout rapide masqué','info');
}
function toggleVoiceFabVisible() {
  const on=!isVoiceFabVisible();
  localStorage.setItem('kash_voicefab_visible', on);
  applyVoiceFabVisibility();
  toast(on?'Bouton vocal affiché':'Bouton vocal masqué','info');
}



