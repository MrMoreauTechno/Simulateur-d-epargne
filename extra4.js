/* Outils complémentaires indépendants : calendrier des dépenses, alertes, scénarios de vie, pouvoir d'achat,
   retraite, comparateur de placements, test de résistance, succession, sauvegarde. Ils lisent la simulation sans la modifier. */
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const TDEF = () => ({
  cal: [{ name: 'Vacances', amount: 1000, month: 8 }, { name: 'Noël et cadeaux', amount: 400, month: 12 }, { name: 'Assurance annuelle', amount: 300, month: 3 }],
  life: { preset: 'job', drop: 43, extra: 0, oneoff: 0, dur: 12 },
  infl: { rate: 2 },
  ret: { age: 25, retAge: 64, salary: 1700, repl: 60, swr: 3.5 },
  cmp: { init: 1000, monthly: 150, years: 10, fee: 0.7 },
  stress: { custom: 35 },
  succ: { kids: 1, when: 'now' }
});
function T() {
  const d = TDEF(); if (!S.t || typeof S.t !== 'object' || Array.isArray(S.t)) S.t = {};
  const cal = Array.isArray(S.t.cal) ? S.t.cal : d.cal;
  for (const k of Object.keys(d)) if (k !== 'cal') S.t[k] = Object.assign(d[k], S.t[k] && typeof S.t[k] === 'object' && !Array.isArray(S.t[k]) ? S.t[k] : {});
  S.t.cal = cal.slice(0, 30).map(c => ({ name: String((c && c.name) || '').slice(0, 60), amount: nn(c && c.amount), month: Math.min(12, Math.max(1, Math.round(+(c && c.month)) || 1)) }));
  S.t.succ.when = S.t.succ.when === 'horizon' ? 'horizon' : 'now'; S.t.succ.kids = Math.min(10, Math.max(1, Math.round(+S.t.succ.kids) || 1));
  S.t.life.preset = ['job', 'cut', 'baby', 'move', 'custom'].includes(S.t.life.preset) ? S.t.life.preset : 'job';
  return S.t;
}
const LIFE = { job: { drop: 43, extra: 0, oneoff: 0, dur: 12 }, cut: { drop: 25, extra: 0, oneoff: 0, dur: 12 }, baby: { drop: 0, extra: 400, oneoff: 1500, dur: 24 }, move: { drop: 0, extra: 100, oneoff: 4000, dur: 6 } };
const fdateL = (d) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const secureNow = () => S.accounts.reduce((t, a) => t + (['cash', 'livretA', 'livretJ'].includes(a.kind) ? (+a.balance || 0) : 0), 0);
const TOOLS = [
  ['cal', '📅', 'Calendrier des grosses dépenses', 'Dépenses annuelles à anticiper, lissées au mois', true],
  ['alert', '🔔', 'Alertes et rappels', 'Prochaines dates importantes de votre situation', false],
  ['life', '🧭', 'Scénarios de vie', 'Perte d’emploi, baisse de revenus, naissance, déménagement', false],
  ['infl', '🛒', 'Pouvoir d’achat et inflation', 'Votre patrimoine en euros d’aujourd’hui', true],
  ['ret', '🌅', 'Retraite : revenu complémentaire', 'Ce que votre patrimoine pourrait verser chaque mois', false],
  ['cmp', '⚖️', 'Comparateur de placements', 'Même projet, plusieurs supports, impôts et frais compris', true],
  ['stress', '🌪️', 'Test de résistance', 'Effet d’une forte baisse des marchés sur votre patrimoine', false],
  ['succ', '🏛️', 'Transmission et succession', 'Droits estimés pour des enfants, à titre indicatif', false],
  ['save', '💾', 'Sauvegarde et bilan', 'Retrouver vos données sur un autre appareil, imprimer', false]
];
function buildTools() {
  const box = $('#tools'); if (!box || box.children.length) return;
  box.innerHTML = TOOLS.map(([id, ico, t, sub, ch]) => `<details class="card" id="t-${id}"><summary><span class="ico">${ico}</span>${t}<span class="tag">indépendant</span></summary>
    <div class="card-b"><p class="muted small" style="margin:0">${sub}. Cet outil ne modifie ni vos comptes ni les autres graphiques.</p><div id="t-${id}-f" style="display:flex;flex-direction:column;gap:10px"></div><div id="t-${id}-o"></div>${ch ? `<div class="chart-box sm" style="padding:0"><canvas id="c-${id}" role="img" aria-label="${esc(t)}"></canvas></div>` : ''}</div></details>`).join('');
}
function renderTForms() {
  buildTools(); const t = T(); if (!$('#t-cal-f')) return;
  $('#t-cal-f').innerHTML = t.cal.map((c, k) => `<div class="fin"><div class="row3"><label class="fld"><span>Dépense</span><input class="in" data-path="t.cal.${k}.name" value="${esc(c.name)}" maxlength="40"></label>${xin(`t.cal.${k}.amount`, 'Montant', c.amount, { suf: '€', step: 50 })}${sel('Mois', `t.cal.${k}.month`, c.month, MOIS.map((m, i) => [i + 1, m]))}</div>
    <button class="x" data-act="delCal" data-k="${k}" aria-label="Supprimer">✕</button></div>`).join('') + '<button class="btn ghost" data-act="addCal">+ Dépense annuelle</button><p class="muted small" style="margin:0">Exemples à adapter : impôts, taxe foncière, assurances annuelles, vacances, cadeaux, contrôle technique…</p>';
  $('#t-life-f').innerHTML = `${sel('Situation', 't.life.preset', t.life.preset, [['job', 'Perte d’emploi (indemnisation partielle)'], ['cut', 'Baisse de revenus'], ['baby', 'Arrivée d’un enfant'], ['move', 'Déménagement'], ['custom', 'Personnalisé']])}
    <div class="row3">${xin('t.life.drop', 'Revenu perdu', t.life.drop, { suf: '%', step: 5 })}${xin('t.life.extra', 'Dépense en plus', t.life.extra, { suf: '€/mois', step: 25 })}${xin('t.life.oneoff', 'Coût ponctuel', t.life.oneoff, { suf: '€', step: 250 })}</div>${xin('t.life.dur', 'Durée', t.life.dur, { suf: 'mois', step: 1, min: 1 })}`;
  $('#t-infl-f').innerHTML = xin('t.infl.rate', 'Inflation annuelle supposée', t.infl.rate, { suf: '%/an', step: 0.1, min: -2 });
  $('#t-ret-f').innerHTML = `<div class="row3">${xin('t.ret.age', 'Âge actuel', t.ret.age, { step: 1 })}${xin('t.ret.retAge', 'Âge de départ', t.ret.retAge, { step: 1 })}${xin('t.ret.salary', 'Dernier salaire net', t.ret.salary, { suf: '€/mois', step: 50 })}</div>
    <div class="row">${xin('t.ret.repl', 'Pension estimée / salaire', t.ret.repl, { suf: '%', step: 1 })}${xin('t.ret.swr', 'Retrait annuel du capital', t.ret.swr, { suf: '%', step: 0.1 })}</div>`;
  $('#t-cmp-f').innerHTML = `<div class="row3">${xin('t.cmp.init', 'Capital de départ', t.cmp.init, { suf: '€', step: 100 })}${xin('t.cmp.monthly', 'Versement mensuel', t.cmp.monthly, { suf: '€', step: 10 })}${xin('t.cmp.years', 'Durée', t.cmp.years, { suf: 'ans', step: 1, min: 1 })}</div>${xin('t.cmp.fee', 'Frais annuels de l’assurance-vie (fonds en euros)', t.cmp.fee, { suf: '%/an', step: 0.1 })}`;
  $('#t-stress-f').innerHTML = xin('t.stress.custom', 'Baisse personnalisée des actions', t.stress.custom, { suf: '%', step: 5 });
  $('#t-succ-f').innerHTML = `<div class="row">${xin('t.succ.kids', 'Nombre d’enfants héritiers', t.succ.kids, { step: 1, min: 1 })}${sel('Patrimoine pris en compte', 't.succ.when', t.succ.when, [['now', 'Aujourd’hui'], ['horizon', 'À la fin de l’horizon']])}</div>`;
  $('#t-save-f').innerHTML = '<div class="row"><button class="btn" data-act="backup">Télécharger une sauvegarde</button><label class="btn" style="text-align:center;cursor:pointer">Restaurer une sauvegarde<input id="restoreFile" type="file" accept=".json,application/json" hidden></label></div><button class="btn ghost" data-act="printPage">Imprimer ou enregistrer en PDF</button><div id="restoreMsg" class="small"></div>';
}

