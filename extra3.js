/* Détail mensuel d'une année, objectifs et priorités, avis indicatifs */
const GSCOPE = { total: 'Tous les comptes', secure: 'Liquidités et livrets' };
function G() {
  if (!Array.isArray(S.goals)) S.goals = [
    { id: 'g1', kind: 'buffer', name: 'Matelas de sécurité', months: 3, target: 0, date: '2027-12', scope: 'secure', prio: 1 },
    { id: 'g2', kind: 'amount', name: 'Apport pour un projet', months: 0, target: 20000, date: '2029-06', scope: 'total', prio: 2 }];
  const ids = S.accounts.map(a => a.id);
  S.goals.forEach(g => {
    g.kind = g.kind === 'buffer' ? 'buffer' : 'amount'; g.prio = Math.min(3, Math.max(1, Math.round(+g.prio) || 2));
    g.months = Math.min(24, Math.max(1, Math.round(+g.months) || 3)); g.target = Math.max(0, +g.target || 0);
    if (!/^\d{4}-\d{2}$/.test(g.date || '')) g.date = '2028-12';
    if (!['total', 'secure', ...ids].includes(g.scope)) g.scope = 'total';
    g.id = String(g.id || '').replace(/[^\w-]/g, '').slice(0, 20) || newId();
  });
  return S.goals;
}
const scopeVal = (scope, m) => std.accs.reduce((t, ac, i) => { const a = S.accounts[i], ok = scope === 'total' || (scope === 'secure' ? ['cash', 'livretA', 'livretJ'].includes(a.kind) : a.id === scope); return t + (ok ? ac.vals[m] : 0); }, 0);

