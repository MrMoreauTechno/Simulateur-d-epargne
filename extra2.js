/* Sections indépendantes : revenus d'intérêts, projet d'achat, immobilier locatif, CASDEN.
   Elles lisent les résultats de la simulation mais ne modifient ni les comptes ni les graphiques principaux. */
const XDEF = () => ({
  inc: { net: false },
  prj: { name: 'Maison', date: '2029-06', price: 250000, fees: 7.5, apport: 30000, rate: 3.6, years: 20, ins: 0.3, appre: 1, order: 'prop', cas: false },
  imm: { date: '2027-06', price: 150000, works: 10000, fees: 7.5, other: 1.5, apport: 20000, rate: 3.6, years: 20, ins: 0.3, rent: 750, rentG: 1.5, vac: 1, tf: 900, copro: 60, pno: 150, mgmt: 0, maint: 5, regime: 'micro', appre: 1, hor: 20, cas: false },
  cas: { pts: 0, open: false, virt: false, sal: false, parr: 0, coef: 115, per10k: 0.1, max: 1 }
});
function X() {
  const d = XDEF(); if (!S.x || typeof S.x !== 'object' || Array.isArray(S.x)) S.x = {};
  for (const k of Object.keys(d)) S.x[k] = Object.assign(d[k], S.x[k] && typeof S.x[k] === 'object' && !Array.isArray(S.x[k]) ? S.x[k] : {});
  const p = S.x.prj, i = S.x.imm;
  p.order = ['prop', 'safe', 'liq'].includes(p.order) ? p.order : 'prop'; i.regime = ['micro', 'reel'].includes(i.regime) ? i.regime : 'micro';
  [p, i].forEach(o => { if (!/^\d{4}-\d{2}$/.test(o.date)) o.date = '2029-06'; o.cas = o.cas === true; });
  S.x.inc.net = S.x.inc.net === true; ['open', 'virt', 'sal'].forEach(k => { S.x.cas[k] = S.x.cas[k] === true; });
  return S.x;
}
const mIdx = (s) => { const m = /^(\d{4})-(\d{2})$/.exec(s || ''); return m ? (+m[1] - 2027) * 12 + +m[2] : null; };
const nn = (v, lo = 0, hi = 1e9) => Math.min(hi, Math.max(lo, +v || 0));

/* Crédit à mensualité constante, assurance sur le capital initial */
function loanOf(P, rate, years, ins) {
  P = Math.max(0, P); const n = Math.max(1, Math.round(nn(years, 1, 40) * 12)), r = nn(rate, 0, 30) / 1200;
  const pay = P <= 0 ? 0 : (r > 0 ? P * r / (1 - Math.pow(1 + r, -n)) : P / n), insM = P * nn(ins, 0, 5) / 1200;
  return { P, n, r, pay, insM, tot: pay + insM, interest: pay * n - P, insTot: insM * n };
}
const crdAt = (L, k) => { if (L.P <= 0 || k >= L.n) return 0; if (k <= 0) return L.P; if (L.r === 0) return L.P * (1 - k / L.n); const f = Math.pow(1 + L.r, k); return Math.max(0, L.P * f - L.pay * (f - 1) / L.r); };

/* CASDEN : points et baisse de taux (barème modifiable, non vérifié) */
function casPts(m) {
  const c = X().cas, mo = S.accounts.filter(a => a.casden && (+a.monthly || 0) >= 30).reduce((t, a) => t + (+a.monthly || 0), 0);
  return nn(c.pts) + (c.open ? 1500 : 0) + (c.virt ? 1000 : 0) + (c.sal ? 500 : 0) + 1000 * Math.round(nn(c.parr, 0, 100)) + Math.max(0, m) * mo * nn(c.coef, 0, 1000) / 100;
}
const casCut = (m) => { const c = X().cas; return Math.min(nn(c.max, 0, 10), casPts(m) / 10000 * nn(c.per10k, 0, 10)); };

const xin = (path, label, v, o = {}) => `<label class="fld"><span>${label}</span><div class="${o.suf ? 'in-suf' : ''}"><input class="in" type="number" ${o.min !== undefined ? `min="${o.min}"` : 'min="0"'} step="${o.step || 'any'}" inputmode="decimal" data-path="${path}" value="${v ?? ''}">${o.suf ? `<i>${o.suf}</i>` : ''}</div></label>`;
const xchk = (path, label, on) => `<label class="chk"><input type="checkbox" data-path="${path}" ${on ? 'checked' : ''}> ${label}</label>`;

