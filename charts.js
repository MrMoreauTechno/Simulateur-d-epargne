/* Graphiques Chart.js */
const charts = {};
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const CAT = ['#2F80ED', '#27AE60', '#F2994A', '#9B51E0', '#D6477F', '#14B8A6', '#E2B93B', '#56CCF2', '#6D7B8D', '#C2410C', '#4F46E5', '#84CC16'];
const RISK_COL = { secure: '#2F80ED', balanced: '#27AE60', dynamic: '#F2994A', tech: '#9B51E0' };

function mk(id, cfg) {
  if (typeof Chart === 'undefined') {
    const c = document.getElementById(id), p = c.parentElement;
    if (!p.querySelector('.nochart')) p.insertAdjacentHTML('beforeend', '<p class="nochart muted" style="text-align:center">Le graphique n\'a pas pu se charger (bibliothèque Chart.js inaccessible).</p>');
    return;
  }
  if (charts[id]) { charts[id].data = cfg.data; charts[id].options = cfg.options; charts[id].update(); }
  else charts[id] = new Chart(document.getElementById(id), cfg);
}
function baseOpts(extra = {}) {
  const tx = css('--muted'), gr = css('--line');
  return Object.assign({
    responsive: true, maintainAspectRatio: false, animation: { duration: 350 },
    font: { family: 'Plus Jakarta Sans, system-ui, sans-serif' },
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'bottom', labels: { color: tx, usePointStyle: true, boxWidth: 8, font: { size: 11 } } },
      tooltip: { callbacks: { label: (c) => ` ${c.dataset.label || c.label} : ${eur(c.parsed.y ?? c.parsed)}` }, itemSort: (a, b) => b.parsed.y - a.parsed.y }
    },
    scales: {
      x: { ticks: { color: tx, maxTicksLimit: 12 }, grid: { display: false }, border: { color: gr } },
      y: { ticks: { color: tx, callback: (v) => eur(v) }, grid: { color: gr }, border: { display: false } }
    }
  }, extra);
}

function drawLine(std, bul, cur) {
  const N = cur.N, step = S.view === 'monthly' ? 1 : 12, pts = [];
  for (let m = 0; m <= N; m += step) pts.push(m);
  const lab = pts.map(m => S.view === 'monthly' ? monthDate(m).toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }) : String(2026 + m / 12));
  const ds = S.accounts.map((a, i) => ({
    label: a.name.replace(/ \(.*\)/, ''), data: pts.map(m => cur.accs[i].vals[m]), borderColor: a.color, backgroundColor: a.color,
    borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.25
  }));
  const tot = S.netLine ? cur.net : cur.gross, tl = S.netLine ? 'net d’impôts' : 'brut';
  ds.push({ label: `Patrimoine total ${tl}${S.mode === 'compare' ? ' (standard)' : ''}`, data: pts.map(m => cur[S.netLine ? 'net' : 'gross'][m]), borderColor: css('--ink'), backgroundColor: css('--ink'), borderWidth: 3.5, pointRadius: 0, tension: 0.25 });
  const la = S.accounts.find(a => a.kind === 'livretA');
  if (la && la.cap) ds.push({ label: `Plafond Livret A (${eur(la.cap)})`, data: pts.map(() => la.cap), borderColor: css('--warn'), borderDash: [3, 5], borderWidth: 1.6, pointRadius: 0 });
  if (S.mode === 'compare' && bul) {
    S.accounts.forEach((a, i) => { if (shockOf(S, a) > 0) ds.push({ label: `${a.name.replace(/ \(.*\)/, '')} (bulle IA)`, data: pts.map(m => bul.accs[i].vals[m]), borderColor: a.color, borderDash: [6, 4], borderWidth: 1.8, pointRadius: 0, tension: 0.25 }); });
    ds.push({ label: `Patrimoine total ${tl} (bulle IA)`, data: pts.map(m => bul[S.netLine ? 'net' : 'gross'][m]), borderColor: css('--bad'), borderDash: [8, 5], borderWidth: 3, pointRadius: 0, tension: 0.25 });
  }
  mk('cLine', { type: 'line', data: { labels: lab, datasets: ds }, options: baseOpts() });
}

