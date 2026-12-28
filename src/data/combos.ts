import type { ComboDef } from './types';

export const COMBOS: ComboDef[] = [
  // =========================================================
  // SYNERGIES POSITIVES (11)
  // =========================================================
  {
    id: 'combo_souverainete_ia',
    name: 'Souveraineté Énergie-IA',
    kind: 'synergy',
    requiredReforms: ['tech_nucleaire', 'tech_ia_data', 'tech_cir_brevets'],
    description:
      'L’électricité décarbonée bas coût alimente des data centers souverains et des brevets industrialisés. Choc de productivité majeur.',
    headline: 'SYNERGIE : La France devient le premier hub européen IA & énergie décarbonée !',
    effects: {
      gdpGrowthDelta: 0.65,
      techDelta: 14,
      budgetBalanceBn: 22,
      unemploymentDelta: -0.6,
      popularityDelta: 8,
    },
  },
  {
    id: 'combo_usine_europe',
    name: 'Renaissance Industrielle',
    kind: 'synergy',
    requiredReforms: ['tech_nucleaire', 'tech_reindus', 'tech_commande_publique'],
    description:
      'Énergie abondante + usines neuves + commande publique européenne : la balance commerciale bascule dans le vert.',
    headline: 'SYNERGIE : Retour du « Made in France » industriel, les exportations bondissent !',
    effects: {
      gdpGrowthDelta: 0.55,
      unemploymentDelta: -0.9,
      techDelta: 10,
      budgetBalanceBn: 18,
      cohesionDelta: 6,
    },
  },
  {
    id: 'combo_modele_protecteur',
    name: 'Modèle Protecteur Solvable',
    kind: 'synergy',
    requiredReforms: ['soc_aides_unifiees', 'soc_hopital_ecole', 'stab_fraude_fiscale'],
    description:
      'Services publics reconstruits et aides automatiques financés par la lutte anti-évasion : forte demande interne et paix sociale blindée.',
    headline: 'SYNERGIE : Le modèle social français retrouve sa solvabilité et apaise le pays !',
    effects: {
      cohesionDelta: 12,
      purchasingPowerDelta: 8,
      tensionDelta: -16,
      destitutionDelta: -12,
      budgetBalanceBn: 16,
      gdpGrowthDelta: 0.35,
    },
  },
  {
    id: 'combo_progres_partage',
    name: 'Prospérité Partagée',
    kind: 'synergy',
    requiredReforms: ['soc_revenu_universel', 'soc_semaine_4j', 'stab_formation'],
    description:
      'Sécurité matérielle, temps libéré et reconversion efficace créent un modèle unique à très forte cohésion et qualité de vie.',
    headline: 'SYNERGIE : La France invente un modèle post-industriel plébiscité par les ménages.',
    effects: {
      purchasingPowerDelta: 10,
      cohesionDelta: 12,
      popularityDelta: 12,
      gdpGrowthDelta: 0.4,
      budgetBalanceBn: 14,
    },
  },
  {
    id: 'combo_aimant_capitaux',
    name: 'Aimant à Capitaux',
    kind: 'synergy',
    requiredReforms: ['lib_simplification', 'lib_baisse_charges', 'lib_flexisecurite'],
    description:
      'Normes allégées, coût du travail compétitif et marché du travail fluide : explosion des créations d’entreprises et des embauches.',
    headline: 'SYNERGIE : Boom d’investissements étrangers en France, le chômage décroche !',
    effects: {
      gdpGrowthDelta: 0.7,
      unemploymentDelta: -1.1,
      budgetBalanceBn: 24,
      purchasingPowerDelta: 6,
    },
  },
  {
    id: 'combo_hub_financier',
    name: 'Place Financière & Croissance',
    kind: 'synergy',
    requiredReforms: ['lib_flat_tax', 'lib_capitalisation', 'stab_gestion_dette'],
    description:
      'L’épargne longue française finance directement les entreprises européennes. Les agences de notation relèvent la France.',
    headline: 'SYNERGIE : Les agences relèvent la note souveraine française, les taux OAT chutent !',
    effects: {
      budgetBalanceBn: 26,
      euPressureDelta: -18,
      gdpGrowthDelta: 0.45,
      techDelta: 6,
    },
  },
  {
    id: 'combo_social_tech',
    name: 'État Stratège Nordique',
    kind: 'synergy',
    requiredReforms: ['soc_hopital_ecole', 'tech_stem', 'stab_dialogue_social'],
    description:
      'Alliance entre capital humain d’excellence, recherche publique et dialogue social apaisé. Équilibre solide façon modèle nordique.',
    headline: 'SYNERGIE : Un « modèle nordique à la française » allie innovation et cohésion !',
    effects: {
      gdpGrowthDelta: 0.5,
      techDelta: 10,
      cohesionDelta: 10,
      tensionDelta: -12,
      budgetBalanceBn: 14,
    },
  },
  {
    id: 'combo_liberal_tech',
    name: 'Silicon Hexagone',
    kind: 'synergy',
    requiredReforms: ['lib_simplification', 'lib_flat_tax', 'tech_ia_data'],
    description:
      'Capitaux abondants + régulation agile + supercalculateurs souverains : pluie de licornes et d’introductions en bourse.',
    headline: 'SYNERGIE : « Silicon Hexagone » — Paris et Lyon attirent les talents tech mondiaux !',
    effects: {
      gdpGrowthDelta: 0.65,
      techDelta: 16,
      unemploymentDelta: -0.7,
      budgetBalanceBn: 18,
    },
  },
  {
    id: 'combo_forteresse_souveraine',
    name: 'Forteresse Énergétique & Monétaire',
    kind: 'synergy',
    requiredReforms: ['sov_exit_arhen', 'tech_nucleaire', 'sov_frexit_franc'],
    description:
      'Électricité nucléaire hors marché UE + Nouveau Franc compétitif : les usines européennes se relocalisent en France et la monnaie se stabilise grâce aux exportations.',
    headline: 'SYNERGIE : Énergie bas coût + Franc compétitif — la réindustrialisation française explose !',
    effects: {
      gdpGrowthDelta: 0.7,
      unemploymentDelta: -1.0,
      currencyDelta: 12,
      inflationDelta: -1.6,
      budgetBalanceBn: 24,
      purchasingPowerDelta: 8,
    },
  },
  {
    id: 'combo_bouclier_industriel',
    name: 'Reconquête Productive',
    kind: 'synergy',
    requiredReforms: ['sov_exit_arhen', 'sov_tarifs_douane', 'tech_reindus'],
    description:
      'Énergie bon marché, protection douanière et gigafactories : le déficit commercial se résorbe à grande vitesse.',
    headline: 'SYNERGIE : La balance commerciale repasse dans le vert grâce au triptyque Énergie-Douanes-Usines.',
    effects: {
      gdpGrowthDelta: 0.55,
      unemploymentDelta: -0.95,
      techDelta: 10,
      budgetBalanceBn: 20,
    },
  },
  {
    id: 'combo_etat_efficace',
    name: 'République Agile',
    kind: 'synergy',
    requiredReforms: ['inst_digital_state', 'inst_decentralisation', 'inst_millefeuille'],
    description:
      'Administration numérisée et décentralisée sans doublons : chaque euro public produit enfin un résultat visible sur le terrain.',
    headline: 'SYNERGIE : Fin du mille-feuille administratif, les services locaux gagnent en efficacité.',
    effects: {
      budgetBalanceBn: 22,
      cohesionDelta: 8,
      tensionDelta: -10,
      gdpGrowthDelta: 0.25,
    },
  },

  // =========================================================
  // CATASTROPHES D'INCOHÉRENCE (6)
  // =========================================================
  {
    id: 'cat_liz_truss',
    name: 'Choc Obligataire (Effet Liz Truss)',
    kind: 'catastrophe',
    customCheck: 'liz_truss',
    description:
      'Baisse massive d’impôts combinée à une hausse des dépenses sans financement : les marchés obligataires paniquent et le spread OAT explose.',
    headline: 'ALERTE MARCHÉS : Panique obligataire à Paris ! L’effet « Liz Truss » fait flamber les taux.',
    recoveryHint: 'Ramener le déficit sous 4,8 % du PIB.',
    effects: {
      budgetBalanceBn: -28,
      euPressureDelta: 24,
      destitutionDelta: 18,
      gdpGrowthDelta: -0.6,
      popularityDelta: -10,
    },
  },
  {
    id: 'cat_mai_68',
    name: 'Mai 68 — Version 2.0',
    kind: 'catastrophe',
    customCheck: 'mai_68',
    description:
      'Passages en force répétés au 49.3 sous haute tension sociale : grève générale contagieuse qui paralyse transports, raffineries et écoles.',
    headline: 'CRISE MAJEURE : Grève générale reconductible ! La France entière se bloque.',
    recoveryHint: 'Faire redescendre la tension moyenne sous 46 et espacer les 49.3.',
    effects: {
      gdpGrowthDelta: -0.9,
      tensionDelta: 18,
      destitutionDelta: 22,
      popularityDelta: -14,
    },
  },
  {
    id: 'cat_fuite_cerveaux',
    name: 'Choc Fiscal sans Contrepartie',
    kind: 'catastrophe',
    customCheck: 'fuite_cerveaux',
    description:
      'Pression fiscale accrue imposée par ordonnances sans plan d’investissement ni dialogue : gel des embauches et départs de sièges sociaux.',
    headline: 'ALERTE ÉCO : Le climat des affaires dévisse, plusieurs groupes gèlent leurs projets.',
    recoveryHint: 'Adopter Dialogue Social, Réforme CIR ou Filières STEM pour compenser.',
    effects: {
      gdpGrowthDelta: -0.45,
      unemploymentDelta: 0.7,
      techDelta: -6,
    },
  },
  {
    id: 'cat_fracture_sociale',
    name: 'Fracture Sociale Aiguë',
    kind: 'catastrophe',
    customCheck: 'fracture_sociale',
    description:
      'Cumul de réformes perçues comme très inégalitaires sans amortisseur social : les territoires périphériques et les DROM s’embrasent.',
    headline: 'CRISE SOCIALE : Les cortèges dénoncent une « France à deux vitesses », blocages massifs.',
    recoveryHint: 'Adopter un amortisseur social (Aides, Hôpital/École, Pacte DROM) ou ramener la tension < 45.',
    effects: {
      tensionDelta: 16,
      cohesionDelta: -10,
      destitutionDelta: 14,
    },
  },
  {
    id: 'cat_boule_neige',
    name: 'Effet Boule de Neige de la Dette',
    kind: 'catastrophe',
    customCheck: 'debt_spiral',
    description:
      'La dette dépasse 132 % du PIB avec un déficit incontrôlé : la charge d’intérêts étouffe les autres ministères et Bruxelles exige une tutelle.',
    headline: 'URGENCE DETTE : La charge d’intérêts devient le 2e budget de l’État !',
    recoveryHint: 'Ramener la dette sous 127 % du PIB ou le déficit sous 3,5 %.',
    effects: {
      budgetBalanceBn: -22,
      euPressureDelta: 22,
      destitutionDelta: 15,
      gdpGrowthDelta: -0.4,
    },
  },
  {
    id: 'cat_hyperinflation',
    name: 'Spirale Dévaluation-Inflation',
    kind: 'catastrophe',
    customCheck: 'hyperinflation',
    description:
      'Hors zone euro, un déficit dérapant sans base énergétique/industrielle fait plonger le Nouveau Franc : les prix à la consommation s’emballent.',
    headline: 'CRISE MONÉTAIRE : Le Nouveau Franc décroche sur les marchés des changes, l’inflation s’envole !',
    recoveryHint: 'Ramener l’inflation sous 5,0 % et la monnaie au-dessus de 74.',
    effects: {
      currencyDelta: -14,
      inflationDelta: 4.5,
      purchasingPowerDelta: -14,
      tensionDelta: 16,
      destitutionDelta: 16,
    },
  },
];

export const COMBO_MAP: Record<string, ComboDef> = COMBOS.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<string, ComboDef>
);
