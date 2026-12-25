/* Moteur de calcul : pur, sans DOM. Utilisable aussi sous Node pour les tests. */
const TAX = { PS: 0.172, IR: 0.128, AV_IR8: 0.075, AV_ABAT: 4600, AV_ABAT_COUPLE: 9200, AV_SEUIL: 150000 };

const RATE_CLASSES = {
  livret: { label: 'Livret A / Livret Jeune', color: '#2F80ED',
    src: 'Banque de France / taux réglementaire du Livret A, moyennes annuelles arrondies.' },
  fonds: { label: 'Fonds en euros (AV)', color: '#D6477F',
    src: 'France Assureurs, rendement moyen servi sur les fonds en euros.' },
  monde: { label: 'Actions Monde (PEA)', color: '#27AE60',
    src: 'MSCI World (dividendes réinvestis, en €), historique long terme.' },
  tech: { label: 'Tech / CTO', color: '#9B51E0',
    src: 'Nasdaq-100 / S&P 500 historique, secteur technologie.' },
  oblig: { label: 'Obligations', color: '#F2994A',
    src: 'Indices obligataires zone euro (type Bloomberg Euro Aggregate), ordre de grandeur.' }
};
// Moyennes annualisées indicatives, arrondies (%). À vérifier avant toute décision.
const PRESETS = {
  livret: { 5: 1.7, 10: 1.3, 20: 1.7 },
  fonds: { 5: 2.0, 10: 1.9, 20: 2.4 },
  monde: { 5: 11.0, 10: 9.6, 20: 7.6 },
  tech: { 5: 16.5, 10: 17.0, 20: 13.5 },
  oblig: { 5: 0.6, 10: 1.2, 20: 2.8 }
};
const RISKS = { secure: 'Sécurisé', balanced: 'Équilibré', dynamic: 'Dynamique / Actions', tech: 'Tech / IA' };

function defaultState() {
  return {
    v: 1, hist: {}, unf: { on: false, amount: 1000 }, skin: 'classique', cashMax: 0, cashTo: 'livretA', lineScen: 'central', showFav: false, rateCap: 15, horizon: 10, mode: 'compare', view: 'annual', netLine: false, selYear: 10, cashSeuil: 1500,
    income: { base: 1670, primesOn: false, primes: 280 },
    charges: [
      { id: 'c1', cat: 'logement', name: 'Participation logement', amount: 350, freq: 'mois' },
      { id: 'c2', cat: 'transport', name: 'Essence', amount: 120, freq: 'mois' },
      { id: 'c3', cat: 'assurance', name: 'Assurance auto', amount: 60, freq: 'mois' },
      { id: 'c4', cat: 'manger', name: 'Alimentation', amount: 250, freq: 'mois' },
      { id: 'c5', cat: 'telecom', name: 'Téléphone', amount: 20, freq: 'mois' },
      { id: 'c6', cat: 'loisirs', name: 'Abonnements mensuels', amount: 30, freq: 'mois' },
      { id: 'c7', cat: 'loisirs', name: 'Abonnements annuels', amount: 120, freq: 'an' }
    ],
    auto: { on: true }, split: { pea: 60, cto: 20, av: 20 },
    rates: { livret: { period: '10', custom: 1.5 }, fonds: { period: '10', custom: 2 },
      monde: { period: '10', custom: 7 }, tech: { period: '10', custom: 12 }, oblig: { period: '10', custom: 2 } },
    bubble: { year: 3, techDrop: 35, peaDrop: 15, recoveryYears: 4, recoverShare: 50 },
    tax: { on: true, mode: 'auto', tmi: 30, peaOpen: '2025-01-01' },
    adv: { profile: 'equilibre', manual: false, amount: 0 },
    profile: { status: 'salarie', couple: false, kids: 0, partnerNet: 0, hseExo: true },
    lj: { close: true, date: '2027-12-31', target: 'livretA' },
    accounts: [
      { id: 'cash', name: 'Compte courant / Trésorerie', kind: 'cash', balance: 500, monthly: 0, rateClass: 'custom', customRate: 0, risk: 'secure', env: 'Trésorerie', taxKind: 'none', color: '#8A94A6' },
      { id: 'livretA', name: 'Livret A', kind: 'livretA', balance: 5000, monthly: 0, cap: 22950, rateClass: 'livret', risk: 'secure', env: 'Livrets', taxKind: 'none', color: '#2F80ED' },
      { id: 'livretJ', name: 'Livret Jeune', kind: 'livretJ', balance: 1000, monthly: 0, rateClass: 'livret', risk: 'secure', env: 'Livrets', taxKind: 'none', color: '#56CCF2' },
      { id: 'pea', name: 'PEA (Trade Republic)', kind: 'pea', balance: 3000, monthly: 150, capV: 150000, rateClass: 'monde', risk: 'dynamic', env: 'PEA', taxKind: 'pea', color: '#27AE60',
        sumLines: true, detail: [{ name: 'Schneider Electric', amount: 600 }, { name: 'Air Liquide', amount: 600 }, { name: 'PEA Global', amount: 1200 }, { name: 'MSCI Emerging Markets', amount: 600 }] },
      { id: 'cto', name: 'CTO (Trade Republic)', kind: 'cto', balance: 500, monthly: 50, rateClass: 'tech', risk: 'tech', env: 'CTO', taxKind: 'pfu', color: '#9B51E0',
        sumLines: true, detail: [{ name: 'NVIDIA', amount: 300 }, { name: 'Anthropic', amount: 200 }] },
      { id: 'obl', name: 'Obligataire (Trade Republic)', kind: 'obl', balance: 0, monthly: 0, rateClass: 'oblig', risk: 'balanced', env: 'Obligataire', taxKind: 'pfu', color: '#F2994A', bType: 'etat', bRate: 0, bEnd: '', bAfter: 'livretA' },
      { id: 'av', name: 'Assurance-vie (Horizeo 2)', kind: 'av', balance: 500, monthly: 50, ucShare: 60, openDate: '2026-07-30', risk: 'balanced', env: 'Assurance-vie', taxKind: 'av', color: '#D6477F',
        detail: [{ name: 'Vega Euro Rendement', w: 34 }, { name: 'Ostrum Global Minvol', w: 33 }, { name: 'Allocation Pilotée Équilibre', w: 33 }] },
      { id: 'casden', name: 'Compte sur Livret CASDEN', kind: 'autre', balance: 0, monthly: 0, rateClass: 'custom', customRate: 0.75, risk: 'secure', env: 'Livrets', taxKind: 'pfu', casden: true, color: '#E2B93B' }
    ]
  };
}

