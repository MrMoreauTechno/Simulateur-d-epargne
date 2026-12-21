/* Comparatif de façons d'épargner et plans court / moyen / long terme.
   Calculés seulement quand la carte est ouverte (page plus légère). Ne modifient aucun compte. */
const CK = ['livret', 'fonds', 'oblig', 'monde', 'tech'];
const CNAME = { livret: 'Livret', fonds: 'Fonds euros', oblig: 'Obligations', monde: 'Actions monde', tech: 'Tech' };
const CKIND = { livret: 'livret', fonds: 'av', oblig: 'cto', monde: 'pea', tech: 'cto' };
const CSIG = { livret: 0, fonds: 0.004, oblig: 0.06, monde: 0.16, tech: 0.28 };
const C2DEF = () => ({ init: 1000, monthly: 150, years: 10, fee: 0.7, sel: ['actuel', 'secu', 'equi', 'perfs'], custom: { livret: 20, fonds: 20, oblig: 10, monde: 40, tech: 10 } });
function C2() {
  const d = C2DEF(); if (!S.c2 || typeof S.c2 !== 'object' || Array.isArray(S.c2)) S.c2 = {};
  const c = S.c2, ok = ['actuel', 'perso', ...ADV.map(p => p.k)];
  c.init = nn(c.init ?? d.init); c.monthly = nn(c.monthly ?? d.monthly, 0, 1e6); c.years = Math.round(nn(c.years || d.years, 1, 40)); c.fee = nn(c.fee ?? d.fee, 0, 5);
  c.sel = (Array.isArray(c.sel) ? c.sel : d.sel).filter((k, i, a) => ok.includes(k) && a.indexOf(k) === i).slice(0, 6);
  c.custom = Object.assign(d.custom, c.custom && typeof c.custom === 'object' && !Array.isArray(c.custom) ? c.custom : {}); CK.forEach(k => { c.custom[k] = nn(c.custom[k], 0, 100); });
  return c;
}
/* Répartition actuelle de vos comptes dans les cinq classes */
function currentWeights() {
  const w = { livret: 0, fonds: 0, oblig: 0, monde: 0, tech: 0 };
  S.accounts.forEach(a => {
    const v = Math.max(0, +a.balance || 0); if (!v) return;
    if (['cash', 'livretA', 'livretJ'].includes(a.kind)) w.livret += v;
    else if (a.kind === 'av') { const u = (+a.ucShare || 0) / 100; w.fonds += v * (1 - u); w.monde += v * u * 0.6; w.oblig += v * u * 0.4; }
    else if (a.kind === 'obl') w.oblig += v;
    else if (a.kind === 'pea') w.monde += v;
    else if (a.kind === 'cto') w[a.risk === 'tech' ? 'tech' : 'monde'] += v;
    else w[CK.includes(a.rateClass) ? a.rateClass : 'livret'] += v;
  });
  const t = CK.reduce((s, k) => s + w[k], 0) || 1; CK.forEach(k => { w[k] = w[k] / t * 100; }); return w;
}
function stratList() {
  const c = C2(), cw = currentWeights();
  const all = [{ k: 'actuel', n: 'Ma répartition actuelle', w: cw }, { k: 'perso', n: 'Ma répartition perso', w: c.custom }, ...ADV.map(p => ({ k: p.k, n: p.n, w: p.w }))];
  return c.sel.map(k => all.find(s => s.k === k)).filter(Boolean).map(s => { const t = CK.reduce((x, k) => x + (+s.w[k] || 0), 0) || 1; return Object.assign({}, s, { w: Object.fromEntries(CK.map(k => [k, (+s.w[k] || 0) / t])) }); });
}
const eqShare = (w) => w.monde + w.tech + 0.2 * w.oblig;
const minYears = (w) => { const e = eqShare(w); return e < 0.1 ? 0 : e < 0.3 ? 3 : e < 0.5 ? 5 : e < 0.7 ? 8 : 10; };
function runStrat(s, c) {
  const yrs = c.years, ser = [];
  const val = Object.fromEntries(CK.map(k => [k, c.init * s.w[k]]));
  const rate = Object.fromEntries(CK.map(k => [k, Math.max(-0.5, classRate(S, k) - (k === 'fonds' ? c.fee / 100 : 0))]));
  const gm = Object.fromEntries(CK.map(k => [k, Math.pow(1 + rate[k], 1 / 12) - 1]));
  const netAt = (y, v, inv) => CK.reduce((t, k) => t + netAfterTax(CKIND[k], v[k], inv * s.w[k], y).net, 0);
  ser.push(Math.round(netAt(0, val, c.init)));
  for (let y = 1; y <= yrs; y++) { for (let m = 0; m < 12; m++) CK.forEach(k => { val[k] = val[k] * (1 + gm[k]) + c.monthly * s.w[k]; }); ser.push(Math.round(netAt(y, val, c.init + c.monthly * 12 * y))); }
  const inv = c.init + c.monthly * 12 * yrs, gross = CK.reduce((t, k) => t + val[k], 0), net = ser[yrs];
  const z = 1.2816 * Math.sqrt(yrs) * 0.7, lo = Object.fromEntries(CK.map(k => [k, val[k] * Math.exp(-z * CSIG[k])])), hi = Object.fromEntries(CK.map(k => [k, val[k] * Math.exp(z * CSIG[k])]));
  const p10 = netAt(yrs, lo, inv), p90 = netAt(yrs, hi, inv);
  const loss = 0.4 * (val.monde + val.tech) + 0.1 * val.oblig;
  const avg = inv > 0 && yrs > 0 ? Math.pow(Math.max(0.0001, net / inv), 1 / yrs) - 1 : 0;
  return { s, ser, inv, gross, net, p10, p90, loss, avg, need: minYears(s.w) };
}
function renderC2Forms() {
  const box = $('#c2F'); if (!box) return; const c = C2();
  const all = [['actuel', 'Ma répartition actuelle'], ['perso', 'Ma répartition perso'], ...ADV.map(p => [p.k, p.n])];
  box.innerHTML = `<div class="row">${fld('Capital de départ', 'c2.init', c.init, { suf: '€', step: 100 })}${fld('Versement mensuel', 'c2.monthly', c.monthly, { suf: '€/mois', step: 10 })}</div>
  <div class="row">${fld('Durée', 'c2.years', c.years, { suf: 'ans', step: 1, min: 1 })}${fld('Frais du fonds en euros', 'c2.fee', c.fee, { suf: '%/an', step: 0.1 })}</div>
  <div class="row"><button class="btn" data-act="c2me">Reprendre ma situation</button></div>
  <div class="sub">Façons d’épargner à comparer (jusqu’à 6)</div>
  <div class="chips">${all.map(([k, n]) => `<button class="btn ${c.sel.includes(k) ? 'primary' : ''}" data-act="c2tog" data-k="${k}" aria-pressed="${c.sel.includes(k)}">${esc(n)}</button>`).join('')}</div>
  ${c.sel.includes('perso') ? `<div class="sub">Votre répartition perso (en %, ramenée à 100)</div><div class="row">${CK.map(k => fld(CNAME[k], 'c2.custom.' + k, c.custom[k], { suf: '%', step: 5, min: 0 })).join('')}</div>` : ''}`;
}
function renderC2() {
  const det = $('#c2'); if (!det || !det.open || !$('#c2O')) return; const c = C2(), L = stratList();
  if (L.length < 2) { $('#c2O').innerHTML = '<div class="callout">Choisissez au moins deux façons d’épargner ci-dessus pour les comparer.</div>'; return; }
  const R = L.map(s => runStrat(s, c)), best = R.reduce((a, b) => (b.net > a.net ? b : a)), safe = R.reduce((a, b) => ((b.p90 - b.p10) / Math.max(1, b.net) < (a.p90 - a.p10) / Math.max(1, a.net) ? b : a));
  const mix = (w) => CK.filter(k => w[k] >= 0.005).map(k => `${CNAME[k]} ${Math.round(w[k] * 100)} %`).join(', ');
  const rows = R.map(r => `<tr><td><b>${esc(r.s.n)}</b>${r === best ? ' <span class="tag">plus haut net</span>' : ''}${r === safe && r !== best ? ' <span class="tag">plus solide</span>' : ''}<div class="muted small">${esc(mix(r.s.w))}</div></td>
    <td>${pc(r.avg * 100, 2)}</td><td>${eur(r.net)}</td><td class="${r.net - r.inv >= 0 ? 'pos' : 'neg'}">${r.net - r.inv >= 0 ? '+' : '−'}${eur(Math.abs(r.net - r.inv))}</td>
    <td>${eur(r.p10)} à ${eur(r.p90)}</td><td class="neg">−${eur(r.loss)}</td><td>${r.need === 0 ? 'tout de suite' : c.years >= r.need ? `✓ dès ${r.need} ans` : `<span class="neg">⚠ ${r.need} ans conseillés</span>`}</td></tr>`).join('');
  const inv = R[0].inv, tooShort = R.filter(r => c.years < r.need);
  $('#c2O').innerHTML = `<div class="kpis">${xKpi('Capital versé', eur(inv), `sur ${c.years} an${c.years > 1 ? 's' : ''}`)}${xKpi('Plus haut net', eur(best.net), esc(best.s.n))}${xKpi('Plus prévisible', eur(safe.net), 'écart le plus étroit : ' + esc(safe.s.n))}</div>
  <div class="tbl-w"><table class="mini"><thead><tr><th>Façon d’épargner</th><th>Rend./an</th><th>Net final</th><th>Gain net</th><th>Fourchette</th><th>Si actions −40 %</th><th>Durée</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="callout ${tooShort.length ? '' : 'ok'}"><b>Mon avis.</b> ${tooShort.length ? `Sur ${c.years} an${c.years > 1 ? 's' : ''}, ${tooShort.map(r => esc(r.s.n)).join(' et ')} ${tooShort.length > 1 ? 'portent' : 'porte'} une part d’actions trop forte pour cette durée : une baisse n’aurait pas le temps d’être rattrapée. ` : 'Toutes les options comparées sont cohérentes avec la durée choisie. '}${best === safe ? 'Ici la même option est la meilleure et la plus prévisible.' : `Le gain supplémentaire de ${esc(best.s.n)} par rapport à ${esc(safe.s.n)} est de ${eur(best.net - safe.net)} en scénario central, mais la fourchette est bien plus large (${eur(best.p10)} à ${eur(best.p90)} contre ${eur(safe.p10)} à ${eur(safe.p90)}) : c’est le prix du risque.`}</div>
  <div class="chart-box sm" style="padding:0"><canvas id="cC2" role="img" aria-label="Évolution du capital net selon la façon d’épargner"></canvas></div>
  <p class="muted small" style="margin:6px 0 0">Comment lire : « Net final » = après impôts estimés de chaque enveloppe (livret exonéré, assurance-vie, PEA, CTO), avec les taux de la carte Taux et historique. « Fourchette plausible » : 9 cas sur 10 environ si les actions fluctuent comme elles l’ont fait par le passé (volatilité supposée : monde 16 %, tech 28 %, obligations 6 %), hypothèse prudente où toutes les poches baissent ensemble. « Si actions −40 % » : perte si une grosse baisse survient juste avant la fin. Ce sont des ordres de grandeur, pas des promesses.</p>`;
  const pal = ['#2F80ED', '#27AE60', '#D6477F', '#F2994A', '#9B51E0', '#14B8A6'];
  mk('cC2', { type: 'line', data: { labels: Array.from({ length: c.years + 1 }, (_, i) => i), datasets: R.map((r, i) => ({ label: r.s.n, data: r.ser, borderColor: pal[i % 6], backgroundColor: pal[i % 6], borderWidth: 2, pointRadius: 0, tension: 0.2 })) }, options: baseOpts({ scales: { x: { title: { display: true, text: 'années' } }, y: { ticks: { callback: v => eur(v) } } } }) });
}