function tCal() {
  const t = T(), by = Array(12).fill(0); t.cal.forEach(c => { by[c.month - 1] += c.amount; });
  const tot = by.reduce((a, b) => a + b, 0), mx = Math.max(...by), im = by.indexOf(mx), B = budget(S);
  const heavy = by.map((v, i) => [v, i]).filter(([v]) => v > Math.max(1, B.surplus) && v > 0);
  $('#t-cal-o').innerHTML = `<div class="kpis">${xKpi('Total annuel', eur(tot), 'de dépenses ponctuelles')}${xKpi('À mettre de côté', eur(tot / 12) + ' / mois', 'pour tout lisser sur l’année')}${xKpi('Mois le plus lourd', tot > 0 ? MOIS[im] : '–', tot > 0 ? eur(mx) : '')}</div>
    ${heavy.length ? `<div class="callout warn">Mois à anticiper : ${heavy.map(([v, i]) => `${MOIS[i]} (${eur(v)})`).join(', ')}. Ces montants dépassent votre surplus mensuel de ${eur(B.surplus)} : prévoyez-les avec de l’avance.</div>` : tot > 0 ? '<div class="callout ok">Chaque mois reste couvert par votre surplus mensuel.</div>' : ''}
    <p class="muted small" style="margin:6px 0 0">Mon avis : un petit virement automatique chaque mois vers un livret dédié évite d’avoir à vendre des placements pour payer ces dépenses.</p>`;
  mk('c-cal', { type: 'bar', data: { labels: MOIS.map(m => m.slice(0, 4) + '.'), datasets: [{ type: 'bar', label: 'Dépenses du mois', data: by, backgroundColor: '#F2994A', borderWidth: 0 }, { type: 'line', label: 'Lissé sur l’année', data: by.map(() => Math.round(tot / 12)), borderColor: '#2F80ED', borderWidth: 2, pointRadius: 0 }] }, options: baseOpts() });
}