/* ---- Profil fiscal : barème IR 2026 (revenus 2025, loi de finances 2026, +0,9 %), indicatif ---- */
const BAREME = [[11600, 0], [29579, 0.11], [84577, 0.30], [181917, 0.41], [Infinity, 0.45]];
const STATUTS = {
  salarie: { label: 'Salarié non-cadre', hse: true, hint: 'Salaire net : l’abattement de 10 % pour frais professionnels est appliqué.' },
  cadre: { label: 'Cadre', hse: true, hint: 'Même calcul que le salarié. Le revenu plus élevé fait souvent monter la tranche marginale.' },
  fonct: { label: 'Fonctionnaire / enseignant', hse: true, hint: 'Traitement net + primes. Les HSE / HSA peuvent être exonérées d’impôt dans la limite de 7 500 € par an.' },
  chomage: { label: 'Demandeur d’emploi (ARE)', noPrimes: true, hint: 'Allocation chômage imposable comme un salaire (abattement 10 %). Pas de primes ni d’heures supplémentaires.' },
  alternant: { label: 'Alternant / étudiant salarié', exo: true, hint: 'Revenus exonérés d’impôt jusqu’à environ un SMIC annuel (approximation à 21 700 €).' },
  manuel: { label: 'Autre : je saisis ma tranche', hint: 'Vous choisissez vous-même votre tranche marginale d’imposition.' }
};
const ALT_PLAFOND = 21700, HSE_PLAFOND = 7500;
function irBrut(revParPart, parts) {
  let t = 0, prev = 0;
  for (const [hi, r] of BAREME) { if (revParPart > prev) t += (Math.min(revParPart, hi) - prev) * r; prev = hi; }
  return t * parts;
}
function estimateIR(S) {
  const p = S.profile, st = STATUTS[p.status];
  const primes = S.income.primesOn && !st.noPrimes ? +S.income.primes || 0 : 0;
  const imp = (netMois, pr) => {
    let a = Math.max(0, ((+netMois || 0) + pr) * 12 * 1.035); // net payé → net imposable (CSG non déductible, CRDS)
    if (pr && p.hseExo && st.hse) a -= Math.min(pr * 12 * 1.035, HSE_PLAFOND);
    if (st.exo) a = Math.max(0, a - ALT_PLAFOND);
    return Math.max(0, a - Math.min(14556, Math.max(a > 0 ? 509 : 0, a * 0.1)));
  };
  let rev = imp(S.income.base, primes) + (p.couple ? imp(p.partnerNet, 0) : 0);
  const kids = Math.max(0, +p.kids || 0), parts = (p.couple ? 2 : 1) + Math.min(kids, 2) * 0.5 + Math.max(0, kids - 2);
  let ir = irBrut(rev / parts, parts);
  const seuil = p.couple ? 3277 : 1982, dec = p.couple ? 1483 : 897;
  if (ir < seuil) ir = Math.max(0, ir - Math.max(0, dec - 0.4525 * ir));
  const q = rev / parts, tmi = (BAREME.find(([hi]) => q <= hi) || BAREME[4])[1];
  return { rev, parts, ir, tmi: ir <= 0 ? 0 : tmi, avg: rev > 0 ? ir / rev : 0 };
}
function irRate(S) {
  const e = estimateIR(S), t = S.tax;
  const tmi = S.profile.status === 'manuel' ? +t.tmi : e.tmi * 100;
  const mode = t.mode === 'auto' ? (tmi <= 11 ? 'bareme' : 'pfu') : t.mode;
  return { mode, tmi, ir: mode === 'pfu' ? TAX.IR : tmi / 100, est: e };
}
let _ir = { ir: TAX.IR };

