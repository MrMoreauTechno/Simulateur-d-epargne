/* Visuel PEA et proposition de gestion (indépendante des graphiques principaux) */
const fdate = (d) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

function peaFiscal() {
  const open = new Date(S.tax.peaOpen + 'T00:00:00Z');
  if (isNaN(open)) return { html: 'Renseignez une date d’ouverture valide.', adv: null, acquired: false };
  const adv = new Date(open); adv.setUTCFullYear(adv.getUTCFullYear() + 5);
  const now = new Date(), acquired = adv <= now;
  let html;
  if (acquired) html = `Avantage fiscal <b>acquis</b> depuis le <b>${fdate(adv)}</b> : retraits taxés à 17,2 % (prélèvements sociaux) sur les gains.`;
  else {
    const mo = Math.max(1, Math.round((adv - now) / (30.44 * 864e5))), y = Math.floor(mo / 12), m = mo % 12;
    html = `Avantage fiscal le <b>${fdate(adv)}</b>, dans ${[y ? y + ' an' + (y > 1 ? 's' : '') : '', m ? m + ' mois' : ''].filter(Boolean).join(' ')}. Avant : un retrait ferme le PEA et les gains sont taxés à 30 % (flat tax).`;
  }
  return { html, adv, acquired };
}

function renderPea() {
  const i = S.accounts.findIndex(a => a.kind === 'pea'), box = $('#peaView');
  box.hidden = i < 0; if (i < 0) return;
  const a = S.accounts[i], acc = cur.accs[i], m = S.selYear * 12, f = peaFiscal();
  const v = acc.vals[m], b = acc.basis[m], t = acc.tax[m];
  $('#peaStatus').innerHTML = f.html;
  $('#peaKpi').innerHTML = [['Valeur du PEA', eur(v), ''], ['Capital versé', eur(b), ''], ['Gains', (v - b >= 0 ? '+' : '−') + eur(Math.abs(v - b)), v - b >= 0 ? 'pos' : 'neg'],
    ['Impôt si retrait', eur(t), 'neg'], ['Net perçu', eur(v - t), '']].map(([l, x, c]) => `<div class="kpi"><small>${l}</small><strong class="num ${c}" style="font-size:20px">${x}</strong><span>en ${2026 + S.selYear}</span></div>`).join('');
  const L = (a.detail || []).filter(d => lw(d) > 0), raw = L.reduce((t, d) => t + lw(d), 0), k = a.balance / (raw || 1);
  const rate0 = accRate(S, a);
  $('#peaLines').innerHTML = `<thead><tr><th>Ligne</th><th>Valeur auj.</th><th>PRU × qté</th><th>Plus-value auj.</th><th>Croissance</th><th>Valeur ${2026 + S.selYear}</th></tr></thead><tbody>` + L.map((d, n) => {
    const val = lw(d) * k, cost = +d.qty > 0 && +d.pru > 0 ? d.qty * d.pru : null, gl = lineGrowth(d, S.lineScen), r = gl !== null ? gl / 100 : (d.liquid ? 0 : rate0);
    const k2 = acc.names ? acc.names.indexOf(d.name) : -1, atN = k2 >= 0 ? acc.lineVals[m][k2] : v * lw(d) / raw;
    return `<tr><td>${esc(d.name)}${d.liquid ? ' <span class="tag">liquidités</span>' : ''}</td><td>${eur(val)}</td><td>${cost === null ? '–' : eur(cost)}</td><td class="${cost !== null && val - cost < 0 ? 'neg' : 'pos'}">${cost === null ? '–' : (val - cost >= 0 ? '+' : '−') + eur(Math.abs(val - cost))}</td><td>${pc(100 * r)}</td><td>${eur(atN)}</td></tr>`;
  }).join('') + '</tbody>';
  if (!box.open) return;
  const step = 12, pts = []; for (let k = 0; k <= S.horizon * 12; k += step) pts.push(k);
  const mark = f.adv ? pts.findIndex(k => monthDate(k) >= f.adv) : -1;
  const ds = [
    { label: 'Valeur du PEA', data: pts.map(k => acc.vals[k]), borderColor: a.color, backgroundColor: a.color + '33', fill: true, borderWidth: 3, pointRadius: 0, tension: 0.25 },
    { label: 'Capital versé', data: pts.map(k => acc.basis[k]), borderColor: '#2F80ED', borderWidth: 2, pointRadius: 0, tension: 0.2 },
    { label: 'Valeur nette d’impôt', data: pts.map(k => acc.vals[k] - acc.tax[k]), borderColor: css('--muted'), borderDash: [4, 4], borderWidth: 2, pointRadius: 0, tension: 0.25 }
  ];
  if (S.mode === 'compare' && bul) ds.push({ label: 'Valeur (bulle IA)', data: pts.map(k => bul.accs[i].vals[k]), borderColor: css('--bad'), borderDash: [8, 5], borderWidth: 2, pointRadius: 0, tension: 0.25 });
  if (mark >= 0) ds.push({ label: 'Avantage fiscal (5 ans)', data: pts.map((k, n) => n === mark ? acc.vals[k] : null), borderColor: css('--warn'), backgroundColor: css('--warn'), showLine: false, pointRadius: 8, pointStyle: 'rectRot' });
  mk('cPea', { type: 'line', data: { labels: pts.map(k => String(2026 + k / 12)), datasets: ds }, options: baseOpts() });
  const map = new Map();
  if (acc.lineVals) acc.names.forEach((nm, k) => map.set(nm, { v: acc.lineVals[m][k], c: CAT[k % CAT.length] }));
  else { const lines = (a.detail || []).filter(d => lw(d) > 0), tot = lines.reduce((s, d) => s + lw(d), 0); lines.forEach((d, n) => map.set(d.name, { v: v * lw(d) / tot, c: CAT[n % CAT.length] })); }
  drawDonut('cPeaDonut', map);
}

