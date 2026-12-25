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

const CATS = { logement: ['Logement', true], manger: ['Alimentation (manger)', true], transport: ['Transport', true], sante: ['Santé', true], assurance: ['Assurances', true], telecom: ['Téléphone et internet', true], enfants: ['Enfants et éducation', true], loisirs: ['Loisirs et abonnements', false], sorties: ['Sorties et restaurants', false], divertissement: ['Divertissement et jeux', false], vetements: ['Vêtements et shopping', false], voyages: ['Vacances et voyages', false], autre: ['Autre', false] };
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
    if (a.kind === 'obl') { a.bType = pick(a.bType, ['fixe', 'etat', 'ent'], 'etat'); a.bAfter = pick(a.bAfter, ['livretA', 'cash', 'pea'], 'livretA'); a.bEnd = /^\d{4}-\d{2}-\d{2}$/.test(a.bEnd || '') ? a.bEnd : ''; a.bRate = Math.min(30, Math.max(0, +a.bRate || 0)); }
    if (a.casden) { a.sw = a.sw === true; a.swMin = a.swMin === undefined ? 300 : Math.min(1e7, Math.max(0, +a.swMin || 0)); a.swPct = a.swPct === undefined ? 80 : Math.min(100, Math.max(0, +a.swPct || 0)); a.swOn = pick(a.swOn, ['solde', 'surplus'], 'solde'); }
    a.capGo = a.capGo === true; a.capTo = ['cto','av','obl','livretA'].includes(a.capTo) ? a.capTo : 'cto';
    a.capV = a.capV === undefined && a.kind === 'pea' ? 150000 : Math.min(1e9, Math.max(0, +a.capV || 0));
    if (a.kind === 'av') { a.ucShare = Math.min(100, Math.max(0, a.ucShare || 0)); }
    if (a.detail && !Array.isArray(a.detail)) a.detail = [];
    (a.detail || []).forEach(x => { x.fn = Math.min(1000, Math.max(0, Math.round(+x.fn) || 0)); x.fe = Math.min(10, Math.max(1, Math.round(+x.fe) || 2)); x.fl = /^\d{4}-\d{2}-\d{2}$/.test(x.fl || '') ? x.fl : ''; x.fy = x.fy === true; x.alloc = Math.min(100, Math.max(0, +x.alloc || 0)); });
  });
  s.unf = Object.assign({ on: false, amount: 1000 }, s.unf); s.unf.on = s.unf.on === true; s.unf.amount = Math.min(50000, Math.max(0, +s.unf.amount || 0));
  s.cashMax = Math.min(1e7, Math.max(0, +s.cashMax || 0)); s.cashTo = pick(s.cashTo, ['livretA', 'pea', 'cto', 'av', 'obl'], 'livretA');
  { const ids = s.accounts.filter(a => a.kind !== 'cash').map(a => a.id), sp = {}; if (s.split && typeof s.split === 'object' && !Array.isArray(s.split)) for (const k of Object.keys(s.split)) if (ids.includes(k)) sp[k] = Math.min(100, Math.max(0, +s.split[k] || 0)); s.split = sp; }
  s.easy = s.easy === true;
  s.skin = ['classique', 'futur', 'impots', 'brun', 'apple'].includes(s.skin) ? s.skin : 'classique';
  s.showFav = s.showFav === true; s.rateCap = Math.min(40, Math.max(3, +s.rateCap || 15));
  s.lineScen = pick(s.lineScen, ['prudent', 'central', 'favorable'], 'central'); if (!s.showFav && s.lineScen === 'favorable') s.lineScen = 'central';
  if (!s.hist || typeof s.hist !== 'object' || Array.isArray(s.hist)) s.hist = {};
  s.adv = Object.assign({ profile: 'equilibre', manual: false, amount: 0 }, s.adv); s.adv.profile = pick(s.adv.profile, ADV.map(p => p.k), 'equilibre');
  s.accounts.forEach((a, i) => { if (a.sumLines && Array.isArray(a.detail)) a.balance = Math.round(a.detail.reduce((t, d) => t + (+d.amount || 0), 0) * 100) / 100; });
  s.charges = (Array.isArray(s.charges) ? s.charges : d.charges).map(c => Object.assign(c, { freq: pick(c.freq, ['mois', 'an', 'once'], 'mois'), from: /^\d{4}-\d{2}$/.test(c.from || '') ? c.from : '', to: /^\d{4}-\d{2}$/.test(c.to || '') ? c.to : '', src: c.src === 'house' || c.src === 'car' ? c.src : '', cat: pick(c.cat, Object.keys(CATS), 'autre') }));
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

