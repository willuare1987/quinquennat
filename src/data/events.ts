import type {
  ChallengeId,
  CrisisEventDef,
  ElectionPromise,
  MutatorId,
  ScenarioDef,
  ScenarioId,
  TraitDef,
  VoterBlocId,
} from './types';

export const VOTER_BLOC_META: Record<VoterBlocId, { label: string; short: string; desc: string }> = {
  retirees: { label: 'Retraités', short: 'Retraités', desc: 'Sensibles aux pensions, santé, inflation et stabilité.' },
  workers: { label: 'Actifs & Jeunes', short: 'Actifs', desc: 'Sensibles au pouvoir d’achat, emploi, âge légal et logement.' },
  business: { label: 'Entreprises & PME', short: 'Entreprises', desc: 'Sensibles aux charges, énergie, fiscalité et simplification.' },
  public_sector: { label: 'Fonctionnaires & Serv. Publics', short: 'Fonctionnaires', desc: 'Sensibles au point d’indice, effectifs terrain/admin et hôpital.' },
  rural_drom: { label: 'Ruralité & Outre-Mer', short: 'Territoires', desc: 'Sensibles aux services locaux, vie chère, énergie et agriculture.' },
};

export const MUTATORS: { id: MutatorId; name: string; multiplier: number; description: string }[] = [
  {
    id: 'ironman_shocks',
    name: 'Chocs Externes ×2',
    multiplier: 0.35,
    description: 'Crises mondiales et sectorielles deux fois plus fréquentes et plus sévères.',
  },
  {
    id: 'ungovernable',
    name: 'Assemblée Incontrôlable',
    multiplier: 0.4,
    description: 'Départ plafonné à 145 sièges : majorité absolue quasi impossible, PLF tendu chaque automne.',
  },
  {
    id: 'demographic_wall',
    name: 'Mur Démographique Accéléré',
    multiplier: 0.3,
    description: 'Le poste Retraites dérive de +13 Md€/an sans réforme structurelle.',
  },
  {
    id: 'no_fuse',
    name: 'Sans Filet Politique',
    multiplier: 0.25,
    description: 'Ministre Fusible désactivé et coût en CP majoré de 15 %.',
  },
];

export const CHALLENGES: { id: ChallengeId; title: string; condition: string }[] = [
  { id: 'zero_493', title: 'Démocrate Irréprochable', condition: 'Gagner (Rang A/S) sans jamais utiliser le 49.3.' },
  { id: 'franc_victory', title: 'Le Pari du Franc', condition: 'Quitter l’euro, garder l’inflation < 4,5 % et gagner (Rang A/S).' },
  { id: 'debt_under_100', title: 'Miracle de Bercy', condition: 'Ramener la dette sous 105 % du PIB et le déficit sous 2,5 %.' },
  { id: 'full_employment', title: 'Plein Emploi National', condition: 'Chômage national < 5,5 % et chômage moyen DROM < 15 %.' },
  { id: 'sixth_rep_win', title: 'Refondateur', condition: 'Instaurer la VIe République et finir avec le rang A ou S.' },
  { id: 'extreme_survivor', title: 'Dompteur de Tempête', condition: 'Gagner le scénario Extrême (Choc de la Dette) ou avec ≥ 2 Mutateurs.' },
];

