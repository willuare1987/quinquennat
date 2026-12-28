export type RegionId =
  | 'idf'
  | 'ara'
  | 'naq'
  | 'occ'
  | 'hdf'
  | 'ges'
  | 'paca'
  | 'pdl'
  | 'bre'
  | 'nor'
  | 'bfc'
  | 'cvl'
  | 'cor'
  | 'glp'
  | 'mtq'
  | 'guf'
  | 'reu'
  | 'myt';

export type MapLayer = 'tension' | 'unemployment' | 'growth' | 'services' | 'tech';

export type ReformCategory = 'institutions' | 'reforms' | 'stabilizers';

export type DoctrineBranch = 'social' | 'liberal' | 'tech' | 'sovereign' | 'institution' | 'stabilizer';

export type RegionalActionId =
  | 'local_industry'
  | 'local_services'
  | 'local_negotiate'
  | 'local_order'
  | 'local_pilot';

export type VoteProcedure = 'negotiation' | 'article493' | 'referendum';

export type BubbleType = 'cp' | 'crisis' | 'boom';

export type GameSpeed = 0 | 1 | 2 | 4;

export type DestitutionActionId = 'fuse_minister' | 'purge_blockage' | 'dissolve_assembly';

export type ScenarioId =
  | 'standard_2026'
  | 'debt_shock'
  | 'cohabitation'
  | 'energy_trade_shock'
  | 'absolute_majority'
  | 'france_1981'
  | 'france_2008'
  | 'france_2040';

export type TraitId =
  | 'bercy_inspector'
  | 'tribune'
  | 'state_engineer'
  | 'social_mediator'
  | 'spin_doctor';

export type RegionProfile = 'metro_tech' | 'industry' | 'pme_agri' | 'south_demo' | 'drom';

export interface RegionBaseline {
  id: RegionId;
  name: string;
  shortName: string;
  capital: string;
  isDrom: boolean;
  profile: RegionProfile;
  gdpShare: number; // fraction of national GDP (sum = 1)
  populationM: number;
  unemploymentRate: number; // % BIT (INSEE 2025)
  initialTension: number; // 0-100
  initialServices: number; // 0-100
  initialTech: number; // 0-100
  neighbors: RegionId[];
  socialSensitivity: number; // reaction to social cuts/gains
  liberalSensitivity: number; // reaction to business/tax cuts
  techSensitivity: number; // reaction to R&D/energy/industry
}

export interface RegionState {
  id: RegionId;
  gdpShare: number;
  localGrowth: number; // % annual
  unemployment: number; // %
  tension: number; // 0-100
  services: number; // 0-100
  tech: number; // 0-100
  strikeIntensity: number; // 0-100 (contagious red wave)
  boomIntensity: number; // 0-100 (contagious green wave)
  activeInvestments: RegionalActionId[];
  actionCooldownUntilDay: number;
}

export interface BudgetBreakdown {
  pensions: number;
  socialProtection: number;
  health: number;
  economyEnergy: number;
  educationResearch: number;
  debtInterest: number;
  defense: number;
  securityJustice: number;
  administration: number;
}

export type VoterBlocId = 'retirees' | 'workers' | 'business' | 'public_sector' | 'rural_drom';

export type VoterBlocs = Record<VoterBlocId, number>;

export type MutatorId = 'ironman_shocks' | 'ungovernable' | 'demographic_wall' | 'no_fuse';

export type ChallengeId =
  | 'zero_493'
  | 'franc_victory'
  | 'debt_under_100'
  | 'full_employment'
  | 'sixth_rep_win'
  | 'extreme_survivor';

export interface PensionPolicy {
  legalAge: 60 | 62 | 64 | 65 | 67;
  contributionYears: 40 | 42 | 43 | 45;
  indexation: 'full' | 'freeze_high' | 'under_index';
  pensionCap: 'none' | 'cap_4500' | 'cap_3500';
  contributionRateDelta: -1 | 0 | 1 | 2;
  financingSource: 'none' | 'capital_tax' | 'social_vat';
  penibility: 'strict' | 'standard' | 'generous';
  specialRegimesAbolished: boolean;
  capitalizationSharePct: 0 | 15 | 30;
}

export interface StateStaffPolicy {
  adminStaffDeltaPct: -20 | -10 | 0 | 10;
  fieldStaffDeltaPct: -10 | 0 | 10 | 20;
  indexPointPolicy: 'freeze' | 'inflation' | 'boost_5';
  agenciesCut: 'none' | 'rationalize' | 'radical';
}

export interface BudgetVoteState {
  year: number;
  deficitBn: number;
  deficitPct: number;
  pensionsBn: number;
  demandingBloc: VoterBlocId;
  concessionLabel: string;
  concessionCostBn: number;
}

