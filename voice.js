// KASHHAM v7 — voice.js — Module vocal Web Speech API
// Tall Abdoul Souaibou · Anony'x Dev 🇧🇫

const KashVoice = (function () {
  let synth = null, voices = [], best = null;
  let queue = [], speaking = false, on = false;
  let rate = 1.0, pitch = 1.0, vol = 1.0;

  function loadVoices() {
    if (!synth) return;
    voices = synth.getVoices();
    best = voices.find(v => v.lang === 'fr-FR' && v.localService)
        || voices.find(v => v.lang === 'fr-FR')
        || voices.find(v => v.lang.startsWith('fr'))
        || null;
  }

  function init() {
    if (!('speechSynthesis' in window)) return false;
    synth = window.speechSynthesis;
    loadVoices();
    if (synth.onvoiceschanged !== undefined) synth.onvoiceschanged = loadVoices;
    on = localStorage.getItem('kash_voice') === 'true';
    updateUI(on);
    return true;
  }

  function speak(text, priority, cb) {
    if (!on || !synth) { if (cb) cb(); return; }
    var clean = (text || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (!clean) { if (cb) cb(); return; }
    if (priority === 'high') { synth.cancel(); queue = []; speaking = false; }
    queue.push({ text: clean, cb: cb });
    if (!speaking) run();
  }

  function run() {
    if (!synth || !queue.length) { speaking = false; return; }
    speaking = true;
    var item = queue.shift();
    var u = new SpeechSynthesisUtterance(item.text);
    u.lang = 'fr-FR'; u.rate = rate; u.pitch = pitch; u.volume = vol;
    if (best) u.voice = best;
    u.onend = function () { speaking = false; if (item.cb) item.cb(); run(); };
    u.onerror = function () { speaking = false; run(); };
    synth.speak(u);
  }

  function stop() { if (synth) synth.cancel(); queue = []; speaking = false; }

  function toggle() {
    on = !on;
    localStorage.setItem('kash_voice', on);
    updateUI(on);
    if (on) speak('Mode vocal activé. Kashham va lire toutes vos actions.', 'high');
    else stop();
    return on;
  }

  function updateUI(state) {
    var icon = document.getElementById('voice-icon');
    var lbl  = document.getElementById('voice-label');
    var dot  = document.getElementById('voice-dot');
    if (icon) icon.className = state ? 'fas fa-volume-high' : 'fas fa-volume-xmark';
    if (lbl)  lbl.textContent = state ? 'Vocal ON' : 'Vocal OFF';
    if (dot)  dot.style.background = state ? 'var(--accent)' : 'var(--text3)';
  }

  function page(id) {
    var msgs = {
      dashboard: 'Tableau de bord. Votre résumé financier.',
      income:    'Ajout d\'un revenu.',
      expense:   'Ajout d\'une dépense.',
      history:   'Historique de vos transactions.',
      bilan:     'Bilan financier.',
      planning:  'Planification et budgets.',
      goals:     'Objectifs d\'épargne.',
      tontines:  'Gestion des tontines.',
      boutiques: 'Mes boutiques.',
      assistant: 'Assistant KashBot.',
      parametres:'Paramètres.'
    };
    if (msgs[id]) speak(msgs[id], 'high');
  }

  function txn(type, amount, cat) {
    var s = new Intl.NumberFormat('fr-FR').format(Math.round(amount));
    if (type === 'revenu')
      speak('Revenu enregistré. ' + s + ' francs CFA. Catégorie : ' + cat + '.', 'high');
    else
      speak('Dépense enregistrée. ' + s + ' francs CFA. Catégorie : ' + cat + '.', 'high');
  }

  function toast(msg, type) {
    if (type === 'error' || type === 'warning') speak(msg, 'high');
    else speak(msg);
  }

  function isOn() { return on; }
  function setRate(v)  { rate  = v; }
  function setVol(v)   { vol   = v; }

  return { init, speak, stop, toggle, updateUI, page, txn, toast, isOn, setRate, setVol };
})();

window.KashVoice = KashVoice;