function renderXForms() {
  const x = X();
  $('#xIncF').innerHTML = sw('Afficher net d’impôts (flat tax ou barème estimés)', 'x.inc.net', x.inc.net);
  const casOpt = (p) => xchk(p + '.cas', 'Appliquer la baisse de taux des Points CASDEN (voir section CASDEN)', x[p.split('.')[1]].cas);
  $('#xPrjF').innerHTML = `<div class="row"><label class="fld"><span>Objet du projet</span><input class="in" data-path="x.prj.name" value="${esc(x.prj.name)}" maxlength="40"></label>
    <label class="fld"><span>Date d’achat</span><input class="in" type="month" min="2027-01" max="2046-12" data-path="x.prj.date" value="${esc(x.prj.date)}"></label></div>
    <div class="row">${xin('x.prj.price', 'Prix', x.prj.price, { suf: '€', step: 1000 })}${xin('x.prj.fees', 'Frais (notaire…)', x.prj.fees, { suf: '%', step: 0.1 })}</div>
    <div class="row">${xin('x.prj.apport', 'Apport pris sur l’épargne', x.prj.apport, { suf: '€', step: 500 })}${sel('Prélèvement sur l’épargne', 'x.prj.order', x.prj.order, [['prop', 'Au prorata des comptes'], ['safe', 'Livrets et sécurité d’abord'], ['liq', 'Actions d’abord']])}</div>
    <div class="row3">${xin('x.prj.rate', 'Taux du prêt', x.prj.rate, { suf: '%', step: 0.05 })}${xin('x.prj.years', 'Durée', x.prj.years, { suf: 'ans', step: 1, min: 1 })}${xin('x.prj.ins', 'Assurance', x.prj.ins, { suf: '%/an', step: 0.05 })}</div>
    <div class="row">${xin('x.prj.appre', 'Évolution du prix du bien', x.prj.appre, { suf: '%/an', step: 0.1, min: -20 })}</div>${casOpt('x.prj')}
    <p class="muted small" style="margin:0">Pour une voiture ou un autre bien, mettez 0 % de frais et une évolution négative (par exemple −10 %).</p>`;
  $('#xImmF').innerHTML = `<label class="fld"><span>Date d’achat</span><input class="in" type="month" min="2027-01" max="2046-12" data-path="x.imm.date" value="${esc(x.imm.date)}"></label>
    <div class="sub">Achat</div><div class="row">${xin('x.imm.price', 'Prix du bien', x.imm.price, { suf: '€', step: 1000 })}${xin('x.imm.works', 'Travaux', x.imm.works, { suf: '€', step: 500 })}</div>
    <div class="row3">${xin('x.imm.fees', 'Notaire', x.imm.fees, { suf: '%', step: 0.1 })}${xin('x.imm.other', 'Agence, dossier, garantie', x.imm.other, { suf: '%', step: 0.1 })}${xin('x.imm.apport', 'Apport', x.imm.apport, { suf: '€', step: 500 })}</div>
    <div class="sub">Crédit</div><div class="row3">${xin('x.imm.rate', 'Taux', x.imm.rate, { suf: '%', step: 0.05 })}${xin('x.imm.years', 'Durée', x.imm.years, { suf: 'ans', step: 1, min: 1 })}${xin('x.imm.ins', 'Assurance', x.imm.ins, { suf: '%/an', step: 0.05 })}</div>${casOpt('x.imm')}
    <div class="sub">Location</div><div class="row3">${xin('x.imm.rent', 'Loyer mensuel', x.imm.rent, { suf: '€', step: 10 })}${xin('x.imm.rentG', 'Hausse loyers et charges', x.imm.rentG, { suf: '%/an', step: 0.1, min: -10 })}${xin('x.imm.vac', 'Vacance', x.imm.vac, { suf: 'mois/an', step: 0.5 })}</div>
    <div class="row3">${xin('x.imm.tf', 'Taxe foncière', x.imm.tf, { suf: '€/an', step: 50 })}${xin('x.imm.copro', 'Charges copro non récupérables', x.imm.copro, { suf: '€/mois', step: 5 })}${xin('x.imm.pno', 'Assurance PNO', x.imm.pno, { suf: '€/an', step: 10 })}</div>
    <div class="row3">${xin('x.imm.mgmt', 'Gestion locative', x.imm.mgmt, { suf: '% loyer', step: 0.5 })}${xin('x.imm.maint', 'Entretien', x.imm.maint, { suf: '% loyer', step: 0.5 })}${xin('x.imm.appre', 'Évolution du bien', x.imm.appre, { suf: '%/an', step: 0.1, min: -20 })}</div>
    <div class="row">${sel('Régime fiscal des loyers', 'x.imm.regime', x.imm.regime, [['micro', 'Micro-foncier (abattement 30 %)'], ['reel', 'Réel simplifié (charges et intérêts déduits)']])}${xin('x.imm.hor', 'Durée affichée', x.imm.hor, { suf: 'ans', step: 1, min: 1 })}</div>`;
  $('#xCasF').innerHTML = `<div class="row">${xin('x.cas.pts', 'Points déjà acquis', x.cas.pts, { step: 100 })}${xin('x.cas.parr', 'Filleuls parrainés', x.cas.parr, { step: 1 })}</div>
    <div class="sub">Offres de bienvenue (à cocher si vous y avez droit)</div>
    ${xchk('x.cas.open', '1 500 points à l’ouverture du premier Dépôt Solidarité', x.cas.open)}${xchk('x.cas.virt', '1 000 points au premier virement automatique', x.cas.virt)}${xchk('x.cas.sal', '500 points à la première domiciliation de salaire', x.cas.sal)}
    <div class="sub">Barème (hypothèses modifiables)</div>
    <div class="row3">${xin('x.cas.coef', 'Points acquis par € versé', x.cas.coef, { suf: '%', step: 5 })}${xin('x.cas.per10k', 'Baisse de taux / 10 000 points', x.cas.per10k, { suf: 'pt', step: 0.01 })}${xin('x.cas.max', 'Baisse maximale', x.cas.max, { suf: 'pt', step: 0.05 })}</div>`;
}

