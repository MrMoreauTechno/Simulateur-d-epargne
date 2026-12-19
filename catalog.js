/* Catalogue de départ : noms uniquement, sans chiffre inventé. Les rendements sont à saisir par source.
   Composition indicative du CAC 40 : à vérifier (elle change). Seules les lignes avec "seed" contiennent des chiffres sourcés. */
const CATALOG_DATE = '19/12/2026';
const CATALOG = [
  ...['LVMH', 'L’Oréal', 'Hermès', 'Schneider Electric', 'Air Liquide', 'Airbus', 'Sanofi', 'TotalEnergies', 'BNP Paribas', 'Crédit Agricole', 'Société Générale', 'AXA', 'Vinci',
    'Saint-Gobain', 'Kering', 'Capgemini', 'STMicroelectronics', 'Pernod Ricard', 'Bouygues', 'Engie', 'Orange', 'Veolia', 'Thales', 'Safran', 'Dassault Systèmes', 'EssilorLuxottica',
    'Danone', 'Michelin', 'Publicis', 'Renault', 'Stellantis', 'Teleperformance', 'Legrand', 'Carrefour', 'Edenred', 'Eurofins', 'Unibail-Rodamco-Westfield', 'Bureau Veritas', 'Alstom', 'ArcelorMittal'].map(n => ({ n, type: 'Action', grp: 'CAC 40 (indicatif)' })),
  { n: 'ASML', type: 'Action', grp: 'Europe', seed: [
    { n: 'ChartRow, ADR en dollars, au 17/12/2026', y5: 14.3, y10: 30.6, y20: 22.3 },
    { n: 'MyPlanIQ, au 05/06/2026', y5: 20.32, y10: 33.51, y20: null }] },
  { n: 'ASM International', type: 'Action', grp: 'Europe' }, { n: 'SAP', type: 'Action', grp: 'Europe' }, { n: 'Siemens', type: 'Action', grp: 'Europe' }, { n: 'Allianz', type: 'Action', grp: 'Europe' },
  { n: 'Nvidia', type: 'Action', grp: 'États-Unis' }, { n: 'Microsoft', type: 'Action', grp: 'États-Unis' }, { n: 'Apple', type: 'Action', grp: 'États-Unis' }, { n: 'Alphabet', type: 'Action', grp: 'États-Unis' },
  { n: 'Amazon', type: 'Action', grp: 'États-Unis' }, { n: 'Meta', type: 'Action', grp: 'États-Unis' }, { n: 'Tesla', type: 'Action', grp: 'États-Unis' },
  ...['ETF MSCI World (éligible PEA)', 'ETF S&P 500 (éligible PEA)', 'ETF Nasdaq-100 (éligible PEA)', 'ETF CAC 40', 'ETF MSCI Emerging Markets (éligible PEA)', 'ETF Europe large caps', 'ETF obligataire euro', 'ETF monétaire euro'].map(n => ({ n, type: 'ETF', grp: 'ETF génériques' }))
];
