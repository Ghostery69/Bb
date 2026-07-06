// KASHHAM — boutique.js
// Gestion boutique autonome, reliée au localStorage Kashham
// Tall Abdoul Souaibou · Anony'x Dev 🇧🇫

// ── ÉTAT ─────────────────────────────────────────────────────
var shopId = null;
var uid    = null;
var shop   = null;
var produits = [];
var ventes   = [];
var kData    = null; // données Kashham globales
var cart     = []; // [{prodId, name, price, cost, qty}]
var selPayMode = 'Espèces';
var stockFilter = 'all';
var prodImgUrl = '';
var chartInst = null;

// ── UTILS ─────────────────────────────────────────────────────
function el(id) { return document.getElementById(id); }
function setV(id, v) { var e = el(id); if (e) e.textContent = v; }
function setH(id, v) { var e = el(id); if (e) e.innerHTML = v; }
function uid_gen() { return Date.now().toString(36) + Math.random().toString(36).slice(2,6); }
function today() { return new Date().toISOString().split('T')[0]; }
function moPfx() { var d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); }
function fmt(n) { return new Intl.NumberFormat('fr-BF').format(Math.round(n||0)) + ' FCFA'; }
function fmtN(n) { return new Intl.NumberFormat('fr-BF').format(Math.round(n||0)); }

// ── PERSISTANCE (même localStorage que Kashham) ───────────────
function loadKashData() {
  if (!uid) return;
  try {
    var raw = localStorage.getItem('kash_data_' + uid);
    kData = raw ? JSON.parse(raw) : {transactions:[],goals:[],budgets:[],reminders:[],shops:[],products:[],ventes:[],tontines:[]};
    produits = (kData.products || []).filter(function(p) { return p.shopId === shopId; });
    ventes   = (kData.ventes   || []).filter(function(v) { return v.shopId === shopId; });
    shop     = (kData.shops    || []).find(function(s) { return s.id === shopId; }) || null;
  } catch(e) {
    kData = {transactions:[],goals:[],budgets:[],reminders:[],shops:[],products:[],ventes:[],tontines:[]};
  }
}

function saveKashData() {
  if (!uid || !kData) return;
  try { localStorage.setItem('kash_data_' + uid, JSON.stringify(kData)); } catch(e) {}
}

function pushProduct(prod) {
  if (!kData.products) kData.products = [];
  var idx = kData.products.findIndex(function(p) { return p.id === prod.id; });
  if (idx >= 0) kData.products[idx] = prod;
  else kData.products.push(prod);
  saveKashData();
  loadKashData();
}

function pushVente(vente) {
  if (!kData.ventes) kData.ventes = [];
  kData.ventes.push(vente);
  // Ajouter aussi en transaction revenu pour Kashham principal
  if (!kData.transactions) kData.transactions = [];
  kData.transactions.push({
    id: uid_gen(), type: 'revenu', amount: vente.total,
    source: 'Vente — ' + (shop ? shop.name : 'Boutique'),
    category: 'Commerce', date: vente.date, createdAt: Date.now(),
    shopId: shopId
  });
  saveKashData();
  loadKashData();
  trackPending();
}

function removeProduct(prodId) {
  kData.products = (kData.products || []).filter(function(p) { return p.id !== prodId; });
  saveKashData();
  loadKashData();
}

// Suivi des changements en attente de sync (même système que Kashham)
function pendingKey() { return 'kash_pending_' + uid; }
function trackPending() {
  try {
    var n = parseInt(localStorage.getItem(pendingKey()) || '0') + 1;
    localStorage.setItem(pendingKey(), String(n));
  } catch(e) {}
}

// ── TOAST ─────────────────────────────────────────────────────
function toast(msg, type, dur) {
  type = type || 'success'; dur = dur || 2800;
  var icons = {success:'fa-check',error:'fa-xmark',info:'fa-info'};
  var t = document.createElement('div');
  t.className = 'b-toast ' + type;
  t.innerHTML = '<div class="b-toast-ico"><i class="fas ' + (icons[type]||'fa-info') + '"></i></div><span>' + msg + '</span>';
  el('b-toasts').appendChild(t);
  requestAnimationFrame(function() { requestAnimationFrame(function() { t.classList.add('show'); }); });
  setTimeout(function() {
    t.classList.remove('show');
    setTimeout(function() { t.parentNode && t.parentNode.removeChild(t); }, 380);
  }, dur);
}