/* ---------- Plans court / moyen / long terme ---------- */
const monthsTo = (ym) => { const n = new Date(), [y, m] = ym.split('-').map(Number); return (y - n.getFullYear()) * 12 + (m - 1 - n.getMonth()); };
const BUF = { fonct: 3, salarie: 4, cadre: 4, chomage: 6, alternant: 3, manuel: 4 };
function planData() {
  const B = budget(S), g0 = std.gross[0] || 0, cap = Math.max(0, B.free), st = S.profile.status, T0 = T();
  const val = (a, i) => std.accs[i].vals[0];
  let courtNow = 0, moyenNow = 0, longNow = 0, eqNow = 0;
  S.accounts.forEach((a, i) => {
    const v = val(a, i);
    if (['cash', 'livretA', 'livretJ'].includes(a.kind) || a.risk === 'secure') courtNow += v;
    else if (a.kind === 'av') { const u = (+a.ucShare || 0) / 100; moyenNow += v * (1 - u); longNow += v * u; eqNow += v * u * 0.7; }
    else if (a.kind === 'obl') moyenNow += v;
    else { longNow += v; eqNow += v; }
  });
  const ct = catTotals(), essM = Object.entries(ct).reduce((s, [k, v]) => s + (k === 'imprevus' || (CATS[k] && CATS[k][1]) ? v : 0), 0), exp = essM > 0 ? essM : B.charges > 0 ? B.charges : Math.max(0, B.income * 0.6), mBuf = BUF[st] || 4, buffer = mBuf * exp;
  const prov = (T0.cal || []).reduce((t, c) => t + nn(c.amount), 0);
  const goals = G().filter(g => g.kind === 'amount').map(g => ({ g, m: monthsTo(g.date) })).filter(x => x.m > 0).sort((a, b) => a.m - b.m);
  const gShort = goals.filter(x => x.m <= 24), gMid = goals.filter(x => x.m > 24 && x.m <= 96), gLong = goals.filter(x => x.m > 96);
  const sum = (l) => l.reduce((t, x) => t + x.g.target, 0);
  const courtT = buffer + prov + sum(gShort), moyenT = sum(gMid);
  const gapC = Math.max(0, courtT - courtNow), overC = Math.max(0, courtNow - courtT);
  const moyenAvail = moyenNow + Math.min(overC, 1e12), gapM = Math.max(0, moyenT - moyenAvail);
  const toC = gapC > 0 ? Math.min(cap, gapC / 12) : 0;
  const lMid = gMid.reduce((t, x) => t + Math.max(0, x.g.target - (moyenAvail * (x.g.target / Math.max(1, moyenT)))) / Math.max(1, x.m), 0);
  const toM = gapM > 0 ? Math.min(Math.max(0, cap - toC), lMid) : 0;
  const toL = Math.max(0, cap - toC - toM);
  const adv = ADV.find(p => p.k === S.adv.profile) || ADV[2], eqT = eqShare(adv.w) / 100;
  return { B, g0, cap, st, mBuf, exp, buffer, prov, gShort, gMid, gLong, courtT, moyenT, courtNow, moyenNow, longNow, eqNow, gapC, gapM, overC, toC, toM, toL, adv, eqT, mixNow: eqNow / Math.max(1, g0) };
}
function planAdvice(P) {
  const L = [], add = (st, titre, pourquoi, avis) => L.push({ st, titre, pourquoi, avis });
  if (P.B.surplus < 0) add('bad', 'Budget déficitaire', `Vos charges et versements dépassent vos revenus de ${eur(-P.B.surplus)} par mois.`, 'Aucune stratégie de placement ne compense un budget négatif : je corrigerais d’abord les charges ou les versements, puis je reviendrais ici.');
  add(P.gapC > 0 ? 'warn' : 'ok', 'Court terme : sécurité d’abord', P.gapC > 0 ? `Il vous manque ${eur(P.gapC)} sur ${eur(P.courtT)} de besoins proches (matelas de ${P.mBuf} mois d’essentiel, soit ${eur(P.exp)} par mois, provisions annuelles et projets sous 2 ans).` : `Votre argent disponible couvre les besoins proches (${eur(P.courtT)}), avec ${eur(P.overC)} de marge.`, P.gapC > 0 ? 'Je ne mettrais rien de nouveau en bourse avant d’avoir comblé cet écart : une baisse des marchés au moment d’un imprévu oblige à vendre au pire moment.' : 'La marge peut alimenter un objectif à moyen terme ou le long terme sans toucher au matelas.');
  if (P.gMid.length) add(P.gapM > 0 ? 'warn' : 'ok', 'Moyen terme : aligner placement et échéance', `${P.gMid.length} objectif(s) entre 2 et 8 ans, ${eur(P.moyenT)} au total. Disponible pour eux : ${eur(P.moyenNow + P.overC)}.`, 'Plus l’échéance approche, plus je réduirais la part d’actions : environ 30 % maximum à 5 ans, presque rien à 2 ans. Des obligations dont l’échéance tombe juste avant la date du projet font un bon repère.');
  const pea = S.tax.peaOpen ? new Date(S.tax.peaOpen + 'T00:00:00Z') : null;
  if (P.gMid.length && pea) { const ok = P.gMid.every(x => (Date.now() + x.m * 2629800000 - pea) / 31557600000 >= 5); add(ok ? 'ok' : 'warn', 'PEA et objectifs à moyen terme', ok ? 'Les 5 ans du PEA seront atteints avant vos objectifs à moyen terme.' : 'Au moins un objectif tombe avant les 5 ans du PEA : un retrait avant cette date ferme le plan et fiscalise les gains.', 'Je réserverais le PEA au long terme et je financerais les projets proches avec le fonds en euros ou les obligations.'); }
  const ratio = Math.abs(P.mixNow * 100 - P.eqT * 100);
  add(ratio > 25 ? 'warn' : 'ok', 'Long terme : part d’actions cohérente avec votre profil', `Vos actions pèsent environ ${pc(P.mixNow * 100, 0)} du patrimoine, le profil « ${P.adv.n} » vise ${pc(P.eqT * 100, 0)}.`, P.mixNow > P.eqT + 0.25 ? 'La part d’actions est bien au-dessus de ce profil : un rééquilibrage progressif par vos nouveaux versements (sans vendre) suffit à la ramener.' : P.mixNow < P.eqT - 0.25 ? 'Vous êtes plus prudent que votre profil, ce qui est correct si vos objectifs sont proches. Sinon, les nouveaux versements peuvent aller vers un ETF monde diversifié.' : 'Rien à corriger, je garderais les versements réguliers.');
  const top = S.accounts.flatMap((a, i) => ((a.kind === 'pea' || a.kind === 'cto') && Array.isArray(a.detail) ? a.detail.map(d => ({ n: d.name, v: (+d.amount || 0) * (std.accs[i].vals[0] / Math.max(1, +a.balance || 1)) })) : [])).sort((a, b) => b.v - a.v)[0];
  if (top && P.g0 > 0) { const sh = top.v / P.g0 * 100; add(sh > 20 ? 'warn' : 'ok', 'Concentration sur une ligne', `La plus grosse ligne (${esc(top.n || 'sans nom')}) pèse ${pc(sh, 0)} du patrimoine.`, sh > 20 ? 'Au-delà de 15 à 20 % sur un seul titre, un accident d’entreprise pèse lourd. Je dirigerais les nouveaux versements vers un fonds diversifié plutôt que de vendre.' : 'Poids raisonnable pour une ligne individuelle.'); }
  S.accounts.filter(a => a.kind === 'obl' && /^\d{4}-\d{2}-\d{2}$/.test(a.bEnd || '')).forEach(a => { const m = monthsTo(a.bEnd.slice(0, 7)); add('ok', `Échéance de ${a.name}`, `Le ${a.bEnd.split('-').reverse().join('/')}, dans ${Math.max(0, m)} mois, avec un taux de ${pc(accRate(S, a) * 100, 2)}.`, `Prévoyez le réemploi : le capital est reversé sur ${a.bAfter === 'pea' ? 'le PEA' : a.bAfter === 'cash' ? 'la trésorerie' : 'le Livret A'}. ${a.bType === 'ent' ? 'Pour une obligation d’entreprise, je limiterais chaque émetteur à une petite part de la poche prudente.' : ''}`); });
  return L;
}
function renderPlans() {
  const det = $('#plans'); if (!det || !det.open || !$('#plansO') || typeof std === 'undefined' || !std) return;
  const P = planData(), A = planAdvice(P), chip = (s) => `<span class="tag ${s === 'ok' ? '' : 'w'}">${s === 'ok' ? 'en ordre' : s === 'warn' ? 'à surveiller' : 'à corriger'}</span>`;
  const col = (t, hz, target, now, monthly, supports, avis) => `<div class="hzc"><div class="sumrow"><b>${t}</b><span class="muted small">${hz}</span></div>
    <div class="bar"><i style="width:${target > 0 ? Math.min(100, now / target * 100) : 100}%"></i></div>
    <div class="small">Besoin : <b>${target > 0 ? eur(target) : 'selon vos envies'}</b> · Aujourd’hui : <b>${eur(now)}</b></div>
    <div class="small">Versement conseillé : <b>${eur(monthly)}</b> / mois</div>
    <div class="small"><b>Supports :</b> ${supports}</div><div class="small muted">Mon avis : ${avis}</div></div>`;
  const lr = pc(classRate(S, 'livret') * 100, 1), ar = pc(classRate(S, 'monde') * 100, 1);
  const tmi = irRate(S).tmi;
  const road = []; let t = 0;
  if (P.gapC > 0) { const mo = P.toC > 0 ? Math.ceil(P.gapC / P.toC) : null; road.push(`Étape 1 : combler la sécurité (${eur(P.gapC)})${mo ? `, environ ${mo} mois à ${eur(P.toC)} par mois` : ', mais la capacité d’épargne est nulle pour l’instant'}.`); t = mo || 0; }
  if (P.gapM > 0) road.push(`Étape ${road.length + 1} : alimenter les projets de 2 à 8 ans (${eur(P.gapM)} manquants), environ ${eur(P.toM)} par mois.`);
  road.push(`Étape ${road.length + 1} : le reste, ${eur(P.toL)} par mois, vers le long terme, en versement automatique.`);
  $('#plansO').innerHTML = `<div class="kpis">${xKpi('Capacité d’épargne', eur(P.cap), 'revenus − charges, par mois')}${xKpi('Court terme', eur(P.courtNow), 'sur ' + eur(P.courtT) + ' de besoins')}${xKpi('Moyen terme', eur(P.moyenNow), P.moyenT ? 'sur ' + eur(P.moyenT) + ' d’objectifs' : 'aucun objectif 2 à 8 ans')}${xKpi('Long terme', eur(P.longNow), 'actions, PEA, CTO')}</div>
  <div class="hz">${col('Court terme', 'moins de 2 ans', P.courtT, P.courtNow, P.toC, `Livret A, LDDS, compte courant. Taux de référence ${lr}.`, 'Garanti et disponible : ce n’est pas là qu’on cherche du rendement, c’est là qu’on s’évite de vendre au mauvais moment.')}
  ${col('Moyen terme', '2 à 8 ans', P.moyenT, P.moyenNow, P.toM, 'Fonds en euros (assurance-vie), obligations dont l’échéance suit vos dates, une petite part d’actions diversifiées si l’échéance est à plus de 5 ans.', 'L’objectif est de ne pas arriver à la date avec un trou. Je lisserais la sortie des actions sur les 3 dernières années.')}
  ${col('Long terme', '8 ans et plus', 0, P.longNow, P.toL, `ETF actions monde en PEA (5 ans pour l’avantage fiscal), assurance-vie en unités de compte, versements mensuels. Rendement supposé ${ar}.`, `Le temps absorbe les baisses. ${tmi >= 30 ? 'Avec votre tranche marginale, le PER peut aussi réduire l’impôt, au prix d’un blocage jusqu’à la retraite.' : 'Je diversifierais plutôt que de multiplier les lignes individuelles.'}`)}</div>
  <div class="sub">Feuille de route proposée</div><ol class="small" style="margin:0 0 8px 18px;padding:0">${road.map(r => `<li>${esc(r)}</li>`).join('')}</ol>
  <div class="chart-box sm" style="padding:0"><canvas id="cPlans" role="img" aria-label="Besoins et montants par horizon"></canvas></div>
  <div class="sub">Points de cohérence</div>${A.map(p => `<div class="prio"><div class="sumrow"><b>${esc(p.titre)}</b>${chip(p.st)}</div><div class="small">${p.pourquoi}</div><div class="small muted">Mon avis : ${p.avis}</div></div>`).join('')}
  <p class="muted small" style="margin:6px 0 0">Ordre de priorité : sécurité, puis projets datés, puis long terme. Le matelas est de ${P.mBuf} mois de charges selon votre statut (3 pour un fonctionnaire, 6 pour un demandeur d’emploi). Ce sont des repères généraux, pas un conseil personnalisé : adaptez-les à votre situation.</p>`;
  mk('cPlans', { type: 'bar', data: { labels: ['Court terme', 'Moyen terme', 'Long terme'], datasets: [{ label: 'Besoin ou objectif', data: [P.courtT, P.moyenT, 0].map(Math.round), backgroundColor: '#E2B93B', borderWidth: 0 }, { label: 'Aujourd’hui', data: [P.courtNow, P.moyenNow, P.longNow].map(Math.round), backgroundColor: '#2F80ED', borderWidth: 0 }] }, options: baseOpts({ scales: { y: { ticks: { callback: v => eur(v) } } } }) });
}
/* Dépenses par type */
const chargeMonthly = (c) => (c.freq === 'an' ? (+c.amount || 0) / 12 : +c.amount || 0);
function catTotals() {
  const t = {}, ym = ymOf(0); S.charges.forEach(c => { if (c.freq === 'once' || !chargeOn(c, ym)) return; const k = CATS[c.cat] ? c.cat : 'autre'; t[k] = (t[k] || 0) + chargeMonthly(c); });
  const unf = S.unf && S.unf.on ? Math.max(0, +S.unf.amount || 0) / 12 : 0; if (unf) t.imprevus = unf; return t;
}
function renderChargeCats() {
  const box = $('#chargeCats'); if (!box) return;
  const t = catTotals(), B = budget(S), tot = Object.values(t).reduce((a, b) => a + b, 0);
  if (!tot) { box.innerHTML = ''; return; }
  const ess = Object.entries(t).reduce((s, [k, v]) => s + (k === 'imprevus' || (CATS[k] && CATS[k][1]) ? v : 0), 0), disc = tot - ess;
  const rows = Object.entries(t).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="crow"><span>${esc(k === 'imprevus' ? 'Provision pour imprévus' : CATS[k][0])}</span><div class="bar"><i style="width:${v / tot * 100}%"></i></div><span class="num">${eur(v)} <span class="muted">${B.income > 0 ? pc(v / B.income * 100, 0) : ''}</span></span></div>`).join('');
  box.innerHTML = `<div class="sub">Dépenses par type (par mois)</div><div class="cats">${rows}</div><p class="muted small" style="margin:6px 0 0">Essentiel : <b>${eur(ess)}</b> · Choix et plaisirs : <b>${eur(disc)}</b>${B.income > 0 ? ` (${pc(disc / B.income * 100, 0)} du revenu)` : ''}. Le matelas de sécurité se calcule sur l’essentiel, pas sur les loisirs.</p>`;
}
function renderExtra7() { renderChargeCats(); renderC2(); renderPlans(); }
document.addEventListener('toggle', (e) => { if (e.target && (e.target.id === 'c2' || e.target.id === 'plans') && e.target.open) renderExtra7(); }, true);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b || !['c2tog', 'c2me'].includes(b.dataset.act)) return; const c = C2();
  if (b.dataset.act === 'c2tog') { const k = b.dataset.k, i = c.sel.indexOf(k); if (i >= 0) c.sel.splice(i, 1); else if (c.sel.length < 6) c.sel.push(k); save(); renderC2Forms(); }
  else { const B = budget(S); c.init = Math.round(std.gross[0]); c.monthly = Math.round(B.manual + Math.max(0, B.surplus)); save(); renderC2Forms(); }
  renderExtra7();
});