const mkModel = () => ({ mode: 'manual', agg: 'mean', per: 'mix', pick: 0, tol: 5, wf: 50, force: false, fin: [], sources: [], fund: { r2: 0, r1: 0, r0: 0, div: 0, multi: 0, margin: 4, sector: '', gExp: '' } });
function ensureModels() { S.accounts.forEach(a => { if (a.kind === 'pea' || a.kind === 'cto') (a.detail || []).forEach(d => { if (!d.model || typeof d.model !== 'object') d.model = mkModel(); d.model.sources = Array.isArray(d.model.sources) ? d.model.sources : []; d.model.fin = Array.isArray(d.model.fin) ? d.model.fin : []; d.model.fund = Object.assign(mkModel().fund, d.model.fund); }); }); }
const ni = (path, label, v, step = 'any') => `<label class="fld"><span>${label}</span><input class="in" type="number" step="${step}" data-path="${path}" value="${v ?? ''}" placeholder="–"></label>`;
function modelEditor(i, j, d) {
  const m = d.model, P = `accounts.${i}.detail.${j}.model.`, hist = m.mode === 'hist' || m.mode === 'cross', fund = m.mode === 'fund' || m.mode === 'cross';
  const tags = { manual: 'manuel', hist: 'historique', fund: 'fondamentaux', cross: 'croisé' };
  let h = `<details class="mdl" data-k="${i}-${j}"><summary>Modèle de croissance <span class="tag">${tags[m.mode]}</span></summary><div class="mdl-b">` +
    sel('Origine du taux de cette ligne', P + 'mode', m.mode, [['manual', 'Taux manuel (champ ci-dessus)'], ['hist', 'Historique, une ou plusieurs sources'], ['fund', 'Données financières de l’entreprise'], ['cross', 'Croiser historique et données financières']]);
  if (hist) {
    h += m.sources.map((s, k) => `<div class="src"><input class="in" data-path="${P}sources.${k}.n" value="${esc(s.n || '')}" placeholder="Source et date" aria-label="Source">
      <div class="row3">${ni(`${P}sources.${k}.y5`, '5 ans %', s.y5)}${ni(`${P}sources.${k}.y10`, '10 ans %', s.y10)}${ni(`${P}sources.${k}.y20`, '20 ans %', s.y20)}</div>
      <button class="x" data-act="delSrc" data-i="${i}" data-j="${j}" data-k="${k}" aria-label="Supprimer la source">✕</button></div>`).join('') +
      `<button class="btn ghost" data-act="addSrc" data-i="${i}" data-j="${j}">+ Source</button>
      <div class="row">${sel('Combiner les sources', P + 'agg', m.agg, [['mean', 'Moyenne de toutes les sources'], ['median', 'Médiane'], ['min', 'La plus prudente'], ['max', 'La plus favorable'], ['pick', 'Une seule source']])}
      ${m.agg === 'pick' ? sel('Source retenue', P + 'pick', m.pick, m.sources.map((s, k) => [k, s.n || 'Source ' + (k + 1)])) : ''}</div>
      ${sel('Période', P + 'per', m.per, [['mix', 'Mélange 5, 10 et 20 ans'], ['5', '5 ans'], ['10', '10 ans'], ['20', '20 ans']])}`;
  }
  if (fund) {
    const un = ['M', 'Md'].includes(m.unit) ? m.unit : 'M', cu = ['€', '$', '£', 'CHF', 'autre'].includes(m.cur) ? m.cur : '€', ul = (un === 'Md' ? 'Md' : 'M') + (cu === 'autre' ? '' : cu);
    h += `<div class="sub">Données financières annuelles (comme sur Trade Republic ou Fortuneo)</div><div class="row">${sel('Unité des montants', P + 'unit', un, [['M', 'Millions'], ['Md', 'Milliards']])}${sel('Devise', P + 'cur', cu, [['€', 'Euro (€)'], ['$', 'Dollar ($)'], ['£', 'Livre (£)'], ['CHF', 'Franc suisse'], ['autre', 'Autre']])}</div><p class="muted small" style="margin:0">Gardez la même unité pour toutes les années. Seules les variations en % servent au calcul : la devise ne change pas le résultat.</p>` + m.fin.map((r, k) => `<div class="fin"><div class="row4">${ni(`${P}fin.${k}.y`, 'Année', r.y, 1)}${ni(`${P}fin.${k}.ca`, 'Revenus (' + ul + ')', r.ca)}${ni(`${P}fin.${k}.ebitda`, 'EBITDA (' + ul + ')', r.ebitda)}${ni(`${P}fin.${k}.rn`, 'Rés. net (' + ul + ')', r.rn)}</div>
      <button class="x" data-act="delFin" data-i="${i}" data-j="${j}" data-k="${k}" aria-label="Supprimer l’année">✕</button></div>`).join('') +
      `<button class="btn ghost" data-act="addFin" data-i="${i}" data-j="${j}">+ Année</button><p class="muted small" style="margin:0">Les variations en % et les marges sont calculées. Une perte se saisit en négatif. Ajoutez au moins 3 années pour le diagnostic.</p>`;
    if (m.fin.length < 3) h += `<p class="muted small" style="margin:0">Sans tableau, saisissez le résultat net des 3 derniers exercices :</p><div class="row3">${ni(P + 'fund.r2', 'N-2', m.fund.r2)}${ni(P + 'fund.r1', 'N-1', m.fund.r1)}${ni(P + 'fund.r0', 'Dernier', m.fund.r0)}</div>`;
    h += `<div class="row3">${ni(P + 'fund.div', 'Dividende %/an', m.fund.div)}${ni(P + 'fund.multi', 'Valorisation %/an', m.fund.multi)}${ni(P + 'fund.sector', 'Secteur %/an', m.fund.sector)}</div>
      <div class="row">${ni(P + 'fund.gExp', 'Croissance attendue %/an (vide = calculée)', m.fund.gExp)}${ni(P + 'fund.margin', 'Marge des scénarios (pts)', m.fund.margin)}</div>`;
  }
  if (m.mode === 'cross') h += `<div class="row3">${ni(P + 'tol', 'Écart toléré (pts)', m.tol)}${ni(P + 'wf', 'Poids des données financières %', m.wf)}<label class="chk" style="align-self:end"><input type="checkbox" data-path="${P}force" ${m.force ? 'checked' : ''}> Forcer</label></div>`;
  return h + `<div class="mres" id="mres-${i}-${j}"></div></div></details>`;
}
function finTable(fi) {
  const f1 = (v) => (v === null || v === undefined ? '–' : (v >= 0 ? '+' : '') + v.toFixed(1).replace('.', ',') + ' %');
  return `<div class="tbl-w"><table class="mini"><thead><tr><th>Année</th><th>Revenus</th><th>EBITDA</th><th>Rés. net</th><th>Marge nette</th></tr></thead><tbody>${fi.rows.map(r => `<tr><td>${r.y}</td><td>${f1(r.v_ca)}</td><td>${f1(r.v_ebitda)}</td><td>${f1(r.v_rn)}</td><td>${r.mn === null ? '–' : r.mn.toFixed(1).replace('.', ',') + ' %'}</td></tr>`).join('')}</tbody></table></div>`
    + (fi.warn.length ? `<div class="small neg">À vérifier : ${esc(fi.warn.join(' ; '))}</div>` : '') + (fi.base ? `<div class="small muted">Croissance retenue : ${f1(fi.g)} par an, d’après le ${fi.baseLabel}.</div>` : '');
}
function modelSummary(d) {
  const f = modelInfo(d), r = (v) => pc(v, 1);
  if (!f) return '<span class="muted small">Le taux manuel de la ligne s’applique (vide = taux du compte).</span>';
  const histPart = (h) => {
    if (h.empty) return '<div class="small muted">Aucune source historique renseignée.</div>';
    const sp = [5, 10, 20].map(p => h.spread[p]).filter(v => v !== null), mx = sp.length ? Math.max(...sp) : null;
    const rel = h.n < 2 ? '<span class="tag w">une seule source</span>' : mx > 3 ? `<span class="tag w">sources divergentes (écart ${mx.toFixed(1).replace('.', ',')} pts)</span>` : '<span class="tag">sources recoupées</span>';
    return `${rel}<div class="small">Historique : ${[5, 10, 20].map(p => `${p} ans ${h.per[p] === null ? '–' : r(h.per[p])}`).join(' · ')}</div>`;
  };
  const fundPart = (x) => `<div class="small">${esc(x.diag || 'Renseignez les données financières.')}</div>${x.fin ? finTable(x.fin) : ''}${x.noAuto ? '<div class="small neg">Croissance non calculable (perte ou donnée manquante) : saisissez-la.</div>' : ''}`;
  const cp = (v) => (v > RATE_CAP ? RATE_CAP : v < -RATE_CAP ? -RATE_CAP : v), capd = [f.prudent, f.central, S.showFav ? f.favorable : 0].some(v => Math.abs(v) > RATE_CAP);
  const rates = `<div class="small">Prudent <b>${r(cp(f.prudent))}</b> · central <b>${r(cp(f.central))}</b>${S.showFav ? ` · favorable <b>${r(cp(f.favorable))}</b>` : ''}</div>${capd ? `<div class="small neg">Taux plafonné à ${RATE_CAP} %/an dans la simulation : une croissance plus forte sur la durée est peu réaliste.</div>` : ''}`;
  if (f.mode === 'hist') return f.empty ? '<span class="muted small">Ajoutez au moins une source avec un rendement.</span>' : histPart(f) + rates;
  if (f.mode === 'fund') return fundPart(f) + rates;
  const tag = f.used === 'mix' ? '<span class="tag">données croisées</span>' : '<span class="tag w">données non croisées</span>';
  return `${tag} <div class="small"><b>${esc(f.note)}</b></div>${histPart(f.h)}<div class="small">Fondamentaux : <b>${r(f.f.central)}</b></div>${fundPart(f.f)}${rates}`;
}
function freeSummary(d) {
  if (!(+d.fn > 0)) return '<span class="muted small">Aucune attribution gratuite prise en compte.</span>';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fl || '')) return '<span class="muted small">Indiquez la date de la dernière attribution.</span>';
  const pl = freePlan(d, monthDate(S.horizon * 12)), f = (t) => t.toISOString().slice(0, 10).split('-').reverse().join('/'), nb = (v) => v.toFixed(2).replace('.', ',');
  if (!pl.length) return '<span class="muted small">Aucune attribution avant la fin de l’horizon.</span>';
  return pl.map(p => `<div class="small">${f(p.t)} : <b>+${p.add}</b> action${p.add > 1 ? 's' : ''}${+d.qty > 0 ? ` (total ${p.qty}${p.pru ? ', PRU ' + nb(p.pru) + ' €' : ''})` : ''}, rompu ${nb(p.rompu)} action en espèces</div>`).join('') +
    `<div class="small muted">Le cours baisse d’autant : la valeur de la ligne ne change pas, sauf la majoration nominatif. Date et rythme futurs non garantis. Rompus et dividendes non simulés.</div>`;
}
function allocSummary(i) {
  const a = S.accounts[i], el = $('#alloc-' + i); if (!el) return;
  const L = (a.detail || []).filter(d => +d.alloc > 0), tot = L.reduce((t, d) => t + (+d.alloc || 0), 0), m = monthlyFlow(S, a);
  if (!L.length) { el.innerHTML = `<b>Répartition des versements</b><div class="small muted">Vide = vos versements (${eur(m)}/mois) sont répartis au prorata de la valeur actuelle de chaque ligne. Saisissez des % pour choisir où va chaque euro.</div>`; return; }
  const rows = L.map(d => { const x = m * (+d.alloc) / tot, q = +d.price > 0 ? x / d.price : 0; return `<div class="small">${esc(d.name || 'Ligne')} : ${pc(+d.alloc / tot * 100, 0)} → <b>${eur(x, 2)}</b>/mois${q > 0 ? ` (≈ ${(Math.round(q * 100) / 100).toLocaleString('fr-FR')} titre${q >= 2 ? 's' : ''} au cours actuel)` : ''}</div>`; }).join('');
  el.innerHTML = `<b>Répartition des versements</b><div class="small muted">Versement mensuel estimé du compte : ${eur(m, 2)} (versement fixe + part du surplus${Math.abs(tot - 100) > 0.01 ? ` ; vos % totalisent ${Math.round(tot * 10) / 10} %, ils sont ramenés à 100 %` : ''}). Les lignes sans % ne reçoivent rien de neuf.</div>${rows}`;
}
function refreshModels() {
  S.accounts.forEach((a, i) => allocSummary(i));
  S.accounts.forEach((a, i) => (a.detail || []).forEach((d, j) => { const el = $(`#free-${i}-${j}`); if (el) el.innerHTML = freeSummary(d); })); S.accounts.forEach((a, i) => (a.detail || []).forEach((d, j) => { const el = $(`#mres-${i}-${j}`); if (el && d.model) el.innerHTML = modelSummary(d); })); }

