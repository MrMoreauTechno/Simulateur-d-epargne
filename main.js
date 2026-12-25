/* Calculs d'affichage, indicateurs, tableau, démarrage */
let std, bul, cur;
const mLabel = (m) => monthDate(m).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

function syncHeader() {
  $('#horizon').value = S.horizon; $('#horizonOut').textContent = S.horizon + (S.horizon > 1 ? ' ans' : ' an');
  $$('[data-act=mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === S.mode)));
  $$('[data-act=view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === S.view)));
  const sy = $('#selYear'); sy.max = S.horizon; sy.value = S.selYear;
  $('#selYearOut').textContent = `${2026 + S.selYear} (an ${S.selYear})`;
  $('#netLine').checked = !!S.netLine;
}

function renderKpis() {
  const m = S.selYear * 12, g = cur.gross[m], t = cur.tax[m], n = cur.net[m], b = cur.basis[m], gain = g - b;
  let h = `<div class="kpi hero"><small>Patrimoine brut</small><strong class="num">${eur(g)}</strong><span>en ${2026 + S.selYear}${S.mode === 'bulle' ? ' · scénario bulle IA' : ''}</span></div>
  <div class="kpi"><small>Impôts estimés</small><strong class="num neg">${t > 0 ? '−' : ''}${eur(t)}</strong><span>${g > 0 ? pc(100 * t / g) + ' du brut' : ''}${S.tax.on ? '' : ' · calcul désactivé'}</span></div>
  <div class="kpi"><small>Patrimoine net d'impôts</small><strong class="num">${eur(n)}</strong><span>si tout est retiré ${2026 + S.selYear}</span></div>
  <div class="kpi"><small>Capital versé</small><strong class="num">${eur(b)}</strong><span>dont ${eur(b - cur.basis[0])} de nouveaux versements</span></div>
  <div class="kpi"><small>Intérêts et plus-values</small><strong class="num ${gain >= 0 ? 'pos' : 'neg'}">${gain >= 0 ? '+' : '−'}${eur(Math.abs(gain))}</strong><span>avant impôts</span></div>`;
  $('#kpis').innerHTML = h;
  const box = $('#bubbleOut');
  if (S.mode === 'std' || !bul) { box.hidden = true; return; }
  box.hidden = false;
  if (S.bubble.year > S.horizon) { box.className = 'callout warn'; box.textContent = `Le choc est prévu en année ${S.bubble.year}, au-delà de l'horizon de ${S.horizon} ans : il n'a pas d'effet.`; return; }
  const imp = std.gross[m] - bul.gross[m], impNet = std.net[m] - bul.net[m];
  const avg = Math.max(1, (std.gross[m] - std.basis[m]) / Math.max(1, S.selYear));
  const lowM = bul.gross.slice(S.bubble.year * 12 - 11, S.bubble.year * 12 + 1);
  const dip = std.gross[S.bubble.year * 12] - bul.gross[S.bubble.year * 12];
  box.className = imp > 0 ? 'callout' : 'callout ok';
  box.innerHTML = `<b>Bulle IA en ${2026 + S.bubble.year} :</b> choc immédiat de <b>−${eur(dip)}</b> sur le patrimoine brut. En ${2026 + S.selYear}, l'écart avec le scénario standard est de <b>${imp >= 0 ? '−' : '+'}${eur(Math.abs(imp))}</b> (${imp >= 0 ? '−' : '+'}${eur(Math.abs(impNet))} après impôts), soit environ <b>${(Math.abs(imp) / avg).toFixed(1).replace('.', ',')} année${Math.abs(imp) / avg >= 1.5 ? 's' : ''} de gains moyens</b> ${imp >= 0 ? 'perdue' + (Math.abs(imp) / avg >= 1.5 ? 's' : '') : 'regagnée' + (Math.abs(imp) / avg >= 1.5 ? 's' : '') + ' grâce à la reprise'}.`;
}

function renderBudgetSum() {
  const B = budget(S), la = S.accounts.findIndex(a => a.kind === 'livretA'), cap = la >= 0 && S.accounts[la].cap;
  let capTxt = '';
  if (la >= 0 && cap) {
    const mm = std.accs[la].vals.findIndex(v => v >= cap - 1);
    capTxt = mm < 0 ? `Le Livret A n'atteint pas son plafond sur ${S.horizon} ans.` : mm === 0 ? 'Le Livret A est déjà au plafond.' : `Le Livret A atteint son plafond en <b>${mLabel(mm)}</b>, puis le surplus part vers PEA / CTO / AV.`;
  }
  $('#budgetSum').innerHTML = `<div class="sumrow"><span>Revenus</span><b class="num">${eur(B.income)}</b></div>
    <div class="sumrow"><span>Charges lissées</span><b class="num">−${eur(B.fixed)}</b></div>
    ${B.unf > 0 ? `<div class="sumrow"><span>Provision pour imprévus</span><b class="num">−${eur(B.unf)}</b></div>` : ''}
    <div class="sumrow"><span>Versements programmés</span><b class="num">−${eur(B.manual)}</b></div>
    <div class="sumrow big"><span>Surplus à répartir</span><b class="num ${B.surplus < 0 ? 'neg' : 'pos'}">${eur(B.surplus)} / mois</b></div>
    ${S.unf.on ? `<div class="muted small">Selon l'année, la provision pèse de ${eur(S.unf.amount * 0.5 / 12)} à ${eur(S.unf.amount * 1.8 / 12)} par mois (de la moitié à presque le double de la moyenne).</div>` : ''}
    ${B.surplus < 0 ? `<div class="callout warn">Budget déficitaire : la trésorerie est entamée chaque mois. Réduisez des versements ou des charges.</div>` : ''}
    <div class="muted small">${S.auto.on ? capTxt : 'Répartition automatique désactivée : le surplus reste sur le compte courant.'}</div>`;
  S.accounts.forEach((a, i) => { const el = $(`[data-bal="${a.id}"]`); if (el) el.textContent = eur(a.balance, 2); });
}

function renderTable() {
  const head = ['Année', 'Capital versé', 'Gains', 'Brut', 'Impôts', 'Net', ...S.accounts.map(a => a.name.replace(/ \(.*\)/, ''))];
  const rows = Array.from({ length: S.horizon + 1 }, (_, y) => {
    const m = y * 12;
    return [y === 0 ? 'Départ' : `${2026 + y} (an ${y})`, cur.basis[m], cur.gross[m] - cur.basis[m], cur.gross[m], cur.tax[m], cur.net[m], ...cur.accs.map(a => a.vals[m])];
  });
  window.TABLE = [head, ...rows];
  $('#tbl').innerHTML = `<thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r, y) =>
    `<tr class="${S.mode !== 'std' && y === S.bubble.year ? 'shock' : ''}"><td>${r[0]}</td>${r.slice(1).map(v => `<td>${eur(v)}</td>`).join('')}</tr>`).join('')}</tbody>`;
}

function exportCsv(btn) {
  const txt = window.TABLE.map(r => r.map(v => typeof v === 'number' ? v.toFixed(2).replace('.', ',') : v).join(';')).join('\n');
  const done = (m) => { btn.textContent = m; setTimeout(() => btn.textContent = 'Copier en CSV', 1800); };
  try { navigator.clipboard.writeText(txt).then(() => done('Copié'), () => done('Copie refusée')); } catch (e) { done('Copie refusée'); }
}

function renderWd() {
  const s = $('#wdAcc'), cnt = S.accounts.map(a => a.id).join();
  if (s.dataset.k !== cnt) { const old = s.value; s.innerHTML = S.accounts.map((a, i) => `<option value="${i}">${esc(a.name)}</option>`).join(''); s.dataset.k = cnt; if (old) s.value = old; }
  const i = +s.value || 0, m = S.selYear * 12, v = cur.accs[i].vals[m], b = cur.accs[i].basis[m], t = cur.accs[i].tax[m];
  const amt = Math.min(Math.max(0, +$('#wdAmt').value || 0), v);
  const share = v > 0 ? Math.max(0, v - b) / v : 0, taxP = v > 0 ? t * amt / v : 0;
  $('#wdOut').innerHTML = v <= 0 ? '<span class="muted">Ce compte est vide à cette date.</span>' :
    `Solde en ${2026 + S.selYear} : <b>${eur(v)}</b>. Part de gains dans le retrait : <b>${pc(100 * share, 0)}</b>. Impôt estimé : <b class="neg">${eur(taxP)}</b>. Net perçu : <b class="pos">${eur(amt - taxP)}</b>.`;
}

function renderIrBox() {
  const box = $('#irBox'); if (!box) return;
  const r = irRate(S), e = r.est, man = S.profile.status === 'manuel', bar = r.tmi + 17.2;
  const regime = r.mode === 'pfu' ? `Flat tax <b>30 %</b> (12,8 % + 17,2 %)` : `Barème : <b>${pc(bar)}</b> (${pc(r.tmi, 0)} + 17,2 %)`;
  const cmp = S.tax.mode === 'auto' ? (r.mode === 'pfu' ? ` Le barème coûterait ${pc(bar)} : la flat tax est plus avantageuse.` : ` La flat tax coûterait 30 % : le barème est plus avantageux.`) : '';
  box.innerHTML = man ? `Tranche choisie : <b>${pc(r.tmi, 0)}</b>. Régime retenu pour l'épargne : ${regime}.${cmp}` :
    `Revenu imposable estimé : <b>${eur(e.rev)}</b> / an pour <b>${String(e.parts).replace('.', ',')} part${e.parts > 1 ? 's' : ''}</b>. Impôt sur le revenu estimé : <b>${eur(e.ir)}</b> / an (taux moyen ${pc(100 * e.avg)}). Tranche marginale : <b>${pc(e.tmi * 100, 0)}</b>.<br>Régime retenu pour l'épargne : ${regime}.${cmp}
    <div class="muted small" style="margin-top:4px">Barème 2026 (revenus 2025). Hors plafonnement du quotient familial et réductions d'impôt. Estimation indicative.</div>`;
}