export interface MacroState {
  gdpBn: number;
  gdpGrowthPct: number;
  debtBn: number;
  debtToGdpPct: number;
  deficitBn: number;
  deficitToGdpPct: number;
  spendingBn: number;
  revenueBn: number;
  taxRatePct: number;
  oatRatePct: number; // 10Y French yield
  unemploymentPct: number;
  purchasingPower: number; // 0-100
  cohesionServices: number; // 0-100
  sovereigntyTech: number; // 0-100
  popularity: number; // 0-100
  destitutionRisk: number; // 0-100 (100 = Game Over)
  assemblySeats: number; // out of 577 (289 = absolute majority)
  senateSupport: number; // 0-100 (<45 = Sénat hostile : navette parlementaire rallongée)
  euPressure: number; // 0-100
  inEurozone: boolean;
  currencyStrength: number; // 100 = parité Euro, <100 = dévaluation Nouveau Franc
  inflationPct: number; // % annuel
  energyPriceIndex: number; // 100 = tarif marché UE 2026 (<100 = énergie moins chère)
  pensionsPolicy: PensionPolicy;
  pensionDemographicDriftBn: number;
  stateStaffPolicy: StateStaffPolicy;
  voterBlocs: VoterBlocs;
  budget: BudgetBreakdown;
}

export interface MetricEffects {
  gdpGrowthDelta?: number; // percentage points
  unemploymentDelta?: number; // percentage points (negative = good)
  purchasingPowerDelta?: number;
  cohesionDelta?: number;
  techDelta?: number;
  tensionDelta?: number; // positive = more anger
  popularityDelta?: number;
  destitutionDelta?: number;
  euPressureDelta?: number;
  budgetBalanceBn?: number; // positive = reduces deficit, negative = increases deficit
  taxRateDelta?: number;
  cpGain?: number;
  energyPriceDelta?: number; // negative = énergie moins chère
  inflationDelta?: number;
  currencyDelta?: number;
}

export interface ReformAmendment {
  id: string;
  label: string;
  description: string;
  effectMultiplier: number; // e.g. 0.75 on long-term effects
  budgetDeltaBn: number; // extra cost (<0) or saving (>0)
  tensionDelta: number; // usually negative (calms opposition)
  cohesionDelta?: number;
  popularityDelta?: number;
}

export type ConstitutionalRule = 'abolish_493' | 'proportional_assembly' | 'sixth_republic' | 'exit_eurozone';

export interface ReformNode {
  id: string;
  name: string;
  shortName: string;
  category: ReformCategory;
  branch: DoctrineBranch;
  tier: 1 | 2 | 3;
  description: string;
  satiricalQuote: string;
  costCP: number;
  requires?: string[];
  conflictsWith?: string[];
  isMajor: boolean; // true = opens Vote Modal (Negotiation / 49.3 / Referendum)
  delayDays: number; // days to ramp up long-term effects
  baseSupport: number; // 0-100 baseline referendum/public support
  immediateEffects: MetricEffects;
  longTermEffects: MetricEffects;
  regionalBoost?: Partial<
    Record<RegionProfile | RegionId, { growth?: number; tension?: number; tech?: number; services?: number }>
  >;
  amendments?: [ReformAmendment, ReformAmendment];
  constitutionalRule?: ConstitutionalRule;
}

export interface ActiveReform {
  id: string;
  adoptedDay: number;
  procedure: VoteProcedure | 'direct';
  amendmentId?: string;
  effectMultiplier: number;
  extraBudgetBn: number;
  rampProgress: number; // 0 -> 1
  appliedImmediate: boolean;
}

export interface PendingLegislation {
  reformId: string;
  procedure: 'negotiation' | 'referendum';
  startedDay: number;
  durationDays: number;
  daysElapsed: number;
  amendmentId?: string;
  yesSharePct?: number; // for live referendum campaign
  campaignBoostUsed?: boolean;
  campaignYesBonus?: number;
}

export interface ComboDef {
  id: string;
  name: string;
  kind: 'synergy' | 'catastrophe';
  description: string;
  headline: string;
  recoveryHint?: string;
  requiredReforms?: string[];
  customCheck?: 'liz_truss' | 'mai_68' | 'debt_spiral' | 'fracture_sociale' | 'hyperinflation' | 'fuite_cerveaux';
  effects: MetricEffects;
}

export interface MapBubble {
  id: string;
  regionId: RegionId;
  type: BubbleType;
  label: string;
  createdDay: number;
  expiresDay: number;
  cpReward: number;
}

export interface ContagionLink {
  from: RegionId;
  to: RegionId;
  kind: 'strike' | 'boom' | 'corridor';
  intensity: number;
}

export interface CrisisChoice {
  id: string;
  label: string;
  description: string;
  costCP?: number;
  effects: MetricEffects;
  calmRegion?: boolean;
  requiresReform?: string[];
  requiresTrait?: TraitId;
  exclusiveTag?: string;
}

export interface CrisisEventDef {
  id: string;
  title: string;
  category: 'social' | 'economy' | 'eu' | 'energy' | 'tech' | 'politics';
  description: string;
  headline: string;
  minDay?: number;
  minStartYear?: number;
  isLateGameMega?: boolean;
  sectorImpact?: 'refinery' | 'transport' | 'agriculture' | 'hospital' | 'drom' | 'finance';
  triggerCondition?: (state: GameState) => boolean;
  targetRegionId?: RegionId;
  choices: CrisisChoice[];
}

