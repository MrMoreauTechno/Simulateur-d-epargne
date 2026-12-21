/* Projet logement (loyer ou achat), évolution du budget dans le temps, résumé « en clair » du mode facile. */
const addMonths = (ym, k) => { const [y, m] = ym.split('-').map(Number), d = new Date(Date.UTC(y, m - 1 + k, 1)); return d.toISOString().slice(0, 7); };
const ymLabel = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); };
const HDEF = () => ({ kind: 'rent', date: '2028-06', rent: 700, rentCh: 80, ins: 15, stopOld: true, price: 200000, apport: 30000, notaire: 7.5, rate: 3.8, years: 25, insEmp: 0.3, taxeF: 1100, entr: 1, stopped: [] });
function H() {
  const d = HDEF(); if (!S.house || typeof S.house !== 'object' || Array.isArray(S.house)) S.house = {}; const h = S.house;
  for (const k of Object.keys(d)) if (h[k] === undefined) h[k] = d[k];
  h.kind = h.kind === 'buy' ? 'buy' : 'rent'; h.date = /^\d{4}-\d{2}$/.test(h.date || '') ? h.date : d.date; h.stopOld = h.stopOld === true;
  ['rent', 'rentCh', 'ins', 'price', 'apport', 'taxeF'].forEach(k => { h[k] = nn(h[k], 0, 1e8); }); h.notaire = nn(h.notaire, 0, 20); h.rate = nn(h.rate, 0, 20); h.years = Math.round(nn(h.years, 1, 40)); h.insEmp = nn(h.insEmp, 0, 3); h.entr = nn(h.entr, 0, 5);
  h.stopped = (Array.isArray(h.stopped) ? h.stopped : []).filter(x => typeof x === 'string').map(x => x.replace(/[^\w-]/g, '').slice(0, 20)).slice(0, 30);
  return h;
}
function houseCalc(h) {
  const n = h.years * 12, r = h.rate / 1200, loan = Math.max(0, h.price - h.apport), pmt = loan <= 0 ? 0 : r === 0 ? loan / n : loan * r / (1 - Math.pow(1 + r, -n));
  const notary = h.price * h.notaire / 100, insE = loan * h.insEmp / 100 / 12, tax = h.taxeF / 12, ent = h.price * h.entr / 100 / 12;
  if (h.kind === 'rent') return { monthly: h.rent + h.rentCh + h.ins, once: h.rent, parts: [['Loyer', h.rent], ['Charges locatives', h.rentCh], ['Assurance habitation', h.ins]], loan: 0, pmt: 0 };
  return { monthly: pmt + insE + tax + ent + h.ins, once: h.apport + notary, loan, pmt, notary, insE, tax, ent, parts: [['Crédit immobilier', pmt], ['Assurance emprunteur', insE], ['Taxe foncière (lissée)', tax], ['Entretien et copropriété (lissé)', ent], ['Assurance habitation', h.ins]] };
}
function renderHouseForms() {
  const box = $('#houseF'); if (!box) return; const h = H();
  box.innerHTML = `<div class="row">${sel('Projet', 'house.kind', h.kind, [['rent', 'Je loue un logement'], ['buy', 'J’achète une maison ou un appartement']])}${fld('Date d’emménagement', 'house.date', h.date, { type: 'month' })}</div>
  ${h.kind === 'rent' ? `<div class="row">${fld('Loyer', 'house.rent', h.rent, { suf: '€/mois', step: 10 })}${fld('Charges locatives', 'house.rentCh', h.rentCh, { suf: '€/mois', step: 5 })}</div>` :
  `<div class="row">${fld('Prix du bien', 'house.price', h.price, { suf: '€', step: 5000 })}${fld('Apport', 'house.apport', h.apport, { suf: '€', step: 1000 })}</div>
  <div class="row">${fld('Frais de notaire', 'house.notaire', h.notaire, { suf: '%', step: 0.5 })}${fld('Taux du crédit', 'house.rate', h.rate, { suf: '%', step: 0.05 })}</div>
  <div class="row">${fld('Durée du crédit', 'house.years', h.years, { suf: 'ans', step: 1, min: 1 })}${fld('Assurance emprunteur', 'house.insEmp', h.insEmp, { suf: '%/an', step: 0.05 })}</div>
  <div class="row">${fld('Taxe foncière', 'house.taxeF', h.taxeF, { suf: '€/an', step: 50 })}${fld('Entretien et copropriété', 'house.entr', h.entr, { suf: '% du prix/an', step: 0.1 })}</div>`}
  ${fld('Assurance habitation', 'house.ins', h.ins, { suf: '€/mois', step: 1 })}${sw('Arrêter mes charges de logement actuelles à cette date', 'house.stopOld', h.stopOld)}
  <div class="row"><button class="btn primary" data-act="houseMake">Créer les charges dans mon budget</button><button class="btn" data-act="houseDel">Retirer celles créées</button></div>`;
}
function houseClear() {
  const h = H(); S.charges = S.charges.filter(c => c.src !== 'house');
  S.charges.forEach(c => { if (h.stopped.includes(c.id)) c.to = ''; }); h.stopped = [];
}
function houseMake() {
  houseClear(); const h = H(), k = houseCalc(h), d = h.date, n = h.years * 12;
  const add = (name, amount, freq, from, to) => { if (amount > 0.005) S.charges.push({ id: newId(), cat: 'logement', name, amount: Math.round(amount * 100) / 100, freq, from, to: to || '', src: 'house' }); };
  if (h.stopOld) S.charges.forEach(c => { if (c.cat === 'logement' && !c.src && !c.to && c.freq !== 'once' && (!c.from || c.from < d)) { c.to = addMonths(d, -1); h.stopped.push(c.id); } });
  if (h.kind === 'rent') { add('Loyer', h.rent, 'mois', d); add('Charges locatives', h.rentCh, 'mois', d); add('Assurance habitation', h.ins, 'mois', d); add('Dépôt de garantie', h.rent, 'once', d); }
  else { add('Crédit immobilier', k.pmt, 'mois', d, addMonths(d, n - 1)); add('Assurance emprunteur', k.insE, 'mois', d, addMonths(d, n - 1)); add('Taxe foncière', h.taxeF, 'an', d); add('Entretien et copropriété', k.ent, 'mois', d); add('Assurance habitation', h.ins, 'mois', d); add('Apport', h.apport, 'once', d); add('Frais de notaire', k.notary, 'once', d); }
  save(); renderBudget(); update();
}
function renderHouse() {
  const det = $('#house'); if (!det || !det.open || !$('#houseO')) return; const h = H(), k = houseCalc(h), B = budget(S);
  const m = (+h.date.slice(0, 4) - 2026) * 12 + (+h.date.slice(5)) - 12, ok = m >= 0 && m <= std.N, secure = ok ? S.accounts.reduce((t, a, i) => t + (['cash', 'livretA', 'livretJ'].includes(a.kind) ? std.accs[i].vals[m] : 0), 0) : null;
  const inc = B.income || 1, after = budget(S, Math.max(0, m));
  $('#houseO').innerHTML = `<div class="kpis">${xKpi('Coût mensuel du logement', eur(k.monthly, 0), pc(k.monthly / inc * 100, 0) + ' du revenu')}${xKpi('À sortir à l’emménagement', eur(k.once), h.kind === 'rent' ? 'dépôt de garantie' : 'apport et frais de notaire')}${xKpi('Surplus après', eur(after.surplus), 'par mois, une fois installé')}</div>
  <div class="tbl-w"><table class="mini"><tbody>${k.parts.map(([n0, v]) => `<tr><td>${esc(n0)}</td><td>${eur(v, 0)} / mois</td></tr>`).join('')}</tbody></table></div>
  <div class="callout ${k.monthly / inc > 0.33 ? '' : 'ok'}"><b>Mon avis.</b> Le logement représenterait ${pc(k.monthly / inc * 100, 0)} de votre revenu${k.monthly / inc > 0.33 ? ' : au-delà de 33 %, le budget devient serré et l’épargne en souffre' : ', un niveau supportable'}.${h.kind === 'buy' ? ` Le prêt est de ${eur(k.loan)} sur ${h.years} ans ; sur la durée, vous rembourserez ${eur(k.pmt * h.years * 12)}, soit ${eur(k.pmt * h.years * 12 - k.loan)} d’intérêts.` : ''} ${secure !== null ? (secure >= k.once ? `À cette date, vos liquidités prévues (${eur(secure)}) couvrent la dépense unique.` : `À cette date, vos liquidités prévues (${eur(secure)}) ne couvrent pas la dépense unique de ${eur(k.once)} : le reste serait prélevé sur vos autres placements.`) : 'La date est hors de l’horizon simulé.'}</div>
  <p class="muted small" style="margin:6px 0 0">Les charges créées apparaissent dans la carte Revenus, charges et budget avec leurs dates : vous pouvez les modifier. Estimations : la taxe d’habitation n’existe plus pour la résidence principale ; la taxe foncière dépend de la commune, vérifiez votre avis.</p>`;
}
/* Évolution du budget dans le temps */
function renderPhases() {
  const box = $('#phases'); if (!box || typeof std === 'undefined' || !std) return; const N = std.N, rows = []; let prev = null;
  for (let m = 0; m <= N; m++) { const b = budget(S, m), key = Math.round(b.charges * 100); if (prev === null || key !== prev) { rows.push({ m, b }); prev = key; } }
  const ones = []; for (let m = 1; m <= N; m++) { const b = budget(S, m); if (b.once !== 0) ones.push({ m, v: b.once }); }
  if (rows.length <= 1 && !ones.length) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="sub">Votre budget dans le temps</div><div class="tbl-w"><table class="mini"><thead><tr><th>À partir de</th><th>Charges</th><th>Surplus</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i === 0 ? 'Aujourd’hui' : esc(ymLabel(ymOf(r.m)))}</td><td>${eur(r.b.charges)}</td><td class="${r.b.surplus >= 0 ? 'pos' : 'neg'}">${eur(r.b.surplus)}</td></tr>`).join('')}</tbody></table></div>${ones.length ? `<p class="muted small" style="margin:6px 0 0">Mouvements uniques : ${ones.map(o => `${o.v > 0 ? 'dépense de ' + eur(o.v) + ' prélevée sur l’épargne' : 'rentrée de ' + eur(-o.v)} en ${esc(ymLabel(ymOf(o.m)))}`).join(', ')}.</p>` : ''}`;
}
/* Mode facile */
function applyEasy() { const r = document.documentElement; if (S.easy === true) r.setAttribute('data-easy', '1'); else r.removeAttribute('data-easy'); }
function renderPlain() {
  const box = $('#plainO'); if (!box || S.easy !== true || typeof std === 'undefined' || !std) return;
  const B = budget(S), N = S.horizon, g0 = std.gross[0], gN = std.gross[N * 12], nN = std.net[N * 12], P = priorities(), warn = [...P.P.m, ...P.P.t, ...P.P.a].find(p => p.st !== 'ok');
  box.innerHTML = `<div class="plain"><p>Aujourd’hui, vous avez <b>${eur(g0)}</b> en tout.</p>
  <p>Dans <b>${N} an${N > 1 ? 's' : ''}</b>, vous devriez avoir environ <b>${eur(gN)}</b>, soit <b>${eur(nN)}</b> si vous retirez tout après impôts.</p>
  <p>Chaque mois : <b>${eur(B.income)}</b> de revenus, <b>${eur(B.charges)}</b> de charges, <b>${eur(B.manual)}</b> mis de côté. ${B.surplus >= 0 ? `Il vous reste <b>${eur(B.surplus)}</b> à répartir.` : `<span class="neg">Il manque ${eur(-B.surplus)} par mois.</span>`}</p>
  <p>Argent de côté pour les coups durs : <b>${eur(P.secure)}</b> (objectif ${eur(P.need)}) : ${P.secure >= P.need ? 'c’est suffisant.' : 'c’est à compléter en priorité.'}</p>
  ${warn ? `<p><b>À regarder :</b> ${esc(warn.titre)}. ${esc(warn.avis)}</p>` : '<p>Rien d’urgent à corriger.</p>'}</div>`;
}
function renderExtra9() { renderPhases(); renderHouse(); renderPlain(); }
document.addEventListener('toggle', (e) => { if (e.target && e.target.id === 'house' && e.target.open) renderHouse(); }, true);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b || !['houseMake', 'houseDel'].includes(b.dataset.act)) return;
  if (b.dataset.act === 'houseMake') houseMake(); else { houseClear(); save(); renderBudget(); update(); }
});