function classRate(S, cls) {
  const r = S.rates[cls];
  return (r.period === 'custom' ? +r.custom : PRESETS[cls][r.period]) / 100;
}
function accRate(S, a) {
  if (a.kind === 'av') {
    const uc = (+a.ucShare || 0) / 100;
    return (1 - uc) * classRate(S, 'fonds') + uc * (0.6 * classRate(S, 'monde') + 0.4 * classRate(S, 'oblig'));
  }
  if (a.kind === 'obl' && +a.bRate > 0) return +a.bRate / 100;
  if (a.rateClass === 'custom') return (+a.customRate || 0) / 100;
  return classRate(S, a.rateClass);
}
function monthDate(m) { return new Date(Date.UTC(2026, 12 + m, 0)); } // dernier jour du mois m (m=0 : 31/12/2026)
function yearsBetween(d0, d1) { return (d1 - new Date(d0 + 'T00:00:00Z')) / (365.25 * 864e5); }

const ymOf = (m) => monthDate(m || 0).toISOString().slice(0, 7);
const chargeOn = (c, ym) => (!c.from || c.from <= ym) && (!c.to || ym <= c.to);
/* Budget du mois m (sans m : aujourd'hui, hors dépenses uniques). Les charges peuvent avoir un début et une fin. */
function budget(S, m) {
  const ym = ymOf(m), withOnce = m !== undefined;
  const income = (+S.income.base || 0) + (S.income.primesOn && !STATUTS[S.profile.status].noPrimes ? +S.income.primes || 0 : 0);
  let charges = 0, once = 0;
  S.charges.forEach(c => {
    if (!chargeOn(c, ym)) return; const a = +c.amount || 0;
    if (c.freq === 'once') { if (withOnce && c.from === ym) once += a; } else charges += c.freq === 'an' ? a / 12 : a;
  });
  const manual = S.accounts.reduce((t, a) => t + (+a.monthly || 0), 0), unf = S.unf && S.unf.on ? Math.max(0, +S.unf.amount || 0) / 12 : 0;
  return { income, fixed: charges, unf, charges: charges + unf, once, manual, free: income - charges - unf, surplus: income - charges - unf - manual };
}

function taxAt(S, a, v, b, m) {
  if (!S.tax.on) return 0;
  const g = v - b;
  if (g <= 0) return 0;
  const t = S.tax, ir = _ir.ir, d = monthDate(m);
  switch (a.taxKind) {
    case 'pfu': return g * (ir + TAX.PS);
    case 'pea': return g * (yearsBetween(t.peaOpen, d) >= 5 ? TAX.PS : ir + TAX.PS);
    case 'av': {
      if (yearsBetween(a.openDate, d) < 8) return g * (ir + TAX.PS);
      const abat = S.profile.couple ? TAX.AV_ABAT_COUPLE : TAX.AV_ABAT;
      const hi = b > TAX.AV_SEUIL ? (b - TAX.AV_SEUIL) / b : 0;
      return g * TAX.PS + Math.max(0, g - abat) * ((1 - hi) * TAX.AV_IR8 + hi * TAX.IR);
    }
    default: return 0;
  }
}