export const SCENARIOS: ScenarioDef[] = [
  {
    id: 'standard_2026',
    name: '2026 — Majorité Relative',
    subtitle: 'Chiffres réels INSEE T3 2026',
    era: 'actuel',
    startYear: 2027,
    difficulty: 'Normal',
    description:
      'Dette à 119,6 % du PIB, déficit à 5,5 %, Assemblée fragmentée (215 sièges sur 577). Négociez, forcez ou réformez pour redresser le pays en 10 ans.',
    initialSeats: 215,
    initialSenateSupport: 42,
    initialCP: 28,
    oatOffset: 0,
    tensionOffset: 0,
    deficitOffsetBn: 0,
    euPressureStart: 48,
  },
  {
    id: 'absolute_majority',
    name: 'Mandat Absolu (Bac à sable)',
    subtitle: 'Majorité confortable à l’Assemblée',
    era: 'actuel',
    startYear: 2027,
    difficulty: 'Facile',
    description:
      '318 sièges à l’Assemblée et un capital politique de départ généreux pour expérimenter librement les modèles Social, Libéral, Tech ou Souverain.',
    initialSeats: 318,
    initialSenateSupport: 64,
    initialCP: 40,
    oatOffset: -0.2,
    tensionOffset: -6,
    deficitOffsetBn: -10,
    euPressureStart: 35,
  },
  {
    id: 'cohabitation',
    name: 'Cohabitation Hostile',
    subtitle: 'Minorité parlementaire (162 sièges)',
    era: 'actuel',
    startYear: 2027,
    difficulty: 'Difficile',
    description:
      'L’opposition contrôle l’hémicycle et le Sénat est hostile. Chaque 49.3 est un jeu de roulette russe : compromis, référendums ou dissolution obligatoire.',
    initialSeats: 162,
    initialSenateSupport: 24,
    initialCP: 26,
    oatOffset: 0.25,
    tensionOffset: 8,
    deficitOffsetBn: 8,
    euPressureStart: 54,
  },
  {
    id: 'debt_shock',
    name: 'Choc de la Dette',
    subtitle: 'Spread OAT en surchauffe',
    era: 'actuel',
    startYear: 2027,
    difficulty: 'Extrême',
    description:
      'Les agences dégradent la note française dès le premier trimestre. Taux à 4,3 %, pression maximale de Bruxelles : le temps joue contre vous.',
    initialSeats: 205,
    initialSenateSupport: 36,
    initialCP: 25,
    oatOffset: 0.95,
    tensionOffset: 6,
    deficitOffsetBn: 25,
    euPressureStart: 70,
  },
  {
    id: 'energy_trade_shock',
    name: 'Choc Énergie & Guerre Commerciale',
    subtitle: 'Tensions géopolitiques majeures',
    era: 'actuel',
    startYear: 2027,
    difficulty: 'Difficile',
    description:
      'Droits de douane américains et flambée du gaz européen dès le début du mandat. La souveraineté industrielle et le pouvoir d’achat sont mis à l’épreuve.',
    initialSeats: 225,
    initialSenateSupport: 46,
    initialCP: 30,
    oatOffset: 0.35,
    tensionOffset: 10,
    deficitOffsetBn: 15,
    euPressureStart: 50,
  },
  // === SCÉNARIOS HISTORIQUES & UCHRONIQUES (V2) ===
  {
    id: 'france_1981',
    name: '1981 — Le Tournant du Franc',
    subtitle: 'Historique · Inflation à 12 %, Dette à 22 %',
    era: 'historique',
    startYear: 1981,
    difficulty: 'Difficile',
    description:
      'Vous disposez d’une majorité absolue (333 sièges) et d’une dette faible (22 % PIB), mais l’inflation flambe à 12 % et le Franc est attaqué sur les marchés. Relance sociale ou rigueur monétaire ?',
    initialSeats: 333,
    initialSenateSupport: 28,
    initialCP: 34,
    oatOffset: 1.8,
    tensionOffset: 4,
    deficitOffsetBn: 0,
    euPressureStart: 0,
    overrideMacro: {
      gdpBn: 1850,
      gdpGrowthPct: 1.1,
      debtToGdpPct: 22.5,
      deficitToGdpPct: 2.4,
      unemploymentPct: 7.4,
      inflationPct: 12.2,
      inEurozone: false,
      pensionsBn: 265,
      energyPriceIndex: 82,
    },
  },
  {
    id: 'france_2008',
    name: '2008 — Krach des Subprimes',
    subtitle: 'Historique · Récession -2,8 %, Dette 69 %',
    era: 'historique',
    startYear: 2008,
    difficulty: 'Difficile',
    description:
      'Lehman Brothers vient de tomber. Le PIB plonge en récession (-2,8 %), les plans sociaux se multiplient et le déficit file vers 7 %. Relancez sans perdre la confiance des marchés.',
    initialSeats: 313,
    initialSenateSupport: 58,
    initialCP: 30,
    oatOffset: 0.45,
    tensionOffset: 8,
    deficitOffsetBn: 0,
    euPressureStart: 58,
    overrideMacro: {
      gdpBn: 2180,
      gdpGrowthPct: -2.8,
      debtToGdpPct: 68.8,
      deficitToGdpPct: 7.2,
      unemploymentPct: 9.1,
      inflationPct: 0.8,
      inEurozone: true,
      pensionsBn: 315,
      energyPriceIndex: 96,
    },
  },
  {
    id: 'france_2040',
    name: '2040 — Le Mur Démographique',
    subtitle: 'Uchronie · Dette 136 %, Retraites 495 Md€',
    era: 'historique',
    startYear: 2040,
    difficulty: 'Extrême',
    description:
      'Sans réforme structurelle depuis 2026, la dette atteint 136 % du PIB et les retraites engloutissent 495 Md€/an. Une seule erreur provoque la tutelle ou la censure.',
    initialSeats: 190,
    initialSenateSupport: 34,
    initialCP: 26,
    oatOffset: 1.1,
    tensionOffset: 10,
    deficitOffsetBn: 0,
    euPressureStart: 62,
    overrideMacro: {
      gdpBn: 3550,
      gdpGrowthPct: 0.2,
      debtToGdpPct: 136.0,
      deficitToGdpPct: 6.8,
      unemploymentPct: 6.4,
      inflationPct: 2.9,
      inEurozone: true,
      pensionsBn: 495,
      energyPriceIndex: 118,
    },
  },
];