/* ---------- Détail mensuel ---------- */
function renderMonthly() {
  if (!cur || !$('#monthly')) return;
  const y = S.selYear, m0 = 12 * (y - 1), rows = [];
  for (let m = m0 + 1; m <= 12 * y; m++) {
    const dg = cur.gross[m] - cur.gross[m - 1], dv = cur.basis[m] - cur.basis[m - 1];
    rows.push({ m, v: dv, g: dg - dv, tot: cur.gross[m], accs: cur.accs.map(a => a.vals[m]) });
  }
  const sv = rows.reduce((t, r) => t + r.v, 0), sg = rows.reduce((t, r) => t + r.g, 0);
  $('#monthlyT').textContent = `Évolution mois par mois en ${2026 + y}`;
  const names = S.accounts.map(a => esc(a.name.replace(/ \(.*\)/, '')));
  $('#monthlyO').innerHTML = `<div class="kpis">${xKpi('Versé sur l’année', eur(sv), 'nouveaux versements')}${xKpi('Gains sur l’année', (sg >= 0 ? '+' : '−') + eur(Math.abs(sg)), 'intérêts et plus-values, avant impôts', sg >= 0 ? 'pos' : 'neg')}${xKpi('Patrimoine brut fin ' + (2026 + y), eur(rows[rows.length - 1].tot), 'après le dernier mois')}</div>
    <div class="tbl-w"><table class="mini"><thead><tr><th>Mois</th><th>Versé</th><th>Gains</th><th>Brut</th>${names.map(n => `<th>${n}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr><td>${esc(mLabel(r.m))}</td><td>${eur(r.v)}</td><td class="${r.g >= 0 ? 'pos' : 'neg'}">${r.g >= 0 ? '+' : '−'}${eur(Math.abs(r.g))}</td><td>${eur(r.tot)}</td>${r.accs.map(v => `<td>${eur(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const o = baseOpts(); o.scales.y2 = { position: 'right', ticks: { color: css('--muted'), callback: (v) => eur(v) }, grid: { display: false }, border: { display: false } };
  o.plugins.tooltip = { callbacks: { label: (c) => ` ${c.dataset.label} : ${eur(c.parsed.y)}` } };
  mk('cMonthly', { type: 'bar', data: { labels: rows.map(r => monthDate(r.m).toLocaleDateString('fr-FR', { month: 'short' })), datasets: [
    { type: 'bar', label: 'Gains du mois', data: rows.map(r => Math.round(r.g)), backgroundColor: '#27AE60', borderWidth: 0, yAxisID: 'y' },
    { type: 'bar', label: 'Versé', data: rows.map(r => Math.round(r.v)), backgroundColor: '#2F80ED', borderWidth: 0, yAxisID: 'y' },
    { type: 'line', label: 'Patrimoine brut', data: rows.map(r => Math.round(r.tot)), borderColor: css('--ink'), backgroundColor: css('--ink'), borderWidth: 2, pointRadius: 0, tension: 0.2, yAxisID: 'y2' }] }, options: o });
}

/* ---------- Objectifs ---------- */
function renderGoalForms() {
  if (!$('#goalsF')) return;
  const gs = G(), scopes = [['total', GSCOPE.total], ['secure', GSCOPE.secure], ...S.accounts.map(a => [a.id, a.name])];
  $('#goalsF').innerHTML = gs.map((g, k) => `<div class="fin"><div class="row"><label class="fld"><span>Objectif</span><input class="in" data-path="goals.${k}.name" value="${esc(g.name)}" maxlength="40"></label>
    ${sel('Type', `goals.${k}.kind`, g.kind, [['buffer', 'Matelas : N mois de charges'], ['amount', 'Montant à atteindre']])}</div>
    <div class="row3">${g.kind === 'buffer' ? xin(`goals.${k}.months`, 'Mois de charges', g.months, { step: 1, min: 1 }) : xin(`goals.${k}.target`, 'Montant', g.target, { suf: '€', step: 500 })}
    <label class="fld"><span>Échéance</span><input class="in" type="month" min="2027-01" max="2046-12" data-path="goals.${k}.date" value="${esc(g.date)}"></label>
    ${sel('Priorité', `goals.${k}.prio`, g.prio, [[1, '1, la plus haute'], [2, '2'], [3, '3']])}</div>
    ${sel('Où se trouve cet argent', `goals.${k}.scope`, g.scope, scopes)}
    <button class="x" data-act="delGoal" data-k="${k}" aria-label="Supprimer l’objectif">✕</button></div>`).join('') + '<button class="btn ghost" data-act="addGoal">+ Objectif</button>';
}
function goalCalc(g) {
  const N = S.horizon * 12, idx = mIdx(g.date), B = budget(S), target = g.kind === 'buffer' ? g.months * B.charges : g.target;
  if (idx === null || idx < 1) return { target, bad: true };
  const m = Math.min(idx, N), have = scopeVal(g.scope, 0), proj = scopeVal(g.scope, m), gap = target - proj;
  let reach = null; for (let k = 0; k <= N; k++) if (scopeVal(g.scope, k) >= target) { reach = k; break; }
  const gm = Math.pow(1 + wRate(), 1 / 12) - 1, f = gm > 0 ? (Math.pow(1 + gm, m) - 1) / gm : m, eff = gap > 0 && m > 0 ? gap / f : 0;
  return { target, idx, beyond: idx > N, have, proj, gap, reach, eff, m };
}
function renderGoals() {
  if (!cur || !$('#goalsO')) return;
  const gs = G().slice().sort((a, b) => a.prio - b.prio);
  $('#goalsO').innerHTML = gs.map(g => {
    const c = goalCalc(g);
    if (c.bad) return `<div class="callout warn">Objectif « ${esc(g.name)} » : indiquez une échéance.</div>`;
    const pct = c.target > 0 ? Math.min(100, Math.max(0, c.have / c.target * 100)) : 100, ok = c.gap <= 0;
    const avis = ok ? 'Cet objectif est couvert par vos versements actuels. Je ne ferais pas d’effort supplémentaire ici : mieux vaut orienter le surplus vers l’objectif suivant.'
      : g.prio === 1 ? 'À mon avis, c’est à traiter avant d’investir davantage en actions : un objectif de sécurité non atteint expose à vendre au mauvais moment.' : 'À mon avis, cet effort est raisonnable s’il ne dépasse pas votre surplus mensuel, sans quoi il vaut mieux décaler l’échéance.';
    return `<div class="goal"><div class="sumrow"><b>${esc(g.name)}</b><span class="tag">priorité ${g.prio}</span></div>
      <div class="bar"><i style="width:${pct.toFixed(0)}%"></i></div>
      <div class="small">Aujourd’hui ${eur(c.have)} sur ${eur(c.target)} visés (${pct.toFixed(0)} %). Projection au ${esc(mLabel(c.m))}${c.beyond ? ' (fin de l’horizon, l’échéance est au-delà)' : ''} : <b>${eur(c.proj)}</b>.</div>
      ${ok ? `<div class="small pos">Objectif atteint ${c.reach === 0 ? 'dès aujourd’hui' : 'en ' + esc(mLabel(c.reach))}.</div>`
        : `<div class="small neg">Il manque ${eur(c.gap)} à l’échéance. Effort supplémentaire : <b>${eur(c.eff)} par mois</b>, soit ${eur(c.eff * 3)} par trimestre ou ${eur(c.eff * 12)} par an${c.reach !== null ? '' : ' (hors croissance des marchés incertaine)'}.</div>`}
      <div class="small muted">Mon avis : ${avis}</div></div>`;
  }).join('') || '<p class="muted small">Ajoutez un objectif.</p>';
}

/* ---------- Priorités et avis ---------- */
function priorities() {
  const B = budget(S), N = S.horizon * 12, g0 = std.gross[0] || 1, ac = (k) => S.accounts.findIndex(a => a.kind === k);
  const val = (k) => { const i = ac(k); return i < 0 ? 0 : std.accs[i].vals[0]; };
  const secure = val('cash') + val('livretA') + val('livretJ'), need = 3 * B.charges;
  const techShare = (S.accounts.reduce((t, a, i) => t + (a.risk === 'tech' ? std.accs[i].vals[0] : 0), 0)) / g0 * 100;
  const riskShare = (S.accounts.reduce((t, a, i) => t + (a.risk === 'dynamic' || a.risk === 'tech' ? std.accs[i].vals[0] : 0), 0)) / g0 * 100;
  const la = S.accounts[ac('livretA')], laPct = la && la.cap ? val('livretA') / la.cap * 100 : null;
  const cashI = ac('cash'), cashLow = cashI >= 0 && S.accounts[cashI].balance < S.cashSeuil;
  const P = { m: [], t: [], a: [] }, add = (k, st, titre, pourquoi, avis) => P[k].push({ st, titre, pourquoi, avis });
  add('m', B.surplus < 0 ? 'bad' : 'ok', 'Équilibrer le budget', B.surplus < 0 ? `Vos charges et versements dépassent vos revenus de ${eur(-B.surplus)} par mois.` : `Il vous reste ${eur(B.surplus)} par mois après charges et versements programmés.`, B.surplus < 0 ? 'Avant tout placement, je ramènerais le budget à l’équilibre : un déficit mensuel finit par vider le matelas.' : 'Bonne base. Je décide chaque mois à l’avance où va ce surplus, sinon il se dilue en dépenses.');
  add('m', secure >= need ? 'ok' : 'warn', 'Constituer le matelas de sécurité', `Trois mois de charges représentent ${eur(need)}. Vous avez ${eur(secure)} en liquidités et livrets, soit ${need > 0 ? pc(secure / need * 100, 0) : '–'} de l’objectif.`, secure >= need ? 'Le matelas est constitué : ce que vous ajoutez peut aller vers des supports à plus long terme.' : 'Je le placerais en priorité numéro un, sur Livret A : disponible, sans risque et sans impôt.');
  if (cashLow) add('m', 'warn', 'Remonter le compte courant', `Il est sous votre seuil de sécurité de ${eur(S.cashSeuil)}.`, 'Un virement du Livret A suffit. Un compte courant trop bas expose aux découverts, bien plus coûteux que le rendement perdu.');
  add('m', 'ok', 'Automatiser les versements', `Vous programmez ${eur(B.manual)} par mois sur vos comptes.`, 'Je garderais des versements automatiques le jour du salaire : c’est la méthode la plus fiable, et elle lisse le prix d’achat des actions.');
  add('t', 'ok', 'Comparer relevés et prévision', 'Le suivi de vos valeurs compare ce que vos comptes valent réellement à ce que la simulation avait prévu.', 'Un point tous les trois mois suffit. Regarder ses comptes plus souvent pousse surtout à réagir aux variations de court terme.');
  add('t', riskShare > 60 ? 'warn' : 'ok', 'Vérifier le poids des actions', `Les supports actions et tech représentent ${pc(riskShare, 0)} de votre patrimoine, dont ${pc(techShare, 0)} en tech.`, riskShare > 60 ? 'C’est élevé : une baisse de 30 % des actions ferait perdre ' + pc(riskShare * 0.3, 0) + ' du patrimoine. J’orienterais les prochains versements vers des supports plus stables.' : 'La part d’actions reste raisonnable pour un horizon long. Je rééquilibre seulement si elle dérive de plus de 10 points.');
  if (laPct !== null) add('t', laPct >= 95 ? 'warn' : 'ok', 'Suivre le plafond du Livret A', `Le Livret A est rempli à ${pc(laPct, 0)} de son plafond de ${eur(la.cap)}.`, laPct >= 95 ? 'Le plafond approche : prévoyez où iront les versements suivants (PEA, assurance-vie ou compte sur livret).' : 'Rien à faire pour l’instant.');
  if (S.lj && S.lj.close) add('a', 'warn', 'Préparer la clôture du Livret Jeune', `Clôture prévue le ${S.lj.date.split('-').reverse().join('/')}, avec transfert vers ${S.lj.target === 'pea' ? 'le PEA' : 'le Livret A'}.`, 'Je vérifie la date un mois avant : un livret clôturé en retard cesse d’être avantageux et le transfert vers le PEA est limité par son plafond.');
  const pOpen = S.tax.peaOpen ? new Date(S.tax.peaOpen + 'T00:00:00Z') : null;
  if (pOpen) { const yrs = (Date.now() - pOpen) / 31557600000; add('a', yrs >= 5 ? 'ok' : 'warn', 'Date d’avantage fiscal du PEA', yrs >= 5 ? 'Les 5 ans sont passés : seuls les prélèvements sociaux (17,2 %) s’appliquent aux gains.' : `Les 5 ans seront atteints dans ${(5 - yrs).toFixed(1).replace('.', ',')} an.`, yrs >= 5 ? 'Vous pouvez retirer sans clôturer, mais je laisserais l’argent investi tant qu’il n’est pas utile.' : 'Évitez tout retrait avant cette date : il clôture le plan et fait payer 30 % sur les gains.'); }
  add('a', 'ok', 'Revoir les hypothèses de taux', 'Les rendements saisis sont des moyennes passées, pas des promesses.', 'Une fois par an, je mets à jour les taux et les données financières saisies. J’évite de miser sur les scénarios les plus optimistes : ils ne se réalisent presque jamais sur 20 ans.');
  add('a', 'ok', 'Revoir la fiscalité', 'Le profil fiscal et le taux marginal changent avec les revenus, les enfants ou le statut.', 'À chaque déclaration de revenus, je vérifie le choix entre flat tax et barème sur les produits taxables.');
  return { P, secure, need, riskShare };
}
function renderPriorities() {
  if (!cur || !$('#prioO')) return;
  const { P, secure, need, riskShare } = priorities(), B = budget(S);
  const chip = (s) => `<span class="tag ${s === 'ok' ? '' : 'w'}">${s === 'ok' ? 'en ordre' : s === 'warn' ? 'à surveiller' : 'à corriger'}</span>`;
  const blk = (t, id, lst) => `<div class="sub">${t}</div>` + lst.map(p => `<div class="prio"><div class="sumrow"><b>${esc(p.titre)}</b>${chip(p.st)}</div><div class="small">${esc(p.pourquoi)}</div><div class="small muted">Mon avis : ${esc(p.avis)}</div></div>`).join('');
  const sev = (l) => l.filter(p => p.st !== 'ok').length;
  const synth = `${B.surplus < 0 ? 'Votre budget est déficitaire, c’est la première chose à corriger. ' : 'Votre budget dégage un surplus. '}${secure < need ? `Le matelas de sécurité n’est pas encore complet (${eur(secure)} sur ${eur(need)}) : je le placerais avant tout nouvel investissement en actions. ` : 'Votre matelas de sécurité est constitué. '}${riskShare > 60 ? 'La part d’actions est élevée, donc le patrimoine est sensible à une baisse des marchés. ' : 'La part d’actions reste mesurée. '}`;
  $('#prioO').innerHTML = `<div class="callout ok"><b>Mon avis d’ensemble.</b> ${esc(synth)}<br><span class="small">${sev(P.m) + sev(P.t) + sev(P.a)} point(s) à regarder sur ${P.m.length + P.t.length + P.a.length}.</span></div>`
    + blk('Chaque mois', 'm', P.m) + blk('Chaque trimestre', 't', P.t) + blk('Chaque année', 'a', P.a)
    + '<p class="muted small" style="margin:6px 0 0">Ces avis sont des repères généraux fondés sur vos chiffres, pas un conseil en investissement personnalisé. Pour une décision importante, voyez un conseiller agréé.</p>';
}
function renderXTabs() {
  const t = S.goalsTab === 'prio' ? 'prio' : 'goals';
  $$('[data-act=goalTab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === t)));
  $('#goalsPane').hidden = t !== 'goals'; $('#prioPane').hidden = t !== 'prio';
}
function renderExtra3() { try { renderMonthly(); renderGoals(); renderPriorities(); renderXTabs(); } catch (e) { if (window.console) console.error(e); } }

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  if (a === 'addGoal') { G().push({ id: newId(), kind: 'amount', name: 'Nouvel objectif', months: 3, target: 5000, date: '2028-12', scope: 'total', prio: 2 }); renderGoalForms(); update(); }
  else if (a === 'delGoal') { G().splice(+b.dataset.k, 1); renderGoalForms(); update(); }
  else if (a === 'goalTab') { S.goalsTab = b.dataset.t === 'prio' ? 'prio' : 'goals'; update(); }
  else if (a === 'yrPrev' || a === 'yrNext') { S.selYear = Math.min(S.horizon, Math.max(1, S.selYear + (a === 'yrNext' ? 1 : -1))); update(); }
});