// ── MODALS ────────────────────────────────────────────────────
function openModal(id) {
  var o = el(id); if (!o) return;
  o.classList.add('open'); document.body.style.overflow = 'hidden';
}
function closeModal(id) {
  var o = el(id); if (!o) return;
  o.classList.remove('open'); document.body.style.overflow = '';
}
document.addEventListener('click', function(e) {
  if (e.target.classList.contains('b-modal-ov')) {
    e.target.classList.remove('open');
    document.body.style.overflow = '';
  }
});

// ── TABS ──────────────────────────────────────────────────────
function switchTab(name) {
  document.querySelectorAll('.b-tab').forEach(function(t) { t.classList.toggle('active', t.dataset.tab === name); });
  document.querySelectorAll('.b-section').forEach(function(s) { s.classList.toggle('active', s.id === 'tab-' + name); });
  el('b-fab').style.display = (name === 'produits') ? 'block' : 'none';
  if (name === 'caisse')   renderCaisse();
  if (name === 'stock')    renderStock();
  if (name === 'perfs')    renderPerfs();
  if (name === 'produits') renderProduitsManage();
}

// ── CAISSE ────────────────────────────────────────────────────
function renderCaisse() {
  var q = (el('c-search') ? el('c-search').value : '').toLowerCase().trim();
  var prods = produits.filter(function(p) {
    return !q || p.name.toLowerCase().includes(q);
  });
  // Stats du jour
  var today_ = today();
  var ventesJour = ventes.filter(function(v) { return v.date === today_; });
  var caJour = ventesJour.reduce(function(s, v) { return s + (v.total || 0); }, 0);
  var nbJour = ventesJour.length;
  var stockBas = produits.filter(function(p) { return p.stock <= (p.threshold || 5) && p.stock > 0; }).length;
  var rupture  = produits.filter(function(p) { return p.stock <= 0; }).length;
  setH('c-stats',
    '<div class="b-stat green"><div class="b-stat-val">' + fmtN(caJour) + '</div><div class="b-stat-lbl">CA aujourd\'hui</div></div>' +
    '<div class="b-stat"><div class="b-stat-val">' + nbJour + '</div><div class="b-stat-lbl">Ventes</div></div>' +
    '<div class="b-stat ' + (rupture > 0 ? 'red' : stockBas > 0 ? 'gold' : '') + '"><div class="b-stat-val">' + (rupture + stockBas) + '</div><div class="b-stat-lbl">Stock critique</div></div>'
  );
  // Grille produits
  if (!prods.length) {
    setH('c-prod-grid', '<div style="grid-column:1/-1;" class="b-empty"><div class="b-empty-ico">📦</div><div class="b-empty-txt">Aucun produit</div><div class="b-empty-sub">Ajoutez vos produits dans l\'onglet Produits</div></div>');
    return;
  }
  setH('c-prod-grid', prods.map(function(p) {
    var sc = p.stock <= 0 ? 'empty' : p.stock <= (p.threshold || 5) ? 'low' : '';
    var inCart = cart.find(function(c) { return c.prodId === p.id; });
    var sel = inCart ? 'selected' : '';
    var imgHtml = p.img ? '<img src="' + p.img + '">' : '<i class="fas fa-box" style="color:var(--text3);"></i>';
    return '<div class="b-prod-card ' + sel + ' ' + (p.stock <= 0 ? 'rupture' : p.stock <= (p.threshold||5) ? 'low-stock' : '') +
      '" onclick="toggleCart(\'' + p.id + '\')">' +
      '<div class="b-prod-img">' + imgHtml + '</div>' +
      '<div class="b-prod-name">' + p.name + '</div>' +
      '<div class="b-prod-price">' + fmtN(p.price || 0) + ' F</div>' +
      '<div class="b-prod-stock ' + sc + '">' + (p.stock <= 0 ? 'Épuisé' : p.stock + ' en stock') + '</div>' +
      (inCart ? '<div style="position:absolute;top:6px;left:8px;background:var(--accent);color:var(--accent-text);border-radius:50%;width:20px;height:20px;font-size:11px;font-weight:900;display:flex;align-items:center;justify-content:center;">' + inCart.qty + '</div>' : '') +
      '</div>';
  }).join(''));
  renderCart();
}