function tAlert() {
  const now = new Date(), ev = [], add = (d, t, why) => { if (d && d > now) ev.push({ d, t, why }); };
  if (S.lj && S.lj.close) add(new Date(S.lj.date + 'T00:00:00Z'), 'Clôture du Livret Jeune', 'Le solde sera transféré vers ' + (S.lj.target === 'pea' ? 'le PEA.' : 'le Livret A.'));
  if (S.tax.peaOpen) { const d = new Date(S.tax.peaOpen + 'T00:00:00Z'); d.setUTCFullYear(d.getUTCFullYear() + 5); add(d, 'Avantage fiscal du PEA (5 ans)', 'Après cette date, un retrait ne clôture plus le plan et les gains ne supportent que 17,2 % de prélèvements sociaux.'); }
  S.accounts.forEach((a, i) => {
    if (a.kind === 'av' && a.openDate) { const d = new Date(a.openDate + 'T00:00:00Z'); d.setUTCFullYear(d.getUTCFullYear() + 8); add(d, 'Assurance-vie : 8 ans', 'L’abattement annuel sur les gains devient applicable.'); }
    if (a.cap && std) { const m = std.accs[i].vals.findIndex(v => v >= a.cap - 1); if (m > 0) add(monthDate(m), a.name + ' : plafond atteint', 'Prévoyez où iront les versements suivants.'); }
    (a.detail || []).forEach(d => freeEvents(d, monthDate(S.horizon * 12)).slice(0, 2).forEach(e => add(e, 'Attribution gratuite : ' + (d.name || 'ligne'), '1 action pour ' + Math.round(d.fn) + ' détenues (date théorique, non garantie).')));
  });
  G().forEach(g => { const i = mIdx(g.date); if (i) add(monthDate(i), 'Objectif : ' + g.name, 'Échéance de votre objectif.'); });
  const p = X().prj, im = X().imm; [[p, 'Achat : ' + p.name], [im, 'Achat immobilier locatif']].forEach(([o, n]) => { const i = mIdx(o.date); if (i) add(monthDate(i), n, 'Date prévue de l’achat.'); });
  T().cal.forEach(c => { if (c.amount > 0) { const d = new Date(Date.UTC(now.getUTCFullYear(), c.month - 1, 1)); if (d < now) d.setUTCFullYear(d.getUTCFullYear() + 1); add(d, 'Dépense : ' + c.name, eur(c.amount) + ' à prévoir en ' + MOIS[c.month - 1] + '.'); } });
  ev.sort((a, b) => a.d - b.d);
  $('#t-alert-o').innerHTML = ev.length ? `<div class="tbl-w"><table class="mini"><thead><tr><th>Date</th><th>Quand</th><th>Événement</th></tr></thead><tbody>${ev.slice(0, 25).map(e => { const mo = Math.round((e.d - now) / 2629800000); return `<tr><td>${esc(fdateL(e.d))}</td><td>${mo <= 0 ? 'ce mois-ci' : 'dans ' + mo + ' mois'}</td><td><b>${esc(e.t)}</b><br><span class="muted small">${esc(e.why)}</span></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="muted small">Aucune échéance à venir.</p>';
}

