/* État, formulaires et liaisons. Scripts classiques, variables globales partagées. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const nf = (d) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: d, minimumFractionDigits: d });
const nf0 = nf(0), nf2 = nf(2);
const eur = (v, d = 0) => (d ? nf2 : nf0).format(Math.round(v * 100) / 100).replace(/\u202f/g, ' ').replace(/\u00a0/g, ' ');
const pc = (v, d = 1) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: d }).format(v) + ' %';
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KEY = 'patri-sim-v1';
const COLORS = ['#14B8A6', '#E2B93B', '#6D7B8D', '#C2410C', '#4F46E5', '#84CC16'];
let S = defaultState();

function setPath(o, p, v) { const k = p.split('.'), l = k.pop(); k.reduce((x, kk) => x[kk], o)[l] = v; }
/* Assainit tout l'état (stockage local modifié à la main, saisies) : textes bornés, nombres finis, listes connues. */
function sanitize(o, key) {
  if (typeof o === 'string') return o.slice(0, 80);
  if (typeof o === 'number') return Number.isFinite(o) ? Math.max(-1e9, Math.min(1e9, o)) : 0;
  if (Array.isArray(o)) { o.splice(60); o.forEach((v, i) => { o[i] = sanitize(v); }); return o; }
  if (o && typeof o === 'object') { for (const k of Object.keys(o)) { if (k === '__proto__' || k === 'constructor') delete o[k]; else o[k] = sanitize(o[k], k); } }
  return o;
}
function validate(s) {
  const d = defaultState(), pick = (v, ok, dv) => (ok.includes(v) ? v : dv);
  s.mode = pick(s.mode, ['std', 'bulle', 'compare'], 'compare'); s.view = pick(s.view, ['annual', 'monthly'], 'annual');
  s.horizon = Math.min(20, Math.max(1, Math.round(s.horizon) || 10)); s.selYear = Math.min(s.horizon, Math.max(1, Math.round(s.selYear) || 1));
  s.profile.status = pick(s.profile.status, Object.keys(STATUTS), 'salarie');
  s.tax.mode = pick(s.tax.mode, ['auto', 'pfu', 'bareme'], 'auto');
  for (const k of Object.keys(RATE_CLASSES)) { const r = s.rates[k] = Object.assign({ period: '10', custom: 2 }, s.rates[k]); r.period = pick(String(r.period), ['5', '10', '20', 'custom'], '10'); }
  s.accounts.forEach(a => {
    a.rateClass = pick(a.rateClass, [...Object.keys(RATE_CLASSES), 'custom'], 'custom'); a.taxKind = pick(a.taxKind, ['none', 'pfu', 'pea', 'av'], 'none');
    a.risk = pick(a.risk, Object.keys(RISKS), 'balanced'); a.kind = pick(a.kind, ['cash', 'livretA', 'livretJ', 'pea', 'cto', 'obl', 'av', 'autre'], 'autre');
    if (!/^#[0-9a-fA-F]{6}$/.test(a.color)) a.color = '#6D7B8D';
    a.id = String(a.id).replace(/[^\w-]/g, '').slice(0, 20) || newId();
    if (a.kind === 'av') { a.ucShare = Math.min(100, Math.max(0, a.ucShare || 0)); }
    if (a.detail && !Array.isArray(a.detail)) a.detail = [];
  });
  s.adv = Object.assign({ profile: 'equilibre', manual: false, amount: 0 }, s.adv); s.adv.profile = pick(s.adv.profile, ADV.map(p => p.k), 'equilibre');
  s.accounts.forEach((a, i) => { if (a.sumLines && Array.isArray(a.detail)) a.balance = Math.round(a.detail.reduce((t, d) => t + (+d.amount || 0), 0) * 100) / 100; });
  s.charges = (Array.isArray(s.charges) ? s.charges : d.charges).map(c => Object.assign(c, { freq: pick(c.freq, ['mois', 'an'], 'mois') }));
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
}
function load(data) {
  let s = data && data.S;
  if (!s) { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} }
  if (s && s.v === 1 && Array.isArray(s.accounts)) { S = Object.assign(defaultState(), s); sanitize(S); validate(S); }
}

