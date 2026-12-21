/* Voiture : achat comptant, crédit ou LOA / LLD, prime CEE (coup de pouce véhicules électriques). Indépendant, calculé à l'ouverture. */
const CEE = { prec: [24031, 35270, 42357, 49455, 56580, 7116], mod: [29253, 42933, 51564, 60208, 68877, 8663], base: { prec: 5700, mod: 4700, autre: 3500 } };
const ceeLimit = (t, n) => (n <= 5 ? t[n - 1] : t[4] + (n - 5) * t[5]);
const nextMay = () => { const d = new Date(); return (d.getMonth() < 4 ? d.getFullYear() : d.getFullYear() + 1) + '-05'; };
const CARDEF = () => ({ price: 40000, ev: true, ceeOn: true, persons: 1, rfr: Math.round((+S.income.base || 0) * 12 * 0.9) || 20000, battEu: false, batt: 1200, ceeOver: 0,
  start: nextMay(), buy: false, oldSale: 0, oldTrade: 0, n: 48, apport: 8000, crRate: 3.9, loaFirst: 8000, loaRate: 3, loaOption: 18000, loaRent: 0, km: 15000, resPct: 45, fuelOn: false, fuel: 150 });
function CAR() {
  const d = CARDEF(); if (!S.car || typeof S.car !== 'object' || Array.isArray(S.car)) S.car = {}; const c = S.car;
  for (const k of Object.keys(d)) if (c[k] === undefined) c[k] = d[k];
  ['ev', 'ceeOn', 'battEu', 'fuelOn', 'buy'].forEach(k => { c[k] = c[k] === true; }); c.start = /^\d{4}-\d{2}$/.test(c.start || '') ? c.start : nextMay();
  c.price = nn(c.price, 0, 1e7); c.persons = Math.round(nn(c.persons, 1, 12)); c.rfr = nn(c.rfr, 0, 1e7); c.batt = nn(c.batt, 0, 2000); c.ceeOver = nn(c.ceeOver, 0, 50000);
  c.n = Math.round(nn(c.n, 6, 120)); c.apport = nn(c.apport, 0, 1e7); c.crRate = nn(c.crRate, 0, 25); c.loaFirst = nn(c.loaFirst, 0, 1e7); c.loaRate = nn(c.loaRate, 0, 25);
  c.loaOption = nn(c.loaOption, 0, 1e7); c.loaRent = nn(c.loaRent, 0, 1e5); c.km = nn(c.km, 0, 100000); c.oldSale = nn(c.oldSale, 0, 1e7); c.oldTrade = nn(c.oldTrade, 0, 1e7); c.resPct = nn(c.resPct, 0, 100); c.fuel = nn(c.fuel, 0, 5000);
  return c;
}
const CARPRE = {
  loa36: { price: 43684, ev: true, ceeOn: true, ceeOver: 5700, n: 36, loaFirst: 5700, loaRate: 0, loaOption: 24186, loaRent: 397, km: 15000, oldSale: 5000, oldTrade: 1000 },
  loa: { price: 43684, ev: false, ceeOn: false, n: 48, loaFirst: 9200, loaRate: 0.99, loaOption: 19867, loaRent: 336, km: 15000 },
  c60: { price: 43684, ev: false, ceeOn: false, n: 60, apport: 12957, crRate: 0 },
  c72: { price: 43684, ev: false, ceeOn: false, n: 72, apport: 12957, crRate: 0.99 },
  lld: { price: 38735, ev: false, ceeOn: false, n: 37, loaFirst: 5422.9, loaRate: 0, loaOption: 0, loaRent: 465.21, km: 10000 }
};
function ceePrime(c) {
  const n = c.persons, cat = c.rfr <= ceeLimit(CEE.prec, n) ? 'prec' : c.rfr <= ceeLimit(CEE.mod, n) ? 'mod' : 'autre';
  const base = CEE.base[cat], sur = c.battEu ? c.batt : 0, prime = c.ev && c.ceeOn ? (c.ceeOver > 0 ? c.ceeOver : base + sur) : 0;
  return { cat, base, sur, prime, lp: ceeLimit(CEE.prec, n), lm: ceeLimit(CEE.mod, n) };
}
const CATN = { prec: 'précarité énergétique', mod: 'ménage modeste', autre: 'autre ménage' };
function carCalc(c) {
  const n = c.n, r1 = classRate(S, 'livret'), lost = (x) => x * (Math.pow(1 + r1, n / 12) - 1), P = ceePrime(c), prime = P.prime, resale = c.price * c.resPct / 100;
  const pmt = (fin, rate) => { const r = rate / 1200; return fin <= 0 ? 0 : r === 0 ? fin / n : fin * r / (1 - Math.pow(1 + r, -n)); };
  const pn = Math.max(0, c.price - prime);
  const cash = { name: 'Comptant', first: pn, rent: 0, n: 0, paid: pn, interest: 0, lost: lost(pn), back: resale };
  const fin = Math.max(0, pn - c.apport), m = pmt(fin, c.crRate), ap = Math.min(c.apport, pn);
  const cred = { name: 'Crédit', first: ap, rent: m, n, paid: ap + m * n, interest: m * n - fin, lost: lost(ap), back: resale };
  const F = Math.max(0, c.loaFirst - (n >= 24 ? prime : 0)), r = c.loaRate / 1200, R = c.loaOption > 0 ? c.loaOption : resale, v = Math.pow(1 + r, -n);
  const a = r === 0 ? n - 1 : (1 - Math.pow(1 + r, -(n - 1))) / r;
  const rent = c.loaRent > 0 ? c.loaRent : Math.max(0, (c.price - c.loaFirst - R * v) / a);
  const loaRent = rent * (n - 1) + F, lbase = { first: F, rent, n: n - 1, lost: lost(F) };
  const buy = c.loaOption > 0, L1 = Object.assign({ name: buy ? 'LOA, je rachète' : 'LOA', paid: loaRent + c.loaOption, interest: loaRent + c.loaOption - (c.price - prime), back: resale }, lbase);
  const L2 = Object.assign({ name: buy ? 'LOA, je rends' : 'LLD (restitution)', paid: loaRent, interest: null, back: 0 }, lbase);
  const list = buy || true ? [cash, cred, L1, ...(buy ? [L2] : [])] : [];
  if (!buy) { L1.name = 'LLD (restitution)'; L1.paid = loaRent; L1.interest = null; L1.back = 0; }
  list.forEach(x => { x.net = x.paid + x.lost - x.back - (c.oldSale + c.oldTrade) - (c.fuelOn ? c.fuel * n : 0); x.month = x.net / n; });
  return { list, P, prime, resale, fin, rent, rentCalc: !(c.loaRent > 0) };
}
function renderCarForms() {
  const box = $('#carF'); if (!box) return; const c = CAR(), P = ceePrime(c);
  box.innerHTML = `<div class="sub">Exemples d’offres à reproduire (prix, durée, apport, taux)</div>
  <div class="chips"><button class="btn" data-act="carpre" data-k="loa36">Mon devis LOA 36 mois</button><button class="btn" data-act="carpre" data-k="loa">LOA 48 mois, 0,99 %</button><button class="btn" data-act="carpre" data-k="c60">Crédit 60 mois, 0 %</button><button class="btn" data-act="carpre" data-k="c72">Crédit 72 mois, 0,99 %</button><button class="btn" data-act="carpre" data-k="lld">LLD 37 mois</button></div>
  <div class="sub">Le véhicule</div>
  <div class="row">${fld('Prix TTC', 'car.price', c.price, { suf: '€', step: 500 })}${fld('Durée', 'car.n', c.n, { suf: 'mois', step: 1, min: 6 })}</div>
  <div class="row">${fld('Valeur de revente à la fin', 'car.resPct', c.resPct, { suf: '% du prix', step: 1 })}${fld('Kilométrage annuel (info LOA)', 'car.km', c.km, { suf: 'km', step: 1000 })}</div>
  ${sw('Inclure les économies de carburant estimées', 'car.fuelOn', c.fuelOn)}${c.fuelOn ? fld('Économie de carburant', 'car.fuel', c.fuel, { suf: '€/mois', step: 10 }) : ''}
  <div class="sub">Mon ancienne voiture</div>
  <div class="row">${fld('Vente (particulier)', 'car.oldSale', c.oldSale, { suf: '€', step: 100 })}${fld('Reprise par le vendeur', 'car.oldTrade', c.oldTrade, { suf: '€', step: 100 })}</div>
  <div class="sub">Crédit</div>
  <div class="row">${fld('Apport', 'car.apport', c.apport, { suf: '€', step: 500 })}${fld('Taux débiteur', 'car.crRate', c.crRate, { suf: '%', step: 0.05 })}</div>
  <div class="sub">LOA / LLD</div>
  <div class="row">${fld('Premier loyer majoré', 'car.loaFirst', c.loaFirst, { suf: '€', step: 500 })}${fld('Taux de la LOA', 'car.loaRate', c.loaRate, { suf: '%', step: 0.05 })}</div>
  <div class="row">${fld('Option d’achat (0 = LLD)', 'car.loaOption', c.loaOption, { suf: '€', step: 500 })}${fld('Loyer annoncé (0 = calculé)', 'car.loaRent', c.loaRent, { suf: '€/mois', step: 5 })}</div>
  <div class="sub">Prime CEE (coup de pouce véhicules particuliers électriques)</div>
  ${sw('Véhicule électrique neuf', 'car.ev', c.ev)}${sw('Inclure la prime CEE', 'car.ceeOn', c.ceeOn)}
  <div class="row">${fld('Personnes dans le foyer', 'car.persons', c.persons, { step: 1, min: 1 })}${fld('Revenu fiscal de référence', 'car.rfr', c.rfr, { suf: '€', step: 500 })}</div>
  <div class="row">${sw('Batterie fabriquée en Europe (surprime)', 'car.battEu', c.battEu)}${c.battEu ? fld('Surprime (1 200 à 2 000 €)', 'car.batt', c.batt, { suf: '€', step: 100 }) : ''}</div>
  ${fld('Prime proposée par votre fournisseur (0 = barème)', 'car.ceeOver', c.ceeOver, { suf: '€', step: 100 })}
  <div class="callout" id="ceeBox">${ceeText(c, P)}</div>
  <div class="sub">Ajouter une offre à mon budget</div>
  <div class="row">${fld('À partir du mois de', 'car.start', c.start, { type: 'month' })}${sw('Je rachète la voiture à la fin (LOA)', 'car.buy', c.buy)}</div>
  <div class="chips"><button class="btn primary" data-act="carAdd" data-k="loa">Ajouter la LOA / LLD</button><button class="btn primary" data-act="carAdd" data-k="cred">Ajouter le crédit</button><button class="btn primary" data-act="carAdd" data-k="cash">Ajouter le comptant</button><button class="btn" data-act="carAdd" data-k="del">Retirer</button></div>
  <p class="muted small" style="margin:0">Crée des charges datées dans la carte Revenus, charges et budget (premier loyer ou apport en dépense unique, mensualités, option d’achat, économie de carburant si cochée). Les valeurs viennent des champs ci-dessus.</p>`;
}
function ceeText(c, P) {
  return `Barème indicatif 2026 : <b>${CATN[P.cat]}</b> (plafonds pour ${c.persons} personne${c.persons > 1 ? 's' : ''} : précarité ${eur(P.lp)}, modeste ${eur(P.lm)}, votre revenu fiscal de référence : ${eur(c.rfr)}). Prime de base <b>${eur(P.base)}</b>${c.battEu ? `, plus surprime ${eur(P.sur)}` : ''}${c.ceeOver > 0 ? `, remplacée par l’offre de votre fournisseur : ${eur(c.ceeOver)}` : ''}. ${c.ev ? (c.ceeOn ? `Prime retenue : <b>${eur(P.prime)}</b>.` : 'Prime désactivée.') : 'Prime sans objet : véhicule non électrique.'}
  <div class="muted small">Les montants sont des plafonds de référence : chaque fournisseur applique sa grille. Il faut faire valider l’offre CEE avant la signature du bon de commande. En LOA ou LLD de 24 mois ou plus, la prime est en général déduite du premier loyer. Deux sources de vos captures donnent des seuils différents (16 880 € par part, ou plafonds par composition du ménage) : j’utilise la table par composition du ménage. À vérifier sur le site du ministère de l’Écologie.</div>`;
}
function renderCar() {
  const det = $('#xCar'); if (!det || !det.open || !$('#carO')) return; const c = CAR(), k = carCalc(c), B = budget(S), P = k.P;
  const e = ceeBoxUpdate(c, P);
  const best = k.list.reduce((a, b) => (b.net < a.net ? b : a)), cap = Math.max(0, B.free);
  const row = (lab, f) => `<tr><th>${lab}</th>${k.list.map(f).join('')}</tr>`;
  const mens = (x) => (x.rent > 0 ? eur(x.rent, 2) : '–');
  $('#carO').innerHTML = `<div class="kpis">${xKpi('Prime CEE', eur(P.prime), c.ev && c.ceeOn ? CATN[P.cat] : 'non appliquée')}${xKpi('Prix après prime', eur(Math.max(0, c.price - P.prime)), 'TTC')}${xKpi('Option la moins chère', esc(best.name), eur(best.net) + ' net sur ' + c.n + ' mois')}</div>
  <div class="tbl-w"><table class="mini"><thead><tr><th></th>${k.list.map(x => `<th>${esc(x.name)}</th>`).join('')}</tr></thead><tbody>
  ${row('Apport ou premier loyer', x => `<td>${eur(x.first)}</td>`)}
  ${row('Mensualité', x => `<td>${mens(x)}</td>`)}
  ${row('Nombre de mensualités', x => `<td>${x.n || '–'}</td>`)}
  ${row('Total versé', x => `<td>${eur(x.paid)}</td>`)}
  ${row('Coût du financement', x => `<td>${x.interest === null ? '–' : eur(x.interest)}</td>`)}
  ${row('Intérêts d’épargne perdus', x => `<td>${eur(x.lost)}</td>`)}
  ${row('Revente à la fin', x => `<td>${x.back ? '− ' + eur(x.back) : '–'}</td>`)}
  ${c.oldSale + c.oldTrade > 0 ? row('Vente de l’ancienne voiture', () => `<td>− ${eur(c.oldSale + c.oldTrade)}</td>`) : ''}
  ${row('<b>Coût net total</b>', x => `<td><b>${eur(x.net)}</b></td>`)}
  ${row('Coût net par mois', x => `<td>${eur(x.month)}</td>`)}
  ${row('Part du revenu', x => `<td>${B.income > 0 && x.rent > 0 ? pc(x.rent / B.income * 100, 0) : '–'}</td>`)}
  </tbody></table></div>
  <div class="callout ${k.list.some(x => x.rent > cap && x.rent > 0) ? '' : 'ok'}"><b>Mon avis.</b> ${esc(best.name)} ressort le moins cher sur ${c.n} mois (${eur(best.net)}), à condition que la revente soit proche de ${pc(c.resPct, 0)} du prix. ${k.rentCalc ? `Loyer LOA calculé : ${eur(k.rent, 2)} par mois (vérifiez avec une vraie offre). ` : ''}Votre capacité d’épargne est de ${eur(cap)} par mois : ${k.list.filter(x => x.rent > cap).length ? 'une mensualité dépasse ce montant, elle mordrait sur votre épargne ou votre budget. ' : 'les mensualités restent dans cette capacité. '}Au-delà de 33 % de revenus consacrés aux crédits, je ne signerais pas. Le crédit à 0 % coûte l’épargne que l’apport aurait rapportée, et la LOA ne vous laisse rien à la fin si vous rendez la voiture.${Math.max(c.apport, c.loaFirst, 0) > secureNow() ? ' Attention : l’apport dépasse vos liquidités et livrets actuels (' + eur(secureNow()) + ').' : ''}</div>
  <div class="chart-box sm" style="padding:0"><canvas id="cCar" role="img" aria-label="Coût net total par mode de financement"></canvas></div>
  <p class="muted small" style="margin:6px 0 0">Coût net = total versé + intérêts d’épargne perdus (taux du Livret A) − valeur de revente − économies de carburant éventuelles. Hors assurance, entretien, carte grise et frais de dossier. Estimation, pas une offre.</p>`;
  mk('cCar', { type: 'bar', data: { labels: k.list.map(x => x.name), datasets: [{ label: 'Coût net total', data: k.list.map(x => Math.round(x.net)), backgroundColor: ['#27AE60', '#2F80ED', '#F2994A', '#9B51E0'], borderWidth: 0 }] }, options: baseOpts({ plugins: { legend: { display: false } }, scales: { y: { ticks: { callback: v => eur(v) } } } }) });
}
function ceeBoxUpdate(c, P) { const b = $('#ceeBox'); if (b) b.innerHTML = ceeText(c, P); }
document.addEventListener('toggle', (e) => { if (e.target && e.target.id === 'xCar' && e.target.open) renderCar(); }, true);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act="carpre"]'); if (!b || !CARPRE[b.dataset.k]) return;
  const o = S.car || {}; S.car = Object.assign(CARDEF(), { persons: o.persons, rfr: o.rfr, battEu: o.battEu, batt: o.batt, resPct: o.resPct }, CARPRE[b.dataset.k]); CAR(); save(); renderCarForms(); renderCar();
});