/* ---------- Proposition de gestion ---------- */
const ASSET = { livret: ['Livret A / épargne disponible', '#2F80ED', 0, 0], fonds: ['Fonds en euros (AV)', '#D6477F', 0.5, 0], oblig: ['Obligations', '#F2994A', 5, -8],
  monde: ['Actions monde (PEA)', '#27AE60', 15, -35], tech: ['Tech / actions US (CTO)', '#9B51E0', 25, -50] }; // [libellé, couleur, volatilité %, baisse type en crise %]
const ADV = [
  { k: 'ultra', n: 'Ultra sécurisé', w: { livret: 75, fonds: 25, oblig: 0, monde: 0, tech: 0 }, hz: 'moins de 2 ans',
    who: 'Pour de l’argent dont vous aurez besoin bientôt, ou si une baisse, même légère, vous est insupportable.', why: 'Tout reste disponible et garanti : Livret A et fonds en euros. Aucun risque de perdre du capital.', cost: 'Le rendement suit à peine l’inflation : sur longue durée, le pouvoir d’achat peut stagner.' },
  { k: 'secu', n: 'Sécurité', w: { livret: 50, fonds: 35, oblig: 15, monde: 0, tech: 0 }, hz: '2 à 4 ans',
    who: 'Pour un projet à court ou moyen terme (voiture, apport, études) avec un petit bonus de rendement.', why: 'Une petite part d’obligations améliore le rendement sans exposer aux actions.', cost: 'Les obligations peuvent reculer quelques pourcents certaines années.' },
  { k: 'equi', n: 'Équilibre', w: { livret: 25, fonds: 25, oblig: 15, monde: 30, tech: 5 }, hz: '5 à 8 ans',
    who: 'Pour construire un capital régulier en acceptant des variations modérées.', why: 'Environ la moitié reste sécurisée, l’autre moitié travaille en actions mondiales diversifiées.', cost: 'Une année de crise peut faire perdre environ un dixième du capital investi.' },
  { k: 'equip', n: 'Équilibre +', w: { livret: 15, fonds: 15, oblig: 10, monde: 50, tech: 10 }, hz: '8 ans et plus',
    who: 'Pour un objectif lointain (achat immobilier, long terme) si vous pouvez attendre un rebond.', why: 'Les actions diversifiées dominent, avec un matelas sécurisé pour garder la tête froide.', cost: 'En crise, la baisse peut dépasser 15 %, et la remontée peut prendre plusieurs années.' },
  { k: 'perfs', n: 'Performance prudente', w: { livret: 5, fonds: 10, oblig: 10, monde: 65, tech: 10 }, hz: '10 ans et plus',
    who: 'Pour viser la croissance en restant diversifié : peu de tech, beaucoup d’actions mondiales.', why: 'Le monde entier (PEA) fait l’essentiel du travail, la tech reste une petite part.', cost: 'Les baisses de 20 à 25 % en crise sont normales : il ne faut pas vendre dans la panique.' },
  { k: 'perf', n: 'Performance', w: { livret: 5, fonds: 0, oblig: 0, monde: 65, tech: 30 }, hz: '10 ans et plus',
    who: 'Pour un investisseur à l’aise avec les marchés, qui ne touchera pas à l’argent pendant longtemps.', why: 'Forte part d’actions et 30 % de tech/US pour chercher plus de rendement.', cost: 'Les valeurs tech peuvent perdre 40 à 50 % : le scénario « bulle IA » vous concerne directement.' },
  { k: 'risque', n: 'Risqué', w: { livret: 0, fonds: 0, oblig: 0, monde: 35, tech: 65 }, hz: '15 ans et plus',
    who: 'Pour une petite part de capital « satellite » que vous pouvez accepter de voir fondre.', why: 'Pari concentré sur la tech : le meilleur gain potentiel, mais aussi le pire.', cost: 'Possible perte de plus de la moitié du capital. Ne convient pas à une épargne de précaution.' }
];
const advRate = (p) => Object.keys(p.w).reduce((t, k) => t + p.w[k] * (k === 'livret' ? classRate(S, 'livret') : k === 'fonds' ? classRate(S, 'fonds') : classRate(S, k)), 0) / 100;
const advVol = (p) => Object.keys(p.w).reduce((t, k) => t + p.w[k] * ASSET[k][2], 0) / 100;
const advStress = (p) => Object.keys(p.w).reduce((t, k) => t + p.w[k] * ASSET[k][3], 0) / 100;
function fv(c, r, years) { const rm = Math.pow(1 + r, 1 / 12) - 1; return rm === 0 ? c * years * 12 : c * (Math.pow(1 + rm, years * 12) - 1) / rm; }
const pips = (n) => `<span class="pips" role="img" aria-label="Risque ${n} sur 7">${Array.from({ length: 7 }, (_, i) => `<i class="${i < n ? 'on r' + n : ''}"></i>`).join('')}</span>`;