export function getWeeklyChallengeConfig(date = new Date()): {
  key: string;
  label: string;
  seed: number;
  scenarioId: ScenarioId;
  mutators: MutatorId[];
} {
  // Numéro de semaine ISO simple
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  const key = `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;

  // Hash déterministe de la semaine
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const seed = (hash >>> 0) % 90000000 + 1000000;
  const pool: ScenarioId[] = ['standard_2026', 'cohabitation', 'debt_shock', 'france_1981', 'france_2008', 'france_2040'];
  const scenarioId = pool[seed % pool.length];
  const mutPool: MutatorId[] = ['ironman_shocks', 'ungovernable', 'demographic_wall', 'no_fuse'];
  const mutators: MutatorId[] = [mutPool[(seed >>> 3) % mutPool.length]];

  return {
    key,
    label: `Défi Hebdo ${key}`,
    seed,
    scenarioId,
    mutators,
  };
}

export const TRAITS: TraitDef[] = [
  {
    id: 'bercy_inspector',
    name: 'Inspecteur des Finances',
    role: 'Bercy / Dette',
    description: '-0,30 pt sur le taux OAT et +6 Md€/an d’efficacité budgétaire de base.',
    unlockRequirement: 'Disponible dès le départ',
  },
  {
    id: 'tribune',
    name: 'Tribun Populaire',
    role: 'Référendums & Rue',
    description: '+9 % de soutien initial sur tous les référendums et -20 % de coût en CP sur les réformes majeures.',
    unlockRequirement: 'Disponible dès le départ',
  },
  {
    id: 'state_engineer',
    name: 'Ingénieur d’État',
    role: 'Tech & Industrie',
    description: 'Réduit de 25 % la latence des réformes Tech/Industrie et +20 % sur leurs gains de souveraineté.',
    unlockRequirement: 'Finir une partie (ou débloqué après le 1er essai)',
  },
  {
    id: 'social_mediator',
    name: 'Médiateur Social',
    role: 'Syndicats & Régions',
    description: 'Divise par deux la vitesse de contagion des grèves entre régions et réduit le risque de censure.',
    unlockRequirement: 'Finir une partie',
  },
  {
    id: 'spin_doctor',
    name: 'Spin Doctor',
    role: 'Capital Politique',
    description: '+30 % de génération passive de Capital Politique et récompenses des bulles augmentées.',
    unlockRequirement: 'Gagner une partie (tout rang)',
  },
];

export const AN5_PROMISES: ElectionPromise[] = [
  {
    id: 'prom_deficit',
    label: 'Ramener le déficit sous 3 % du PIB',
    description: 'À l’An 10, le déficit public doit être inférieur ou égal à 3,0 % du PIB.',
    checkMetric: 'deficit_under_3',
  },
  {
    id: 'prom_unemployment',
    label: 'Faire passer le chômage sous 7 %',
    description: 'À l’An 10, le taux de chômage BIT national doit être inférieur à 7,0 %.',
    checkMetric: 'unemployment_under_7',
  },
  {
    id: 'prom_tech',
    label: 'Hisser la Souveraineté & Tech au-dessus de 68',
    description: 'Faire de la France un leader industriel et technologique (indice ≥ 68).',
    checkMetric: 'tech_over_65',
  },
  {
    id: 'prom_cohesion',
    label: 'Garantir une Cohésion & Services ≥ 65',
    description: 'Réparer l’hôpital, l’école et la fracture territoriale (indice ≥ 65).',
    checkMetric: 'cohesion_over_65',
  },
  {
    id: 'prom_power',
    label: 'Porter le Pouvoir d’Achat au-dessus de 65',
    description: 'Améliorer durablement le niveau de vie ressenti (indice ≥ 65).',
    checkMetric: 'purchasing_over_65',
  },
  {
    id: 'prom_debt',
    label: 'Stabiliser la Dette sous 115 % du PIB',
    description: 'Inverser la trajectoire de la dette publique par rapport au Jour 1.',
    checkMetric: 'debt_stabilized',
  },
];

export const CRISIS_EVENTS: CrisisEventDef[] = [
  {
    id: 'cr_raffineries',
    title: 'Blocage des Raffineries en Normandie',
    category: 'social',
    sectorImpact: 'refinery',
    targetRegionId: 'nor',
    minDay: 90,
    description:
      'Les raffineries de Gonfreville et Donges cessent les expéditions. Les stations-service d’Île-de-France commencent à afficher rupture.',
    headline: 'CRISE CARBURANT : Des files de 2 km devant les stations en Normandie et IDF.',
    choices: [
      {
        id: 'negocier',
        label: 'Imposer une prime de branche (-4 Md€)',
        description: 'Désamorce vite le conflit et calme les régions voisines.',
        effects: { budgetBalanceBn: -4, tensionDelta: -8, popularityDelta: 2 },
        calmRegion: true,
      },
      {
        id: 'requisition',
        label: 'Réquisitionner les dépôts (0 €)',
        description: 'Rétablit le carburant vite mais radicalise les syndicats.',
        effects: { tensionDelta: 10, destitutionDelta: 6, popularityDelta: -4 },
      },
      {
        id: 'laisser',
        label: 'Tenir bon sans céder (8 CP)',
        description: 'Évite un précédent coûteux mais freine le PIB à court terme.',
        costCP: 8,
        effects: { gdpGrowthDelta: -0.15, tensionDelta: 4 },
      },
    ],
  },
  {
    id: 'cr_notation',
    title: 'Avertissement d’Agence de Notation',
    category: 'economy',
    minDay: 180,
    triggerCondition: (s) => s.macro.deficitToGdpPct > 4.6 || s.macro.debtToGdpPct > 122,
    description:
      'Moody’s et Fitch placent la dette française sous « perspective négative » et exigent un geste crédible sous 30 jours.',
    headline: 'MARCHÉS : Les agences de notation brandissent la menace d’une dégradation en A+.',
    choices: [
      {
        id: 'gel_credits',
        label: 'Annuler 10 Md€ de crédits par décret',
        description: 'Calme immédiatement les marchés et Bruxelles, tend la rue.',
        effects: { budgetBalanceBn: 10, euPressureDelta: -14, tensionDelta: 7, cohesionDelta: -3 },
      },
      {
        id: 'roadshow',
        label: 'Défendre le plan d’investissement (12 CP)',
        description: 'Dépense du Capital Politique pour rassurer sans couper dans les services.',
        costCP: 12,
        effects: { euPressureDelta: -6, popularityDelta: 3 },
      },
      {
        id: 'bouclier_bercy_exclusif',
        label: 'Activer l’emprunt citoyen de refinancement (0 €)',
        description: 'Grâce à votre réforme Emprunt Citoyen, la dette reste financée localement sans céder aux agences.',
        requiresReform: ['stab_gestion_dette'],
        exclusiveTag: 'STRATÉGIE DETTE',
        effects: { euPressureDelta: -18, popularityDelta: 5, destitutionDelta: -5 },
      },
      {
        id: 'ignorer',
        label: 'Ignorer « les agences anglo-saxonnes »',
        description: 'Populaire sur les plateaux télé, mais les taux OAT grimpent.',
        effects: { popularityDelta: 4, euPressureDelta: 14, budgetBalanceBn: -7 },
      },
    ],
  },
  {
    id: 'cr_bruxelles_pde',
    title: 'Ultimatum de la Commission Européenne',
    category: 'eu',
    minDay: 360,
    triggerCondition: (s) => s.macro.deficitToGdpPct > 3.8 && s.macro.euPressure > 52,
    description:
      'Bruxelles active la phase contraignante de la Procédure de Déficit Excessif et évoque une amende de 0,2 % du PIB.',
    headline: 'UE : Bruxelles sort le carton jaune budgétaire contre Paris.',
    choices: [
      {
        id: 'compromis_ue',
        label: 'Signer un engagement de réduction (-12 Md€ déficit)',
        description: 'Coupe l’amende et détend les taux, coûteux politiquement.',
        effects: { budgetBalanceBn: 12, euPressureDelta: -22, tensionDelta: 8, popularityDelta: -4 },
      },
      {
        id: 'clause_invest',
        label: 'Négocier une clause Défense/Tech (14 CP)',
        description: 'Gagne du temps en excluant les investissements stratégiques.',
        costCP: 14,
        effects: { euPressureDelta: -14, techDelta: 3 },
      },
      {
        id: 'bercy_exclusif',
        label: 'Présenter un plan technique certifié par Bercy (6 CP)',
        description: 'Votre profil Inspecteur des Finances convainc Bruxelles sans coupe sociale.',
        requiresTrait: 'bercy_inspector',
        exclusiveTag: 'INSPECTEUR BERCY',
        costCP: 6,
        effects: { euPressureDelta: -18, budgetBalanceBn: 4 },
      },
      {
        id: 'bras_fer',
        label: 'Bras de fer souverain',
        description: 'Gain d’orgueil national, mais marchés nerveux et sanctions possibles.',
        effects: { popularityDelta: 5, euPressureDelta: 18, budgetBalanceBn: -6, destitutionDelta: 4 },
      },
    ],
  },
  {
    id: 'cr_urgences_hiver',
    title: 'Saturation des Urgences Hospitalières',
    category: 'social',
    sectorImpact: 'hospital',
    targetRegionId: 'occ',
    minDay: 140,
    description:
      'Triple épidémie hivernale : plusieurs hôpitaux d’Occitanie, PACA et IDF déclenchent le plan blanc.',
    headline: 'SANTÉ : Plans blancs en série, les soignants réclament des moyens immédiats.',
    choices: [
      {
        id: 'rallonge_hop',
        label: 'Rallonge d’urgence de 6 Md€',
        description: 'Soulage immédiatement la crise et renforce la cohésion.',
        effects: { budgetBalanceBn: -6, cohesionDelta: 6, tensionDelta: -7, popularityDelta: 5 },
        calmRegion: true,
      },
      {
        id: 'reserve_sanitaire',
        label: 'Mobiliser la réserve sanitaire (8 CP)',
        description: 'Solution d’organisation sans dérapage budgétaire majeur.',
        costCP: 8,
        effects: { cohesionDelta: 2, tensionDelta: -3 },
        calmRegion: true,
      },
      {
        id: 'plan_hopital_exclusif',
        label: 'Déployer la réserve du Plan Hôpital (0 €)',
        description: 'Votre réforme Hôpital & École absorbe le pic hivernal sans dépense d’urgence.',
        requiresReform: ['soc_hopital_ecole'],
        exclusiveTag: 'PLAN HÔPITAL',
        effects: { cohesionDelta: 5, tensionDelta: -8, popularityDelta: 7 },
        calmRegion: true,
      },
      {
        id: 'num_vert',
        label: 'Ouvrir un numéro vert et une commission',
        description: 'Coût zéro, mais exaspération générale.',
        effects: { cohesionDelta: -5, tensionDelta: 9, popularityDelta: -6 },
      },
    ],
  },
  {
    id: 'cr_vie_chere_drom',
    title: 'Mobilisation contre la Vie Chère Outre-Mer',
    category: 'social',
    sectorImpact: 'drom',
    targetRegionId: 'mtq',
    minDay: 220,
    description:
      'Barrages et manifestations massives en Martinique et Guadeloupe face à des prix alimentaires +35 % au-dessus de l’Hexagone.',
    headline: 'OUTRE-MER : Contestation massive contre la vie chère aux Antilles.',
    choices: [
      {
        id: 'bouclier_drom',
        label: 'Geler les marges d’importation + 3 Md€ d’aide',
        description: 'Apaise rapidement les DROM et renforce la cohésion.',
        effects: { budgetBalanceBn: -3, cohesionDelta: 5, purchasingPowerDelta: 2, tensionDelta: -6 },
        calmRegion: true,
      },
      {
        id: 'assises',
        label: 'Convoquer des Assises de l’Outre-Mer (8 CP)',
        description: 'Temps de dialogue, résultat intermédiaire.',
        costCP: 8,
        effects: { tensionDelta: -2, cohesionDelta: 2 },
      },
      {
        id: 'fermete_drom',
        label: 'Envoyer des renforts de maintien de l’ordre',
        description: 'Aggrave durablement la fracture ultramarine.',
        effects: { tensionDelta: 11, cohesionDelta: -6, destitutionDelta: 5 },
      },
    ],
  },
  {
    id: 'cr_droits_douane',
    title: 'Guerre Commerciale : Droits de Douane US +20 %',
    category: 'economy',
    minDay: 260,
    minStartYear: 2000,
    description:
      'Washington taxe vins, aéronautique, luxe et équipements européens. L’Occitanie, la Nouvelle-Aquitaine et l’Île-de-France encaissent le choc.',
    headline: 'COMMERCE : Nouveaux droits de douane américains sur les exportations françaises.',
    choices: [
      {
        id: 'riposte_ue',
        label: 'Pousser une riposte européenne sur la Big Tech (10 CP)',
        description: 'Protège la souveraineté et soutient la tech locale.',
        costCP: 10,
        effects: { techDelta: 5, popularityDelta: 5, gdpGrowthDelta: -0.1 },
      },
      {
        id: 'soutien_filieres',
        label: 'Fonds de soutien export (-5 Md€)',
        description: 'Amortit le choc d’emploi dans l’aéro et l’agro.',
        effects: { budgetBalanceBn: -5, unemploymentDelta: -0.15, gdpGrowthDelta: 0.05 },
      },
      {
        id: 'absorber',
        label: 'Laisser les entreprises diversifier leurs marchés',
        description: 'Aucun coût public, mais perte temporaire de croissance.',
        effects: { gdpGrowthDelta: -0.3, unemploymentDelta: 0.25 },
      },
    ],
  },
  {
    id: 'cr_gaz_hiver',
    title: 'Flambée des Prix du Gaz Européen',
    category: 'energy',
    minDay: 300,
    description:
      'Rupture d’approvisionnement GNL et vague de froid : les factures de chauffage et des industries électro-intensives bondissent.',
    headline: 'ÉNERGIE : Le mégawattheure repart à la hausse, les PME tirent la sonnette d’alarme.',
    choices: [
      {
        id: 'cheque_energie',
        label: 'Chèque énergie ciblé (-8 Md€)',
        description: 'Protège le pouvoir d’achat et évite la colère sociale.',
        effects: { budgetBalanceBn: -8, purchasingPowerDelta: 4, tensionDelta: -6 },
      },
      {
        id: 'plafonner_tarif',
        label: 'Décorrélation d’urgence du tarif nucléaire (12 CP)',
        description: 'Utilise l’atout français sans grever le budget.',
        costCP: 12,
        effects: { purchasingPowerDelta: 3, techDelta: 4, euPressureDelta: 5 },
      },
      {
        id: 'bouclier_energie_exclusif',
        label: 'Bascule tarif nucléaire national garanti (0 €)',
        description: 'Hors marché UE de l’électricité, les factures restent immunisées contre le choc gazier.',
        requiresReform: ['sov_exit_arhen'],
        exclusiveTag: 'ÉNERGIE SOUVERAINE',
        effects: { purchasingPowerDelta: 5, tensionDelta: -8, popularityDelta: 8, gdpGrowthDelta: 0.15 },
      },
      {
        id: 'sobriete',
        label: 'Campagne « Col roulé et sobriété »',
        description: 'Économise le budget mais déclenche une pluie de mèmes hostiles.',
        effects: { purchasingPowerDelta: -5, tensionDelta: 8, popularityDelta: -6 },
      },
    ],
  },
  {
    id: 'cr_boom_ia_unicorn',
    title: 'Percée d’un Laboratoire Français d’IA',
    category: 'tech',
    targetRegionId: 'idf',
    minDay: 240,
    minStartYear: 2000,
    description:
      'Une startup issue de la recherche publique française développe un modèle de rupture et suscite une offre de rachat étrangère.',
    headline: 'TECH : Une pépite française de l’IA convoitée par les géants américains !',
    choices: [
      {
        id: 'bloquer_rachat',
        label: 'Activer le contrôle des investissements + co-investir (-4 Md€)',
        description: 'Garde le champion en France et booste l’écosystème souverain.',
        effects: { budgetBalanceBn: -4, techDelta: 9, gdpGrowthDelta: 0.2, popularityDelta: 5 },
      },
      {
        id: 'laisser_racheter',
        label: 'Laisser le marché décider (0 €)',
        description: 'Attire des capitaux immédiats, mais perte de souveraineté.',
        effects: { budgetBalanceBn: 2, techDelta: -4, gdpGrowthDelta: 0.08 },
      },
    ],
  },
  {
    id: 'cr_agriculteurs',
    title: 'Tracteurs sur les Autoroutes',
    category: 'social',
    sectorImpact: 'agriculture',
    targetRegionId: 'naq',
    minDay: 160,
    description:
      'Les syndicats agricoles bloquent les axes de Nouvelle-Aquitaine, Bretagne et Occitanie contre les normes et les revenus en berne.',
    headline: 'AGRICULTURE : Opérations escargot sur 12 autoroutes, Paris menacé de blocus.',
    choices: [
      {
        id: 'paquet_agri',
        label: 'Allègement normatif + fonds de trésorerie (-4 Md€)',
        description: 'Lève les barrages rapidement et préserve la souveraineté alimentaire.',
        effects: { budgetBalanceBn: -4, tensionDelta: -8, popularityDelta: 4 },
        calmRegion: true,
      },
      {
        id: 'clauses_miroir',
        label: 'Imposer des clauses miroir commerciales (10 CP)',
        description: 'Très populaire auprès des agriculteurs, légère friction avec Bruxelles.',
        costCP: 10,
        effects: { tensionDelta: -6, euPressureDelta: 6, popularityDelta: 5 },
        calmRegion: true,
      },
      {
        id: 'evacuer',
        label: 'Faire lever les barrages par la force',
        description: 'Risque d’embrasement rural et chute de popularité.',
        effects: { tensionDelta: 12, popularityDelta: -9, destitutionDelta: 6 },
      },
    ],
  },
  {
    id: 'cr_usine_fermeture',
    title: 'Plan Social dans l’Automobile (Hauts-de-France)',
    category: 'economy',
    targetRegionId: 'hdf',
    minDay: 320,
    description:
      'Un équipementier majeur annonce 3 800 suppressions de postes face à la concurrence asiatique sur le véhicule électrique.',
    headline: 'INDUSTRIE : Onde de choc sociale dans les Hauts-de-France et le Grand Est.',
    choices: [
      {
        id: 'reconversion_site',
        label: 'Co-financer une reconversion en usine batteries (-5 Md€)',
        description: 'Sauve l’emploi local et renforce la souveraineté industrielle.',
        effects: { budgetBalanceBn: -5, unemploymentDelta: -0.2, techDelta: 5, tensionDelta: -7 },
        calmRegion: true,
      },
      {
        id: 'bonus_eu',
        label: 'Réserver le bonus écologique aux véhicules européens (8 CP)',
        description: 'Redresse la demande pour les usines françaises.',
        costCP: 8,
        effects: { techDelta: 4, unemploymentDelta: -0.15, popularityDelta: 4 },
      },
      {
        id: 'reindus_libre_exclusif',
        label: 'Activer un crédit d’investissement fiscal local (-2 Md€)',
        description: 'Grâce à la Baisse des Charges, un repreneur industriel rouvre la ligne rapidement.',
        requiresReform: ['lib_baisse_charges'],
        exclusiveTag: 'OFFRE LIBÉRALE',
        effects: { budgetBalanceBn: -2, unemploymentDelta: -0.25, gdpGrowthDelta: 0.15, tensionDelta: -5 },
        calmRegion: true,
      },
      {
        id: 'laisser_faire',
        label: 'Laisser le plan social s’appliquer',
        description: 'Préserve le budget mais fait bondir chômage et colère dans le Nord.',
        effects: { unemploymentDelta: 0.35, tensionDelta: 10, popularityDelta: -5 },
      },
    ],
  },
  {
    id: 'cr_scandale_ministre',
    title: 'Affaire Médiatique sur un Ministre Clé',
    category: 'politics',
    minDay: 200,
    description:
      'Un journal d’investigation révèle un conflit d’intérêts embarrassant d’un ministre de premier plan. L’opposition réclame des têtes.',
    headline: 'POLITIQUE : « Le dîner de trop » — tollé à l’Assemblée après des révélations presse.',
    choices: [
      {
        id: 'virer_ministre',
        label: 'Limoger immédiatement le ministre',
        description: 'Coupe court à la crise au prix d’une perte de 8 CP.',
        costCP: 8,
        effects: { destitutionDelta: -6, popularityDelta: 3, tensionDelta: -3 },
      },
      {
        id: 'spin_doctor_exclusif',
        label: 'Contre-feu médiatique calibré (4 CP)',
        description: 'Votre Spin Doctor retourne l’agenda médiatique en 48 h.',
        requiresTrait: 'spin_doctor',
        exclusiveTag: 'SPIN DOCTOR',
        costCP: 4,
        effects: { destitutionDelta: -9, popularityDelta: 5, tensionDelta: -4 },
      },
      {
        id: 'soutenir',
        label: '« J’assume et je le maintiens »',
        description: 'Préserve vos CP mais alimente la défiance et le risque de censure.',
        effects: { destitutionDelta: 10, popularityDelta: -8, tensionDelta: 7 },
      },
    ],
  },
  {
    id: 'cr_secheresse',
    title: 'Sécheresse Record & Tensions Eau/Énergie',
    category: 'energy',
    targetRegionId: 'paca',
    minDay: 450,
    description:
      'Été caniculaire sur le Sud : restrictions d’eau en PACA/Occitanie, récoltes touchées et baisse de débit sur le Rhône.',
    headline: 'CLIMAT : Canicule historique, l’agriculture et les réseaux sous haute tension.',
    choices: [
      {
        id: 'plan_eau',
        label: 'Plan national de modernisation des réseaux d’eau (-6 Md€)',
        description: 'Résout les fuites structurelles et rassure les régions du Sud.',
        effects: { budgetBalanceBn: -6, cohesionDelta: 5, techDelta: 3, tensionDelta: -5 },
        calmRegion: true,
      },
      {
        id: 'indemnisation',
        label: 'Indemnisation ponctuelle des calamités (-3 Md€)',
        description: 'Calme l’urgence agricole sans régler le problème de fond.',
        effects: { budgetBalanceBn: -3, tensionDelta: -2 },
      },
    ],
  },
  {
    id: 'cr_cyberattaque',
    title: 'Cyberattaque Massive sur des Hôpitaux & Collectivités',
    category: 'tech',
    targetRegionId: 'ara',
    minDay: 400,
    minStartYear: 2000,
    description:
      'Un rançongiciel paralyse 14 centres hospitaliers et plusieurs métropoles en Auvergne-Rhône-Alpes et Île-de-France.',
    headline: 'CYBER : Alerte rouge ANSSI après une attaque coordonnée sur les services publics.',
    choices: [
      {
        id: 'bouclier_cyber',
        label: 'Doubler les moyens de l’ANSSI et du cloud souverain (-4 Md€)',
        description: 'Renforce durablement la souveraineté numérique et restaure la confiance.',
        effects: { budgetBalanceBn: -4, techDelta: 7, cohesionDelta: 4 },
        calmRegion: true,
      },
      {
        id: 'cellule_urgence',
        label: 'Réponse d’urgence uniquement (6 CP)',
        description: 'Contient la casse à moindre coût budgétaire.',
        costCP: 6,
        effects: { cohesionDelta: -2, techDelta: 1 },
      },
    ],
  },
  {
    id: 'cr_sncf_vacances',
    title: 'Grève des Transports avant les Vacances',
    category: 'social',
    sectorImpact: 'transport',
    targetRegionId: 'idf',
    minDay: 500,
    description:
      'Préavis massif sur les TGV et le RER francilien à la veille des départs. Des millions d’usagers exaspérés.',
    headline: 'TRANSPORTS : Un TGV sur quatre circulera ce week-end, pagaille en gare de Lyon.',
    choices: [
      {
        id: 'prime_rail',
        label: 'Protocole d’accord salarial ciblé (-3 Md€)',
        description: 'Rétablit le trafic vite mais relance d’autres revendications.',
        effects: { budgetBalanceBn: -3, tensionDelta: -5, popularityDelta: 2 },
        calmRegion: true,
      },
      {
        id: 'service_min',
        label: 'Renforcer la loi sur le service minimum (10 CP)',
        description: 'Populaire chez les usagers, braque les syndicats du rail.',
        costCP: 10,
        effects: { popularityDelta: 4, tensionDelta: 6, gdpGrowthDelta: 0.08 },
      },
      {
        id: 'dialogue_exclusif',
        label: 'Médiation par la conférence de branche (4 CP)',
        description: 'Votre Pacte de Dialogue Social désamorce la grève sans surcoût budgétaire.',
        requiresReform: ['stab_dialogue_social'],
        exclusiveTag: 'DIALOGUE SOCIAL',
        costCP: 4,
        effects: { tensionDelta: -9, popularityDelta: 4 },
        calmRegion: true,
      },
    ],
  },
  {
    id: 'cr_boom_export_aero',
    title: 'Méga-Contrat Aéronautique & Spatial',
    category: 'tech',
    targetRegionId: 'occ',
    minDay: 600,
    description:
      'Les carnets de commandes d’Airbus et de la filière spatiale atteignent un niveau record à Toulouse et Kourou.',
    headline: 'INDUSTRIE : Contrat historique pour l’aéronautique française, 18 000 recrutements !',
    choices: [
      {
        id: 'former_soudeurs',
        label: 'Financer un plan express de recrutement (-2 Md€)',
        description: 'Transforme le contrat en vraie baisse du chômage et hausse de PIB.',
        effects: { budgetBalanceBn: -2, gdpGrowthDelta: 0.25, unemploymentDelta: -0.35, techDelta: 4 },
      },
      {
        id: 'encaisser_fiscal',
        label: 'Laisser la filière gérer et encaisser les recettes',
        description: 'Gain budgétaire immédiat sans effort.',
        effects: { budgetBalanceBn: 5, gdpGrowthDelta: 0.12 },
      },
    ],
  },
  {
    id: 'cr_recession_allemagne',
    title: 'Ralentissement Industriel Allemand',
    category: 'economy',
    minDay: 700,
    description:
      'Le principal partenaire commercial de la France entre en stagnation. Les exportations du Grand Est et d’Auvergne-Rhône-Alpes fléchissent.',
    headline: 'EUROPE : Quand Berlin s’enrhume, les sous-traitants français sortent les mouchoirs.',
    choices: [
      {
        id: 'plan_europeen',
        label: 'Co-lancer un plan de relance industriel européen (10 CP)',
        description: 'Coûte un peu de budget mais dynamise la demande continentale.',
        costCP: 10,
        effects: { budgetBalanceBn: -5, gdpGrowthDelta: 0.25, euPressureDelta: -8 },
      },
      {
        id: 'subir_choc',
        label: 'Préserver le budget national et absorber le choc',
        description: 'Tassement de croissance temporaire.',
        effects: { gdpGrowthDelta: -0.3, unemploymentDelta: 0.25 },
      },
    ],
  },
  {
    id: 'cr_penurie_medocs',
    title: 'Pénurie de Médicaments Essentiels',
    category: 'social',
    minDay: 550,
    description:
      'Rupture d’antibiotiques et d’antalgiques importés d’Asie : pharmacies sous tension sur tout le territoire.',
    headline: 'SANTÉ : Des centaines de médicaments en rupture, la dépendance asiatique pointée.',
    choices: [
      {
        id: 'reloc_pharma',
        label: 'Relocaliser 50 molécules critiques (-4 Md€)',
        description: 'Renforce la souveraineté sanitaire et calme l’opinion.',
        effects: { budgetBalanceBn: -4, techDelta: 6, cohesionDelta: 5, popularityDelta: 5 },
      },
      {
        id: 'achats_groupes',
        label: 'Achats groupés européens d’urgence (6 CP)',
        description: 'Résout la crise immédiate sans coût structurel.',
        costCP: 6,
        effects: { cohesionDelta: 2, tensionDelta: -3 },
      },
    ],
  },
  {
    id: 'cr_motion_opposition',
    title: 'Front Uni des Oppositions à l’Assemblée',
    category: 'politics',
    minDay: 480,
    triggerCondition: (s) => s.macro.destitutionRisk > 48 || s.macro.assemblySeats < 230,
    description:
      'Les groupes d’opposition négocient une motion de censure transpartisane en pleine session budgétaire.',
    headline: 'ASSEMBLÉE : L’opposition fait les comptes — il ne manque plus que 12 voix pour faire tomber le gouvernement.',
    choices: [
      {
        id: 'concession_groupe',
        label: 'Concéder un amendement fiscal à un groupe charnière (-6 Md€)',
        description: 'Fait retomber immédiatement le risque de censure.',
        effects: { budgetBalanceBn: -6, destitutionDelta: -16, tensionDelta: -4 },
      },
      {
        id: 'coup_com',
        label: 'Allocution télévisée de 20h (12 CP)',
        description: 'Prend l’opinion à témoin pour dissuader les députés frondeurs.',
        costCP: 12,
        effects: { destitutionDelta: -10, popularityDelta: 4 },
      },
      {
        id: 'defier',
        label: 'Défier l’Assemblée : « Censurez-moi si vous osez »',
        description: 'Économise tout, mais gros risque politique immédiat.',
        effects: { destitutionDelta: 12, cpGain: 10 },
      },
    ],
  },
  // =========================================================
  // MÉGA-CRISES DE 2e QUINQUENNAT (An 6 à An 9 — casse l'effet croisière)
  // =========================================================
  {
    id: 'mega_krach_bancaire',
    title: 'Onde de Choc Bancaire Mondiale',
    category: 'economy',
    sectorImpact: 'finance',
    isLateGameMega: true,
    minDay: 2050,
    description:
      'Faillites en chaîne de fonds immobiliers américains et asiatiques : le crédit se fige en Europe, deux grandes banques réclament une garantie publique d’urgence.',
    headline: 'ÉDITION SPÉCIALE : Panique financière mondiale, la Bourse de Paris décroche de 9 % !',
    choices: [
      {
        id: 'garantie_etat',
        label: 'Bouclier bancaire conditionné aux prêts PME (-18 Md€)',
        description: 'Évite une récession sévère mais creuse brutalement la dette.',
        effects: { budgetBalanceBn: -18, gdpGrowthDelta: -0.2, tensionDelta: 4 },
      },
      {
        id: 'nationalisation_temp',
        label: 'Nationalisation temporaire + taxe bancaire (16 CP)',
        description: 'Protège les déposants et plaît à l’opinion, braque les marchés.',
        costCP: 16,
        effects: { budgetBalanceBn: -6, popularityDelta: 6, euPressureDelta: 10, gdpGrowthDelta: -0.35 },
      },
      {
        id: 'laisser_marche',
        label: 'Refuser tout renflouement public (0 €)',
        description: 'Préserve les comptes de l’État mais déclenche un choc de chômage.',
        effects: { gdpGrowthDelta: -1.1, unemploymentDelta: 1.1, tensionDelta: 12 },
      },
    ],
  },
  {
    id: 'mega_choc_energie_2',
    title: 'Rupture Majeure d’Approvisionnement Énergétique',
    category: 'energy',
    sectorImpact: 'refinery',
    isLateGameMega: true,
    minDay: 2350,
    description:
      'Crise géopolitique dans le détroit d’Ormuz : le baril dépasse 150 $ et les prix de l’énergie mondiale flambent. Les pays dépendants encaissent un choc inflationniste violent.',
    headline: 'ALERTE GÉOPOLITIQUE : Pétrole à 150 $ — seule la souveraineté électrique amortit le choc !',
    choices: [
      {
        id: 'plan_urgence_carburant',
        label: 'Remise carburant & soutien industrie (-14 Md€)',
        description: 'Amortit le choc sur le pouvoir d’achat et la ruralité.',
        effects: { budgetBalanceBn: -14, inflationDelta: 1.2, purchasingPowerDelta: -2, tensionDelta: -4 },
      },
      {
        id: 'souverainete_nuc_exclusif',
        label: 'Alimenter les réseaux prioritaires via le parc EPR2 (-3 Md€)',
        description: 'Votre programme nucléaire limite drastiquement l’impact du choc pétrolier sur la croissance.',
        requiresReform: ['tech_nucleaire'],
        exclusiveTag: 'NUCLÉAIRE EPR2',
        effects: { budgetBalanceBn: -3, gdpGrowthDelta: 0.25, popularityDelta: 8, tensionDelta: -6 },
      },
      {
        id: 'accelerer_electrification',
        label: 'Réquisition électrique + rationnement fret (14 CP)',
        description: 'Limite la casse budgétaire, tend le secteur transport/rural.',
        costCP: 14,
        effects: { inflationDelta: 2.0, techDelta: 5, tensionDelta: 8 },
      },
    ],
  },
  {
    id: 'mega_crise_fonction_publique',
    title: 'Grève Historique des Services Publics & Collectivités',
    category: 'social',
    sectorImpact: 'hospital',
    isLateGameMega: true,
    minDay: 2550,
    targetRegionId: 'idf',
    description:
      'Intersyndicale unitaire Hôpital-École-Collectivités-Transports : 2,4 millions d’agents mobilisés réclament un rattrapage salarial et des moyens.',
    headline: 'ÉDITION SPÉCIALE : « Journée France Morte » dans la fonction publique, écoles et hôpitaux au ralenti !',
    choices: [
      {
        id: 'grenelle_public',
        label: 'Accords de Matignon : prime & recrutements (-15 Md€)',
        description: 'Éteint la mobilisation et restaure durablement la cohésion.',
        effects: { budgetBalanceBn: -15, cohesionDelta: 8, tensionDelta: -16, popularityDelta: 7 },
        calmRegion: true,
      },
      {
        id: 'nego_ciblee',
        label: 'Revaloriser uniquement Hôpital & École (12 CP, -6 Md€)',
        description: 'Divise la contestation tout en contenant la facture.',
        costCP: 12,
        effects: { budgetBalanceBn: -6, cohesionDelta: 4, tensionDelta: -7 },
        calmRegion: true,
      },
      {
        id: 'fermete_totale',
        label: 'Maintenir le cap budgétaire sans céder',
        description: 'Protège les comptes mais risque d’embraser tout le territoire.',
        effects: { tensionDelta: 15, destitutionDelta: 12, cohesionDelta: -6 },
      },
    ],
  },
  {
    id: 'mega_crise_zone_euro',
    title: 'Tempête Obligataire en Zone Euro',
    category: 'eu',
    sectorImpact: 'finance',
    isLateGameMega: true,
    minDay: 2750,
    triggerCondition: (s) => s.macro.inEurozone,
    description:
      'Attaque spéculative sur les dettes souveraines du Sud européen : les taux obligataires bondissent de +1,2 pt en une semaine.',
    headline: 'CRISE EURO : Les marchés testent la solidité de Paris et Rome !',
    choices: [
      {
        id: 'pacte_bce',
        label: 'Demander le bouclier BCE contre discipline stricte (-12 Md€ déficit)',
        description: 'Calme les taux mais renforce le contrôle de Bruxelles.',
        effects: { budgetBalanceBn: 12, euPressureDelta: 10, tensionDelta: 9, popularityDelta: -6 },
      },
      {
        id: 'eurobonds',
        label: 'Arracher un emprunt commun européen (18 CP)',
        description: 'Coup diplomatique majeur qui stabilise tout le continent.',
        costCP: 18,
        effects: { euPressureDelta: -14, gdpGrowthDelta: 0.25, popularityDelta: 5 },
      },
    ],
  },
];

export const AMBIENT_NEWS: { text: string; tone: 'satire' | 'neutral' }[] = [
  {
    text: 'Un rapport de 420 pages recommande la création d’une commission pour étudier les rapports précédents.',
    tone: 'satire',
  },
  {
    text: 'INSEE : 94 % des Français estiment que les autres Français râlent trop.',
    tone: 'satire',
  },
  {
    text: 'Bercy retrouve un tableur Excel datant de 2004 qui soutient encore trois niches fiscales.',
    tone: 'satire',
  },
  {
    text: 'Un débat télévisé de 3 heures sur la dette se conclut sur un désaccord unanime.',
    tone: 'satire',
  },
  {
    text: 'Sondage : la France reste championne d’Europe de la boulangerie et du pessimisme constructif.',
    tone: 'satire',
  },
  {
    text: 'Les touristes étrangers s’étonnent que la France combine TGV à 320 km/h et tampons encreurs en mairie.',
    tone: 'satire',
  },
  {
    text: 'Eurostat note une hausse sensible de la consommation de café au ministère de l’Économie.',
    tone: 'satire',
  },
  {
    text: 'Un think tank propose de remplacer la TVA par « de bonnes vibrations économiques » ; le Trésor refuse.',
    tone: 'satire',
  },
  {
    text: 'L’Assemblée nationale débat jusqu’à 4h12 du matin d’un amendement sur la virgule de l’alinéa 3.',
    tone: 'satire',
  },
  {
    text: 'La Banque de France salue la résilience de l’épargne des ménages, toujours prudemment garée sur le Livret A.',
    tone: 'neutral',
  },
  {
    text: 'Les régions réclament toutes « une meilleure desserte TGV » et « moins de circulaires parisiennes ».',
    tone: 'satire',
  },
  {
    text: 'Bruxelles envoie une lettre polie de 68 pages contenant 43 occurrences du mot « trajectoire ».',
    tone: 'satire',
  },
];