const fpts = (v) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Math.round(v)).replace(/\u202f|\u00a0/g, ' ');
const xKpi = (t, v, s, cls = '') => `<div class="kpi"><small>${t}</small><strong class="num ${cls}" style="font-size:21px">${v}</strong><span>${s || ''}</span></div>`;
const xStack = (ds, labels, ttl) => ({ type: 'bar', data: { labels, datasets: ds }, options: (() => { const o = baseOpts(); o.scales.x.stacked = true; o.scales.y.stacked = true; return o; })() });
const wRate = () => { let b = 0, w = 0; S.accounts.forEach(a => { const v = +a.balance || 0; b += v; w += v * accRate(S, a); }); return b > 0 ? w / b : 0.02; };

/* 1. Revenus d'intérêts */
function renderXInc() {
  if (!cur) return;
  const net = X().inc.net, Y = S.horizon, lab = [], ds = S.accounts.map(a => ({ label: a.name.replace(/ \(.*\)/, ''), data: [], backgroundColor: a.color, borderWidth: 0 }));
  const tot = [];
  for (let y = 1; y <= Y; y++) {
    lab.push(String(2026 + y)); let t = 0;
    cur.accs.forEach((ac, i) => {
      const f = (m) => ac.vals[m] - ac.basis[m] - (net ? ac.tax[m] : 0), g = f(12 * y) - f(12 * (y - 1));
      ds[i].data.push(Math.round(g)); t += g;
    });
    tot.push(t);
  }
  const B = budget(S), k = Math.min(Y, Math.max(1, S.selYear)) - 1, an = tot[k], avg = tot.reduce((a, b) => a + b, 0) / (12 * Y);
  const cov = B.charges > 0 ? an / 12 / B.charges * 100 : null;
  $('#xIncO').innerHTML = `<div class="kpis">${xKpi('En ' + (2027 + k), eur(an) + ' / an', 'soit ' + eur(an / 12) + ' par mois ' + (net ? 'net' : 'brut'), an >= 0 ? 'pos' : 'neg')}
    ${xKpi('Moyenne sur ' + Y + ' an' + (Y > 1 ? 's' : ''), eur(avg) + ' / mois', net ? 'net d’impôts estimés' : 'avant impôts')}
    ${cov === null ? '' : xKpi('Charges couvertes', pc(Math.max(0, cov), 0), 'par ces revenus en ' + (2027 + k))}</div>
    <p class="muted small" style="margin:6px 0 0">Gains annuels (intérêts et plus-values) de chaque compte. En les prélevant chaque année, le capital de départ n’est pas entamé, mais les gains des actions varient fortement d’une année à l’autre. Année consultée : celle du curseur en haut de page.</p>`;
  mk('cXInc', xStack(ds, lab));
}

