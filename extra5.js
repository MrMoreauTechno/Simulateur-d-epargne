/* Infobulles au survol (disparaissent au moindre mouvement) et onglet Explications */
const TIP_PATH = [
  [/^income\.base$/, 'Votre revenu net mensuel de base, hors primes. Il sert à calculer le surplus mensuel à répartir.'],
  [/^income\.primes/, 'Primes variables (HSE, HSA…). Elles s’ajoutent au revenu de base seulement si la case est cochée.'],
  [/^charges\.\d+\.(name|amount|freq)$/, 'Charge récurrente. Une charge annuelle est divisée par 12 pour être lissée au mois.'],
  [/^unf\./, 'Provision pour imprévus (réparation, santé, impôt…). Elle est ajoutée aux charges lissées et réduit le surplus à répartir.'],
  [/^horizon$/, 'Durée de la simulation, de 1 à 20 ans. Plus elle est longue, plus les résultats sont incertains.'],
  [/^selYear$/, 'Année affichée dans les indicateurs, le détail mensuel et plusieurs outils.'],
  [/^accounts\.\d+\.balance$/, 'Solde actuel du compte. Pour un PEA ou un CTO, il peut être égal à la somme de vos lignes.'],
  [/^accounts\.\d+\.monthly$/, 'Versement programmé chaque mois sur ce compte. Le surplus restant est réparti automatiquement.'],
  [/^accounts\.\d+\.cap$/, 'Plafond de dépôt. Au-delà, les versements sont redirigés vers les autres comptes.'],
  [/^accounts\.\d+\.detail\.\d+\.(amount)$/, 'Valeur actuelle de la ligne en euros. Elle se recalcule si vous saisissez quantité et cours.'],
  [/^accounts\.\d+\.detail\.\d+\.qty$/, 'Nombre de titres détenus sur cette ligne.'],
  [/^accounts\.\d+\.detail\.\d+\.pru$/, 'Prix de revient unitaire : le prix moyen payé par titre. Il sert à calculer votre gain ou perte et l’impôt.'],
  [/^accounts\.\d+\.detail\.\d+\.price$/, 'Cours actuel du titre. Avec la quantité, il donne la valeur de la ligne.'],
  [/^accounts\.\d+\.detail\.\d+\.gain$/, 'Gain ou perte actuel en euros. Saisi, il recalcule votre PRU.'],
  [/^accounts\.\d+\.detail\.\d+\.rate$/, 'Croissance annuelle propre à cette ligne. Vide : le taux du compte ou le modèle de croissance s’applique. Plafonnée.'],
  [/^accounts\.\d+\.detail\.\d+\.liquid$/, 'Ligne de liquidités : elle ne subit pas le choc du scénario bulle IA et ne croît pas.'],
  [/\.detail\.\d+\.fn$/, 'Attribution gratuite : 1 action offerte pour ce nombre d’actions détenues (par exemple 10).'],
  [/\.detail\.\d+\.fl$/, 'Date de la dernière attribution gratuite. Les suivantes sont calculées selon le rythme indiqué.'],
  [/\.detail\.\d+\.fe$/, 'Nombre d’années entre deux attributions gratuites (2 chez Air Liquide en général).'],
  [/\.detail\.\d+\.fy$/, 'Le bonus de 10 % exige des titres inscrits au nominatif depuis deux années civiles pleines. Chez un courtier en ligne, ils sont le plus souvent au porteur.'],
  [/\.model\.mode$/, 'Origine du taux de croissance : manuel, historique de sources, données financières de l’entreprise, ou croisement des deux.'],
  [/\.model\.agg$/, 'Comment combiner plusieurs sources : moyenne, médiane, la plus prudente, la plus favorable ou une seule.'],
  [/\.model\.per$/, 'Période de rendement utilisée : 5, 10, 20 ans ou un mélange.'],
  [/\.model\.(tol)$/, 'Écart maximal accepté entre le taux historique et celui des données financières pour les croiser.'],
  [/\.model\.wf$/, 'Poids des données financières dans la moyenne quand les deux sources sont cohérentes.'],
  [/\.model\.force$/, 'Force le croisement même quand les deux taux sont très différents. À éviter sans raison.'],
  [/\.model\.(unit|cur)$/, 'Unité et devise des montants saisis. Elles n’influencent pas le calcul, qui utilise des variations en %.'],
  [/\.model\.fin\.\d+\./, 'Chiffres annuels de l’entreprise (revenus, EBITDA, résultat net), comme sur Trade Republic ou Fortuneo. Une perte se saisit en négatif.'],
  [/\.model\.fund\./, 'Hypothèses sur l’entreprise : dividende, évolution de la valorisation, croissance attendue, marge des scénarios.'],
  [/^gear$/, 'Change l’apparence de la page : classique, futuriste, rétro administratif, brun ou Apple. Aucun calcul ne change.'],
  [/^lineScen$/, 'Scénario appliqué aux taux de vos lignes : prudent ou central. Le favorable est masqué par défaut car trop optimiste.'],
  [/^rateCap$/, 'Plafond de croissance annuelle d’une ligne. Évite des résultats irréalistes à long terme.'],
  [/^showFav$/, 'Affiche le scénario favorable. À manier avec prudence : les montants peuvent devenir déraisonnables.'],
  [/^tax\.peaOpen$/, 'Date d’ouverture du PEA. Après 5 ans, les retraits ne clôturent plus le plan et l’impôt baisse.'],
  [/^tax\.mode$/, 'Imposition des gains du CTO : flat tax de 30 %, barème progressif, ou choix automatique selon votre taux.'],
  [/^tax\.(tmi|on)$/, 'Taux marginal d’imposition et activation du calcul d’impôt.'],
  [/^profile\./, 'Votre situation professionnelle et familiale sert à estimer votre impôt sur le revenu et donc le choix flat tax ou barème.'],
  [/^bubble\./, 'Paramètres du scénario bulle IA : année du choc, baisse des supports tech et du PEA, durée et part de la remontée.'],
  [/^rates\./, 'Taux de rendement annuel supposé de cette classe d’actifs, d’après une période passée ou une valeur personnalisée. Le passé ne prédit pas l’avenir.'],
  [/^split\./, 'Part du surplus envoyée vers ce compte une fois le Livret A au plafond.'],
  [/^auto\.on$/, 'Répartit automatiquement le surplus : trésorerie jusqu’au seuil, Livret A jusqu’au plafond, puis la clé choisie.'],
  [/^cashSeuil$/, 'Montant minimum conservé sur le compte courant avant d’investir le surplus.'],
  [/^lj\./, 'Clôture automatique du Livret Jeune à la date choisie, avec transfert du solde.'],
  [/^adv\./, 'Montant mensuel à répartir et profil de gestion de la proposition indépendante.'],
  [/^x\.inc\./, 'Affiche les gains annuels nets d’impôts estimés plutôt que bruts.'],
  [/^x\.prj\./, 'Paramètres de votre projet d’achat : prix, frais, apport, crédit, date, et comment l’apport est prélevé sur l’épargne.'],
  [/^x\.imm\./, 'Paramètres de l’investissement locatif : achat, frais, crédit, loyers, charges et fiscalité des loyers.'],
  [/^x\.cas\./, 'Paramètres CASDEN : points acquis, offres de bienvenue et barème supposé de baisse de taux.'],
  [/^goals\./, 'Objectif d’épargne : nom, type, échéance, priorité et compte concerné.'],
  [/^t\.cal\./, 'Dépense annuelle à anticiper : nom, montant et mois de paiement.'],
  [/^t\.life\./, 'Scénario de vie : part de revenu perdue, dépense en plus, coût ponctuel et durée.'],
  [/^t\.infl\./, 'Inflation annuelle supposée pour exprimer le patrimoine en euros d’aujourd’hui.'],
  [/^t\.ret\./, 'Âge, salaire, pension estimée et taux de retrait pour estimer un revenu à la retraite.'],
  [/^t\.cmp\./, 'Capital, versement, durée et frais pour comparer plusieurs supports de placement.'],
  [/^t\.stress\./, 'Baisse personnalisée des actions pour le test de résistance.'],
  [/^t\.succ\./, 'Nombre d’héritiers et date de référence du patrimoine pour l’estimation des droits.']
];
const TIP_ACT = {
  addAcc: 'Ajoute un compte ou un support (LDDS, PER, CASDEN, crypto…).', reset: 'Remet tous les paramètres à leurs valeurs de départ. Un second clic confirme.',
  theme: 'Bascule entre mode clair et mode sombre.', csv: 'Copie le tableau année par année pour un tableur.', mode: 'Choisit le scénario affiché : standard, bulle IA, ou les deux.',
  view: 'Courbes par année ou par mois.', openPea: 'Ouvre le visuel du PEA : valeur, avantage fiscal et lignes.', openAdvice: 'Ouvre la proposition de gestion, indépendante de vos comptes.',
  addDet: 'Ajoute une ligne (action ou fonds) dans ce compte.', addCharge: 'Ajoute une charge récurrente à votre budget.', autoAlloc: 'Active la répartition automatique du surplus.',
  addGoal: 'Ajoute un objectif d’épargne.', addCal: 'Ajoute une dépense annuelle au calendrier.', backup: 'Télécharge toutes vos données dans un fichier à conserver.',
  printPage: 'Imprime la page ou l’enregistre en PDF.', yrPrev: 'Année précédente.', yrNext: 'Année suivante.', goalTab: 'Change d’onglet entre objectifs et priorités.', app: 'Passe du simulateur aux explications.'
};
const TIP_TEXT = [
  ['comptes et soldes', 'Vos comptes, soldes et versements mensuels. Tout est modifiable.'], ['revenus, charges', 'Revenus, charges lissées, provision pour imprévus et répartition automatique du surplus.'],
  ['taux et historique', 'Rendement annuel supposé de chaque classe d’actifs : période passée ou valeur personnalisée.'], ['scénario bulle ia', 'Simule un krach des valeurs technologiques puis une remontée progressive.'],
  ['fiscalité', 'Estime l’impôt sur les gains selon le type de compte et votre profil.'], ['visuel pea', 'Valeur du PEA, avantage fiscal et détail des lignes.'], ['proposition de gestion', 'Répartition mensuelle proposée selon sept profils, indépendante de vos comptes.'],
  ['objectifs et priorités', 'Objectifs d’épargne avec effort nécessaire, et priorités mensuelles, trimestrielles et annuelles avec avis.'], ['revenus d', 'Gains annuels qui pourraient servir de revenu mensuel.'], ['simulation d', 'Impact d’un achat financé par un prêt et un apport pris sur l’épargne.'],
  ['immobilier locatif', 'Achat locatif complet : frais, crédit, loyers, charges, impôt et enrichissement.'], ['casden', 'Points CASDEN, argent déposé et baisse de taux d’un futur prêt.'],
  ['calendrier des grosses', 'Dépenses annuelles lissées au mois pour éviter les mauvaises surprises.'], ['alertes et rappels', 'Prochaines dates importantes détectées dans vos données.'], ['scénarios de vie', 'Combien de temps votre épargne tient en cas de coup dur.'],
  ['pouvoir d', 'Valeur du patrimoine en euros d’aujourd’hui, inflation déduite.'], ['retraite', 'Revenu mensuel supplémentaire que votre patrimoine pourrait verser à la retraite.'], ['comparateur', 'Même projet comparé sur plusieurs supports, impôts et frais compris.'],
  ['test de résistance', 'Perte estimée en cas de forte baisse des marchés.'], ['transmission', 'Droits de succession estimés, à titre indicatif.'], ['sauvegarde', 'Export, import et impression de vos données.'],
  ['patrimoine brut', 'Valeur totale de vos comptes avant impôts.'], ['impôts estimés', 'Impôt qui serait dû si tout était retiré à la date consultée.'], ['patrimoine net d', 'Patrimoine brut moins les impôts estimés.'],
  ['capital versé', 'Somme de vos versements et de vos soldes de départ, sans les gains.'], ['intérêts et plus-values', 'Gains cumulés, avant impôts.'], ['évolution du patrimoine', 'Une courbe par compte. La ligne pointillée marque le plafond du Livret A.'],
  ['répartition du patrimoine', 'Répartition par enveloppe et par niveau de risque à l’année consultée.'], ['tableau année par année', 'Les chiffres clés pour chaque année de la simulation.'], ['simuler un retrait', 'Estime l’impôt sur un retrait partiel d’un compte.'],
  ['évolution mois par mois', 'Détail mensuel de l’année consultée : versements, gains et valeur de chaque compte.'], ['standard', 'Scénario sans krach : les taux choisis s’appliquent sans interruption.'], ['bulle ia', 'Scénario avec un choc sur la tech suivi d’une remontée.'], ['comparer', 'Affiche les deux scénarios sur le même graphique.'],
  ['brut', 'Valeur avant impôts.'], ['gains', 'Intérêts et plus-values de la période.'], ['versé', 'Nouveaux versements de la période.'], ['net', 'Valeur après impôts estimés.']
];
let tipTimer = null, tipEl = null, lx = 0, ly = 0;
function tipFor(el) {
  if (!el || !el.closest) return '';
  const d = el.closest('[data-tip]'); if (d) return d.dataset.tip;
  const lab = el.closest('label, .fld, .chk'); if (lab) { const i = lab.querySelector('[data-path]'); if (i) { const p = i.dataset.path; const m = TIP_PATH.find(([re]) => re.test(p)); if (m) return m[1]; } }
  const inp = el.closest('[data-path]'); if (inp) { const m = TIP_PATH.find(([re]) => re.test(inp.dataset.path)); if (m) return m[1]; }
  const b = el.closest('[data-act]'); if (b && TIP_ACT[b.dataset.act]) return TIP_ACT[b.dataset.act];
  const h = el.closest('summary, h2, .kpi small, .kpi, th, .sub, .seg button');
  if (h) { const k = (h.classList.contains('kpi') ? (h.querySelector('small') || h) : h).textContent.toLowerCase().replace(/\s+/g, ' ').trim().replace(/^[^a-zà-ÿ0-9]+/i, ''); const m = TIP_TEXT.find(([key]) => k.startsWith(key)); if (m) return m[1]; }
  return '';
}
function hideTip() { clearTimeout(tipTimer); if (tipEl) tipEl.hidden = true; }
function showTip(txt) {
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'hoverTip'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl); }
  tipEl.textContent = txt; tipEl.hidden = false;
  const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  tipEl.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, lx + 14)) + 'px'; tipEl.style.top = Math.max(8, Math.min(window.innerHeight - h - 8, ly + 18)) + 'px';
}
if (window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.addEventListener('mousemove', (e) => {
    hideTip(); lx = e.clientX; ly = e.clientY;
    const t = tipFor(e.target); if (t) tipTimer = setTimeout(() => showTip(t), 450);
  });
  ['mousedown', 'keydown', 'wheel', 'scroll'].forEach(ev => document.addEventListener(ev, hideTip, true));
  document.addEventListener('mouseleave', hideTip);
}