function shockOf(S, a) {
  const B = S.bubble;
  if (a.kind === 'av') return (B.peaDrop / 100) * ((+a.ucShare || 0) / 100);
  if (a.rateClass === 'tech') return B.techDrop / 100;
  if (a.rateClass === 'monde') return B.peaDrop / 100;
  return 0;
}

/* Lignes PEA / CTO : PRU, quantité, croissance propre, liquidités */
const lnum = (x) => (x === null || x === undefined || x === '' || isNaN(+x) ? null : +x);
function aggVals(v, agg) {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b), n = s.length;
  if (agg === 'median') return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  if (agg === 'min') return s[0];
  if (agg === 'max') return s[n - 1];
  return v.reduce((t, x) => t + x, 0) / n;
}
/* Modèle de croissance d'une ligne : historique multi-sources ou fondamentaux. Renvoie des % annuels. */
function histInfo(m) {
  const src = Array.isArray(m.sources) ? m.sources : [], per = {}, spread = {};
  for (const p of [5, 10, 20]) {
    const vals = (m.agg === 'pick' ? [src[m.pick]] : src).filter(Boolean).map(s => lnum(s['y' + p])).filter(v => v !== null);
    per[p] = aggVals(vals, m.agg === 'pick' ? 'mean' : m.agg); spread[p] = vals.length > 1 ? Math.max(...vals) - Math.min(...vals) : null;
  }
  const arr = [per[5], per[10], per[20]].filter(v => v !== null);
  if (!arr.length) return { mode: 'hist', n: src.length, empty: true, per, spread };
  const fx = m.per !== 'mix' ? per[m.per] : null, fixed = fx !== null && fx !== undefined;
  return { mode: 'hist', n: src.length, per, spread, central: fixed ? fx : arr.reduce((t, v) => t + v, 0) / arr.length, prudent: fixed ? fx : Math.min(...arr), favorable: fixed ? fx : Math.max(...arr) };
}
const cagrOf = (rows, k) => {
  const v = rows.filter(r => lnum(r[k]) !== null && +r[k] > 0);
  if (v.length < 2) return null;
  const f = v[0], l = v[v.length - 1], yrs = l.y - f.y;
  return yrs > 0 ? Math.max(-30, Math.min(50, (Math.pow(l[k] / f[k], 1 / yrs) - 1) * 100)) : null;
};
/* Données financières saisies (CA, EBITDA, résultat net par année) : variations, marges, alertes de cohérence. */
function finInfo(m) {
  const rows = (Array.isArray(m.fin) ? m.fin : []).map(r => ({ y: lnum(r.y), ca: lnum(r.ca), ebitda: lnum(r.ebitda), rn: lnum(r.rn) })).filter(r => r.y !== null).sort((a, b) => a.y - b.y);
  if (!rows.length) return null;
  const warn = [];
  rows.forEach((r, i) => {
    const p = rows[i - 1];
    ['ca', 'ebitda', 'rn'].forEach(k => { r['v_' + k] = p && r[k] !== null && p[k] !== null && p[k] > 0 ? (r[k] / p[k] - 1) * 100 : null; });
    r.mn = r.ca > 0 && r.rn !== null ? 100 * r.rn / r.ca : null; r.me = r.ca > 0 && r.ebitda !== null ? 100 * r.ebitda / r.ca : null;
    if (r.ca !== null && r.ebitda !== null && r.ebitda > r.ca) warn.push(`${r.y} : EBITDA supérieur au chiffre d’affaires`);
    if (r.ebitda !== null && r.rn !== null && r.rn > r.ebitda && r.ebitda > 0) warn.push(`${r.y} : résultat net supérieur à l’EBITDA`);
    if (p && r.y === p.y) warn.push(`${r.y} : année en double`);
    ['ca', 'ebitda', 'rn'].forEach(k => { if (r['v_' + k] !== null && Math.abs(r['v_' + k]) > 300) warn.push(`${r.y} : variation ${k.toUpperCase()} de ${Math.round(r['v_' + k])} % à vérifier`); });
  });
  const c = { rn: cagrOf(rows, 'rn'), ebitda: cagrOf(rows, 'ebitda'), ca: cagrOf(rows, 'ca') };
  const base = c.rn !== null ? 'rn' : c.ebitda !== null ? 'ebitda' : c.ca !== null ? 'ca' : null;
  return { rows, c, base, g: base ? c[base] : null, baseLabel: { rn: 'résultat net', ebitda: 'EBITDA', ca: 'chiffre d’affaires' }[base], warn };
}
function fundInfo(m) {
  const f = m.fund || {}, fi = finInfo(m), rn = fi ? fi.rows.filter(r => r.rn !== null).slice(-3).map(r => r.rn) : [];
  const [r2, r1, r0] = rn.length >= 3 ? rn : [lnum(f.r2), lnum(f.r1), lnum(f.r0)];
  const div = lnum(f.div) || 0, multi = lnum(f.multi) || 0, margin = lnum(f.margin) ?? 4;
  let g = lnum(f.gExp), diag = '';
  const auto = fi && fi.g !== null ? fi.g : (r0 !== null && r2 !== null && r0 > 0 && r2 > 0 ? Math.max(-20, Math.min(40, (Math.pow(r0 / r2, 0.5) - 1) * 100)) : null);
  if (r0 !== null && r2 !== null) {
    if (r0 > 0 && r2 > 0) diag = auto !== null && auto >= 10 ? 'Résultats en croissance.' : auto !== null && auto >= 0 ? 'Résultats stables.' : 'Bénéfices en recul : à surveiller.';
    else if (r0 > 0 && r2 <= 0) diag = 'Retour au bénéfice : redressement en cours.';
    else if (r0 < 0 && r2 > 0) diag = 'Passage récent en perte : cyclique ou déclin ? À surveiller.';
    else if (r0 < 0 && r1 !== null && r0 > r1 && r1 > r2) diag = 'La perte se réduit : perte de passage probable si la tendance continue.';
    else if (r0 < 0 && r1 !== null && r0 < r1) diag = 'La perte s’aggrave : signal de déclin.';
    else diag = 'Perte stable : situation à surveiller.';
  }
  if (g === null) g = auto === null ? 0 : auto;
  const sec = lnum(f.sector), central = g + div + multi;
  if (sec !== null) diag += central >= sec ? ` Au-dessus du secteur (${sec} %/an).` : ` En dessous du secteur (${sec} %/an).`;
  return { mode: 'fund', central, prudent: central - margin, favorable: central + margin, diag, g, fin: fi, noAuto: auto === null && lnum(f.gExp) === null };
}
function modelInfo(d) {
  const m = d.model;
  if (!m || !['hist', 'fund', 'cross'].includes(m.mode)) return null;
  if (m.mode === 'hist') return histInfo(m);
  if (m.mode === 'fund') return fundInfo(m);
  const h = histInfo(m), f = fundInfo(m), tol = lnum(m.tol) ?? 5, wf = Math.min(1, Math.max(0, (lnum(m.wf) ?? 50) / 100));
  if (h.empty || h.central === undefined) return Object.assign({}, f, { mode: 'cross', h, f, used: 'fund', note: 'Aucune donnée historique : seuls les fondamentaux sont utilisés.' });
  if (f.noAuto && !f.fin) return Object.assign({}, h, { mode: 'cross', h, f, used: 'hist', note: 'Pas de donnée financière exploitable : l’historique est conservé tel quel.' });
  const diff = Math.abs(h.central - f.central), coherent = diff <= tol;
  if (!coherent && !m.force) return Object.assign({}, h, { mode: 'cross', h, f, diff, coherent, used: 'hist', note: `Incohérent (écart ${diff.toFixed(1).replace('.', ',')} pts, seuil ${tol}) : l’historique seul est utilisé.` });
  const mix = (a, b) => (1 - wf) * a + wf * b;
  return { mode: 'cross', h, f, diff, coherent, used: 'mix', central: mix(h.central, f.central), prudent: mix(h.prudent, f.prudent), favorable: mix(h.favorable, f.favorable),
    note: coherent ? `Cohérent (écart ${diff.toFixed(1).replace('.', ',')} pts) : moyenne ${Math.round((1 - wf) * 100)} % historique et ${Math.round(wf * 100)} % fondamentaux.` : 'Écart important, mais utilisation forcée.' };
}
let RATE_CAP = 15;
function setRateCap(v) { RATE_CAP = Math.min(40, Math.max(3, +v || 15)); }
const capR = (v) => (v === null || v === undefined ? v : Math.max(-RATE_CAP, Math.min(RATE_CAP, v)));
function lineGrowth(d, scen) {
  const i = modelInfo(d);
  if (!i) return capR(lnum(d.rate));
  if (i.empty || i.central === undefined) return capR(lnum(d.rate));
  return capR(i[scen || 'central']);
}
// Attributions gratuites : 1 action pour fn détenues, tous les fe ans depuis la date fl ; majoration de 10 % si nominatif (fy)
function freeEvents(d, end) {
  const n = Math.round(+d.fn || 0), ev = [];
  if (n < 1 || !/^\d{4}-\d{2}-\d{2}$/.test(d.fl || '')) return ev;
  const f = Math.min(10, Math.max(1, Math.round(+d.fe) || 2)), b = new Date(d.fl + 'T00:00:00Z');
  if (isNaN(b)) return ev;
  for (let k = 1; k <= 40; k++) { const t = new Date(Date.UTC(b.getUTCFullYear() + k * f, b.getUTCMonth(), b.getUTCDate())); if (t > end) break; ev.push(t); }
  return ev;
}
const freeK = (d) => (d.fy ? 1.1 : 1);
function freePlan(d, end) {
  const n = Math.round(+d.fn || 0); let q = +d.qty || 0; const cost = q * (+d.pru || 0);
  return freeEvents(d, end).map(t => { const raw = q * freeK(d) / n, add = Math.floor(raw + 1e-9), rompu = raw - add; q += add; return { t, add, rompu, qty: q, pru: q > 0 && cost > 0 ? cost / q : null }; });
}
function lineSpec(a, S) {
  if ((a.kind !== 'pea' && a.kind !== 'cto') || !Array.isArray(a.detail)) return null;
  const L = a.detail.filter(d => (+d.amount || 0) > 0);
  return L.length && L.some(d => d.liquid || +d.fn > 0 || +d.alloc > 0 || lineGrowth(d, S.lineScen) !== null) ? L : null;
}
function pruBasis(a) {
  if ((a.kind !== 'pea' && a.kind !== 'cto') || !Array.isArray(a.detail)) return +a.balance || 0;
  const L = a.detail.filter(d => (+d.amount || 0) > 0);
  const cst = (d) => (+d.qty > 0 && +d.pru > 0 ? d.qty * d.pru : lnum(d.cost) !== null ? +d.cost : null);
  if (!L.some(d => cst(d) !== null)) return +a.balance || 0;
  const raw = L.reduce((t, d) => t + (+d.amount || 0), 0), pru = L.reduce((t, d) => t + (cst(d) !== null ? cst(d) : +d.amount || 0), 0);
  return raw > 0 ? pru * (+a.balance || 0) / raw : +a.balance || 0;
}