/* 2. Projet d'achat */
const RANKS = { safe: ['cash', 'livretA', 'livretJ', 'obl', 'autre', 'av', 'cto', 'pea'], liq: ['cto', 'pea', 'av', 'autre', 'obl', 'livretJ', 'livretA', 'cash'] };
function renderXPrj() {
  if (!std) return;
  const p = X().prj, N = S.horizon * 12, idx = mIdx(p.date), out = $('#xPrjO');
  if (idx === null || idx < 1 || idx > N) { out.innerHTML = `<div class="callout warn">La date d’achat doit tomber entre janvier 2027 et ${mLabel(N)} (horizon de la simulation).</div>`; return; }
  const price = nn(p.price), cost = price * (1 + nn(p.fees, 0, 30) / 100), apport = Math.min(nn(p.apport), cost);
  const cut = p.cas ? casCut(idx) : 0, rate = Math.max(0, nn(p.rate, 0, 30) - cut), L = loanOf(cost - apport, rate, p.years, p.ins);
  const avail = std.accs.map((ac, i) => { const a = S.accounts[i], v = ac.vals[idx]; return { a, v, av: a.kind === 'cash' ? Math.max(0, v - nn(S.cashSeuil)) : Math.max(0, v) }; });
  const totAv = avail.reduce((t, x) => t + x.av, 0), need = apport, draw = Math.min(need, totAv), short = need - draw;
  avail.forEach(x => { x.d = 0; });
  if (p.order === 'prop') avail.forEach(x => { x.d = totAv > 0 ? draw * x.av / totAv : 0; });
  else { let rest = draw; RANKS[p.order].forEach(k => avail.filter(x => x.a.kind === k).forEach(x => { const t = Math.min(rest, x.av); x.d = t; rest -= t; })); }
  const B = budget(S), eff = B.income > 0 ? L.tot / B.income * 100 : null;
  const pea = avail.find(x => x.a.kind === 'pea' && x.d > 0), p5 = new Date(S.tax.peaOpen + 'T00:00:00Z'); p5.setUTCFullYear(p5.getUTCFullYear() + 5);
  const g = wRate(), gm = Math.pow(1 + g, 1 / 12) - 1, ap = nn(p.appre, -50, 50) / 100, lab = [], s1 = [], s2 = [], s3 = [];
  let lost = 0, outf = 0;
  for (let m = 0; m <= N; m++) {
    if (m > 0) { lost *= 1 + gm; outf *= 1 + gm; if (m > idx && m <= idx + L.n) outf += L.tot; }
    if (m === idx) lost += draw;
    if (m % 12 === 0) {
      const fin = std.gross[m] - lost - outf, val = m >= idx ? price * Math.pow(1 + ap, (m - idx) / 12) : 0;
      lab.push(String(2026 + m / 12)); s1.push(Math.round(std.gross[m])); s2.push(Math.round(fin)); s3.push(Math.round(fin + val - (m >= idx ? crdAt(L, m - idx) : 0)));
    }
  }
  const casTxt = p.cas ? `<br>Baisse de taux CASDEN appliquée : −${cut.toFixed(2).replace('.', ',')} pt (${fpts(casPts(idx))} points à cette date)` : '';
  out.innerHTML = `<div class="kpis">${xKpi('Coût total du projet', eur(cost), 'dont ' + eur(cost - price) + ' de frais')}${xKpi('Emprunt', eur(L.P), 'taux ' + pc(rate, 2) + ' sur ' + Math.round(L.n / 12) + ' ans')}
    ${xKpi('Mensualité', eur(L.tot), 'dont assurance ' + eur(L.insM))}${xKpi('Coût du crédit', eur(L.interest + L.insTot), 'intérêts ' + eur(L.interest) + ' + assurance ' + eur(L.insTot))}
    ${eff === null ? '' : xKpi('Mensualité / revenus', pc(eff, 0), eff > 35 ? 'au-dessus de 35 % (limite usuelle)' : 'sous la limite usuelle de 35 %', eff > 35 ? 'neg' : 'pos')}
    ${xKpi('Surplus après mensualité', eur(B.surplus - L.tot) + ' / mois', 'surplus actuel ' + eur(B.surplus), B.surplus - L.tot < 0 ? 'neg' : 'pos')}</div>
    ${short > 1 ? `<div class="callout warn">En ${mLabel(idx)}, l’épargne disponible n’atteint que ${eur(totAv)} : il manque ${eur(short)} pour l’apport prévu.</div>` : ''}
    ${pea && monthDate(idx) < p5 ? `<div class="callout warn">Ce prélèvement touche le PEA avant ses 5 ans : il serait clôturé et les gains taxés.</div>` : ''}
    <div class="sub">Qui finance l’apport en ${mLabel(idx)} <span class="muted small">(avant impôts de retrait)</span></div>
    <div class="tbl-w"><table class="mini"><thead><tr><th>Compte</th><th>Solde à cette date</th><th>Prélevé</th><th>Reste</th></tr></thead><tbody>${avail.map(x => `<tr><td>${esc(x.a.name.replace(/ \(.*\)/, ''))}</td><td>${eur(x.v)}</td><td>${x.d > 0 ? '−' + eur(x.d) : '–'}</td><td>${eur(x.v - x.d)}</td></tr>`).join('')}</tbody></table></div>
    <p class="muted small" style="margin:6px 0 0">${casTxt.replace('<br>', '')}</p>`;
  mk('cXPrj', { type: 'line', data: { labels: lab, datasets: [
    { label: 'Épargne sans le projet', data: s1, borderColor: '#2F80ED', backgroundColor: '#2F80ED', borderWidth: 2, pointRadius: 0, tension: 0.25 },
    { label: 'Épargne avec le projet', data: s2, borderColor: '#F2994A', backgroundColor: '#F2994A', borderWidth: 2, pointRadius: 0, tension: 0.25 },
    { label: 'Patrimoine net avec le bien', data: s3, borderColor: '#27AE60', backgroundColor: '#27AE60', borderWidth: 2, pointRadius: 0, tension: 0.25, borderDash: [6, 4] }] }, options: baseOpts() });
}