function tLife() {
  const l = T().life, B = budget(S), inc = B.income * (1 - nn(l.drop, 0, 100) / 100), need = B.fixed + nn(l.extra), deficit = Math.max(0, need - inc), dur = Math.max(1, Math.round(nn(l.dur, 1, 120)));
  const sec = secureNow(), all = std.gross[0], total = deficit * dur + nn(l.oneoff), aut = deficit > 0 ? Math.max(0, sec - nn(l.oneoff)) / deficit : Infinity, autAll = deficit > 0 ? Math.max(0, all - nn(l.oneoff)) / deficit : Infinity;
  const ok = sec >= total;
  $('#t-life-o').innerHTML = `<div class="kpis">${xKpi('Revenu pendant la période', eur(inc) + ' / mois', 'charges : ' + eur(need))}${xKpi('Manque chaque mois', deficit > 0 ? eur(deficit) : 'aucun', deficit > 0 ? 'sur ' + dur + ' mois : ' + eur(total) : '', deficit > 0 ? 'neg' : 'pos')}
    ${xKpi('Tenue avec liquidités et livrets', aut === Infinity ? 'sans limite' : aut.toFixed(1).replace('.', ',') + ' mois', eur(sec) + ' disponibles', ok ? 'pos' : 'neg')}${xKpi('Tenue avec tout le patrimoine', autAll === Infinity ? 'sans limite' : autAll.toFixed(1).replace('.', ',') + ' mois', 'avant impôts de retrait')}</div>
    <div class="callout ${ok ? 'ok' : 'warn'}">${ok ? 'Vos liquidités couvrent cette situation.' : `Vos liquidités ne couvrent pas toute la période : il manque ${eur(total - sec)}.`} <span class="small">Mon avis : ${ok ? 'vous pouvez investir plus sereinement, le matelas tient.' : 'avant d’investir davantage en actions, je renforcerais le matelas sur Livret A, jusqu’à couvrir ce scénario.'}</span></div>
    <p class="muted small" style="margin:6px 0 0">Les allocations, aides et la baisse éventuelle des charges ne sont pas simulées : vérifiez vos droits réels (France Travail, CAF…). Le préréglage « perte d’emploi » suppose une indemnisation d’environ 57 % du revenu, valeur indicative.</p>`;
}