const fld = (label, path, val, o = {}) => `<label class="fld"><span>${label}</span><div class="${o.suf ? 'in-suf' : ''}">
  <input class="in" type="${o.type || 'number'}" ${o.type ? '' : `step="${o.step || 1}" min="${o.min ?? 0}"`} data-path="${path}" value="${esc(val)}" ${o.ro ? 'readonly' : ''} ${o.type ? '' : 'inputmode="decimal"'}>${o.suf ? `<i>${o.suf}</i>` : ''}</div></label>`;
const sel = (label, path, val, opts) => `<label class="fld"><span>${label}</span><select class="in" data-path="${path}">${opts.map(([v, l]) => `<option value="${v}" ${v == val ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
const sw = (label, path, on) => `<label class="chk"><span class="sw"><input type="checkbox" data-path="${path}" ${on ? 'checked' : ''}><b></b></span>${label}</label>`;
const info = (t) => `<span class="info" tabindex="0" role="note" aria-label="${esc(t)}">i<span class="tip">${esc(t)}</span></span>`;

function detailEditor(i, a) {
  const amt = a.kind !== 'av', key = amt ? 'amount' : 'w', P = `accounts.${i}.detail.`;
  const rows = (a.detail || []).map((d, j) => `<div class="line">
    <div class="det"><input class="in" data-path="${P}${j}.name" value="${esc(d.name)}" aria-label="Ligne">
    <div class="in-suf"><input class="in" type="number" min="0" step="${amt ? 10 : 1}" data-path="${P}${j}.${key}" value="${d[key] ?? 0}" aria-label="${amt ? 'Valeur actuelle' : 'Poids'}"><i>${amt ? '€' : '%'}</i></div>
    <button class="x" data-act="delDet" data-i="${i}" data-j="${j}" aria-label="Supprimer la ligne">✕</button></div>
    ${amt ? `<div class="row3"><label class="fld"><span>Quantité</span><input class="in" type="number" min="0" step="any" data-path="${P}${j}.qty" value="${d.qty ?? ''}" placeholder="0"></label>
      <label class="fld"><span>PRU (€)</span><input class="in" type="number" min="0" step="any" data-path="${P}${j}.pru" value="${d.pru ?? ''}" placeholder="0"></label>
      <label class="fld"><span>Croissance %/an</span><input class="in" type="number" step="0.1" data-path="${P}${j}.rate" value="${d.rate ?? ''}" placeholder="auto"></label></div>
      <label class="chk"><input type="checkbox" data-path="${P}${j}.liquid" ${d.liquid ? 'checked' : ''}> Ligne de liquidités (non touchée par la bulle)</label>` : ''}</div>`).join('');
  const sum = (a.detail || []).reduce((t, d) => t + (+d.amount || 0), 0);
  return `<div class="sub">Lignes ${amt ? '(valeur actuelle, PRU, croissance)' : '(poids)'}</div>${amt ? `<p class="muted small" style="margin:0">Valeur actuelle = quantité × cours du jour. Le PRU sert à calculer vos plus-values (donc l'impôt). Croissance vide = taux du compte.</p>` : ''}${rows}<button class="btn ghost" data-act="addDet" data-i="${i}">+ Ligne</button>` +
    (amt ? sw('Solde du compte = somme des lignes', `accounts.${i}.sumLines`, a.sumLines) + `<div class="muted small">Total des lignes : <b id="sum-${i}">${eur(sum, 2)}</b></div>` : '');
}
function syncSum(i) {
  const a = S.accounts[i], sum = Math.round((a.detail || []).reduce((t, d) => t + (+d.amount || 0), 0) * 100) / 100;
  const el = $('#sum-' + i); if (el) el.textContent = eur(sum, 2);
  if (a.sumLines) { a.balance = sum; const b = $(`[data-path="accounts.${i}.balance"]`); if (b) { b.value = sum; b.readOnly = true; } }
  else { const b = $(`[data-path="accounts.${i}.balance"]`); if (b) b.readOnly = false; }
}

function accountBody(a, i) {
  const p = `accounts.${i}.`;
  let h = `<div class="row">${fld('Solde actuel', p + 'balance', a.balance, { step: 0.01, suf: '€', min: -1e9, ro: a.sumLines })}${fld('Versement mensuel', p + 'monthly', a.monthly, { step: 5, suf: '€/mois' })}</div>`;
  if (a.kind === 'cash') h += fld('Seuil de sécurité', 'cashSeuil', S.cashSeuil, { suf: '€' }) + `<p class="muted small" style="margin:0">Le surplus remplit d'abord la trésorerie jusqu'à ce seuil.</p>`;
  if (a.cap !== undefined) h += fld('Plafond de dépôt', p + 'cap', a.cap, { suf: '€', step: 50 }) + `<p class="muted small" style="margin:0">Au-delà du plafond, les versements sont redirigés. Les intérêts capitalisés peuvent le dépasser. Mettre 0 pour ne pas plafonner.</p>`;
  if (a.kind === 'livretJ') h += sw('Clôture programmée (25 ans)', 'lj.close', S.lj.close) +
    `<div class="row">${fld('Date de clôture', 'lj.date', S.lj.date, { type: 'date' })}${sel('Transfert vers', 'lj.target', S.lj.target, [['livretA', 'Livret A'], ['pea', 'PEA']])}</div>`;
  if (a.kind === 'pea') h += fld('Date d’ouverture du PEA (à renseigner)', 'tax.peaOpen', S.tax.peaOpen, { type: 'date' }) + `<div id="peaInfo" class="callout ok">${peaFiscal().html}</div><button class="btn primary" data-act="openPea">Ouvrir le visuel PEA</button>` + detailEditor(i, a);
  if (a.kind === 'cto') h += detailEditor(i, a);
  if (a.kind === 'av') h += fld('Date d’ouverture (ancienneté fiscale)', p + 'openDate', a.openDate, { type: 'date' }) +
    `<label class="fld"><span>Répartition : <b id="ucLbl">${100 - a.ucShare} % fonds en euros / ${a.ucShare} % unités de compte</b></span><input type="range" min="0" max="100" step="5" data-path="${p}ucShare" value="${a.ucShare}"></label>` +
    `<div class="muted small">Unités de compte modélisées à 60 % actions monde et 40 % obligations.</div>` + detailEditor(i, a);
  if (a.kind === 'autre') {
    h = fld('Nom du compte', p + 'name', a.name, { type: 'text' }) + h;
    const cls = [...Object.entries(RATE_CLASSES).map(([k, v]) => [k, v.label]), ['custom', 'Taux personnalisé']];
    h += `<div class="row">${sel('Taux de référence', p + 'rateClass', a.rateClass, cls)}${a.rateClass === 'custom' ? fld('Taux annuel', p + 'customRate', a.customRate ?? 3, { step: 0.1, suf: '%' }) : ''}</div>
    <div class="row">${sel('Fiscalité', p + 'taxKind', a.taxKind, [['none', 'Exonéré'], ['pfu', 'Flat tax / barème'], ['pea', 'Type PEA'], ['av', 'Type assurance-vie']])}${sel('Risque', p + 'risk', a.risk, Object.entries(RISKS))}</div>
    ${fld('Enveloppe (nom de groupe)', p + 'env', a.env, { type: 'text' })}
    <div class="row"><button class="btn danger" data-act="delAcc" data-i="${i}">Supprimer ce compte</button></div>`;
  }
  return h;
}

function renderAccounts() {
  const open = new Set($$('#accounts details[open]').map(d => d.dataset.id));
  $('#accounts').innerHTML = S.accounts.map((a, i) => `<details class="acc" data-id="${esc(a.id)}" ${open.has(a.id) ? 'open' : ''}>
    <summary><span class="dot" style="background:${esc(a.color)}"></span>${esc(a.name)}<span class="amt" data-bal="${esc(a.id)}"></span></summary>
    <div class="acc-b">${accountBody(a, i)}</div></details>`).join('');
}

function renderBudget() {
  $('#budgetIn').innerHTML = `<div class="row">${fld('Revenu socle net', 'income.base', S.income.base, { suf: '€/mois', step: 10 })}
    <div class="fld"><span>HSE / HSA / primes</span>${STATUTS[S.profile.status].noPrimes ? '<span class="muted small">Non applicable (allocation chômage)</span>' : sw('Inclure', 'income.primesOn', S.income.primesOn)}</div></div>
    <label class="fld"><span>Primes mensuelles : <b id="primesLbl">${S.income.primes} €</b></span><input type="range" min="0" max="500" step="10" data-path="income.primes" value="${S.income.primes}"></label>
    <div class="sub">Charges fixes et abonnements (lissés au mois)</div>
    ${S.charges.map((c, i) => `<div class="charge"><input class="in" data-path="charges.${i}.name" value="${esc(c.name)}" aria-label="Libellé">
      <input class="in" type="number" min="0" step="5" data-path="charges.${i}.amount" value="${c.amount}" aria-label="Montant">
      <select class="in" data-path="charges.${i}.freq" aria-label="Fréquence"><option value="mois" ${c.freq === 'mois' ? 'selected' : ''}>/ mois</option><option value="an" ${c.freq === 'an' ? 'selected' : ''}>/ an</option></select>
      <button class="x" data-act="delCharge" data-i="${i}" aria-label="Supprimer">✕</button></div>`).join('')}
    <button class="btn ghost" data-act="addCharge">+ Ajouter une charge</button>
    <p class="muted small" style="margin:0">Charges pré-remplies à titre d'exemple : adaptez-les à votre situation.</p>`;
  $('#autoBox').innerHTML = `${sw('Répartition automatique du surplus', 'auto.on', S.auto.on)}
    <p class="muted small" style="margin:0">Ordre : trésorerie jusqu'au seuil, Livret A jusqu'au plafond, puis le reste selon la clé ci-dessous.</p>
    <div class="row" style="grid-template-columns:repeat(3,1fr)">${['pea', 'cto', 'av'].map(k => fld(k === 'av' ? 'Assurance-vie' : k.toUpperCase(), 'split.' + k, S.split[k], { suf: '%', step: 5 })).join('')}</div>`;
}

function renderRates() {
  $('#rates').innerHTML = Object.entries(RATE_CLASSES).map(([k, c]) => `<div class="rate" data-cls="${k}">
    <div class="rate-h"><b><span class="dot" style="background:${c.color}"></span>${c.label}${info(c.src + ' Moyennes arrondies à vérifier. Les performances passées ne préjugent pas des résultats futurs.')}</b>
      <span class="seg" role="group" aria-label="Période de référence">${['5', '10', '20'].map(p => `<button data-act="period" data-cls="${k}" data-p="${p}" aria-pressed="false">${p} ans</button>`).join('')}<button data-act="period" data-cls="${k}" data-p="custom" aria-pressed="false">Perso</button></span></div>
    <div style="display:flex;align-items:baseline;gap:8px"><span class="rate-v num" data-rv></span><span class="muted small" data-rs></span></div>
    <input type="range" min="0" max="25" step="0.1" data-path="rates.${k}.custom" aria-label="Taux ${c.label}"></div>`).join('') +
    `<p class="muted small" style="margin:0">Sources : Banque de France, France Assureurs, MSCI, Nasdaq. Valeurs indicatives. Les performances passées ne préjugent pas des résultats futurs.</p>`;
}
function syncRates() {
  $$('.rate').forEach(el => {
    const k = el.dataset.cls, r = S.rates[k], v = r.period === 'custom' ? r.custom : PRESETS[k][r.period];
    $$('[data-act=period]', el).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === r.period)));
    $('[data-rv]', el).textContent = pc(v);
    $('[data-rs]', el).textContent = r.period === 'custom' ? 'taux personnalisé' : `moyenne ${r.period} dernières années`;
    const s = $('input[type=range]', el); s.value = v;
  });
}

