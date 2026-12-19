/* Thèmes visuels et bulle de navigation du thème Apple */
const SKINS = [['classique', 'Classique'], ['futur', 'Futuriste'], ['impots', 'Impôts (rétro)'], ['brun', 'Brun'], ['apple', 'Apple']];
function applySkin() {
  const k = SKINS.some(s => s[0] === S.skin) ? S.skin : 'classique', r = document.documentElement;
  if (k === 'classique') r.removeAttribute('data-skin'); else r.setAttribute('data-skin', k);
  const sel = $('#skinSel'); if (sel && sel.value !== k) sel.value = k;
  const nb = $('#navBubble'); if (nb && k !== 'apple') nb.classList.remove('open');
}
function buildSkinUi() {
  const sel = $('#skinSel'); if (sel && !sel.options.length) sel.innerHTML = SKINS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  if ($('#navBubble')) return;
  const nb = document.createElement('nav'); nb.id = 'navBubble'; nb.setAttribute('aria-label', 'Navigation rapide');
  nb.innerHTML = '<div class="nb-items"><button data-nb="#accounts">Comptes</button><button data-nb="#kpis">Résultats</button><button data-nb="#monthly">Mois par mois</button><button data-nb="#goalsCard">Objectifs</button><button data-nb="#tools">Outils</button><button data-nb="help">Explications</button><button data-nb="top">Haut</button></div><button class="nb-toggle" data-nb="toggle" aria-label="Ouvrir la navigation" aria-expanded="false">+</button>';
  document.body.appendChild(nb);
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-nb]'); if (!b) return; const nb = $('#navBubble'), v = b.dataset.nb;
  if (v === 'toggle') { const o = nb.classList.toggle('open'); b.setAttribute('aria-expanded', String(o)); return; }
  nb.classList.remove('open'); $('.nb-toggle', nb).setAttribute('aria-expanded', 'false');
  if (v === 'help') { showView('help'); return; }
  showView('app');
  if (v === 'top') { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  const t = document.querySelector(v); if (t) { const d = t.closest('details'); if (d) d.open = true; if (t.scrollIntoView) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
});
buildSkinUi();