function tInfl() {
  const r = nn(T().infl.rate, -5, 30) / 100, ys = [], nom = [], reel = [];
  for (let y = 0; y <= S.horizon; y++) { ys.push(String(2026 + y)); nom.push(Math.round(cur.gross[12 * y])); reel.push(Math.round(cur.gross[12 * y] / Math.pow(1 + r, y))); }
  const y = S.selYear;
  $('#t-infl-o').innerHTML = `<div class="kpis">${xKpi('En ' + (2026 + y) + ', en euros de ' + 2026, eur(reel[y]), 'valeur nominale ' + eur(nom[y]), '')}${xKpi('Perte de pouvoir d’achat', pc((1 - 1 / Math.pow(1 + r, y)) * 100, 1), 'sur ' + y + ' an' + (y > 1 ? 's' : ''))}</div>
    <p class="muted small" style="margin:6px 0 0">Un euro de 2026 vaudra moins plus tard. Un placement qui rapporte moins que l’inflation perd de la valeur en réalité, même si le solde augmente. Mon avis : comparez toujours vos rendements à l’inflation, surtout sur les livrets.</p>`;
  mk('c-infl', { type: 'line', data: { labels: ys, datasets: [{ label: 'Valeur nominale', data: nom, borderColor: '#2F80ED', borderWidth: 2, pointRadius: 0, tension: 0.25 }, { label: 'En euros d’aujourd’hui', data: reel, borderColor: '#27AE60', borderWidth: 2, pointRadius: 0, tension: 0.25, borderDash: [6, 4] }] }, options: baseOpts() });
}

function tRet() {
  const r = T().ret, yrs = Math.max(0, nn(r.retAge, 0, 100) - nn(r.age, 0, 100)), m = Math.min(Math.round(yrs), S.horizon) * 12, cap = cur.net[m], beyond = yrs > S.horizon;
  const swr = nn(r.swr, 0.5, 10) / 100, rente = cap * swr / 12, pension = nn(r.salary) * nn(r.repl, 0, 150) / 100, tot = pension + rente, gap = Math.max(0, nn(r.salary) - tot);
  $('#t-ret-o').innerHTML = `${beyond ? `<div class="callout warn">Le départ est dans ${Math.round(yrs)} ans, au-delà de l’horizon de ${S.horizon} ans : le calcul utilise le patrimoine à la fin de l’horizon (${2026 + S.horizon}). Allongez l’horizon (20 ans maximum) pour vous rapprocher.</div>` : ''}
    <div class="kpis">${xKpi('Patrimoine net retenu', eur(cap), 'après impôts estimés, en ' + (2026 + m / 12))}${xKpi('Rente tirée du patrimoine', eur(rente) + ' / mois', 'retrait de ' + pc(swr * 100, 1) + ' par an')}${xKpi('Pension estimée', eur(pension) + ' / mois', pc(r.repl, 0) + ' du salaire')}
    ${xKpi('Total estimé', eur(tot) + ' / mois', 'pour un salaire de ' + eur(r.salary), tot >= r.salary ? 'pos' : '')}${gap > 0 ? xKpi('Écart avec le salaire', eur(gap) + ' / mois', 'capital à ajouter : ' + eur(gap * 12 / swr), 'neg') : ''}</div>
    <p class="muted small" style="margin:6px 0 0">La pension de retraite dépend de votre carrière : 60 % est une hypothèse à remplacer par une estimation officielle (info-retraite.fr). Un retrait annuel de 3 à 4 % est un repère courant pour qu’un capital dure longtemps, sans garantie. Les montants ne tiennent pas compte de l’inflation.</p>`;
}