/* ---------- Onglet Explications ---------- */
const HELP = [
  ['voiture', 'Voiture : comptant, crédit, LOA et prime CEE', ['La carte Voiture compare l’achat comptant, le crédit et la LOA ou LLD pour un même véhicule : mensualité, total versé, coût du financement, épargne qui ne travaille plus, revente et coût net par mois. Quatre exemples d’offres se chargent d’un clic. Pour un véhicule électrique neuf, la prime CEE se calcule selon le revenu fiscal de référence et le nombre de personnes du foyer, avec une surprime possible si la batterie est fabriquée en Europe : ce sont des plafonds indicatifs, à faire valider avant la signature.']],
  ['facile', 'Mode facile', ['La roue crantée ⚙ propose un Mode facile : le texte est plus grand, les cases plus larges, les parties techniques (taux, scénario bulle, tableaux, éditeurs de données financières) sont masquées et un résumé en clair apparaît en haut. Décochez-le pour tout retrouver : rien n’est supprimé ni recalculé.']],
  ['logement', 'Charges datées, loyer et achat', ['Chaque charge peut avoir un début et une fin (mois), ou être une dépense unique prélevée sur l’épargne. La carte Déménager ou acheter crée pour vous les charges : loyer ou crédit immobilier, taxe foncière, assurances, entretien, apport, et arrête vos charges de logement actuelles à la date choisie. Le tableau « Votre budget dans le temps » montre l’effet.']],
  ['obl', 'Obligations : type, taux, échéance', ['Dans le compte Obligataire (ou une ligne ajoutée avec « Obligation »), choisissez le type (taux fixe, État ou entreprise), le taux annuel et la date de fin. À l’échéance, les gains sont imposés et le capital est reversé sur le compte choisi (Livret A, trésorerie ou PEA). Avec un taux à 0, le taux de référence des hypothèses est utilisé. Une obligation d’entreprise rapporte plus mais peut faire défaut : ne pas concentrer sur un émetteur.']],
  ['cmpstrat', 'Comparatif de façons d’épargner', ['Choisissez plusieurs répartitions (la vôtre, ou des profils de Ultra sécurisé à Risqué, ou la vôtre sur mesure) et comparez-les avec le même capital et les mêmes versements : net final après impôts, gain, fourchette plausible, perte si les actions chutent de 40 % et durée conseillée. La fourchette repose sur des volatilités supposées : c’est un ordre de grandeur.']],
  ['plans', 'Plans court, moyen et long terme', ['Cette carte sépare votre argent en trois horizons : moins de 2 ans (matelas, provisions, projets proches), 2 à 8 ans (projets datés de la carte Objectifs) et 8 ans et plus. Elle propose un versement mensuel par horizon dans l’ordre sécurité, projets, long terme, une feuille de route, et des points de cohérence (PEA avant 5 ans, part d’actions, concentration, échéances d’obligations).']],
  ['typesdep', 'Types de dépenses', ['Chaque charge a un type (logement, manger, transport, loisirs, sorties, divertissement…). Le détail par type s’affiche sous la liste. Les types essentiels servent à calculer le matelas de sécurité ; loisirs et divertissement sont des choix que l’on peut réduire en cas de coup dur.']],
  ['themes', 'Thèmes visuels', ['La roue crantée ⚙ en haut de page ouvre le panneau Apparence, qui change l’apparence : Classique (par défaut), Futuriste (néon sombre), Impôts (style administratif d’autrefois), Brun (tons chauds et serif) et Apple (verre dépoli, coins arrondis et bulle de navigation en bas de l’écran). Le choix est mémorisé et ne change aucun calcul.']],
  ['debut', 'Pour commencer', ['Cette page simule l’évolution de votre épargne sur 1 à 20 ans. À gauche, vous réglez vos comptes, votre budget, les taux et la fiscalité. À droite, vous lisez les résultats : indicateurs, courbes, tableau, puis des outils indépendants.', 'Tout est modifiable et se met à jour immédiatement. Passez la souris sur un titre, un champ ou un bouton pour lire une courte explication. Ce sont des estimations, pas des promesses.']],
  ['comptes', 'Comptes et soldes', ['Chaque compte a un solde et un versement mensuel. Le Livret A a un plafond : au-delà, les versements sont redirigés. Le Livret Jeune peut se clôturer automatiquement à une date, avec transfert vers le Livret A ou le PEA.', 'Le bouton « + Ajouter un compte » ajoute un LDDS, un PER, un compte CASDEN, une crypto ou un support libre. Pour un PEA ou un CTO, le solde peut être la somme de vos lignes.']],
  ['budget', 'Budget, charges et imprévus', ['Vos revenus moins vos charges lissées et vos versements programmés donnent le surplus mensuel. La répartition automatique l’envoie d’abord vers la trésorerie jusqu’au seuil, puis vers le Livret A jusqu’au plafond, puis selon la clé choisie entre PEA, CTO et assurance-vie.', 'La provision pour imprévus est une réserve annuelle (1 000 € par défaut) ajoutée à vos charges. Elle est désactivée au départ : activez-la si vous voulez un budget plus prudent.']],
  ['taux', 'Taux et historique', ['Chaque classe d’actifs (livrets, fonds en euros, actions monde, tech, obligations) a un taux annuel supposé, pris sur les 5, 10 ou 20 dernières années, ou saisi à la main. Les performances passées ne préjugent pas des résultats futurs.', 'Plus l’horizon est long, plus un petit écart de taux change le résultat. C’est pourquoi le simulateur plafonne la croissance d’une ligne (15 % par an par défaut) et masque le scénario favorable.']],
  ['scenarios', 'Standard, Bulle IA, Comparer', ['Standard : les taux choisis s’appliquent sans interruption. Bulle IA : à l’année choisie, les supports tech et le PEA subissent une chute, puis remontent progressivement. Comparer : les deux scénarios sont tracés ensemble, avec l’écart en euros.']],
  ['fiscalite', 'Fiscalité', ['Livrets : aucun impôt. CTO : flat tax de 30 % ou barème progressif, choisi automatiquement selon votre taux marginal. PEA : 30 % avant 5 ans, puis 17,2 % de prélèvements sociaux. Assurance-vie : 30 % avant 8 ans, puis abattement annuel sur les gains.', 'Le profil (salarié, cadre, fonctionnaire, chômage…) sert à estimer votre impôt sur le revenu. Ce sont des estimations simplifiées, à vérifier avec votre avis d’imposition.']],
  ['pea', 'PEA et lignes', ['Dans le PEA ou le CTO, chaque ligne a une valeur, une quantité, un PRU (prix moyen payé), un cours actuel et un gain ou une perte. Saisir deux de ces valeurs recalcule la troisième. Une ligne peut être marquée « liquidités » : elle ne subit pas la bulle.', 'La date d’ouverture du PEA donne la date d’avantage fiscal (5 ans). Le visuel PEA montre la valeur, les lignes et la répartition.']],
  ['modele', 'Modèle de croissance d’une ligne', ['Vous pouvez saisir un taux manuel, ou laisser le modèle le calculer : à partir d’un historique de plusieurs sources (moyenne, médiane, plus prudente…), à partir des chiffres de l’entreprise (revenus, EBITDA, résultat net), ou en croisant les deux. Si les deux estimations sont proches, elles sont moyennées ; sinon seul l’historique est retenu, sauf si vous forcez.', 'Les données financières se saisissent en millions ou en milliards, dans la devise de votre choix : seules les variations en % comptent.']],
  ['gratuites', 'Actions gratuites', ['Certaines entreprises, comme Air Liquide, offrent 1 action pour 10 détenues, tous les deux ans. La valeur de la ligne ne change pas (le cours baisse d’autant), mais le nombre d’actions augmente et le PRU diminue. La majoration de 10 % réclame des titres au nominatif depuis deux années civiles pleines.']],
  ['suivi', 'Suivi de vos relevés', ['À chaque visite, vos valeurs réelles sont comparées à ce que la simulation avait prévu. Vous pouvez recaler la base ou la réinitialiser pour rester proche de la réalité.']],
  ['gestion', 'Proposition de gestion', ['Sept profils (de ultra sécurisé à risqué) proposent une répartition d’un montant mensuel, avec explication, fourchette de résultat et simulation de baisse. Cette section est indépendante : elle ne modifie pas vos comptes.']],
  ['mensuel', 'Détail mensuel', ['Pour l’année consultée, un tableau et un graphique montrent mois par mois les versements, les gains et la valeur de chaque compte. Les gains mensuels sont lissés : les marchés réels varient beaucoup plus d’un mois à l’autre.']],
  ['objectifs', 'Objectifs et priorités', ['Un objectif a un montant (ou un nombre de mois de charges), une échéance, un compte concerné et une priorité. Le simulateur calcule la projection et l’effort supplémentaire par mois, trimestre et année. L’onglet Priorités liste ce qu’il vaut mieux regarder chaque mois, trimestre et année, avec une explication et un avis.']],
  ['interets', 'Revenus d’intérêts', ['Montre les gains annuels de chaque compte comme s’ils étaient un revenu mensuel, bruts ou nets d’impôts estimés, et la part de vos charges qu’ils couvriraient.']],
  ['achats', 'Achat, immobilier locatif, CASDEN', ['Simulation d’achat : prix, frais, apport pris sur l’épargne, crédit et effet sur votre patrimoine. Immobilier locatif : frais d’acquisition, crédit, loyers, charges, impôt, cash-flow et enrichissement. CASDEN : argent déposé, points cumulés (minimum 30 € par mois) et baisse de taux estimée, selon un barème que vous pouvez corriger.']],
  ['outils', 'Outils complémentaires', ['Calendrier des dépenses : lisse les dépenses annuelles. Alertes : prochaines dates clés. Scénarios de vie : combien de temps l’épargne tient. Pouvoir d’achat : patrimoine corrigé de l’inflation. Retraite : rente possible. Comparateur : plusieurs supports pour un même projet. Test de résistance : effet d’une forte baisse. Succession : droits estimés. Sauvegarde : exporter et restaurer vos données.']],
  ['securite', 'Données et sécurité', ['Vos données restent dans votre navigateur. Cette page n’envoie rien sur Internet. Les champs sont nettoyés : le texte saisi ne peut pas s’exécuter comme du code. Utilisez la sauvegarde pour passer d’un appareil à l’autre : effacer les données du navigateur efface aussi la simulation.']],
  ['limites', 'Limites', ['Les taux sont des moyennes passées, la fiscalité est simplifiée, l’inflation, les frais et les événements de vie sont des hypothèses. Cet outil ne remplace pas un conseil personnalisé : pour une décision importante, voyez un conseiller agréé, un notaire ou votre banque.']]
];
function buildHelp() {
  const v = $('#helpView'); if (!v || v.children.length) return;
  v.innerHTML = `<main class="main" style="grid-column:1/-1;max-width:820px;margin:0 auto"><section class="card"><div class="card-h"><h2>Explications</h2></div><div class="card-b">
    <label class="fld"><span>Rechercher</span><input id="helpQ" class="in" type="search" maxlength="40" placeholder="PEA, imprévus, CASDEN…"></label>
    <div class="chips" id="helpToc">${HELP.map(([id, t]) => `<button class="chip" data-act="helpGo" data-id="${id}">${esc(t)}</button>`).join('')}</div>
    <div id="helpBody">${HELP.map(([id, t, ps]) => `<section class="help" id="h-${id}"><h3>${esc(t)}</h3>${ps.map(p => `<p>${esc(p)}</p>`).join('')}</section>`).join('')}</div>
    <p class="muted small">Cet outil est informatif : il ne constitue pas un conseil en investissement.</p></div></section></main>`;
}
function showView(v) {
  buildHelp(); const help = v === 'help';
  $('#appView').hidden = help; $('#helpView').hidden = !help;
  $$('[data-act=app]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
  window.scrollTo(0, 0);
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (b.dataset.act === 'app') showView(b.dataset.v === 'help' ? 'help' : 'app');
  else if (b.dataset.act === 'helpGo') { const el = document.getElementById('h-' + String(b.dataset.id).replace(/[^\w-]/g, '')); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
});
document.addEventListener('input', (e) => {
  if (e.target.id !== 'helpQ') return; const q = e.target.value.toLowerCase().trim();
  $$('#helpBody .help').forEach(s => { s.hidden = q !== '' && !s.textContent.toLowerCase().includes(q); });
});
buildHelp();