function renderTax() {
  const P = S.profile, st = STATUTS[P.status];
  $('#taxIn').innerHTML = `<div class="sub">Votre profil fiscal</div>
    ${sel('Situation professionnelle', 'profile.status', P.status, Object.entries(STATUTS).map(([k, v]) => [k, v.label]))}
    <p class="muted small" style="margin:0">${st.hint}</p>
    <div class="row">${sel('Foyer', 'profile.couple', P.couple, [[false, 'Célibataire'], [true, 'En couple']])}${fld('Enfants à charge', 'profile.kids', P.kids, { min: 0 })}</div>
    ${P.couple ? fld('Revenu net mensuel du conjoint', 'profile.partnerNet', P.partnerNet, { suf: '€/mois', step: 50 }) : ''}
    ${st.hse && S.income.primesOn ? sw('Primes HSE / HSA exonérées d’IR (plafond 7 500 €/an)', 'profile.hseExo', P.hseExo) : ''}
    ${P.status === 'manuel' ? sel('Tranche marginale (TMI)', 'tax.tmi', S.tax.tmi, [[0, '0 %'], [11, '11 %'], [30, '30 %'], [41, '41 %'], [45, '45 %']]) : ''}
    <div id="irBox" class="callout ok"></div>
    <div class="sub">Calcul fiscal de l'épargne</div>
    ${sw('Activer le calcul brut → net', 'tax.on', S.tax.on)}
    ${sel('Régime CTO, obligations, PEA < 5 ans', 'tax.mode', S.tax.mode, [['auto', 'Automatique (le plus avantageux)'], ['pfu', 'Flat tax 30 %'], ['bareme', 'Barème progressif']])}
    <ul class="muted small" style="margin:0;padding-left:18px">
      <li>Livrets et trésorerie : 0 %.</li>
      <li>CTO / obligations : IR + 17,2 % de prélèvements sociaux (IR = 12,8 % en flat tax, ou votre tranche au barème).</li>
      <li>PEA : même taux avant 5 ans, 17,2 % après.</li>
      <li>AV : avant 8 ans comme ci-dessus ; ensuite 17,2 % + 7,5 % d'IR sur les gains au-delà de l'abattement (4 600 €, 9 200 € en couple).</li>
      <li>Impôts calculés comme si tout était retiré à la date consultée.</li></ul>`;
}

