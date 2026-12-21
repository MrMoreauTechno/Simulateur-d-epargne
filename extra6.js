/* Thèmes visuels et bulle de navigation du thème Apple */
const SKINS = [['classique', 'Classique'], ['futur', 'Futuriste'], ['impots', 'Impôts (rétro)'], ['brun', 'Brun'], ['apple', 'Apple']];
function applySkin() {
  const k = SKINS.some(s => s[0] === S.skin) ? S.skin : 'classique', r = document.documentElement;
  if (k === 'classique') r.removeAttribute('data-skin'); else r.setAttribute('data-skin', k);
  const ec = $('#easyChk'); if (ec) ec.checked = S.easy === true;
  $$('#setPanel [data-skin-pick]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.skinPick === k)));
  const nb = $('#navBubble'); if (nb && k !== 'apple') nb.classList.remove('open');
}
function buildSkinUi() {
  if (!$('#setPanel')) {
    const SW = { classique: ['#EDF1F4', '#FFFFFF', '#1E6FD1'], futur: ['#05070F', '#0E1730', '#00E5FF'], impots: ['#E9EDF3', '#FFFFFF', '#1F4F96'], brun: ['#E9DECB', '#FBF5EA', '#8A5A2B'], apple: ['#F2F2F7', '#FFFFFF', '#0A84FF'] };
    const p = document.createElement('div'); p.id = 'setPanel'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Apparence');
    p.innerHTML = '<h3>Apparence</h3><div class="sk">' + SKINS.map(([v, l]) => `<button type="button" data-skin-pick="${v}" aria-pressed="false"><span class="sw">${SW[v].map(c => `<i style="background:${c}"></i>`).join('')}</span>${l}</button>`).join('') + '</div><label class="chk" style="margin-top:10px"><span class="sw"><input type="checkbox" data-path="easy" id="easyChk"><b></b></span><span><b>Mode facile</b><br><span class="muted small">Texte plus grand, moins de détails, résumé en clair en haut de page.</span></span></label><div class="row"><span>Mode clair / sombre</span><button class="btn" data-act="theme" type="button">◐ Basculer</button></div>';
    document.body.appendChild(p);
  }
  if ($('#navBubble')) return;
  const nb = document.createElement('nav'); nb.id = 'navBubble'; nb.setAttribute('aria-label', 'Navigation rapide');
  nb.innerHTML = '<div class="nb-items"><button data-nb="#accounts">Comptes</button><button data-nb="#kpis">Résultats</button><button data-nb="#monthly">Mois par mois</button><button data-nb="#goalsCard">Objectifs</button><button data-nb="#tools">Outils</button><button data-nb="help">Explications</button><button data-nb="top">Haut</button></div><button class="nb-toggle" data-nb="toggle" aria-label="Ouvrir la navigation" aria-expanded="false">+</button>';
  document.body.appendChild(nb);
}
function closeGear() { const p = $('#setPanel'), g = $('#gearBtn'); if (p) p.classList.remove('open'); if (g) g.setAttribute('aria-expanded', 'false'); }
document.addEventListener('click', (e) => {
  const g = e.target.closest('#gearBtn');
  if (g) { const o = $('#setPanel').classList.toggle('open'); g.setAttribute('aria-expanded', String(o)); return; }
  const sk = e.target.closest('[data-skin-pick]');
  if (sk) { S.skin = sk.dataset.skinPick; save(); update(); return; }
  if (!e.target.closest('#setPanel')) closeGear();
  const b = e.target.closest('[data-nb]'); if (!b) return; const nb = $('#navBubble'), v = b.dataset.nb;
  if (v === 'toggle') { const o = nb.classList.toggle('open'); b.setAttribute('aria-expanded', String(o)); return; }
  nb.classList.remove('open'); $('.nb-toggle', nb).setAttribute('aria-expanded', 'false');
  if (v === 'help') { showView('help'); return; }
  showView('app');
  if (v === 'top') { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  const t = document.querySelector(v); if (t) { const d = t.closest('details'); if (d) d.open = true; if (t.scrollIntoView) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeGear(); });
buildSkinUi();