const gainOf = (d) => { const c = (+d.qty > 0 && +d.pru > 0) ? d.qty * d.pru : lnum(d.cost); return c === null || c === undefined || !(+d.amount > 0) ? null : Math.round((d.amount - c) * 100) / 100; };
function detailEditor(i, a) {
  const amt = a.kind !== 'av', key = amt ? 'amount' : 'w', P = `accounts.${i}.detail.`;
  const rows = (a.detail || []).map((d, j) => `<div class="line">
    <div class="det"><input class="in" data-path="${P}${j}.name" value="${esc(d.name)}" aria-label="Ligne" ${amt ? 'list="catalog"' : ''}>
    <div class="in-suf"><input class="in" type="number" min="0" step="${amt ? 10 : 1}" data-path="${P}${j}.${key}" value="${d[key] ?? 0}" aria-label="${amt ? 'Valeur actuelle' : 'Poids'}"><i>${amt ? '€' : '%'}</i></div>
    <button class="x" data-act="delDet" data-i="${i}" data-j="${j}" aria-label="Supprimer la ligne">✕</button></div>
    ${amt ? `<div class="row4"><label class="fld"><span>Quantité</span><input class="in" type="number" min="0" step="any" data-path="${P}${j}.qty" value="${d.qty ?? ''}" placeholder="0"></label>
      <label class="fld"><span>PRU (€)</span><input class="in" type="number" min="0" step="any" data-path="${P}${j}.pru" value="${d.pru ?? ''}" placeholder="0"></label>
      <label class="fld"><span>Cours actuel (€)</span><input class="in" type="number" min="0" step="any" data-path="${P}${j}.price" value="${d.price ?? ''}" placeholder="0"></label>
      <label class="fld"><span>Gain / perte (€)</span><input class="in" type="number" step="any" data-path="${P}${j}.gain" value="${gainOf(d) ?? ''}" placeholder="–"></label></div>
      <div class="row3"><label class="fld"><span>Croissance %/an</span><input class="in" type="number" step="0.1" data-path="${P}${j}.rate" value="${d.rate ?? ''}" placeholder="auto"></label>
      <label class="fld"><span>% de mes versements</span><input class="in" type="number" min="0" max="100" step="1" data-path="${P}${j}.alloc" value="${d.alloc || ''}" placeholder="auto"></label></div>
      <label class="chk"><input type="checkbox" data-path="${P}${j}.liquid" ${d.liquid ? 'checked' : ''}> Ligne de liquidités (non touchée par la bulle)</label>
      <details class="mdl" data-k="f${i}-${j}"><summary>Actions gratuites <span class="tag">${+d.fn > 0 ? '1 pour ' + (+d.fn) : 'aucune'}</span></summary><div class="mdl-b">
        <div class="row4"><label class="fld"><span>1 gratuite pour…</span><input class="in" type="number" min="0" step="1" data-path="${P}${j}.fn" value="${d.fn || ''}" placeholder="0 = aucune"></label>
        <label class="fld"><span>Dernière attribution</span><input class="in" type="date" data-path="${P}${j}.fl" value="${esc(d.fl || '')}"></label>
        <label class="fld"><span>Tous les (ans)</span><input class="in" type="number" min="1" max="10" step="1" data-path="${P}${j}.fe" value="${d.fe || 2}"></label></div>
        <label class="chk"><input type="checkbox" data-path="${P}${j}.fy" ${d.fy ? 'checked' : ''}> Titres au nominatif depuis 2 années civiles pleines (+10 %)</label>
        <div class="mres" id="free-${i}-${j}"></div></div></details>${d.model ? modelEditor(i, j, d) : ''}` : ''}</div>`).join('');
  const sum = (a.detail || []).reduce((t, d) => t + (+d.amount || 0), 0);
  return `<div class="sub">Lignes ${amt ? '(valeur actuelle, PRU, croissance)' : '(poids)'}</div>${amt ? `<p class="muted small" style="margin:0">Valeur actuelle = quantité × cours du jour. Le PRU sert à calculer vos plus-values (donc l'impôt). Croissance vide = taux du compte.</p>` : ''}${rows}<button class="btn ghost" data-act="addDet" data-i="${i}">+ Ligne</button>` + (amt ? `<div class="callout" id="alloc-${i}"></div>` : '') +
    (amt ? sw('Solde du compte = somme des lignes', `accounts.${i}.sumLines`, a.sumLines) + `<div class="muted small">Total des lignes : <b id="sum-${i}">${eur(sum, 2)}</b></div>` : '');
}
function syncSum(i) {
  const a = S.accounts[i], sum = Math.round((a.detail || []).reduce((t, d) => t + (+d.amount || 0), 0) * 100) / 100;
  const el = $('#sum-' + i); if (el) el.textContent = eur(sum, 2);
  if (a.sumLines) { a.balance = sum; const b = $(`[data-path="accounts.${i}.balance"]`); if (b) { b.value = sum; b.readOnly = true; } }
  else { const b = $(`[data-path="accounts.${i}.balance"]`); if (b) b.readOnly = false; }
}

const BTYPES = { fixe: 'Taux fixe', etat: 'État (OAT, Bund…)', ent: 'Entreprise (corporate)' };
const BHINT = {
  fixe: 'Coupon connu à l’avance et identique jusqu’à l’échéance : vous savez ce que vous toucherez si vous gardez le titre jusqu’au bout.',
  etat: 'Émetteur : un État. Risque de défaut faible pour les grands États de la zone euro, rendement en général plus bas. Le prix baisse si les taux montent.',
  ent: 'Émetteur : une entreprise. Rendement plus élevé mais risque de défaut réel : ne pas tout concentrer sur un seul émetteur, vérifier sa notation.'
};
function bondInfo(a) {
  const r = accRate(S, a), end = /^\d{4}-\d{2}-\d{2}$/.test(a.bEnd || '') ? new Date(a.bEnd + 'T00:00:00Z') : null;
  let h = `<div class="muted small">${esc(BHINT[a.bType] || BHINT.fixe)}</div>`;
  h += `<div class="muted small">Taux utilisé : <b>${pc(r * 100, 2)}</b> ${+a.bRate > 0 ? '(votre saisie)' : '(taux de référence « Obligations » des hypothèses)'}.</div>`;
  if (end) {
    const y = (end - Date.UTC(2026, 11, 31)) / (365.25 * 864e5);
    if (y <= 0) h += '<div class="muted small">Cette date est déjà passée ou imminente : le capital est rendu dès le premier mois.</div>';
    else if (+a.balance > 0) { const g = a.balance * (Math.pow(1 + r, y) - 1), tx = a.taxKind === 'none' ? 0 : g * (_ir.ir + TAX.PS); h += `<div class="muted small">À l’échéance (dans ${pc(y, 1).replace(' %', '')} an(s)), sans versement : environ <b>${eur(a.balance + g)}</b> bruts, <b>${eur(a.balance + g - tx)}</b> après impôts estimés.</div>`; }
  } else h += '<div class="muted small">Sans date de fin, le titre est conservé pendant toute la simulation.</div>';
  return h;
}
function bondEditor(i, a) {
  const p = `accounts.${i}.`;
  return `<div class="sub">Caractéristiques de l’obligation</div>
  <div class="row">${sel('Type', p + 'bType', a.bType, Object.entries(BTYPES))}${fld('Taux annuel (coupon / rendement)', p + 'bRate', a.bRate || 0, { step: 0.05, suf: '%' })}</div>
  <div class="row">${fld('Date de fin (échéance)', p + 'bEnd', a.bEnd || '', { type: 'date' })}${sel('Capital rendu vers', p + 'bAfter', a.bAfter, [['livretA', 'Livret A'], ['cash', 'Trésorerie'], ['pea', 'PEA']])}</div>
  <p class="muted small" style="margin:0">Taux à 0 : le taux de référence « Obligations » est utilisé. À l’échéance, les gains sont imposés (flat tax ou barème) et le reste est reversé sur le compte choisi.</p>
  <div id="bondInfo-${i}">${bondInfo(a)}</div>`;
}
function accountBody(a, i) {
  const p = `accounts.${i}.`;
  let h = `<div class="row">${fld('Solde actuel', p + 'balance', a.balance, { step: 0.01, suf: '€', min: -1e9, ro: a.sumLines })}${fld('Versement mensuel', p + 'monthly', a.monthly, { step: 5, suf: '€/mois' })}</div>`;
  if (a.kind === 'cash') h += fld('Seuil de sécurité', 'cashSeuil', S.cashSeuil, { suf: '€' }) + `<p class="muted small" style="margin:0">Le surplus remplit d'abord la trésorerie jusqu'à ce seuil.</p>` +
    fld('Plafond du compte courant (0 = aucun)', 'cashMax', S.cashMax || 0, { suf: '€', step: 100 }) + sel('Au-delà du plafond, le surplus va vers', 'cashTo', S.cashTo || 'livretA', [['livretA', 'Livret A'], ['pea', 'PEA'], ['cto', 'CTO'], ['av', 'Assurance-vie'], ['obl', 'Obligataire']]) + `<p class="muted small" style="margin:0">Le plafond s'applique aussi à la part non répartie de la clé PEA / CTO / assurance-vie. Si la destination est pleine (plafond du Livret A), le reste revient sur le compte courant.</p>`;
  if (a.cap !== undefined) h += fld('Plafond de dépôt', p + 'cap', a.cap, { suf: '€', step: 50 }) + `<p class="muted small" style="margin:0">Au-delà du plafond, les versements sont redirigés. Les intérêts capitalisés peuvent le dépasser. Mettre 0 pour ne pas plafonner.</p>`;
  if (a.kind === 'livretJ') h += sw('Clôture programmée (25 ans)', 'lj.close', S.lj.close) +
    `<div class="row">${fld('Date de clôture', 'lj.date', S.lj.date, { type: 'date' })}${sel('Transfert vers', 'lj.target', S.lj.target, [['livretA', 'Livret A'], ['pea', 'PEA']])}</div>`;
  if (a.kind === 'pea') h += fld('Plafond des versements (0 = aucun)', p + 'capV', a.capV || 0, { suf: '€', step: 1000 }) + `<p class="muted small" style="margin:0">Le plafond légal porte sur les sommes versées, pas sur la valeur : les gains ne comptent pas. Au-delà, le PEA ne reçoit plus rien et continue seulement de produire des intérêts.</p>` + sw('Plafond atteint : continuer les versements sur un autre compte', p + 'capGo', a.capGo) + (a.capGo ? sel('Compte de report', p + 'capTo', [['cto', 'CTO'], ['av', 'Assurance-vie'], ['obl', 'Obligataire'], ['livretA', 'Livret A']], a.capTo || 'cto') : '') + fld('Date d’ouverture du PEA (à renseigner)', 'tax.peaOpen', S.tax.peaOpen, { type: 'date' }) + `<div id="peaInfo" class="callout ok">${peaFiscal().html}</div><button class="btn primary" data-act="openPea">Ouvrir le visuel PEA</button>` + detailEditor(i, a);
  if (a.casden) h += `<div class="sub">Bascule du surplus vers le compte courant</div>` + sw('Activer la bascule', p + 'sw', a.sw) +
    `<div class="row">${sel('Se déclenche quand', p + 'swOn', a.swOn || 'solde', [['solde', 'le solde de ce compte dépasse'], ['surplus', 'le surplus mensuel dépasse']])}${fld('Seuil', p + 'swMin', a.swMin ?? 300, { suf: '€', step: 50 })}</div>` + fld('Part du surplus envoyée au compte courant', p + 'swPct', a.swPct ?? 80, { suf: '%', step: 5 }) +
    `<p class="muted small" style="margin:0">Au-dessus du seuil, cette part du surplus va sur le compte courant (dans la limite de son plafond), le reste suit la répartition habituelle. Actif seulement avec la répartition automatique.</p>`;
  if (a.kind === 'obl') h += bondEditor(i, a);
  if (a.kind === 'cto') h += detailEditor(i, a);
  if (a.kind === 'pea' || a.kind === 'cto') h += sel('Scénario des lignes (historique et fondamentaux)', 'lineScen', S.lineScen, [['prudent', 'Prudent'], ['central', 'Central'], ...(S.showFav ? [['favorable', 'Favorable']] : [])]) + `<div class="row">${fld('Plafond de croissance d’une ligne', 'rateCap', S.rateCap, { suf: '%/an', step: 1 })}${sw('Afficher le scénario favorable', 'showFav', S.showFav)}</div><p class="muted small" style="margin:0">Le scénario favorable est masqué par défaut : sur 10 ou 20 ans, des taux très élevés donnent des montants irréalistes. Les taux de lignes sont aussi plafonnés.</p>`;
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
  const dflt = defaultState().accounts.some(x => x.id === a.id);
  h += `<div class="hist" id="hist-${i}"></div><div class="row"><button class="btn" data-act="newBase" data-i="${i}">Nouvelle base du jour</button>${dflt ? `<button class="btn danger" data-act="resetAcc" data-i="${i}">Valeurs de départ</button>` : ''}</div>`;
  return h;
}

function renderAccounts() {
  ensureModels();
  const open = new Set($$('#accounts details[open]').map(d => d.dataset.id)), mopen = new Set($$('.mdl[open]').map(d => d.dataset.k));
  $('#accounts').innerHTML = S.accounts.map((a, i) => `<details class="acc" data-id="${esc(a.id)}" ${open.has(a.id) ? 'open' : ''}>
    <summary><span class="dot" style="background:${esc(a.color)}"></span>${esc(a.name)}<span class="amt" data-bal="${esc(a.id)}"></span></summary>
    <div class="acc-b">${accountBody(a, i)}</div></details>`).join('');
  $$('.mdl').forEach(d => { if (mopen.has(d.dataset.k)) d.open = true; });
  refreshModels();
}

function splitRest() {
  const el = $('#splitRest'); if (!el) return; const t = Object.keys(S.split).filter(k => S.accounts.some(a => a.id === k)).reduce((s, k) => s + (+S.split[k] || 0), 0);
  el.textContent = t < 100 ? `Total ${Math.round(t)} % : les ${Math.round(100 - t)} % restants vont sur le compte courant, au-dessus du seuil.` : t > 100 ? `Total ${Math.round(t)} % : ramené à 100 %.` : 'Total 100 %.';
}
function renderBudget() {
  $('#budgetIn').innerHTML = `<div class="row">${fld('Revenu socle net', 'income.base', S.income.base, { suf: '€/mois', step: 10 })}
    <div class="fld"><span>HSE / HSA / primes</span>${STATUTS[S.profile.status].noPrimes ? '<span class="muted small">Non applicable (allocation chômage)</span>' : sw('Inclure', 'income.primesOn', S.income.primesOn)}</div></div>
    <label class="fld"><span>Primes mensuelles : <b id="primesLbl">${S.income.primes} €</b></span><input type="range" min="0" max="500" step="10" data-path="income.primes" value="${S.income.primes}"></label>
    <div class="sub">Charges fixes et abonnements (lissés au mois)</div>
    ${S.charges.map((c, i) => `<div class="charge"><input class="in" data-path="charges.${i}.name" value="${esc(c.name)}" aria-label="Libellé">
      <input class="in" type="number" min="0" step="5" data-path="charges.${i}.amount" value="${c.amount}" aria-label="Montant">
      <select class="in" data-path="charges.${i}.cat" aria-label="Type de dépense">${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${c.cat === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>
      <select class="in" data-path="charges.${i}.freq" aria-label="Fréquence"><option value="mois" ${c.freq === 'mois' ? 'selected' : ''}>/ mois</option><option value="an" ${c.freq === 'an' ? 'selected' : ''}>/ an</option><option value="once" ${c.freq === 'once' ? 'selected' : ''}>unique</option></select>
      <button class="x" data-act="delCharge" data-i="${i}" aria-label="Supprimer">✕</button>
      <div class="cdates"><label>${c.freq === 'once' ? 'Date' : 'Début'}<input class="in" type="month" data-path="charges.${i}.from" value="${esc(c.from || '')}" aria-label="Début"></label>${c.freq === 'once' ? '' : `<label>Fin<input class="in" type="month" data-path="charges.${i}.to" value="${esc(c.to || '')}" aria-label="Fin"></label>`}</div></div>`).join('')}
    <button class="btn ghost" data-act="addCharge">+ Ajouter une charge</button><div id="phases"></div><div id="chargeCats"></div>
    <p class="muted small" style="margin:0">Charges pré-remplies à titre d'exemple : adaptez-les à votre situation.</p>
    <div class="sub">Imprévus de l'année</div>${sw('Prévoir une provision pour imprévus (réparation, santé, impôt…)', 'unf.on', S.unf.on)}
    <div class="row">${fld('Montant annuel', 'unf.amount', S.unf.amount, { suf: '€/an', step: 100 })}${sel('Repère', 'unf.preset', [1000, 2000, 3600].includes(+S.unf.amount) ? S.unf.amount : '', [['', 'Personnalisé'], [1000, 'Base retenue : 1 000 €'], [2000, 'Moyenne d’enquête : 2 000 €'], [3600, 'Année difficile : 3 600 €']])}</div>
    <p class="muted small" style="margin:0">Repères : une enquête de 2016 donnait environ 2 000 € d'imprévus par an et par personne concernée, et une autre a mesuré 3 624 € en 2020, année de crise. Ces chiffres sont anciens et très variables : ajustez-les. La provision est ajoutée à vos charges lissées, donc elle réduit le surplus à répartir.</p>`;
  $('#autoBox').innerHTML = `${sw('Répartition automatique du surplus', 'auto.on', S.auto.on)}
    <p class="muted small" style="margin:0">Ordre : trésorerie jusqu'au seuil, Livret A jusqu'au plafond, puis le reste selon la clé ci-dessous. Si le total est inférieur à 100 %, la part restante va sur le compte courant, au-dessus du seuil de sécurité.</p>
    <div class="splits">${Object.keys(S.split).filter(k => S.accounts.some(a => a.id === k)).map(k => { const a = S.accounts.find(x => x.id === k); return `<div class="srow">${fld(esc(a.name.replace(/ \(.*\)/, '')), 'split.' + k, S.split[k], { suf: '%', step: 5 })}<button class="x" data-act="delSplit" data-k="${esc(k)}" aria-label="Retirer cette case">✕</button></div>`; }).join('')}</div>
    <div class="row" style="grid-template-columns:1fr auto;align-items:end"><label class="fld"><span>Ajouter une case (type de compte ou solde)</span><select class="in" id="splitAdd">${S.accounts.filter(a => a.kind !== 'cash' && !(a.id in S.split)).map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select></label><button class="btn" data-act="addSplit">+ Ajouter</button></div>
<div class="muted small" id="splitRest"></div>`;
  splitRest();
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

function renderAll() { renderAccounts(); renderBudget(); renderRates(); renderTax(); renderBubble(); syncRates(); if (typeof renderXForms === 'function') renderXForms(); if (typeof renderC2Forms === 'function') renderC2Forms(); if (typeof renderCarForms === 'function') renderCarForms(); if (typeof renderHouseForms === 'function') renderHouseForms(); if (typeof renderGoalForms === 'function') renderGoalForms(); if (typeof renderTForms === 'function') renderTForms(); }

function newId() { return 'x' + Math.random().toString(36).slice(2, 7); }
const TPL = {
  ldds: { name: 'LDDS', cap: 12000, rateClass: 'livret', risk: 'secure', env: 'Livrets', taxKind: 'none' },
  per: { name: 'PER (approx. flat tax)', rateClass: 'monde', risk: 'dynamic', env: 'PER', taxKind: 'pfu' },
  obligation: { name: 'Obligation (nouvelle ligne)', kind: 'obl', rateClass: 'oblig', risk: 'balanced', env: 'Obligataire', taxKind: 'pfu', bType: 'fixe', bRate: 0, bEnd: '', bAfter: 'livretA' },
  casden: { name: 'Compte sur Livret CASDEN', rateClass: 'custom', customRate: 0.75, risk: 'secure', env: 'Livrets', taxKind: 'pfu', casden: true },
  casdends: { name: 'Dépôt Solidarité CASDEN', rateClass: 'custom', customRate: 0, risk: 'secure', env: 'Livrets', taxKind: 'pfu', casden: true },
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
  if (/\.model\.sources\.\d+\.y(5|10|20)$/.test(t.dataset.path) && t.value === '') v = null;
  if (/\.model\.fin\.\d+\.(y|ca|ebitda|rn)$/.test(t.dataset.path) && t.value === '') v = null;
  if (/\.model\.(agg|per|pick|mode|unit|cur)$/.test(t.dataset.path) && t.tagName === 'SELECT') v = String(t.value);
  if (t.tagName === 'SELECT' && (v === 'true' || v === 'false')) v = v === 'true';
  else if (t.tagName === 'SELECT' && v !== '' && !isNaN(+v)) v = +v;
  if (!/^(accounts\.\d+\.|charges\.\d+\.|profile\.|tax\.|income\.|bubble\.|lj\.|split\.|auto\.|rates\.|horizon|selYear|netLine|cashSeuil|cashMax|cashTo|adv\.|unf\.|skin|easy|house\.|c2\.|car\.|t\.|x\.|goals\.|showFav|rateCap|lineScen)/.test(t.dataset.path)) return;
  setPath(S, t.dataset.path, v);
  const bm = t.dataset.path.match(/^accounts\.(\d+)\.b(Type|Rate|End|After)$/);
  if (bm) { const el = $('#bondInfo-' + bm[1]); if (el) el.innerHTML = bondInfo(S.accounts[+bm[1]]); }
  const cm = t.dataset.path.match(/^accounts\.(\d+)\.detail\.(\d+)\.name$/);
  if (cm && /^air liquide$/i.test(v)) { const d0 = S.accounts[+cm[1]].detail[+cm[2]]; if (!d0.fn) { d0.fn = 10; d0.fl = '2026-06-10'; d0.fe = 2; renderAccounts(); } }
  if (cm) { const c = CATALOG.find(x => x.n === v), d = S.accounts[+cm[1]].detail[+cm[2]]; if (c && d.model) { if (c.seed && !d.model.sources.length) { d.model.sources = c.seed.map(s => Object.assign({}, s)); d.model.mode = 'hist'; } renderAccounts(); } }
  if (/\.detail\.\d+\.(f[nley]|alloc)$/.test(t.dataset.path)) refreshModels();
  if (t.dataset.path === 'unf.preset') { if (v !== '' && +v > 0) { S.unf.amount = +v; renderBudget(); } }
  if (t.dataset.path === 'showFav') { if (!S.showFav && S.lineScen === 'favorable') S.lineScen = 'central'; renderAccounts(); }
  if (/\.model\.(mode|agg)$/.test(t.dataset.path) || /\.capGo$/.test(t.dataset.path)) renderAccounts();
  if (t.dataset.path === 'house.kind') renderHouseForms();
  if (/^split\./.test(t.dataset.path)) splitRest();
  if (/^charges\.\d+\.freq$/.test(t.dataset.path)) renderBudget();
  if (/\.model\./.test(t.dataset.path)) refreshModels();
  const lm = t.dataset.path.match(/^accounts\.(\d+)\.detail\.(\d+)\.(qty|price|pru|gain|amount)$/);
  if (lm) {
    const ai = +lm[1], d = S.accounts[ai].detail[+lm[2]], f = lm[3];
    if (f === 'gain') { const cost = (+d.amount || 0) - (+d.gain || 0); delete d.gain; if (+d.qty > 0) d.pru = Math.round(cost / d.qty * 10000) / 10000; else d.cost = cost; const pe = $(`[data-path="accounts.${ai}.detail.${lm[2]}.pru"]`); if (pe && +d.qty > 0) pe.value = d.pru; }
    else {
      if ((f === 'qty' || f === 'price') && +d.qty > 0 && +d.price > 0) { d.amount = Math.round(d.qty * d.price * 100) / 100; const ae = $(`[data-path="accounts.${ai}.detail.${lm[2]}.amount"]`); if (ae) ae.value = d.amount; }
      const gi = $(`[data-path="accounts.${ai}.detail.${lm[2]}.gain"]`), g = gainOf(d); if (gi && document.activeElement !== gi) gi.value = g ?? '';
    }
    syncSum(ai);
  }
  const hm = t.dataset.path.match(/^accounts\.(\d+)\.(balance|sumLines|detail\.\d+\.(amount|qty|price|gain))$/);
  if (hm && !/sumLines$/.test(hm[2])) { recordSnap(+hm[1]); }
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
  else if (act === 'addSrc') { S.accounts[i].detail[j].model.sources.push({ n: '', y5: null, y10: null, y20: null }); renderAccounts(); }
  else if (act === 'delSrc') { S.accounts[i].detail[j].model.sources.splice(+b.dataset.k, 1); S.accounts[i].detail[j].model.pick = 0; renderAccounts(); }
  else if (act === 'newBase') { newBase(i); }
  else if (act === 'resetAcc') {
    if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Confirmer ?'; setTimeout(() => { b.removeAttribute('data-armed'); b.textContent = 'Valeurs de départ'; }, 3000); return; }
    const o = defaultState().accounts.find(x => x.id === S.accounts[i].id); if (o) { o.monthly = S.accounts[i].monthly; S.accounts[i] = o; newBase(i); renderAccounts(); }
  }
  else if (act === 'addFin') { const fin = S.accounts[i].detail[j].model.fin; fin.push({ y: fin.length ? (+fin[fin.length - 1].y || 2024) + 1 : new Date().getFullYear() - 1, ca: null, ebitda: null, rn: null }); renderAccounts(); }
  else if (act === 'delFin') { S.accounts[i].detail[j].model.fin.splice(+b.dataset.k, 1); renderAccounts(); }
  else if (act === 'advProfile') S.adv.profile = b.dataset.p;
  else if (act === 'advAuto') S.adv.manual = false;
  else if (act === 'addCharge') { S.charges.push({ id: newId(), name: 'Nouvelle charge', cat: 'autre', amount: 0, freq: 'mois', from: '', to: '' }); renderBudget(); }
  else if (act === 'delCharge') { S.charges.splice(i, 1); renderBudget(); }
  else if (act === 'delAcc') { S.accounts.splice(i, 1); renderAccounts(); renderBudget(); }
  else if (act === 'addSplit') { const k = ($('#splitAdd') || {}).value; if (k && S.accounts.some(a => a.id === k && a.kind !== 'cash') && !(k in S.split)) { S.split[k] = 10; renderBudget(); } }
  else if (act === 'delSplit') { delete S.split[b.dataset.k]; renderBudget(); }
  else if (act === 'addAcc') {
    const t = TPL[$('#tplSel').value];
    S.accounts.push(Object.assign({ id: newId(), kind: 'autre', balance: 0, monthly: 0, customRate: 3, color: COLORS[S.accounts.length % COLORS.length] }, t));
    renderAccounts(); renderBudget(); $('#accounts').lastElementChild.open = true;
  } else if (act === 'autoAlloc') { S.auto.on = true; renderBudget(); }
  else if (act === 'reset') {
    if (b.dataset.armed) { S = defaultState(); renderAll(); syncHeader(); b.removeAttribute('data-armed'); b.textContent = 'Réinitialiser'; }
    else { b.dataset.armed = 1; b.textContent = 'Confirmer ?'; setTimeout(() => { b.removeAttribute('data-armed'); b.textContent = 'Réinitialiser'; }, 3000); return; }
  } else if (act === 'theme') { const d = document.documentElement, dark = getComputedStyle(d).colorScheme === 'dark'; d.dataset.theme = dark ? 'light' : 'dark'; }
  else if (act === 'csv') return exportCsv(b);
  update();
});