function renderBubble() {
  const B = S.bubble;
  const sl = (l, path, v, min, max, step, u) => `<label class="fld"><span>${l} : <b data-out="${path}">${v} ${u}</b></span><input type="range" min="${min}" max="${max}" step="${step}" data-path="${path}" value="${v}"></label>`;
  $('#bubbleIn').innerHTML = sl('Année du choc (N)', 'bubble.year', B.year, 1, Math.max(1, S.horizon), 1, '') +
    sl('Baisse Tech / CTO', 'bubble.techDrop', B.techDrop, 10, 60, 1, '%') + sl('Baisse PEA', 'bubble.peaDrop', B.peaDrop, 0, 40, 1, '%') +
    sl('Durée de la reprise', 'bubble.recoveryYears', B.recoveryYears, 1, 8, 1, 'ans') + sl('Part de la baisse regagnée', 'bubble.recoverShare', B.recoverShare, 0, 100, 5, '%') +
    `<p class="muted small" style="margin:0">L'assurance-vie subit la baisse du PEA au prorata de ses unités de compte.</p>`;
}

function renderAll() { renderAccounts(); renderBudget(); renderRates(); renderTax(); renderBubble(); syncRates(); }

function newId() { return 'x' + Math.random().toString(36).slice(2, 7); }
const TPL = {
  ldds: { name: 'LDDS', cap: 12000, rateClass: 'livret', risk: 'secure', env: 'Livrets', taxKind: 'none' },
  per: { name: 'PER (approx. flat tax)', rateClass: 'monde', risk: 'dynamic', env: 'PER', taxKind: 'pfu' },
  casden: { name: 'CASDEN', rateClass: 'livret', risk: 'secure', env: 'Livrets', taxKind: 'none' },
  crypto: { name: 'Crypto', rateClass: 'tech', risk: 'tech', env: 'Crypto', taxKind: 'pfu' },
  autre: { name: 'Nouveau support', rateClass: 'fonds', risk: 'balanced', env: 'Autre', taxKind: 'pfu' }
};