/* 3. Immobilier locatif */
function renderXImm() {
  if (!std) return;
  const o = X().imm, idx = mIdx(o.date), out = $('#xImmO'), price = nn(o.price);
  if (idx === null || idx < 1 || idx > 12 * 20 + 12) { out.innerHTML = '<div class="callout warn">Indiquez une date d’achat à partir de janvier 2027.</div>'; return; }
  const acq = price + nn(o.works) + price * (nn(o.fees, 0, 30) + nn(o.other, 0, 30)) / 100, apport = Math.min(nn(o.apport), acq);
  const cut = o.cas ? casCut(idx) : 0, rate = Math.max(0, nn(o.rate, 0, 30) - cut), L = loanOf(acq - apport, rate, o.years, o.ins);
  const tmi = (irRate(S).tmi || 0) / 100, T = Math.round(nn(o.hor, 1, 40)), gr = nn(o.rentG, -10, 20) / 100, ap = nn(o.appre, -50, 50) / 100, ps = 0.172;
  const lab = [], cfA = [], cumA = [], eqA = [], gainA = [];
  let cum = 0, y1 = null, afterLoan = null;
  for (let y = 1; y <= T; y++) {
    const f = Math.pow(1 + gr, y - 1), rent = nn(o.rent) * (12 - nn(o.vac, 0, 12)) * f;
    const ch = (nn(o.tf) + nn(o.pno) + nn(o.copro) * 12) * f + rent * (nn(o.mgmt, 0, 50) + nn(o.maint, 0, 50)) / 100;
    let intr = 0, k0 = (y - 1) * 12; for (let k = k0; k < k0 + 12 && k < L.n; k++) intr += crdAt(L, k) * L.r;
    const ins = y * 12 <= L.n ? L.insM * 12 : Math.max(0, L.n - k0) > 0 ? L.insM * (L.n - k0) : 0, pay = Math.max(0, Math.min(12, L.n - k0)) * L.pay;
    const base = o.regime === 'micro' ? rent * 0.7 : Math.max(0, rent - ch - intr - ins), tax = base * (tmi + ps);
    const cf = rent - ch - pay - ins - tax; cum += cf;
    const val = price * Math.pow(1 + ap, y), eq = val - crdAt(L, y * 12);
    lab.push(String(2026 + Math.floor(idx / 12) + y)); cfA.push(Math.round(cf)); cumA.push(Math.round(cum)); eqA.push(Math.round(eq)); gainA.push(Math.round(eq + cum - apport));
    if (y === 1) y1 = { rent, ch, intr, ins, pay, tax, cf };
    if (afterLoan === null && k0 >= L.n) afterLoan = { rent, ch, tax, net: rent - ch - tax, y };
  }
  const r1 = y1 || { rent: 0, ch: 0, cf: 0, pay: 0, ins: 0, tax: 0 }, gross = price > 0 ? nn(o.rent) * 12 / price * 100 : 0, netY = acq > 0 ? (r1.rent - r1.ch) / acq * 100 : 0;
  const eff = r1.cf / 12;
  out.innerHTML = `<div class="kpis">${xKpi('Coût d’acquisition', eur(acq), 'frais et travaux inclus : +' + eur(acq - price))}${xKpi('Emprunt', eur(L.P), 'taux ' + pc(rate, 2) + ', mensualité ' + eur(L.tot))}
    ${xKpi('Rendement brut', pc(gross, 2), 'loyers annuels / prix du bien')}${xKpi('Rendement net de charges', pc(netY, 2), 'avant crédit et impôt, sur le coût total')}
    ${xKpi(eff >= 0 ? 'Cash-flow mensuel (an 1)' : 'Effort d’épargne mensuel (an 1)', eur(Math.abs(eff)), 'après crédit, charges et impôt', eff >= 0 ? 'pos' : 'neg')}
    ${xKpi('Coût total du crédit', eur(L.interest + L.insTot), 'intérêts ' + eur(L.interest) + ' + assurance ' + eur(L.insTot))}
    ${afterLoan ? xKpi('Rente nette après le crédit', eur(afterLoan.net / 12) + ' / mois', 'loyers moins charges et impôt (an ' + afterLoan.y + ')', 'pos') : ''}
    ${xKpi('Enrichissement à ' + T + ' ans', eur(gainA[T - 1]), 'bien − dette + flux cumulés − apport', gainA[T - 1] >= 0 ? 'pos' : 'neg')}</div>
    <p class="muted small" style="margin:6px 0 0">Hypothèses : prélèvements sociaux 17,2 %${o.regime === 'micro' ? '' : ', déficit foncier ignoré'} ; impôt au taux marginal de votre profil (${pc(tmi * 100, 0)}). La revente, la plus-value immobilière, la CSG déductible et la dépréciation du bien ne sont pas simulées. Un projet locatif doit aussi respecter le taux d’endettement de 35 % exigé par les banques.${o.cas ? ` Baisse de taux CASDEN : −${cut.toFixed(2).replace('.', ',')} pt.` : ''}</p>`;
  mk('cXImm', { type: 'bar', data: { labels: lab, datasets: [
    { type: 'bar', label: 'Cash-flow annuel après impôt', data: cfA, backgroundColor: '#F2994A', borderWidth: 0, yAxisID: 'y' },
    { type: 'line', label: 'Valeur du bien − dette', data: eqA, borderColor: '#2F80ED', backgroundColor: '#2F80ED', borderWidth: 2, pointRadius: 0, tension: 0.2 },
    { type: 'line', label: 'Enrichissement net', data: gainA, borderColor: '#27AE60', backgroundColor: '#27AE60', borderWidth: 2, pointRadius: 0, tension: 0.2, borderDash: [6, 4] }] }, options: baseOpts() });
}