function simulate(S, scen) {
  _ir = irRate(S);
  const N = S.horizon * 12; let B = budget(S); const bub = scen === 'bulle' && S.bubble.year <= S.horizon;
  const shockM = S.bubble.year * 12, R = Math.max(1, S.bubble.recoveryYears * 12);
  const A = S.accounts.map(a => {
    const d = bub ? shockOf(S, a) : 0;
    const extra = d > 0 ? Math.pow(Math.pow(1 / (1 - d), S.bubble.recoverShare / 100), 1 / R) - 1 : 0;
    const rate = accRate(S, a), spec = lineSpec(a, S), bal = +a.balance || 0;
    let lines = null, names = null;
    if (spec) {
      const tot = spec.reduce((t, l) => t + (+l.amount || 0), 0);
      names = spec.map(l => l.name);
      lines = spec.map(l => ({ ev: freeEvents(l, monthDate(N)), mult: (1 + freeK(l) / Math.max(1, +l.fn || 1)) / (1 + 1 / Math.max(1, +l.fn || 1)), v: bal * (+l.amount || 0) / tot, al: Math.max(0, +l.alloc || 0), liquid: !!l.liquid, rate: lineGrowth(l, S.lineScen) !== null ? lineGrowth(l, S.lineScen) / 100 : (l.liquid ? 0 : rate) }));
    }
    return { a, v: bal, b: pruBasis(a), rate, open: true, drop: d, extra, lines, names };
  });
  const find = k => A.find(x => x.a.kind === k && x.open);
  const res = { N, accs: A.map(x => ({ id: x.a.id, vals: [x.v], basis: [x.b], tax: [taxAt(S, x.a, x.v, x.b, 0)], names: x.names, lineVals: x.lines ? [x.lines.map(l => l.v)] : null })) };
  const credit = (x, c) => {
    x.v += c; x.b += c;
    if (x.lines) { const tot = x.lines.reduce((t, l) => t + l.v, 0), ta = x.lines.reduce((t, l) => t + (l.al || 0), 0), tg = x.lines.filter(l => !l.liquid); if (ta > 0 && c > 0) x.lines.forEach(l => { l.v += c * (l.al || 0) / ta; }); else if (tot > 0 && c > 0) x.lines.forEach(l => { l.v += c * l.v / tot; }); else (tg[0] || x.lines[0]).v += c; }
  };
  const add = (x, c) => { if (x && c > 0) credit(x, c); return c > 0 && x ? c : 0; };
  const roomOf = (x) => Math.max(0, Math.min(x.a.cap ? x.a.cap - x.v : Infinity, +x.a.capV > 0 ? x.a.capV - x.b : Infinity));
  const spill = (x, amt) => {
    if (!(amt > 0) || !x.a.capGo) return amt;
    const d = A.find(y => y.open && y !== x && (y.a.id === (x.a.capTo || 'cto') || y.a.kind === (x.a.capTo || 'cto')));
    if (!d) return amt; const put = Math.min(amt, roomOf(d)); add(d, put); return amt - put;
  };
  const toCash = (amt) => {
    const cash = find('cash'); if (!cash || amt <= 0) return;
    const mx = +S.cashMax > 0 ? +S.cashMax : Infinity, a1 = Math.min(amt, Math.max(0, mx - cash.v)); add(cash, a1);
    let ov = amt - a1;
    if (ov > 0) { const dst = find(S.cashTo) || find('livretA'), d = dst ? Math.min(ov, Math.max(0, (dst.a.cap || Infinity) - dst.v)) : 0; if (d > 0) { add(dst, d); ov -= d; } }
    if (ov > 0) add(cash, ov);
  };
  const dispatch = (amt, full) => {
    if (amt <= 0) return;
    const cs = full ? A.find(x => x.open && x.a.casden && x.a.sw === true) : null;
    if (cs && (cs.a.swOn === 'surplus' ? B.surplus : cs.v) > (+cs.a.swMin || 0)) { const sh = amt * Math.min(100, Math.max(0, +cs.a.swPct || 0)) / 100; amt -= sh; toCash(sh); }
    const cash = find('cash');
    if (full) {
      if (cash) amt -= add(cash, Math.min(amt, Math.max(0, Math.min(S.cashSeuil, +S.cashMax > 0 ? +S.cashMax : Infinity) - cash.v)));
      const la = find('livretA');
      if (la && amt > 0) amt -= add(la, Math.min(amt, Math.max(0, (la.a.cap || Infinity) - la.v)));
    }
    if (amt > 0) {
      const seen = new Set(), tg = Object.entries(S.split || {}).map(([k, w]) => [A.find(x => x.open && x.a.id === k) || find(k), +w]).filter(t => t[0] && t[1] > 0 && t[0].a.kind !== 'cash' && !seen.has(t[0]) && seen.add(t[0]));
      const tot = tg.reduce((s, t) => s + t[1], 0), k = tot > 100 ? 100 / tot : 1; let back = 0;
      tg.forEach(t => { const sh = amt * t[1] * k / 100, room = roomOf(t[0]), put = Math.min(sh, room); add(t[0], put); back += spill(t[0], sh - put); });
      toCash(amt * (1 - Math.min(100, tot) / 100) + back);
    }
  };
  const RK = ['cash', 'livretA', 'livretJ', 'autre', 'obl', 'av', 'cto', 'pea'];
  const draw = (amt) => {
    let left = amt;
    A.filter(x => x.open).sort((p, q) => RK.indexOf(p.a.kind) - RK.indexOf(q.a.kind)).forEach(x => {
      if (left <= 0 || x.v <= 0) return; const t = Math.min(left, x.v), f = t / x.v;
      x.v -= t; x.b *= 1 - f; if (x.lines) x.lines.forEach(l => { l.v *= 1 - f; }); left -= t;
    });
    if (left > 0) { const c = find('cash'); if (c) { c.v -= left; c.b -= left; } }
  };
  for (let m = 1; m <= N; m++) {
    B = budget(S, m);
    const rec = bub && m > shockM && m <= shockM + R;
    A.forEach(x => {
      if (!x.open) return;
      const gm = (r, ex) => { let g = Math.pow(1 + r, 1 / 12) - 1; if (rec && x.drop && ex) g = (1 + g) * (1 + x.extra) - 1; return g; };
      if (x.lines) { const t0 = monthDate(m - 1), t1 = monthDate(m); x.lines.forEach(l => { l.v *= 1 + gm(l.rate, !l.liquid); if (l.ev && l.ev.some(t => t > t0 && t <= t1)) l.v *= l.mult; }); x.v = x.lines.reduce((t, l) => t + l.v, 0); }
      else x.v *= 1 + gm(x.rate, true);
    });
    if (bub && m === shockM) A.forEach(x => { if (x.open && x.drop) { if (x.lines) { x.lines.forEach(l => { if (!l.liquid) l.v *= 1 - x.drop; }); x.v = x.lines.reduce((t, l) => t + l.v, 0); } else x.v *= 1 - x.drop; } });
    let pool = 0;
    A.forEach(x => {
      let c = +x.a.monthly || 0;
      if (!x.open || c <= 0) return;
      { const rm = roomOf(x); if (c > rm) { pool += spill(x, c - rm); c = rm; } }
      credit(x, c);
    });
    const cash = find('cash');
    if (S.auto.on) dispatch(pool + Math.max(0, B.surplus), true);
    else { dispatch(pool, false); if (B.surplus > 0) toCash(B.surplus); }
    { const on = B.once || 0, need = Math.max(0, -B.surplus) + Math.max(0, on); if (need > 0) draw(need); if (on < 0) toCash(-on); }
    const lj = find('livretJ');
    if (lj && S.lj.close && monthDate(m) >= new Date(S.lj.date + 'T00:00:00Z')) {
      const tgt = find(S.lj.target === 'pea' ? 'pea' : 'livretA') || cash;
      const ljv = lj.v; credit(tgt, ljv); lj.v = 0; lj.b = 0; lj.open = false;
    }
    A.forEach(x => {
      if (x.a.kind !== 'obl' || !x.open || !/^\d{4}-\d{2}-\d{2}$/.test(x.a.bEnd || '') || monthDate(m) < new Date(x.a.bEnd + 'T00:00:00Z')) return;
      const tg = find(x.a.bAfter === 'pea' ? 'pea' : x.a.bAfter === 'cash' ? 'cash' : 'livretA') || cash, net = x.v - taxAt(S, x.a, x.v, x.b, m);
      if (tg && tg !== x) { credit(tg, net); x.v = 0; x.b = 0; x.open = false; }
    });
    A.forEach((x, i) => {
      res.accs[i].vals.push(x.v); res.accs[i].basis.push(x.b); res.accs[i].tax.push(taxAt(S, x.a, x.v, x.b, m));
      if (x.lines) res.accs[i].lineVals.push(x.lines.map(l => l.v));
    });
  }
  const sum = f => Array.from({ length: N + 1 }, (_, m) => res.accs.reduce((t, a) => t + f(a, m), 0));
  res.gross = sum((a, m) => a.vals[m]);
  res.basis = sum((a, m) => a.basis[m]);
  res.tax = sum((a, m) => a.tax[m]);
  res.net = res.gross.map((g, m) => g - res.tax[m]);
  return res;
}

function bubbleImpact(S, std, bul) {
  const N = std.N, euros = std.gross[N] - bul.gross[N];
  const avgGain = Math.max(1, (std.gross[N] - std.basis[N]) / S.horizon);
  return { euros, years: euros / avgGain, netEuros: std.net[N] - bul.net[N] };
}

// Versement mensuel moyen estimé d'un compte : versement fixe + part du surplus (hors plafonds), pour l'affichage.
function monthlyFlow(S, a) {
  const B = budget(S); let m = +a.monthly || 0;
  if (S.auto && S.auto.on && B.surplus > 0) {
    const sp = S.split || {}; let w = 0;
    Object.keys(sp).forEach(k => { const t = S.accounts.find(x => x.id === k) || S.accounts.find(x => x.kind === k); if (t === a) w += +sp[k] || 0; });
    m += B.surplus * Math.min(100, w) / 100;
  }
  return m;
}

if (typeof module !== 'undefined') module.exports = { monthlyFlow, setRateCap, freeEvents, freePlan, finInfo, modelInfo, lineGrowth, estimateIR, irRate, defaultState, simulate, budget, taxAt, bubbleImpact, accRate, PRESETS, TAX, monthDate };