function carAdd(kind) {
  const c = CAR(), k = carCalc(c), s = c.start; S.charges = S.charges.filter(x => x.src !== 'car'); if (kind === 'del') { save(); renderBudget(); update(); return; }
  const add = (name, amount, freq, from, to) => { if (Math.abs(amount) > 0.005) S.charges.push({ id: newId(), cat: 'transport', name, amount: Math.round(amount * 100) / 100, freq, from, to: to || '', src: 'car' }); };
  const n = c.n, A = k.list.find(x => x.name === 'Comptant'), C = k.list.find(x => x.name === 'Crédit'), L = k.list.find(x => x.name.startsWith('LOA') || x.name.startsWith('LLD'));
  if (kind === 'cash') add('Voiture, achat comptant', A.first, 'once', s);
  if (kind === 'cred') { add('Voiture, apport', C.first, 'once', s); add('Voiture, mensualité du crédit', C.rent, 'mois', addMonths(s, 1), addMonths(s, n)); }
  if (kind === 'loa') { add('Voiture, premier loyer majoré', L.first, 'once', s); add('Voiture, loyer', L.rent, 'mois', addMonths(s, 1), addMonths(s, n - 1)); if (c.buy && c.loaOption > 0) add('Voiture, option d’achat', c.loaOption, 'once', addMonths(s, n)); }
  if (c.oldSale + c.oldTrade > 0 && kind !== 'del') add('Vente et reprise de l’ancienne voiture', -(c.oldSale + c.oldTrade), 'once', s);
  if (c.fuelOn) add('Économie de carburant', -c.fuel, 'mois', s, addMonths(s, n - 1));
  save(); renderBudget(); update();
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-act="carAdd"]'); if (b) carAdd(b.dataset.k); });