function update() {
  S.horizon = Math.min(20, Math.max(1, S.horizon | 0)); S.selYear = Math.min(S.horizon, Math.max(1, S.selYear | 0));
  S.bubble.year = Math.min(S.bubble.year, S.horizon);
  save();
  try { S.accounts.forEach((a, i) => allocSummary(i)); } catch (e) {}
  if (window.claude && window.claude.hot) window.claude.hot.snapshot(() => ({ S }));
  setRateCap(S.rateCap);
  std = simulate(S, 'std'); bul = S.mode === 'std' ? null : simulate(S, 'bulle');
  cur = S.mode === 'bulle' ? bul : std;
  applySkin(); if (typeof applyEasy === 'function') applyEasy(); renderIrBox(); syncHeader(); renderKpis(); renderBudgetSum(); renderTable(); renderWd();
  ensureHist(); refreshHist(); renderPea(); renderHistPea(); renderAdvice(); renderXAll(); renderExtra3(); renderTAll(); renderExtra7(); if (typeof renderExtra9 === 'function') renderExtra9(); if (typeof renderCar === 'function') renderCar();
  drawLine(std, bul, cur); drawBars(cur); drawDonuts(cur);
  $('#subtitle').textContent = `Horizon ${S.horizon} an${S.horizon > 1 ? 's' : ''} · ${S.mode === 'std' ? 'scénario standard' : S.mode === 'bulle' ? 'éclatement bulle IA' : 'standard et bulle IA'}`;
}

document.addEventListener('input', (e) => { if (e.target.id === 'wdAcc' || e.target.id === 'wdAmt') renderWd(); });
function start(data) {
  $('#catalog').innerHTML = CATALOG.map(c => `<option value="${esc(c.n)}">${esc(c.type)} · ${esc(c.grp)}</option>`).join(''); load(data || {}); renderAll(); update(); }
window.claude && window.claude.hot && window.claude.hot.ready ? window.claude.hot.ready(start) : start((window.claude && window.claude.hot && window.claude.hot.data) || {});

['peaView', 'advice', 'xInc', 'xPrj', 'xImm', 'xCas', 'goalsCard', 't-cal', 't-alert', 't-life', 't-infl', 't-ret', 't-cmp', 't-stress', 't-succ', 't-save'].forEach(id => { const el = $('#' + id); if (el) el.addEventListener('toggle', () => { if (std) update(); }); });
document.addEventListener('keydown', (e) => { const r = e.target.closest && e.target.closest('tr[data-act]'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); r.click(); } });