function renderAdvice() {
  const B = budget(S), chargesM = B.charges, base = +S.income.base || 0;
  const free = Math.max(0, Math.round(base - chargesM));
  if (!S.adv.manual) S.adv.amount = free;
  const amtEl = $('#advAmt'); if (amtEl && document.activeElement !== amtEl) amtEl.value = S.adv.amount;
  $('#advInc').textContent = `${eur(base)} / mois (hors primes), charges ${eur(chargesM)} : surplus estimé ${eur(free)} / mois`;
  const chips = $('#advChips');
  if (!chips.children.length) chips.innerHTML = ADV.map((p, i) => `<button data-act="advProfile" data-p="${p.k}" aria-pressed="false">${i + 1}. ${p.n}</button>`).join('');
  $$('#advChips button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === S.adv.profile)));
  const c = Math.max(0, +S.adv.amount || 0), H = S.horizon;
  const buf = chargesM * 3, have = S.accounts.filter(a => ['cash', 'livretA', 'livretJ'].includes(a.kind)).reduce((t, a) => t + (+a.balance || 0), 0);
  $('#advBuf').className = have >= buf ? 'callout ok' : 'callout warn';
  $('#advBuf').innerHTML = have >= buf ? `Matelas de sécurité conseillé (3 mois de charges) : <b>${eur(buf)}</b>. Vous avez <b>${eur(have)}</b> en trésorerie et livrets : c’est bon, vous pouvez investir.`
    : `Matelas de sécurité conseillé (3 mois de charges) : <b>${eur(buf)}</b>. Vous avez <b>${eur(have)}</b> : il manque <b>${eur(buf - have)}</b>. Complétez d’abord le Livret A avant de suivre une répartition risquée.`;
  $('#advTbl').innerHTML = `<thead><tr><th>Profil</th><th>Risque</th><th>Rendement indicatif</th><th>Baisse type en crise</th><th>Capital à ${H} an${H > 1 ? 's' : ''}</th></tr></thead><tbody>` + ADV.map((p, i) => {
    const r = advRate(p), st = advStress(p);
    return `<tr data-act="advProfile" data-p="${p.k}" class="${p.k === S.adv.profile ? 'sel' : ''}" tabindex="0"><td>${p.n}</td><td>${pips(i + 1)}</td><td>${pc(100 * r)}</td><td class="neg">${st ? pc(100 * st, 0) : '0 %'}</td><td>${eur(fv(c, r, H))}</td></tr>`;
  }).join('') + '</tbody>';
  const p = ADV.find(x => x.k === S.adv.profile) || ADV[2], idx = ADV.indexOf(p) + 1, r = advRate(p), vol = advVol(p);
  const lo = Math.max(-0.05, r - 0.4 * vol), hi0 = r + 0.4 * vol, hi = S.showFav ? hi0 : r;
  const parts = Object.keys(p.w).filter(k => p.w[k] > 0);
  $('#advText').innerHTML = `<h3 style="font-size:16px">${idx}. ${p.n} ${pips(idx)}</h3>
    <p><b>Pour qui :</b> ${p.who}</p><p><b>Pourquoi cette répartition :</b> ${p.why}</p><p><b>Ce que ça coûte :</b> ${p.cost}</p>
    <p class="muted small">Horizon conseillé : ${p.hz}. En ${H} an${H > 1 ? 's' : ''}, en versant ${eur(c)} par mois : capital versé ${eur(c * 12 * H)}, estimation centrale ${eur(fv(c, r, H))}, ${S.showFav ? 'fourchette' : 'du scénario prudent à l’estimation centrale :'} ${eur(fv(c, lo, H))} à ${eur(fv(c, hi, H))} (avant impôts).</p>
    <div class="sub">Répartition de ${eur(c)} par mois</div>` + parts.map(k => `<div class="sumrow"><span><span class="dot" style="background:${ASSET[k][1]};display:inline-block;margin-right:6px"></span>${ASSET[k][0]}</span><b class="num">${eur(c * p.w[k] / 100)} (${p.w[k]} %)</b></div>`).join('');
  if (!$('#advice').open) return;
  const map = new Map(parts.map(k => [ASSET[k][0], { v: c * p.w[k] / 100, c: ASSET[k][1] }]));
  drawDonut('cAdvDonut', map);
  const ys = Array.from({ length: H + 1 }, (_, y) => y);
  mk('cAdvLine', { type: 'line', data: { labels: ys.map(y => String(2026 + y)), datasets: [
    { label: 'Capital versé', data: ys.map(y => c * 12 * y), borderColor: '#2F80ED', borderWidth: 2, pointRadius: 0 },
    { label: 'Scénario prudent', data: ys.map(y => fv(c, lo, y)), borderColor: css('--bad'), borderDash: [5, 4], borderWidth: 2, pointRadius: 0, tension: 0.25 },
    { label: 'Estimation centrale', data: ys.map(y => fv(c, r, y)), borderColor: css('--ink'), borderWidth: 3, pointRadius: 0, tension: 0.25 },
    ...(S.showFav ? [{ label: 'Scénario favorable', data: ys.map(y => fv(c, hi, y)), borderColor: css('--good'), borderDash: [5, 4], borderWidth: 2, pointRadius: 0, tension: 0.25 }] : [])] }, options: baseOpts() });
}

/* ---------- Suivi de mes valeurs (historique des relevés) ---------- */
const today = () => new Date().toISOString().slice(0, 10);
function snapOf(a) { const l = {}; (a.detail || []).forEach(d => { if (+d.amount > 0) l[d.name] = +d.amount; }); return { d: today(), v: Math.round((+a.balance || 0) * 100) / 100, l }; }
function ensureHist() { S.accounts.forEach(a => { if (!Array.isArray(S.hist[a.id]) || !S.hist[a.id].length) S.hist[a.id] = [Object.assign(snapOf(a), { base: true })]; }); }
function recordSnap(i) {
  const a = S.accounts[i]; ensureHist();
  const arr = S.hist[a.id], s = snapOf(a), last = arr[arr.length - 1];
  if (last.d === s.d) arr[arr.length - 1] = Object.assign(s, last.base ? { base: true } : {}); else arr.push(s);
  if (arr.length > 300) arr.splice(1, arr.length - 300);
}
function newBase(i) { const a = S.accounts[i]; S.hist[a.id] = [Object.assign(snapOf(a), { base: true })]; }
function histStats(i) {
  const a = S.accounts[i]; ensureHist();
  const arr = S.hist[a.id], base = arr[0], now = +a.balance || 0, prev = [...arr].reverse().find(s => s.d < today());
  const out = { arr, base, now, prev };
  if (prev) {
    const days = (new Date(today()) - new Date(prev.d)) / 864e5, pred = prev.v * Math.pow(1 + accRate(S, a), days / 365.25);
    Object.assign(out, { days, pred, ecart: now - pred, evo: now - prev.v });
  }
  return out;
}
const sgn = (v) => (v >= 0 ? '+' : '−') + eur(Math.abs(v));
function histText(i) {
  const h = histStats(i), fd = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  let t = `<div class="small">Base du ${fd(h.base.d)} : <b>${eur(h.base.v, 2)}</b>. Valeur actuelle : <b>${eur(h.now, 2)}</b> (${sgn(h.now - h.base.v)} depuis la base).</div>`;
  if (h.prev) t += `<div class="small">Depuis le relevé du ${fd(h.prev.d)} : <b class="${h.evo >= 0 ? 'pos' : 'neg'}">${sgn(h.evo)}</b>. La simulation prévoyait ${eur(h.pred)} : écart <b class="${h.ecart >= 0 ? 'pos' : 'neg'}">${sgn(h.ecart)}</b>.</div>`;
  else t += '<div class="small muted">Revenez modifier vos valeurs un autre jour : la page compare avec ce que la simulation prévoyait.</div>';
  return t;
}
function refreshHist() { S.accounts.forEach((a, i) => { const el = $('#hist-' + i); if (el) el.innerHTML = histText(i); }); }
function renderHistPea() {
  const i = S.accounts.findIndex(a => a.kind === 'pea'); if (i < 0) return;
  $('#peaHist').innerHTML = histText(i);
  const box = $('#peaView'); if (!box.open) return;
  const arr = histStats(i).arr, c = S.accounts[i].color;
  mk('cHist', { type: 'line', data: { labels: arr.map(s => s.d), datasets: [{ label: 'Valeur relevée', data: arr.map(s => s.v), borderColor: c, backgroundColor: c, borderWidth: 3, pointRadius: 5, tension: 0.15 }] }, options: baseOpts() });
}