document.addEventListener('input', (e) => {
  const t = e.target;
  if (!t.dataset || !t.dataset.path) return;
  let v;
  if (t.type === 'checkbox') v = t.checked;
  else if (t.type === 'number' || t.type === 'range') { v = parseFloat(t.value); if (!Number.isFinite(v)) v = 0; v = Math.max(-1e9, Math.min(1e9, v)); }
  else v = String(t.value).slice(0, 80);
  if (/\.detail\.\d+\.(rate|qty|pru)$/.test(t.dataset.path) && t.value === '') v = /rate$/.test(t.dataset.path) ? null : 0;
  if (t.tagName === 'SELECT' && (v === 'true' || v === 'false')) v = v === 'true';
  else if (t.tagName === 'SELECT' && v !== '' && !isNaN(+v)) v = +v;
  if (!/^(accounts\.\d+\.|charges\.\d+\.|profile\.|tax\.|income\.|bubble\.|lj\.|split\.|auto\.|rates\.|horizon|selYear|netLine|cashSeuil|adv\.)/.test(t.dataset.path)) return;
  setPath(S, t.dataset.path, v);
  if (t.dataset.path === 'adv.amount') S.adv.manual = true;
  const dm = t.dataset.path.match(/^accounts\.(\d+)\.(detail\.\d+\.amount|sumLines)$/); if (dm) syncSum(+dm[1]);
  if (t.dataset.path === 'tax.peaOpen') { const pi = $('#peaInfo'); if (pi) pi.innerHTML = peaFiscal().html; }
  const m = t.dataset.path.match(/^rates\.(\w+)\.custom$/);
  if (m) S.rates[m[1]].period = 'custom';
  if (t.dataset.path === 'horizon') { S.selYear = Math.min(S.selYear, S.horizon); S.bubble.year = Math.min(S.bubble.year, S.horizon); renderBubble(); }
  if (/accounts\.\d+\.rateClass$/.test(t.dataset.path)) renderAccounts();
  if (/accounts\.\d+\.ucShare$/.test(t.dataset.path)) { const a = S.accounts[+t.dataset.path.split('.')[1]]; $('#ucLbl').textContent = `${100 - a.ucShare} % fonds en euros / ${a.ucShare} % unités de compte`; }
  if (t.dataset.path === 'income.primes') $('#primesLbl').textContent = v + ' €';
  if (t.dataset.path.startsWith('bubble.')) { const o = $(`[data-out="${t.dataset.path}"]`); if (o) o.textContent = o.textContent.replace(/^[\d.,]+/, v); }
  if (['profile.status', 'profile.couple', 'income.primesOn'].includes(t.dataset.path)) { renderTax(); renderBudget(); }
  syncRates();
  update();
});

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act, i = +b.dataset.i, j = +b.dataset.j;
  if (act === 'period') { S.rates[b.dataset.cls].period = b.dataset.p; if (b.dataset.p === 'custom') S.rates[b.dataset.cls].custom = S.rates[b.dataset.cls].custom; syncRates(); }
  else if (act === 'mode') S.mode = b.dataset.m;
  else if (act === 'view') S.view = b.dataset.v;
  else if (act === 'addDet') { S.accounts[i].detail.push(S.accounts[i].kind === 'av' ? { name: 'Nouvelle ligne', w: 0 } : { name: 'Nouvelle ligne', amount: 0 }); renderAccounts(); }
  else if (act === 'delDet') { S.accounts[i].detail.splice(j, 1); renderAccounts(); syncSum(i); }
  else if (act === 'openPea' || act === 'openAdvice') { const d = $(act === 'openPea' ? '#peaView' : '#advice'); d.open = true; update(); if (d.scrollIntoView) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  else if (act === 'advProfile') S.adv.profile = b.dataset.p;
  else if (act === 'advAuto') S.adv.manual = false;
  else if (act === 'addCharge') { S.charges.push({ id: newId(), name: 'Nouvelle charge', amount: 0, freq: 'mois' }); renderBudget(); }
  else if (act === 'delCharge') { S.charges.splice(i, 1); renderBudget(); }
  else if (act === 'delAcc') { S.accounts.splice(i, 1); renderAccounts(); }
  else if (act === 'addAcc') {
    const t = TPL[$('#tplSel').value];
    S.accounts.push(Object.assign({ id: newId(), kind: 'autre', balance: 0, monthly: 0, customRate: 3, color: COLORS[S.accounts.length % COLORS.length] }, t));
    renderAccounts(); $('#accounts').lastElementChild.open = true;
  } else if (act === 'autoAlloc') { S.auto.on = true; renderBudget(); }
  else if (act === 'reset') {
    if (b.dataset.armed) { S = defaultState(); renderAll(); syncHeader(); b.removeAttribute('data-armed'); b.textContent = 'Réinitialiser'; }
    else { b.dataset.armed = 1; b.textContent = 'Confirmer ?'; setTimeout(() => { b.removeAttribute('data-armed'); b.textContent = 'Réinitialiser'; }, 3000); return; }
  } else if (act === 'theme') { const d = document.documentElement, dark = getComputedStyle(d).colorScheme === 'dark'; d.dataset.theme = dark ? 'light' : 'dark'; }
  else if (act === 'csv') return exportCsv(b);
  update();
});