function toggleCart(prodId) {
  var prod = produits.find(function(p) { return p.id === prodId; });
  if (!prod) return;
  if (prod.stock <= 0) { toast('Produit épuisé', 'error'); return; }
  var idx = cart.findIndex(function(c) { return c.prodId === prodId; });
  if (idx >= 0) {
    cart[idx].qty++;
    if (cart[idx].qty > prod.stock) { toast('Stock insuffisant (' + prod.stock + ' disponibles)', 'error'); cart[idx].qty = prod.stock; }
  } else {
    cart.push({ prodId: prodId, name: prod.name, price: prod.price || 0, cost: prod.cost || 0, qty: 1 });
  }
  renderCaisse();
}

function changeQty(prodId, delta) {
  var idx = cart.findIndex(function(c) { return c.prodId === prodId; });
  if (idx < 0) return;
  cart[idx].qty = Math.max(0, cart[idx].qty + delta);
  if (cart[idx].qty === 0) cart.splice(idx, 1);
  renderCaisse();
}

function clearCart() { cart = []; renderCaisse(); }

function renderCart() {
  if (!cart.length) {
    setH('cart-items', '<div class="b-cart-empty">Touchez un produit pour l\'ajouter</div>');
    setV('cart-total', '0 FCFA');
    el('btn-encaisser').disabled = true;
    return;
  }
  var total = cart.reduce(function(s, c) { return s + c.price * c.qty; }, 0);
  setH('cart-items', cart.map(function(c) {
    return '<div class="b-cart-item">' +
      '<div class="b-cart-item-name">' + c.name + '</div>' +
      '<div class="b-cart-qty-wrap">' +
        '<button class="b-qty-btn" onclick="changeQty(\'' + c.prodId + '\',-1)">−</button>' +
        '<span class="b-cart-qty">' + c.qty + '</span>' +
        '<button class="b-qty-btn" onclick="changeQty(\'' + c.prodId + '\',1)">+</button>' +
      '</div>' +
      '<span class="b-cart-subtotal">' + fmtN(c.price * c.qty) + ' F</span>' +
      '</div>';
  }).join(''));
  setV('cart-total', fmt(total));
  el('btn-encaisser').disabled = false;
}

function openEncaisser() {
  var total = cart.reduce(function(s, c) { return s + c.price * c.qty; }, 0);
  setV('enc-total', fmt(total));
  el('enc-client').value = '';
  el('enc-note').value = '';
  selPayMode = 'Espèces';
  document.querySelectorAll('.b-pay-opt').forEach(function(o) { o.classList.toggle('sel', o.textContent.includes('Espèces')); });
  openModal('modal-encaisser');
}

function selPay(elem, mode) {
  selPayMode = mode;
  document.querySelectorAll('.b-pay-opt').forEach(function(o) { o.classList.remove('sel'); });
  elem.classList.add('sel');
}

function confirmerVente() {
  if (!cart.length) return;
  var total = cart.reduce(function(s, c) { return s + c.price * c.qty; }, 0);
  var v = {
    id: uid_gen(), shopId: shopId, date: today(), total: total,
    payment: selPayMode, client: el('enc-client').value.trim(),
    note: el('enc-note').value.trim(), items: cart.map(function(c) {
      return { prodId: c.prodId, name: c.name, qty: c.qty, price: c.price };
    }), createdAt: Date.now()
  };
  // Déduire le stock de chaque produit vendu
  cart.forEach(function(c) {
    var prod = (kData.products || []).find(function(p) { return p.id === c.prodId; });
    if (prod) { prod.stock = Math.max(0, (prod.stock || 0) - c.qty); }
  });
  pushVente(v);
  cart = [];
  closeModal('modal-encaisser');
  toast('Vente de ' + fmt(total) + ' enregistrée ✅', 'success');
  renderCaisse();
}

// ── STOCK ─────────────────────────────────────────────────────
function setStockFilter(f, elem) {
  stockFilter = f;
  document.querySelectorAll('.b-chip').forEach(function(c) { c.classList.remove('active'); });
  if (elem) elem.classList.add('active');
  renderStock();
}