function drawBars(cur) {
  const ys = Array.from({ length: S.horizon }, (_, k) => k + 1), at = (arr, y) => arr[y * 12];
  mk('cBars', {
    type: 'bar', data: {
      labels: ys.map(y => String(2026 + y)),
      datasets: [
        { label: 'Capital versé', data: ys.map(y => at(cur.basis, y)), backgroundColor: '#2F80ED', borderRadius: 3 },
        { label: 'Intérêts et plus-values nettes', data: ys.map(y => at(cur.gross, y) - at(cur.basis, y) - at(cur.tax, y)), backgroundColor: '#27AE60', borderRadius: 3 },
        { label: 'Impôts latents', data: ys.map(y => at(cur.tax, y)), backgroundColor: '#E5736A', borderRadius: 3 }
      ]
    },
    options: baseOpts({ scales: Object.assign(baseOpts().scales, { x: { stacked: true, ticks: { color: css('--muted'), maxTicksLimit: 20 }, grid: { display: false } }, y: Object.assign(baseOpts().scales.y, { stacked: true }) }) })
  });
}

function group(cur, y, keyFn) {
  const out = new Map(), m = y * 12;
  S.accounts.forEach((a, i) => keyFn(a, cur.accs[i].vals[m], i).forEach(([k, v, c]) => {
    if (v <= 0.005) return;
    const o = out.get(k) || { v: 0, c }; o.v += v; out.set(k, o);
  }));
  return out;
}
function drawDonut(id, map) {
  const keys = [...map.keys()], tx = css('--muted');
  mk(id, {
    type: 'doughnut', data: { labels: keys, datasets: [{ data: keys.map(k => map.get(k).v), backgroundColor: keys.map((k, i) => map.get(k).c || CAT[i % CAT.length]), borderColor: css('--surface'), borderWidth: 2 }] },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '62%', animation: { duration: 350 },
      font: { family: 'Plus Jakarta Sans, system-ui, sans-serif' },
      plugins: {
        legend: { position: 'bottom', labels: { color: tx, usePointStyle: true, boxWidth: 8, font: { size: 11 } } },
        tooltip: { callbacks: { label: (c) => { const t = c.dataset.data.reduce((s, v) => s + v, 0); return ` ${c.label} : ${eur(c.parsed)} (${pc(100 * c.parsed / t)})`; } } }
      }
    }
  });
}
function drawDonuts(cur) {
  const y = S.selYear;
  drawDonut('cEnv', group(cur, y, (a, v) => [[a.env, v, a.color]]));
  drawDonut('cRisk', group(cur, y, (a, v) => a.kind === 'av'
    ? [[RISKS.secure, v * (1 - a.ucShare / 100), RISK_COL.secure], [RISKS.balanced, v * a.ucShare / 100, RISK_COL.balanced]]
    : [[RISKS[a.risk], v, RISK_COL[a.risk]]]));
  let n = 0;
  drawDonut('cLines', group(cur, y, (a, v, i) => {
    const lv = cur.accs[i].lineVals;
    if (lv && a.kind !== 'av') return cur.accs[i].names.map((nm, k) => [nm, lv[y * 12][k], CAT[n++ % CAT.length]]);
    const lines = (a.detail || []).filter(d => lw(d) > 0), tot = lines.reduce((s, d) => s + lw(d), 0);
    if (!lines.length || !tot) return [[a.name.replace(/ \(.*\)/, ''), v, a.color]];
    const part = a.kind === 'av' ? v * a.ucShare / 100 : v;
    const r = lines.map(d => [d.name, part * lw(d) / tot, CAT[n++ % CAT.length]]);
    if (a.kind === 'av') r.unshift(['Fonds en euros (AV)', v - part, '#D6477F']);
    return r;
  }));
}

const lw = (d) => +(d.amount ?? d.w) || 0;