function netAfterTax(kind, fv, inv, years) {
  const g = Math.max(0, fv - inv); let tax = 0;
  if (kind === 'livret') tax = 0;
  else if (kind === 'av') tax = years >= 8 ? g * 0.172 + Math.max(0, g - 4600) * 0.075 : g * 0.30;
  else if (kind === 'pea') tax = years >= 5 ? g * 0.172 : g * 0.30;
  else tax = g * 0.30;
  return { tax, net: fv - tax };
}
function tCmp() {
  const c = T().cmp, yrs = Math.max(1, Math.round(nn(c.years, 1, 40))), n = yrs * 12, inv = nn(c.init) + nn(c.monthly) * n;
  const sup = [['Livret A', 'livret', 'livret', 0], ['Fonds en euros (assurance-vie)', 'fonds', 'av', nn(c.fee, 0, 5)], ['PEA, actions monde', 'monde', 'pea', 0], ['CTO, actions monde', 'monde', 'cto', 0], ['CTO, obligations', 'oblig', 'cto', 0]];
  const rows = sup.map(([n0, cls, kind, fee]) => {
    const rate = Math.max(-0.5, classRate(S, cls) - fee / 100), gm = Math.pow(1 + rate, 1 / 12) - 1;
    let v = nn(c.init); for (let i = 0; i < n; i++) v = v * (1 + gm) + nn(c.monthly);
    const t = netAfterTax(kind, v, inv, yrs); return { n: n0, rate, v, tax: t.tax, net: t.net };
  });
  const best = rows.reduce((a, b) => (b.net > a.net ? b : a));
  $('#t-cmp-o').innerHTML = `<div class="tbl-w"><table class="mini"><thead><tr><th>Support</th><th>Rendement net de frais</th><th>Avant impôt</th><th>Impôt</th><th>Net final</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.n)}</td><td>${pc(r.rate * 100, 2)}</td><td>${eur(r.v)}</td><td>${r.tax > 0 ? '−' + eur(r.tax) : '–'}</td><td><b>${eur(r.net)}</b></td></tr>`).join('')}</tbody></table></div>
    <p class="muted small" style="margin:6px 0 0">Capital versé : ${eur(inv)} sur ${yrs} an${yrs > 1 ? 's' : ''}. Résultat le plus élevé : ${esc(best.n)}, mais il dépend de taux supposés (voir la carte Taux et historique) : les actions peuvent perdre de la valeur, pas le Livret A ni le fonds en euros. Mon avis : un produit plus rentable en moyenne n’est utile que si vous pouvez attendre plusieurs années sans toucher à l’argent. Fiscalité simplifiée : prélèvements sociaux de 17,2 %, flat tax de 30 %, abattement de 4 600 € sur l’assurance-vie après 8 ans.</p>`;
  mk('c-cmp', { type: 'bar', data: { labels: rows.map(r => r.n.replace(/ \(.*\)/, '')), datasets: [{ label: 'Net final', data: rows.map(r => Math.round(r.net)), backgroundColor: ['#2F80ED', '#D6477F', '#27AE60', '#9B51E0', '#F2994A'], borderWidth: 0 }, { label: 'Capital versé', data: rows.map(() => Math.round(inv)), type: 'line', borderColor: css('--ink'), borderDash: [5, 4], borderWidth: 2, pointRadius: 0 }] }, options: baseOpts() });
}

function tStress() {
  const W = { secure: 0, balanced: 0.3, dynamic: 1, tech: 1 }, tot = std.gross[0] || 1, B = budget(S);
  const expo = S.accounts.reduce((t, a, i) => t + std.accs[i].vals[0] * (a.kind === 'av' ? (+a.ucShare || 0) / 100 : (W[a.risk] ?? 0)), 0);
  const yr = Math.max(1, (B.manual + Math.max(0, B.surplus)) * 12), shocks = [20, 30, 40, 50, nn(T().stress.custom, 1, 95)];
  $('#t-stress-o').innerHTML = `<div class="kpis">${xKpi('Part exposée aux actions', eur(expo), pc(expo / tot * 100, 0) + ' du patrimoine')}</div>
    <div class="tbl-w"><table class="mini"><thead><tr><th>Baisse des actions</th><th>Perte</th><th>Patrimoine après</th><th>Années d’épargne pour compenser</th></tr></thead><tbody>${shocks.map(s => { const loss = expo * s / 100; return `<tr><td>−${s} %</td><td class="neg">−${eur(loss)}</td><td>${eur(tot - loss)}</td><td>${(loss / yr).toFixed(1).replace('.', ',')}</td></tr>`; }).join('')}</tbody></table></div>
    <p class="muted small" style="margin:6px 0 0">Calcul sur vos soldes d’aujourd’hui : supports tech et dynamiques à 100 %, équilibrés à 30 %, assurance-vie selon sa part en unités de compte. Mon avis : ce qui compte est de ne pas être obligé de vendre pendant la baisse, c’est le rôle du matelas de sécurité. Après de grosses chutes, les marchés ont historiquement mis plusieurs années à se redresser, sans garantie.</p>`;
}

function tSucc() {
  const s = T().succ, tot = s.when === 'horizon' ? cur.gross[S.horizon * 12] : std.gross[0], part = tot / s.kids, taxable = Math.max(0, part - 100000);
  const br = [[8072, 0.05], [12109, 0.10], [15932, 0.15], [552324, 0.20], [902838, 0.30], [1805677, 0.40], [Infinity, 0.45]];
  let d = 0, prev = 0; for (const [lim, r] of br) { if (taxable > prev) d += (Math.min(taxable, lim) - prev) * r; prev = lim; if (taxable <= lim) break; }
  $('#t-succ-o').innerHTML = `<div class="kpis">${xKpi('Patrimoine retenu', eur(tot), s.when === 'horizon' ? 'fin de l’horizon, brut' : 'aujourd’hui')}${xKpi('Part par enfant', eur(part), s.kids + ' héritier' + (s.kids > 1 ? 's' : ''))}${xKpi('Droits estimés par enfant', eur(d), 'abattement de 100 000 € déduit', d > 0 ? 'neg' : 'pos')}</div>
    <p class="muted small" style="margin:6px 0 0">Estimation en ligne directe, sans conjoint, sans donation antérieure, barème et abattement en vigueur à vérifier. L’assurance-vie suit des règles à part, souvent plus favorables (abattement jusqu’à 152 500 € par bénéficiaire pour les primes versées avant 70 ans) : la clause bénéficiaire compte. Pour toute décision, consultez un notaire.</p>`;
}

function renderTAll() {
  if (!cur || !std || !$('#tools')) return;
  T(); if (!$('#t-cal-o')) return;
  try { tCal(); tAlert(); tLife(); tInfl(); tRet(); tCmp(); tStress(); tSucc(); } catch (e) { if (window.console) console.error(e); }
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
  if (a === 'addCal') { T().cal.push({ name: 'Nouvelle dépense', amount: 200, month: 6 }); renderTForms(); update(); }
  else if (a === 'delCal') { T().cal.splice(+b.dataset.k, 1); renderTForms(); update(); }
  else if (a === 'printPage') window.print();
  else if (a === 'backup') {
    const blob = new Blob([JSON.stringify(S)], { type: 'application/json' }), url = URL.createObjectURL(blob), l = document.createElement('a');
    l.href = url; l.download = 'simulateur-epargne-sauvegarde.json'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
});
document.addEventListener('input', (e) => {
  const t = e.target; if (!t.dataset || t.dataset.path !== 't.life.preset') return;
  const p = LIFE[t.value]; if (p) { Object.assign(T().life, p); T().life.preset = t.value; renderTForms(); update(); }
});
document.addEventListener('change', (e) => {
  const t = e.target; if (!t || t.id !== 'restoreFile' || !t.files || !t.files[0]) return;
  const f = t.files[0], msg = $('#restoreMsg');
  if (f.size > 600000) { msg.textContent = 'Fichier trop volumineux.'; return; }
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const o = JSON.parse(String(rd.result));
      if (!o || o.v !== 1 || !Array.isArray(o.accounts)) throw new Error('format');
      S = Object.assign(defaultState(), o); sanitize(S); validate(S); renderAll(); syncHeader(); update(); msg.textContent = 'Sauvegarde restaurée.';
    } catch (err) { msg.textContent = 'Ce fichier n’est pas une sauvegarde valide.'; }
  };
  rd.readAsText(f);
});

buildTools();