export interface ActiveCrisis {
  eventId: string;
  title: string;
  category: CrisisEventDef['category'];
  description: string;
  headline: string;
  isLateGameMega?: boolean;
  sectorImpact?: CrisisEventDef['sectorImpact'];
  regionId?: RegionId;
  choices: CrisisChoice[];
  triggeredDay: number;
}

export interface CensureVoteState {
  reason: string;
  reformName?: string;
  forVotes: number; // target 289 to fall
  targetForVotes: number;
  countedSeats: number; // animates 0 -> 577
  resolved: boolean;
  fallen: boolean;
}

export interface ElectionPromise {
  id: string;
  label: string;
  description: string;
  checkMetric: 'deficit_under_3' | 'unemployment_under_7' | 'tech_over_65' | 'cohesion_over_65' | 'purchasing_over_65' | 'debt_stabilized';
}

export interface ElectionAn5State {
  score: number; // 0-100
  outcome: 'reelected_majority' | 'reelected_cohabitation' | 'defeated';
  newSeats: number;
  summary: string;
  availablePromises: ElectionPromise[];
  selectedPromises: string[];
  resolved: boolean;
}

export interface NewsItem {
  id: string;
  day: number;
  text: string;
  tone: 'neutral' | 'positive' | 'warning' | 'danger' | 'satire';
}

export interface ScenarioDef {
  id: ScenarioId;
  name: string;
  subtitle: string;
  era: 'actuel' | 'historique';
  startYear: number;
  difficulty: 'Facile' | 'Normal' | 'Difficile' | 'Extrême';
  description: string;
  initialSeats: number;
  initialSenateSupport: number;
  initialCP: number;
  oatOffset: number;
  tensionOffset: number;
  deficitOffsetBn: number;
  euPressureStart: number;
  overrideMacro?: Partial<{
    gdpBn: number;
    gdpGrowthPct: number;
    debtToGdpPct: number;
    deficitToGdpPct: number;
    unemploymentPct: number;
    inflationPct: number;
    inEurozone: boolean;
    pensionsBn: number;
    energyPriceIndex: number;
  }>;
}

export interface TraitDef {
  id: TraitId;
  name: string;
  role: string;
  description: string;
  unlockRequirement: string;
}

export interface EndingResult {
  id: string;
  title: string;
  subtitle: string;
  victory: boolean;
  grade: 'S' | 'A' | 'B' | 'C' | 'F';
  scoreTotal: number;
  scoreMultiplier: number;
  unlockedChallenges: ChallengeId[];
  summary: string;
  causeOfDefeat?: 'censure' | 'tutelle_eu' | 'general_strike' | 'election_an5' | 'hyperinflation';
  doctrineScores: {
    social: number;
    liberal: number;
    tech: number;
    sovereign: number;
  };
}

export interface SnapshotPoint {
  year: number;
  gdpGrowthPct: number;
  debtToGdpPct: number;
  deficitToGdpPct: number;
  unemploymentPct: number;
  purchasingPower: number;
  cohesionServices: number;
  sovereigntyTech: number;
  destitutionRisk: number;
  pensionsBn: number;
  inflationPct: number;
  currencyStrength: number;
  eventLabel?: string;
}

export interface GameState {
  seed: number;
  initialSeed: number;
  scenarioId: ScenarioId;
  startYear: number;
  weeklyChallengeKey: string | null;
  activeTraits: TraitId[];
  activeMutators: MutatorId[];
  day: number; // 0 .. 3650
  maxDays: number;
  speed: GameSpeed;
  politicalCapital: number;
  macro: MacroState;
  initialMacro: MacroState;
  regions: Record<RegionId, RegionState>;
  activeReforms: Record<string, ActiveReform>;
  pendingLegislation: PendingLegislation | null;
  triggeredCombos: string[];
  activeCatastrophes: string[];
  catastropheCooldownUntil: Record<string, number>;
  recentComboToast: string | null;
  recentRecoveryToast: string | null;
  bubbles: MapBubble[];
  contagionLinks: ContagionLink[];
  activeCrisis: ActiveCrisis | null;
  seenCrisisIds: string[];
  censureVote: CensureVoteState | null;
  budgetVote: BudgetVoteState | null;
  lastBudgetVoteYear: number;
  lastByElectionDay: number;
  lastSpontaneousCensureDay: number;
  electionAn5: ElectionAn5State | null;
  an5Promises: string[];
  article493Count: number;
  recent493Days: number[];
  constitutionalRules: ConstitutionalRule[];
  destitutionCooldowns: Record<DestitutionActionId, number>; // day when ready again
  ministerPenaltyUntilDay: number;
  news: NewsItem[];
  history: SnapshotPoint[];
  ending: EndingResult | null;
  // Counters for deterministic IDs
  nextBubbleSeq: number;
  nextNewsSeq: number;
  lastWeeklyTickDay: number;
  lastMonthlyTickDay: number;
  lastBubbleSpawnDay: number;
  lastCrisisCheckDay: number;
  highStrikeDays: number;
  euTutelleDays: number;
  hyperinflationDays: number;
}