/* 4. CASDEN */
function renderXCas() {
  if (!std) return;
  const N = S.horizon * 12, lab = [], pts = [], dep = [], cut = [], idxs = S.accounts.map((a, i) => (a.casden ? i : -1)).filter(i => i >= 0), accs = idxs.map(i => S.accounts[i]);
  const depAt = (m) => idxs.reduce((t, i) => t + std.accs[i].vals[m], 0);
  for (let y = 0; y <= S.horizon; y++) { lab.push(String(2026 + y)); pts.push(Math.round(casPts(12 * y))); dep.push(Math.round(depAt(12 * y))); cut.push(+casCut(12 * y).toFixed(2)); }
  const mo = accs.reduce((t, a) => t + (+a.monthly || 0), 0), low = accs.filter(a => (+a.monthly || 0) < 30), s1 = X().prj, im = X().imm;
  const dem = (o) => { const i = mIdx(o.date); return i && i >= 1 && i <= N ? casCut(i) : null; };
  const eco = (o, cost) => { const c = dem(o); if (c === null || c <= 0) return null; const P = cost - Math.min(nn(o.apport), cost); return loanOf(P, nn(o.rate), o.years, o.ins).tot - loanOf(P, Math.max(0, nn(o.rate) - c), o.years, o.ins).tot; };
  const ep = eco(s1, nn(s1.price) * (1 + nn(s1.fees) / 100)), ei = eco(im, nn(im.price) + nn(im.works) + nn(im.price) * (nn(im.fees) + nn(im.other)) / 100);
  const lines = [];
  if (ep) lines.push(`Projet « ${esc(s1.name)} » : ${eur(ep)} de moins par mois, soit environ ${eur(ep * s1.years * 12)} sur la durée du prêt.`);
  if (ei) lines.push(`Immobilier locatif : ${eur(ei)} de moins par mois, soit environ ${eur(ei * im.years * 12)} sur la durée du prêt.`);
  $('#xCasO').innerHTML = `${accs.length ? '' : '<div class="callout warn">Aucun compte CASDEN n’est ajouté. Utilisez « + Ajouter un compte » dans la section Comptes (Dépôt Solidarité CASDEN) : ses versements mensuels génèrent des points.</div>'}
    ${low.length && accs.length ? `<div class="callout warn">Versement mensuel inférieur à 30 € sur ${low.map(a => esc(a.name)).join(', ')} : aucun point n’est compté pour ce compte dans la simulation.</div>` : ''}
    <div class="kpis">${xKpi('Argent déposé aujourd’hui', eur(depAt(0)), 'retirable à tout moment, sans frais')}${xKpi('Argent déposé en ' + (2026 + S.horizon), eur(depAt(N)), 'avec ' + eur(mo) + ' versés par mois')}
    ${xKpi('Points aujourd’hui', fpts(casPts(0)), 'saisis et offres cochées')}${xKpi('Points en ' + (2026 + S.horizon), fpts(casPts(N)), 'acquis même après un retrait')}
    ${xKpi('Baisse de taux en ' + (2026 + S.horizon), '−' + cut[cut.length - 1].toFixed(2).replace('.', ',') + ' pt', 'selon votre barème')}</div>
    ${lines.length ? `<div class="callout ok">${lines.join('<br>')}<br><span class="small">Cochez « Appliquer la baisse de taux des Points CASDEN » dans le projet concerné.</span></div>` : ''}
    <p class="muted small" style="margin:6px 0 0">Fonctionnement retenu : le Dépôt Solidarité CASDEN se comporte comme un compte à taux 0 %, avec un versement mensuel d’au moins 30 €. L’argent reste disponible à tout moment et gratuitement, et les points restent acquis après un retrait. Les points réduisent le taux d’un futur prêt CASDEN. Le barème exact (points par euro, baisse de taux par tranche de points) dépend de l’offre en vigueur : les valeurs ci-dessus sont des hypothèses à remplacer par votre simulation CASDEN.</p>`;
  const o = baseOpts(); o.scales.y.title = { display: true, text: 'Argent déposé', color: css('--muted') };
  o.scales.y2 = { position: 'right', ticks: { color: css('--muted'), callback: (v) => fpts(v) }, grid: { display: false }, border: { display: false }, title: { display: true, text: 'Points', color: css('--muted') } };
  o.plugins.tooltip = { callbacks: { label: (c) => c.dataset.yAxisID === 'y2' ? ` Points : ${fpts(c.parsed.y)}` : ` Argent déposé : ${eur(c.parsed.y)}` } };
  mk('cXCas', { type: 'bar', data: { labels: lab, datasets: [
    { type: 'bar', label: 'Argent déposé', data: dep, backgroundColor: '#2F80ED', borderWidth: 0, yAxisID: 'y' },
    { type: 'line', label: 'Points CASDEN', data: pts, borderColor: '#14B8A6', backgroundColor: '#14B8A6', borderWidth: 2, pointRadius: 2, tension: 0.2, yAxisID: 'y2' }] }, options: o });
}

function renderXAll() {
  X();
  try { renderXInc(); renderXPrj(); renderXImm(); renderXCas(); } catch (e) { if (window.console) console.error(e); }
}