function renderStock() {
  var prods = produits.slice();
  if (stockFilter === 'low')   prods = prods.filter(function(p) { return p.stock > 0 && p.stock <= (p.threshold || 5); });
  if (stockFilter === 'empty') prods = prods.filter(function(p) { return p.stock <= 0; });
  if (!prods.length) {
    setH('stock-list', '<div class="b-empty"><div class="b-empty-ico">' + (stockFilter === 'empty' ? '✅' : '📦') + '</div><div class="b-empty-txt">' + (stockFilter === 'empty' ? 'Aucune rupture' : stockFilter === 'low' ? 'Aucun stock bas' : 'Aucun produit') + '</div></div>');
    return;
  }
  setH('stock-list', prods.map(function(p) {
    var sc = p.stock <= 0 ? 'empty' : p.stock <= (p.threshold || 5) ? 'low' : 'ok';
    var sl = p.stock <= 0 ? 'Rupture' : p.stock + ' en stock' + (p.stock <= (p.threshold||5) ? ' ⚠' : '');
    var pct = p.threshold > 0 ? Math.min(p.stock / (p.threshold * 2) * 100, 100) : 100;
    var imgHtml = p.img ? '<img src="' + p.img + '">' : '<i class="fas fa-box" style="color:var(--text3);font-size:16px;"></i>';
    return '<div class="b-stock-item">' +
      '<div class="b-stock-img">' + imgHtml + '</div>' +
      '<div class="b-stock-info">' +
        '<div class="b-stock-name">' + p.name + '</div>' +
        '<div class="b-stock-meta">Vente: ' + fmt(p.price || 0) + ' · Coût: ' + fmt(p.cost || 0) + ' · Seuil: ' + (p.threshold || 5) + '</div>' +
        '<div class="b-prog mt8"><div class="b-prog-fill ' + sc + '" style="width:' + pct + '%;"></div></div>' +
      '</div>' +
      '<span class="b-stock-badge ' + sc + '">' + sl + '</span>' +
      '<button class="b-reappro" onclick="openReappro(\'' + p.id + '\',\'' + p.name.replace(/'/g,"\'") + '\')">' +
        '<i class="fas fa-rotate"></i></button>' +
      '</div>';
  }).join(''));
}

function openReappro(prodId, name) {
  el('reappro-prod-id').value = prodId;
  setV('reappro-title', 'Stock: ' + name);
  el('reappro-qty').value = '';
  el('reappro-op').value = 'add';
  openModal('modal-reappro');
}

function confirmerReappro() {
  var prodId = el('reappro-prod-id').value;
  var op = el('reappro-op').value;
  var qty = parseInt(el('reappro-qty').value) || 0;
  var prod = (kData.products || []).find(function(p) { return p.id === prodId; });
  if (!prod) return;
  if (op === 'add') prod.stock = (prod.stock || 0) + qty;
  else if (op === 'set') prod.stock = Math.max(0, qty);
  else if (op === 'remove') prod.stock = Math.max(0, (prod.stock || 0) - qty);
  pushProduct(prod);
  closeModal('modal-reappro');
  toast('Stock mis à jour ✅', 'success');
  renderStock();
  trackPending();
}

function openInventaire() {
  var html = produits.map(function(p) {
    return '<div class="b-inv-item">' +
      '<div class="b-inv-name">' + p.name + '</div>' +
      '<span style="font-size:10px;color:var(--text3);margin-right:6px;">actuel: ' + (p.stock || 0) + '</span>' +
      '<input class="b-inv-input" type="number" inputmode="numeric" data-prod-id="' + p.id + '" value="' + (p.stock || 0) + '" min="0">' +
      '</div>';
  }).join('');
  setH('inventaire-list', html || '<div class="b-empty"><div class="b-empty-txt">Aucun produit</div></div>');
  openModal('modal-inventaire');
}

function sauvegarderInventaire() {
  var inputs = document.querySelectorAll('#inventaire-list .b-inv-input');
  inputs.forEach(function(inp) {
    var prodId = inp.dataset.prodId;
    var prod = (kData.products || []).find(function(p) { return p.id === prodId; });
    if (prod) { prod.stock = Math.max(0, parseInt(inp.value) || 0); }
  });
  saveKashData(); loadKashData();
  closeModal('modal-inventaire');
  toast('Inventaire sauvegardé ✅', 'success');
  renderStock();
  trackPending();
}

// ── PERFORMANCES ──────────────────────────────────────────────
async function renderPerfs() {
  var today_ = today();
  var mo = moPfx();
  var now = new Date();
  // Stats
  var caJour = ventes.filter(function(v) { return v.date === today_; }).reduce(function(s,v) { return s+(v.total||0); }, 0);
  var caMois = ventes.filter(function(v) { return v.date && v.date.startsWith(mo); }).reduce(function(s,v) { return s+(v.total||0); }, 0);
  var margeBrute = ventes.reduce(function(s, v) {
    return s + (v.items || []).reduce(function(ss, it) {
      var p = produits.find(function(pr) { return pr.id === it.prodId; });
      return ss + (it.qty || 1) * ((it.price || 0) - (p ? (p.cost || 0) : 0));
    }, 0);
  }, 0);
  setH('p-stats',
    '<div class="b-stat green"><div class="b-stat-val">' + fmtN(caJour) + '</div><div class="b-stat-lbl">Aujourd\'hui</div></div>' +
    '<div class="b-stat green"><div class="b-stat-val">' + fmtN(caMois) + '</div><div class="b-stat-lbl">Ce mois</div></div>' +
    '<div class="b-stat gold"><div class="b-stat-val">' + fmtN(margeBrute) + '</div><div class="b-stat-lbl">Marge brute</div></div>'
  );
  // Top produits
  var soldMap = {};
  ventes.forEach(function(v) {
    (v.items || []).forEach(function(it) {
      soldMap[it.prodId] = (soldMap[it.prodId] || { name: it.name, qty: 0, ca: 0 });
      soldMap[it.prodId].qty += (it.qty || 1);
      soldMap[it.prodId].ca  += (it.qty || 1) * (it.price || 0);
    });
  });
  var topProds = Object.values(soldMap).sort(function(a,b) { return b.ca - a.ca; }).slice(0,5);
  setH('top-produits', topProds.length ? topProds.map(function(p, i) {
    return '<div class="b-top-item">' +
      '<div class="b-top-rank r' + (i+1) + '">' + (i+1) + '</div>' +
      '<div class="b-top-name">' + p.name + '</div>' +
      '<div>' +
        '<div class="b-top-val">' + fmt(p.ca) + '</div>' +
        '<div style="font-size:9px;color:var(--text3);">' + p.qty + ' vendus</div>' +
      '</div></div>';
  }).join('') : '<div class="b-empty"><div class="b-empty-txt">Aucune vente enregistrée</div></div>');
  // Récap financier
  var totalCA = ventes.reduce(function(s,v) { return s+(v.total||0); }, 0);
  var tauxMarge = totalCA > 0 ? Math.round(margeBrute / totalCA * 100) : 0;
  var modePayMap = {};
  ventes.forEach(function(v) { modePayMap[v.payment||'Espèces'] = (modePayMap[v.payment||'Espèces']||0) + (v.total||0); });
  var topMode = Object.entries(modePayMap).sort(function(a,b){ return b[1]-a[1]; })[0];
  setH('recap-financier',
    '<div class="b-perf-row"><span class="b-perf-lbl">CA total (historique)</span><span class="b-perf-val green">' + fmt(totalCA) + '</span></div>' +
    '<div class="b-perf-row"><span class="b-perf-lbl">Marge brute totale</span><span class="b-perf-val gold">' + fmt(margeBrute) + '</span></div>' +
    '<div class="b-perf-row"><span class="b-perf-lbl">Taux de marge</span><span class="b-perf-val ' + (tauxMarge >= 20 ? 'green' : tauxMarge >= 10 ? 'gold' : 'red') + '">' + tauxMarge + '%</span></div>' +
    '<div class="b-perf-row"><span class="b-perf-lbl">Total ventes enregistrées</span><span class="b-perf-val">' + ventes.length + '</span></div>' +
    (topMode ? '<div class="b-perf-row"><span class="b-perf-lbl">Mode paiement principal</span><span class="b-perf-val">' + topMode[0] + '</span></div>' : '')
  );
  // Graphique 30 jours
  await renderPerfChart();
}

async function renderPerfChart() {
  // Chart.js chargement paresseux
  if (!window.Chart) {
    await new Promise(function(resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js';
      s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  var lbs = [], dt = [];
  for (var i = 29; i >= 0; i--) {
    var d = new Date(); d.setDate(d.getDate() - i);
    var ds = d.toISOString().split('T')[0];
    lbs.push(i % 5 === 0 ? d.toLocaleDateString('fr-BF', {day:'2-digit',month:'2-digit'}) : '');
    dt.push(ventes.filter(function(v) { return v.date === ds; }).reduce(function(s,v) { return s+(v.total||0); }, 0));
  }
  var ctx = el('perf-chart'); if (!ctx) return;
  if (chartInst) { try { chartInst.destroy(); } catch(e) {} }
  var txtColor = document.body.classList.contains('light') ? '#5a6e9a' : 'rgba(150,170,220,.5)';
  var gridColor = document.body.classList.contains('light') ? 'rgba(60,80,150,.08)' : 'rgba(255,255,255,.05)';
  chartInst = new Chart(ctx, {
    type: 'bar',
    data: { labels: lbs, datasets: [{ data: dt, backgroundColor: 'rgba(0,229,160,.7)', borderRadius: 4 }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: txtColor, font: { size: 8 } } },
        y: { grid: { color: gridColor }, ticks: { color: txtColor, font: { size: 8 }, callback: function(v) { return v > 999 ? Math.round(v/1000)+'k' : v; } } }
      }
    }
  });
}

// ── GESTION PRODUITS ──────────────────────────────────────────
function renderProduitsManage() {
  if (!produits.length) {
    setH('produits-list', '<div class="b-empty"><div class="b-empty-ico">📦</div><div class="b-empty-txt">Aucun produit</div><div class="b-empty-sub">Ajoutez votre premier produit avec le bouton +</div></div>');
    return;
  }
  setH('produits-list', produits.map(function(p) {
    var sc = p.stock <= 0 ? 'empty' : p.stock <= (p.threshold||5) ? 'low' : 'ok';
    var marge = p.price && p.cost ? Math.round((p.price - p.cost) / p.price * 100) : 0;
    var imgHtml = p.img ? '<img src="' + p.img + '">' : '<i class="fas fa-box" style="color:var(--text3);font-size:16px;"></i>';
    return '<div class="b-prod-manage">' +
      '<div class="b-prod-manage-img">' + imgHtml + '</div>' +
      '<div class="b-prod-manage-info">' +
        '<div class="b-prod-manage-name">' + p.name + '</div>' +
        '<div class="b-prod-manage-meta">' +
          'Vente: ' + fmt(p.price||0) + ' · Coût: ' + fmt(p.cost||0) + ' · Marge: ' + marge + '%<br>' +
          'Stock: <span class="' + sc + ' fw8">' + (p.stock||0) + '</span> · Seuil: ' + (p.threshold||5) +
        '</div>' +
      '</div>' +
      '<div class="b-prod-manage-acts">' +
        '<button class="b-act-btn edit" onclick="editProduct(\'' + p.id + '\')"><i class="fas fa-pen"></i></button>' +
        '<button class="b-act-btn del"  onclick="confirmDelete(\'' + p.id + '\',\'' + p.name.replace(/'/g,"\\'") + '\')"><i class="fas fa-trash"></i></button>' +
      '</div>' +
      '</div>';
  }).join(''));
}

function openAddProduct() {
  el('prod-edit-id').value = '';
  setV('prod-modal-title', 'Nouveau produit');
  setV('prod-btn-lbl', 'Ajouter');
  ['p-name','p-price','p-cost','p-stock','p-threshold'].forEach(function(id) { el(id).value = ''; });
  el('p-threshold').value = '5';
  prodImgUrl = '';
  el('p-img-prev').innerHTML = '<i class="fas fa-image"></i> <span>Toucher pour ajouter une image</span>';
  openModal('modal-produit');
}

function editProduct(prodId) {
  var p = produits.find(function(pr) { return pr.id === prodId; });
  if (!p) return;
  el('prod-edit-id').value = prodId;
  setV('prod-modal-title', 'Modifier ' + p.name);
  setV('prod-btn-lbl', 'Sauvegarder');
  el('p-name').value = p.name || '';
  el('p-price').value = p.price || '';
  el('p-cost').value = p.cost || '';
  el('p-stock').value = p.stock || '';
  el('p-threshold').value = p.threshold || '5';
  prodImgUrl = p.img || '';
  el('p-img-prev').innerHTML = p.img
    ? '<img src="' + p.img + '" style="max-height:50px;border-radius:8px;"> <span>Image chargée</span>'
    : '<i class="fas fa-image"></i> <span>Toucher pour ajouter une image</span>';
  openModal('modal-produit');
}

function sauvegarderProduit() {
  var name = el('p-name').value.trim();
  if (!name) { toast('Nom requis', 'error'); return; }
  var editId = el('prod-edit-id').value;
  var prod = editId
    ? (kData.products || []).find(function(p) { return p.id === editId; })
    : { id: uid_gen(), shopId: shopId, createdAt: Date.now() };
  if (!prod) return;
  prod.name      = name;
  prod.price     = parseFloat(el('p-price').value) || 0;
  prod.cost      = parseFloat(el('p-cost').value) || 0;
  prod.stock     = parseInt(el('p-stock').value) || 0;
  prod.threshold = parseInt(el('p-threshold').value) || 5;
  prod.img       = prodImgUrl || prod.img || '';
  pushProduct(prod);
  closeModal('modal-produit');
  toast((editId ? 'Produit modifié' : 'Produit ajouté') + ' ✅', 'success');
  renderProduitsManage();
  trackPending();
}

function confirmDelete(prodId, name) {
  setV('confirm-txt', 'Supprimer "' + name + '" et tout son historique ?');
  el('confirm-btn').onclick = function() {
    removeProduct(prodId);
    closeModal('modal-confirm');
    toast('Produit supprimé', 'info');
    renderProduitsManage();
  };
  openModal('modal-confirm');
}

// ── UPLOAD IMAGE ──────────────────────────────────────────────
var CL_URL = 'https://api.cloudinary.com/v1_1/dixeuspmt/image/upload';
async function uploadProdImg(input) {
  var file = input.files[0]; if (!file) return;
  el('p-img-prev').innerHTML = '<i class="fas fa-rotate" style="animation:spin 1s linear infinite;"></i> <span>Upload…</span>';
  try {
    var fd = new FormData();
    fd.append('file', file); fd.append('upload_preset', 'kashham_unsigned'); fd.append('folder', 'kashham');
    var r = await fetch(CL_URL, { method: 'POST', body: fd });
    if (!r.ok) throw new Error('Upload error');
    var d = await r.json();
    prodImgUrl = d.secure_url;
    el('p-img-prev').innerHTML = '<img src="' + prodImgUrl + '" style="max-height:50px;border-radius:8px;"> <span>Image chargée ✓</span>';
    toast('Image uploadée ✅', 'success');
  } catch(e) {
    el('p-img-prev').innerHTML = '<i class="fas fa-image"></i> <span>Toucher pour ajouter une image</span>';
    toast('Erreur upload', 'error');
  }
}

// ── INIT ──────────────────────────────────────────────────────
function init() {
  // Récupérer les params URL
  var params = new URLSearchParams(window.location.search);
  shopId = params.get('id');
  uid    = localStorage.getItem('kash_uid');
  if (!shopId || !uid) {
    document.body.innerHTML = '<div style="text-align:center;padding:60px 20px;color:var(--text3);">' +
      '<div style="font-size:40px;margin-bottom:16px;">⚠️</div>' +
      '<div style="font-size:16px;font-weight:700;color:var(--text);margin-bottom:8px;">Boutique introuvable</div>' +
      '<p style="font-size:13px;margin-bottom:20px;">Revenez à l\'application principale.</p>' +
      '<a href="index.html" style="background:var(--accent-dark);color:var(--accent-text);padding:12px 24px;border-radius:12px;text-decoration:none;font-weight:700;">Retour à Kashham</a>' +
      '</div>';
    return;
  }
  // Charger les données
  loadKashData();
  // Appliquer le thème
  var userRaw = localStorage.getItem('kash_user_' + uid);
  if (userRaw) {
    try {
      var u = JSON.parse(userRaw);
      if (u.theme === 'light') document.body.classList.add('light');
    } catch(e) {}
  }
  // Afficher nom boutique
  if (shop) {
    setV('b-shop-name', shop.name || 'Boutique');
    setV('b-shop-sub', shop.desc || 'Gestion de stock · Kashham');
  }
  // Rendu initial
  renderCaisse();
}

document.addEventListener('DOMContentLoaded', init);
