import { COMBO_MAP, COMBOS } from '../data/combos';
import { AMBIENT_NEWS, AN5_PROMISES, CRISIS_EVENTS, MUTATORS, SCENARIOS } from '../data/events';
import { FRANCE_MACRO_BASELINE, REGION_MAP, REGIONS_BASELINE } from '../data/franceBaseline';
import { REFORM_MAP } from '../data/reforms';
import type {
  ActiveReform,
  BubbleType,
  BudgetBreakdown,
  ChallengeId,
  ContagionLink,
  EndingResult,
  GameState,
  MacroState,
  MetricEffects,
  MutatorId,
  NewsItem,
  PensionPolicy,
  ReformNode,
  RegionId,
  RegionState,
  ScenarioDef,
  ScenarioId,
  SnapshotPoint,
  StateStaffPolicy,
  TraitId,
  VoterBlocId,
} from '../data/types';
import { clamp, nextRand, round1, round2 } from './rng';

export const MAX_DAYS = 3650; // 10 ans (2 quinquennats)
export const AN5_DAY = 1825;

export interface DifficultyTuning {
  cpCostMult: number;
  crisisIntervalDays: number;
  crisisChance: number;
  strikeSpreadMult: number;
  destitutionMult: number;
  an5PassScore: number;
  demoDriftPerYearBn: number;
  spontaneousCensureAt: number;
  deficitDecayFloor: number;
}

export function getDifficultyTuning(
  scenarioId: ScenarioId,
  activeMutators: MutatorId[] = []
): DifficultyTuning {
  const sc = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
  const map: Record<ScenarioDef['difficulty'], DifficultyTuning> = {
    Facile: {
      cpCostMult: 0.85,
      crisisIntervalDays: 210,
      crisisChance: 0.48,
      strikeSpreadMult: 0.72,
      destitutionMult: 0.75,
      an5PassScore: 34,
      demoDriftPerYearBn: 4.5,
      spontaneousCensureAt: 96,
      deficitDecayFloor: 0.1,
    },
    Normal: {
      cpCostMult: 1.0,
      crisisIntervalDays: 150,
      crisisChance: 0.62,
      strikeSpreadMult: 1.0,
      destitutionMult: 1.0,
      an5PassScore: 38,
      demoDriftPerYearBn: 6.5,
      spontaneousCensureAt: 88,
      deficitDecayFloor: 0.25,
    },
    Difficile: {
      cpCostMult: 1.18,
      crisisIntervalDays: 105,
      crisisChance: 0.76,
      strikeSpreadMult: 1.45,
      destitutionMult: 1.32,
      an5PassScore: 46,
      demoDriftPerYearBn: 8.2,
      spontaneousCensureAt: 74,
      deficitDecayFloor: 0.85,
    },
    Extrême: {
      cpCostMult: 1.28,
      crisisIntervalDays: 82,
      crisisChance: 0.85,
      strikeSpreadMult: 1.72,
      destitutionMult: 1.55,
      an5PassScore: 50,
      demoDriftPerYearBn: 9.8,
      spontaneousCensureAt: 68,
      deficitDecayFloor: 1.0,
    },
  };
  const base = { ...map[sc.difficulty] };
  if (activeMutators.includes('ironman_shocks')) {
    base.crisisIntervalDays = Math.round(base.crisisIntervalDays * 0.55);
    base.crisisChance = Math.min(0.95, base.crisisChance + 0.16);
  }
  if (activeMutators.includes('demographic_wall')) {
    base.demoDriftPerYearBn = Math.max(base.demoDriftPerYearBn, 13.0);
  }
  if (activeMutators.includes('no_fuse')) {
    base.cpCostMult = round2(base.cpCostMult * 1.15);
  }
  return base;
}

export function computePensionImpact(
  policy: PensionPolicy,
  driftBn: number,
  day: number,
  basePensionsBn = 405
): {
  totalPensionsBn: number;
  netBudgetDeltaBn: number;
  growthMod: number;
  powerMod: number;
  cohesionMod: number;
  oatDiscount: number;
  blocDeltas: { retirees: number; workers: number; business: number; public_sector: number };
} {
  const scale = basePensionsBn / 405;
  const ageSaving = (policy.legalAge - 64) * 13.5 * scale;
  const yearsSaving = (policy.contributionYears - 43) * 7.5 * scale;
  const indexSaving =
    (policy.indexation === 'under_index' ? 17 : policy.indexation === 'freeze_high' ? 9 : 0) * scale;
  const pensionCapSaving =
    (policy.pensionCap === 'cap_3500' ? 14 : policy.pensionCap === 'cap_4500' ? 7 : 0) * scale;
  const contribRevenue = policy.contributionRateDelta * 13 * scale;
  const financingRevenue =
    (policy.financingSource === 'capital_tax' ? 15 : policy.financingSource === 'social_vat' ? 19 : 0) * scale;
  const penibilityDelta =
    (policy.penibility === 'strict' ? 6 : policy.penibility === 'generous' ? -9 : 0) * scale;
  const specialSaving = (policy.specialRegimesAbolished ? 7 : 0) * scale;
  const capMaturity = clamp(day / 2190, 0, 1);
  const capSaving =
    (policy.capitalizationSharePct === 30
      ? -7 * (1 - capMaturity) + 24 * capMaturity
      : policy.capitalizationSharePct === 15
        ? -3.5 * (1 - capMaturity) + 12 * capMaturity
        : 0) * scale;

  const pensionSpendReduction =
    ageSaving + yearsSaving + indexSaving + pensionCapSaving + penibilityDelta + specialSaving + capSaving;

  const floor = Math.round(basePensionsBn * 0.6);
  const totalPensionsBn = round1(Math.max(floor, basePensionsBn + driftBn - pensionSpendReduction));
  const actualSpendReduction = round1(basePensionsBn + driftBn - totalPensionsBn);
  const netBudgetDeltaBn = round1(actualSpendReduction + contribRevenue + financingRevenue - driftBn);

  const growthMod =
    -policy.contributionRateDelta * 0.14 -
    (policy.financingSource === 'capital_tax' ? 0.18 : 0) +
    (policy.capitalizationSharePct === 30 ? 0.28 : policy.capitalizationSharePct === 15 ? 0.14 : 0) +
    (policy.legalAge >= 65 ? 0.12 : policy.legalAge <= 62 ? -0.1 : 0);

  const powerMod =
    -policy.contributionRateDelta * 2.3 -
    (policy.financingSource === 'social_vat' ? 3.8 : 0) -
    (policy.indexation === 'under_index' ? 4.5 : policy.indexation === 'freeze_high' ? 1.8 : 0) +
    (policy.legalAge <= 62 ? 3 : 0);

  const cohesionMod =
    (policy.legalAge <= 62 ? 5 : policy.legalAge >= 67 ? -6 : policy.legalAge === 65 ? -2.5 : 0) +
    (policy.penibility === 'generous' ? 4.5 : policy.penibility === 'strict' ? -4 : 0) -
    (policy.indexation === 'under_index' ? 4 : 0) -
    (policy.specialRegimesAbolished ? 2 : 0);

  const oatDiscount =
    (policy.legalAge >= 65 ? 0.15 : 0) +
    (policy.contributionYears >= 45 ? 0.1 : 0) +
    (policy.capitalizationSharePct >= 15 ? 0.18 : 0) +
    (policy.indexation !== 'full' ? 0.08 : 0);

  const blocDeltas = {
    retirees:
      -(policy.indexation === 'under_index' ? 18 : policy.indexation === 'freeze_high' ? 8 : 0) -
      (policy.pensionCap === 'cap_3500' ? 14 : policy.pensionCap === 'cap_4500' ? 6 : 0) +
      (policy.financingSource === 'capital_tax' ? 4 : 0),
    workers:
      -(policy.legalAge - 64) * 5.5 -
      (policy.contributionYears - 43) * 3.5 +
      (policy.penibility === 'generous' ? 7 : policy.penibility === 'strict' ? -6 : 0) -
      (policy.financingSource === 'social_vat' ? 7 : 0) -
      policy.contributionRateDelta * 3,
    business:
      (policy.legalAge - 64) * 3.5 +
      (policy.capitalizationSharePct >= 15 ? 7 : 0) -
      policy.contributionRateDelta * 5 -
      (policy.financingSource === 'capital_tax' ? 10 : 0) +
      (policy.financingSource === 'social_vat' ? 5 : 0),
    public_sector:
      -(policy.specialRegimesAbolished ? 12 : 0) -
      (policy.legalAge - 64) * 3.5 +
      (policy.penibility === 'generous' ? 5 : 0),
  };

  return {
    totalPensionsBn,
    netBudgetDeltaBn,
    growthMod,
    powerMod,
    cohesionMod,
    oatDiscount,
    blocDeltas,
  };
}

export function projectPensionTrajectory(
  policy: PensionPolicy,
  currentDay: number,
  currentDriftBn: number,
  scenarioId: ScenarioId,
  activeMutators: MutatorId[] = [],
  baselinePolicy?: PensionPolicy,
  startYear = 2027,
  basePensionsBn = 405
): {
  points: { year: number; statusQuoBn: number; proposedBn: number; effectiveNetBn: number; netSavingBn: number }[];
  cumulative10YrDeltaBn: number;
} {
  const tuning = getDifficultyTuning(scenarioId, activeMutators);
  const scale = basePensionsBn / 405;
  const elapsedYears = Math.floor(currentDay / 365);
  const points: { year: number; statusQuoBn: number; proposedBn: number; effectiveNetBn: number; netSavingBn: number }[] = [];
  let cumulative = 0;

  for (let y = 0; y <= 10; y++) {
    const simDay = currentDay + y * 365;
    const simDrift = currentDriftBn + y * tuning.demoDriftPerYearBn * scale;
    const baseCalc = baselinePolicy
      ? computePensionImpact(baselinePolicy, simDrift, simDay, basePensionsBn)
      : null;
    const statusQuoBn = baseCalc ? baseCalc.totalPensionsBn : round1(basePensionsBn + simDrift);
    const calc = computePensionImpact(policy, simDrift, simDay, basePensionsBn);
    const netSavingBn = baseCalc
      ? round1(calc.netBudgetDeltaBn - baseCalc.netBudgetDeltaBn)
      : round1(calc.netBudgetDeltaBn + simDrift);
    const effectiveNetBn = round1(Math.max(Math.round(basePensionsBn * 0.5), statusQuoBn - netSavingBn));
    if (y > 0) cumulative += netSavingBn;
    points.push({
      year: startYear + elapsedYears + y,
      statusQuoBn,
      proposedBn: calc.totalPensionsBn,
      effectiveNetBn,
      netSavingBn,
    });
  }

  return {
    points,
    cumulative10YrDeltaBn: round1(cumulative),
  };
}

export function isBudget493Abolished(state: GameState): boolean {
  return (
    state.constitutionalRules.includes('abolish_493') &&
    state.activeReforms['inst_abolish_493']?.amendmentId !== 'am_493_budget'
  );
}

export function computeReferendumTargetYes(state: GameState, reform: ReformNode): number {
  const tribuneBonus = state.activeTraits.includes('tribune') ? 9 : 0;
  const citoyenBonus = state.activeReforms['inst_citoyen'] ? 6 : 0;
  const popFactor = (state.macro.popularity - 40) * 0.42;
  return round1(clamp(reform.baseSupport + popFactor + tribuneBonus + citoyenBonus - 11, 18, 86));
}

export function computeAn5ElectionScore(state: GameState): {
  score: number;
  passScore: number;
  majorityThreshold: number;
} {
  const m = state.macro;
  const init = state.initialMacro;
  const tuning = getDifficultyTuning(state.scenarioId, state.activeMutators);
  const powerScore = (m.purchasingPower - init.purchasingPower) * 1.1;
  const cohesionScore = (m.cohesionServices - init.cohesionServices) * 0.9;
  const unempScore = (init.unemploymentPct - m.unemploymentPct) * 6.5;
  const growthScore = (m.gdpGrowthPct - init.gdpGrowthPct) * 8;
  const deficitPenalty = Math.max(0, m.deficitToGdpPct - 5.8) * 6;
  const score = round1(
    clamp(
      46 + powerScore + cohesionScore + unempScore + growthScore + (m.popularity - 38) * 0.65 - deficitPenalty,
      12,
      92
    )
  );
  const majorityThreshold = Math.max(54, tuning.an5PassScore + 14);
  return { score, passScore: tuning.an5PassScore, majorityThreshold };
}

export function computeStateStaffImpact(
  policy: StateStaffPolicy,
  baseBudget?: BudgetBreakdown
): {
  adminBn: number;
  fieldDeltaBn: number;
  netBudgetDeltaBn: number;
  cohesionMod: number;
  growthMod: number;
  powerMod: number;
  blocDeltas: { public_sector: number; rural_drom: number; business: number; workers: number };
} {
  const baseAdmin = baseBudget?.administration ?? 239;
  const scale = baseAdmin / 239;
  const adminSavingFromStaff = -(policy.adminStaffDeltaPct / 100) * 110 * scale;
  const agencySaving =
    (policy.agenciesCut === 'radical' ? 25 : policy.agenciesCut === 'rationalize' ? 13 : 0) * scale;
  const adminBn = round1(Math.max(Math.round(baseAdmin * 0.62), baseAdmin - adminSavingFromStaff - agencySaving));

  const fieldCostBn = (policy.fieldStaffDeltaPct / 10) * 16 * scale;
  const indexPointCostBn =
    (policy.indexPointPolicy === 'freeze' ? -11 : policy.indexPointPolicy === 'boost_5' ? 14 : 0) * scale;

  const netBudgetDeltaBn = round1(adminSavingFromStaff + agencySaving - fieldCostBn - indexPointCostBn);

  const cohesionMod =
    (policy.fieldStaffDeltaPct / 10) * 7.5 -
    (policy.adminStaffDeltaPct < -10 ? 2 : 0) -
    (policy.agenciesCut === 'radical' ? 2.5 : 0) +
    (policy.indexPointPolicy === 'boost_5' ? 3 : policy.indexPointPolicy === 'freeze' ? -2.5 : 0);

  const growthMod =
    (policy.agenciesCut === 'radical' ? 0.22 : policy.agenciesCut === 'rationalize' ? 0.12 : 0) +
    (policy.fieldStaffDeltaPct > 0 ? 0.12 : policy.fieldStaffDeltaPct < 0 ? -0.15 : 0);

  const powerMod =
    policy.indexPointPolicy === 'boost_5' ? 3.5 : policy.indexPointPolicy === 'freeze' ? -2.5 : 0;

  const blocDeltas = {
    public_sector:
      (policy.indexPointPolicy === 'boost_5' ? 15 : policy.indexPointPolicy === 'freeze' ? -14 : 0) +
      (policy.fieldStaffDeltaPct / 10) * 6 +
      (policy.adminStaffDeltaPct / 10) * 5 -
      (policy.agenciesCut === 'radical' ? 9 : policy.agenciesCut === 'rationalize' ? 3 : 0),
    rural_drom: (policy.fieldStaffDeltaPct / 10) * 8 - (policy.agenciesCut === 'radical' ? 5 : 0),
    business:
      (policy.agenciesCut === 'radical' ? 11 : policy.agenciesCut === 'rationalize' ? 6 : 0) -
      (policy.adminStaffDeltaPct / 10) * 4,
    workers: (policy.fieldStaffDeltaPct / 10) * 3.5 + (policy.indexPointPolicy === 'boost_5' ? 2 : 0),
  };

  return {
    adminBn,
    fieldDeltaBn: round1(fieldCostBn),
    netBudgetDeltaBn,
    cohesionMod,
    growthMod,
    powerMod,
    blocDeltas,
  };
}

export function cloneMacro(m: MacroState): MacroState {
  return {
    ...m,
    pensionsPolicy: { ...m.pensionsPolicy },
    stateStaffPolicy: { ...m.stateStaffPolicy },
    voterBlocs: { ...m.voterBlocs },
    budget: { ...m.budget },
  };
}

export function pushNews(
  state: GameState,
  text: string,
  tone: NewsItem['tone'] = 'neutral'
): void {
  const item: NewsItem = {
    id: `n-${state.nextNewsSeq++}`,
    day: state.day,
    text,
    tone,
  };
  state.news = [item, ...state.news].slice(0, 40);
}

export function createSnapshot(state: GameState, eventLabel?: string): SnapshotPoint {
  return {
    year: round1(state.day / 365),
    gdpGrowthPct: round2(state.macro.gdpGrowthPct),
    debtToGdpPct: round1(state.macro.debtToGdpPct),
    deficitToGdpPct: round1(state.macro.deficitToGdpPct),
    unemploymentPct: round1(state.macro.unemploymentPct),
    purchasingPower: round1(state.macro.purchasingPower),
    cohesionServices: round1(state.macro.cohesionServices),
    sovereigntyTech: round1(state.macro.sovereigntyTech),
    destitutionRisk: round1(state.macro.destitutionRisk),
    pensionsBn: round1(state.macro.budget.pensions),
    inflationPct: round1(state.macro.inflationPct),
    currencyStrength: round1(state.macro.currencyStrength),
    eventLabel,
  };
}

export function createInitialState(
  scenarioId: ScenarioId = 'standard_2026',
  activeTraits: TraitId[] = [],
  seed = 20261227,
  activeMutators: MutatorId[] = [],
  weeklyChallengeKey: string | null = null
): GameState {
  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
  const macro = cloneMacro(FRANCE_MACRO_BASELINE);

  if (scenario.overrideMacro) {
    const ov = scenario.overrideMacro;
    if (ov.gdpBn !== undefined) {
      macro.gdpBn = ov.gdpBn;
      const scale = ov.gdpBn / FRANCE_MACRO_BASELINE.gdpBn;
      macro.revenueBn = round1(FRANCE_MACRO_BASELINE.revenueBn * scale);
      macro.budget.socialProtection = round1(FRANCE_MACRO_BASELINE.budget.socialProtection * scale);
      macro.budget.health = round1(FRANCE_MACRO_BASELINE.budget.health * scale);
      macro.budget.economyEnergy = round1(FRANCE_MACRO_BASELINE.budget.economyEnergy * scale);
      macro.budget.educationResearch = round1(FRANCE_MACRO_BASELINE.budget.educationResearch * scale);
      macro.budget.debtInterest = round1(FRANCE_MACRO_BASELINE.budget.debtInterest * scale);
      macro.budget.defense = round1(FRANCE_MACRO_BASELINE.budget.defense * scale);
      macro.budget.securityJustice = round1(FRANCE_MACRO_BASELINE.budget.securityJustice * scale);
      macro.budget.administration = round1(FRANCE_MACRO_BASELINE.budget.administration * scale);
    }
    if (ov.gdpGrowthPct !== undefined) macro.gdpGrowthPct = ov.gdpGrowthPct;
    if (ov.debtToGdpPct !== undefined) {
      macro.debtToGdpPct = ov.debtToGdpPct;
      macro.debtBn = round1((macro.gdpBn * ov.debtToGdpPct) / 100);
    }
    if (ov.deficitToGdpPct !== undefined) {
      macro.deficitToGdpPct = ov.deficitToGdpPct;
      macro.deficitBn = round1((macro.gdpBn * ov.deficitToGdpPct) / 100);
    }
    if (ov.unemploymentPct !== undefined) macro.unemploymentPct = ov.unemploymentPct;
    if (ov.inflationPct !== undefined) macro.inflationPct = ov.inflationPct;
    if (ov.inEurozone !== undefined) macro.inEurozone = ov.inEurozone;
    if (ov.pensionsBn !== undefined) {
      macro.budget.pensions = ov.pensionsBn;
    }
    macro.pensionDemographicDriftBn = 0;
    if (ov.energyPriceIndex !== undefined) macro.energyPriceIndex = ov.energyPriceIndex;
  } else {
    macro.deficitBn = round1(macro.deficitBn + scenario.deficitOffsetBn);
    macro.deficitToGdpPct = round1((macro.deficitBn / macro.gdpBn) * 100);
  }

  macro.assemblySeats = activeMutators.includes('ungovernable')
    ? Math.min(145, scenario.initialSeats)
    : scenario.initialSeats;
  macro.senateSupport = scenario.initialSenateSupport;
  macro.oatRatePct = round2(
    macro.oatRatePct +
      scenario.oatOffset -
      (activeTraits.includes('bercy_inspector') ? 0.3 : 0)
  );
  if (scenario.overrideMacro) {
    const initEffectiveRate = 0.0175 + Math.max(0, (macro.oatRatePct - 2.2) * 0.0045);
    macro.budget.debtInterest = round1(macro.debtBn * initEffectiveRate);
    const budgetSum = round1(Object.values(macro.budget).reduce((acc, v) => acc + v, 0));
    macro.spendingBn = budgetSum;
    macro.revenueBn = round1(Math.max(100, budgetSum - macro.deficitBn));
  } else {
    macro.spendingBn = round1(macro.revenueBn + macro.deficitBn);
  }
  macro.euPressure = scenario.euPressureStart;

  const regions = {} as Record<RegionId, RegionState>;
  for (const r of REGIONS_BASELINE) {
    regions[r.id] = {
      id: r.id,
      gdpShare: r.gdpShare,
      localGrowth: macro.gdpGrowthPct,
      unemployment: r.unemploymentRate,
      tension: clamp(r.initialTension + scenario.tensionOffset, 5, 95),
      services: r.initialServices,
      tech: r.initialTech,
      strikeIntensity: r.initialTension + scenario.tensionOffset > 52 ? 12 : 0,
      boomIntensity: r.initialTech > 65 ? 10 : 0,
      activeInvestments: [],
      actionCooldownUntilDay: 0,
    };
  }

  const state: GameState = {
    seed,
    initialSeed: seed,
    scenarioId: scenario.id,
    startYear: scenario.startYear,
    weeklyChallengeKey,
    activeTraits: [...activeTraits],
    activeMutators: [...activeMutators],
    day: 0,
    maxDays: MAX_DAYS,
    speed: 1,
    politicalCapital: scenario.initialCP,
    macro,
    initialMacro: cloneMacro(macro),
    regions,
    activeReforms: {},
    pendingLegislation: null,
    triggeredCombos: [],
    activeCatastrophes: [],
    catastropheCooldownUntil: {},
    recentComboToast: null,
    recentRecoveryToast: null,
    bubbles: [],
    contagionLinks: [],
    activeCrisis: null,
    seenCrisisIds: [],
    censureVote: null,
    budgetVote: null,
    lastBudgetVoteYear: 0,
    lastByElectionDay: 0,
    lastSpontaneousCensureDay: -400,
    electionAn5: null,
    an5Promises: [],
    article493Count: 0,
    recent493Days: [],
    constitutionalRules: [],
    destitutionCooldowns: {
      fuse_minister: 0,
      purge_blockage: 0,
      dissolve_assembly: 0,
    },
    ministerPenaltyUntilDay: 0,
    news: [],
    history: [],
    ending: null,
    nextBubbleSeq: 1,
    nextNewsSeq: 1,
    lastWeeklyTickDay: 0,
    lastMonthlyTickDay: 0,
    lastBubbleSpawnDay: 0,
    lastCrisisCheckDay: 0,
    highStrikeDays: 0,
    euTutelleDays: 0,
    hyperinflationDays: 0,
  };

  state.history.push(createSnapshot(state));
  pushNews(
    state,
    `Investiture officielle (${scenario.name}) — Dette : ${macro.debtToGdpPct}% PIB, Déficit : ${macro.deficitToGdpPct}%, Chômage : ${macro.unemploymentPct}%.`,
    'neutral'
  );
  pushNews(
    state,
    'Bercy vous remet les clés d’un coffre légèrement creux et un café très serré.',
    'satire'
  );

  return state;
}

export function applyImmediateEffects(
  state: GameState,
  effects: MetricEffects,
  multiplier = 1
): void {
  const m = state.macro;
  if (effects.cpGain) {
    state.politicalCapital = Math.max(0, state.politicalCapital + Math.round(effects.cpGain * multiplier));
  }
  if (effects.popularityDelta) {
    m.popularity = clamp(m.popularity + effects.popularityDelta * multiplier, 0, 100);
  }
  if (effects.destitutionDelta) {
    m.destitutionRisk = clamp(m.destitutionRisk + effects.destitutionDelta * multiplier, 0, 100);
  }
  if (effects.euPressureDelta) {
    m.euPressure = clamp(m.euPressure + effects.euPressureDelta * multiplier, 0, 100);
  }
  if (effects.purchasingPowerDelta) {
    m.purchasingPower = clamp(m.purchasingPower + effects.purchasingPowerDelta * multiplier, 0, 100);
  }
  if (effects.cohesionDelta) {
    m.cohesionServices = clamp(m.cohesionServices + effects.cohesionDelta * multiplier, 0, 100);
  }
  if (effects.techDelta) {
    const techMult = state.activeTraits.includes('state_engineer') && effects.techDelta > 0 ? 1.2 : 1;
    m.sovereigntyTech = clamp(m.sovereigntyTech + effects.techDelta * multiplier * techMult, 0, 100);
  }
  if (effects.tensionDelta) {
    const delta = effects.tensionDelta * multiplier;
    for (const r of Object.values(state.regions)) {
      const base = REGION_MAP[r.id];
      const sens = delta > 0 ? base.socialSensitivity : 1;
      r.tension = clamp(r.tension + delta * sens, 0, 100);
      if (delta >= 8 && r.tension > 60) {
        r.strikeIntensity = clamp(r.strikeIntensity + delta * 0.9, 0, 100);
      } else if (delta <= -6) {
        r.strikeIntensity = clamp(r.strikeIntensity + delta * 0.8, 0, 100);
      }
    }
  }
  if (effects.budgetBalanceBn) {
    // Effet ponctuel de trésorerie sur la dette (1 an proratisé à 25%) ou ajustement immédiat
    m.debtBn = round1(Math.max(20, m.debtBn - effects.budgetBalanceBn * 0.25 * multiplier));
    m.debtToGdpPct = round1((m.debtBn / m.gdpBn) * 100);
  }
  if (effects.gdpGrowthDelta) {
    m.gdpGrowthPct = clamp(m.gdpGrowthPct + effects.gdpGrowthDelta * 0.35 * multiplier, -5, 6);
  }
  if (effects.unemploymentDelta) {
    m.unemploymentPct = clamp(m.unemploymentPct + effects.unemploymentDelta * 0.35 * multiplier, 2.5, 22);
  }
  if (effects.energyPriceDelta) {
    m.energyPriceIndex = round1(clamp(m.energyPriceIndex + effects.energyPriceDelta * 0.55 * multiplier, 42, 160));
  }
  if (effects.currencyDelta) {
    m.currencyStrength = round1(clamp(m.currencyStrength + effects.currencyDelta * multiplier, 40, 120));
  }
  if (effects.inflationDelta) {
    m.inflationPct = round1(clamp(m.inflationPct + effects.inflationDelta * multiplier, 0.2, 24));
  }
}

export function getAverageRegionMetric(
  state: GameState,
  key: 'tension' | 'services' | 'tech' | 'strikeIntensity' | 'boomIntensity'
): number {
  const vals = Object.values(state.regions);
  const sum = vals.reduce((acc, r) => acc + r[key], 0);
  return sum / vals.length;
}

export function getWeightedRegionMetric(
  state: GameState,
  key: 'tension' | 'services' | 'tech' | 'strikeIntensity' | 'boomIntensity',
  weight: 'gdp' | 'pop' = 'pop'
): number {
  let weightedSum = 0;
  let totalWeight = 0;
  for (const r of Object.values(state.regions)) {
    const w = weight === 'gdp' ? r.gdpShare : REGION_MAP[r.id].populationM;
    weightedSum += r[key] * w;
    totalWeight += w;
  }
  return totalWeight > 0 ? weightedSum / totalWeight : 0;
}

function getCorridorBonuses(state: GameState): {
  indCount: number;
  techCount: number;
  srvCount: number;
  links: ContagionLink[];
} {
  const links: ContagionLink[] = [];
  const seen = new Set<string>();
  let indCount = 0;
  let techCount = 0;
  let srvCount = 0;

  for (const r of Object.values(state.regions)) {
    if (r.activeInvestments.length === 0) continue;
    const base = REGION_MAP[r.id];
    for (const nId of base.neighbors) {
      const pairKey = r.id < nId ? `${r.id}:${nId}` : `${nId}:${r.id}`;
      if (seen.has(pairKey)) continue;
      const neighbor = state.regions[nId];
      const hasInd =
        r.activeInvestments.includes('local_industry') &&
        neighbor.activeInvestments.includes('local_industry');
      const hasPilot =
        r.activeInvestments.includes('local_pilot') &&
        neighbor.activeInvestments.includes('local_pilot');
      const hasSrv =
        r.activeInvestments.includes('local_services') &&
        neighbor.activeInvestments.includes('local_services');
      if (hasInd || hasPilot || hasSrv) {
        seen.add(pairKey);
        if (hasInd) indCount++;
        if (hasPilot) techCount++;
        if (hasSrv) srvCount++;
        links.push({ from: r.id, to: nId, kind: 'corridor', intensity: hasInd && hasPilot ? 100 : 70 });
      }
    }
  }
  return { indCount, techCount, srvCount, links: links.slice(0, 6) };
}

function checkCatastropheRecovery(state: GameState): void {
  if (state.activeCatastrophes.length === 0) return;
  const adoptedIds = new Set(Object.keys(state.activeReforms));
  const avgTension = getWeightedRegionMetric(state, 'tension', 'pop');
  const recent493 = state.recent493Days.filter((d) => state.day - d <= 540).length;
  const stillActive: string[] = [];

  for (const cid of state.activeCatastrophes) {
    // Durée minimale avant levée (évite levée instantanée le même mois)
    if (state.day < (state.catastropheCooldownUntil?.[cid] ?? 0)) {
      stillActive.push(cid);
      continue;
    }

    let recovered = false;
    if (cid === 'cat_liz_truss') {
      recovered = state.macro.deficitToGdpPct < 4.8;
    } else if (cid === 'cat_mai_68') {
      recovered = avgTension < 46 && recent493 < 2;
    } else if (cid === 'cat_fuite_cerveaux') {
      recovered =
        adoptedIds.has('stab_dialogue_social') ||
        adoptedIds.has('tech_cir_brevets') ||
        adoptedIds.has('tech_stem');
    } else if (cid === 'cat_fracture_sociale') {
      const hasCushion =
        adoptedIds.has('soc_aides_unifiees') ||
        adoptedIds.has('stab_dialogue_social') ||
        adoptedIds.has('stab_logement') ||
        adoptedIds.has('soc_hopital_ecole') ||
        adoptedIds.has('stab_plan_drom');
      recovered = hasCushion || avgTension < 45;
    } else if (cid === 'cat_boule_neige') {
      recovered = state.macro.debtToGdpPct < 127 || state.macro.deficitToGdpPct < 3.5;
    } else if (cid === 'cat_hyperinflation') {
      recovered = state.macro.inflationPct < 5.0 && state.macro.currencyStrength > 74;
    }

    if (recovered) {
      const def = COMBO_MAP[cid];
      state.recentRecoveryToast = cid;
      state.catastropheCooldownUntil = {
        ...(state.catastropheCooldownUntil ?? {}),
        [cid]: state.day + 365,
      };
      state.politicalCapital = round1(Math.min(120, state.politicalCapital + 10));
      state.macro.destitutionRisk = round1(clamp(state.macro.destitutionRisk - 8, 0, 100));
      pushNews(
        state,
        `CRISE SURMONTÉE : « ${def?.name ?? cid} » est levée ! (+10 CP, -8 % risque de censure).`,
        'positive'
      );
    } else {
      stillActive.push(cid);
    }
  }

  state.activeCatastrophes = stillActive;
}

function checkCombos(state: GameState): void {
  const adoptedIds = new Set(Object.keys(state.activeReforms));
  const avgTension = getWeightedRegionMetric(state, 'tension', 'pop');

  for (const combo of COMBOS) {
    if (combo.kind === 'synergy') {
      if (state.triggeredCombos.includes(combo.id)) continue;
    } else {
      if (state.activeCatastrophes.includes(combo.id)) continue;
      if (state.day < (state.catastropheCooldownUntil?.[combo.id] ?? 0)) continue;
    }

    let match = false;
    if (combo.requiredReforms && combo.requiredReforms.length > 0) {
      match = combo.requiredReforms.every((id) => adoptedIds.has(id));
    } else if (combo.customCheck === 'fuite_cerveaux') {
      const hasTrio =
        adoptedIds.has('soc_tax_capital') &&
        adoptedIds.has('soc_smic_salaires') &&
        adoptedIds.has('inst_ordonnances');
      const hasOffset =
        adoptedIds.has('stab_dialogue_social') ||
        adoptedIds.has('tech_cir_brevets') ||
        adoptedIds.has('tech_stem');
      match = hasTrio && !hasOffset;
    } else if (combo.customCheck === 'liz_truss') {
      const taxCut = adoptedIds.has('lib_baisse_charges') || adoptedIds.has('lib_flat_tax') || adoptedIds.has('lib_choc_fiscal');
      const bigSpend = adoptedIds.has('soc_aides_unifiees') || adoptedIds.has('soc_revenu_universel') || adoptedIds.has('soc_hopital_ecole');
      match = taxCut && bigSpend && state.macro.deficitToGdpPct > 6.8 && !adoptedIds.has('stab_fraude_fiscale');
    } else if (combo.customCheck === 'mai_68') {
      const recent493 = state.recent493Days.filter((d) => state.day - d <= 540).length;
      match = recent493 >= 3 && avgTension >= 62;
    } else if (combo.customCheck === 'debt_spiral') {
      // Délai de grâce 180 jours (évite mort scriptée immédiate sur 2040)
      match = state.day >= 180 && state.macro.debtToGdpPct >= 132 && state.macro.deficitToGdpPct >= 6.4;
    } else if (combo.customCheck === 'fracture_sociale') {
      const hasLiberalTrio =
        adoptedIds.has('lib_flexisecurite') &&
        adoptedIds.has('lib_capitalisation') &&
        adoptedIds.has('lib_flat_tax');
      const hasCushion =
        adoptedIds.has('soc_aides_unifiees') ||
        adoptedIds.has('stab_dialogue_social') ||
        adoptedIds.has('stab_logement') ||
        adoptedIds.has('soc_hopital_ecole') ||
        adoptedIds.has('stab_plan_drom');
      match = hasLiberalTrio && !hasCushion;
    } else if (combo.customCheck === 'hyperinflation') {
      match =
        !state.macro.inEurozone &&
        state.macro.currencyStrength < 66 &&
        state.macro.deficitToGdpPct > 6.4;
    }

    if (match) {
      if (!state.triggeredCombos.includes(combo.id)) {
        state.triggeredCombos.push(combo.id);
      }
      if (combo.kind === 'catastrophe' && !state.activeCatastrophes.includes(combo.id)) {
        state.activeCatastrophes.push(combo.id);
        state.catastropheCooldownUntil = {
          ...(state.catastropheCooldownUntil ?? {}),
          [combo.id]: state.day + 60,
        };
      }
      state.recentComboToast = combo.id;
      applyImmediateEffects(state, combo.effects, 0.7);
      pushNews(
        state,
        combo.headline,
        combo.kind === 'synergy' ? 'positive' : 'danger'
      );

      if (combo.kind === 'synergy') {
        for (const rid of ['idf', 'ara', 'occ'] as RegionId[]) {
          state.regions[rid].boomIntensity = clamp(state.regions[rid].boomIntensity + 30, 0, 100);
        }
      } else {
        for (const rid of ['idf', 'hdf', 'nor'] as RegionId[]) {
          state.regions[rid].strikeIntensity = clamp(state.regions[rid].strikeIntensity + 32, 0, 100);
        }
      }
    }
  }
}

function updateRegionalContagion(state: GameState): void {
  const tuning = getDifficultyTuning(state.scenarioId, state.activeMutators);
  const mediatorFactor = state.activeTraits.includes('social_mediator') ? 0.5 : 1;
  const dialogueFactor = state.activeReforms['stab_dialogue_social'] ? 0.65 : 1;
  const links: ContagionLink[] = [];

  const nextStrikeDelta: Partial<Record<RegionId, number>> = {};
  const nextBoomDelta: Partial<Record<RegionId, number>> = {};

  for (const r of Object.values(state.regions)) {
    const base = REGION_MAP[r.id];

    // Génération spontanée de grève si tension haute, essoufflement naturel sinon
    if (r.tension > 68) {
      r.strikeIntensity = clamp(
        r.strikeIntensity + (r.tension - 64) * 0.14 * mediatorFactor * dialogueFactor * tuning.strikeSpreadMult,
        0,
        100
      );
    } else if (r.tension < 48) {
      r.strikeIntensity = clamp(r.strikeIntensity - 4.5, 0, 100);
    } else if (r.tension < 60) {
      r.strikeIntensity = clamp(r.strikeIntensity - 2.6, 0, 100);
    } else {
      r.strikeIntensity = clamp(r.strikeIntensity - 1.2, 0, 100);
    }

    // Génération spontanée de boom si croissance/tech fortes
    if (r.localGrowth > 1.8 || r.tech > 68) {
      r.boomIntensity = clamp(r.boomIntensity + 2.4, 0, 100);
    } else {
      r.boomIntensity = clamp(r.boomIntensity - 1.2, 0, 100);
    }

    // Propagation vers les voisins
    for (const nId of base.neighbors) {
      const neighbor = state.regions[nId];
      if (r.strikeIntensity > 38 && neighbor.strikeIntensity < r.strikeIntensity - 8) {
        const transfer = (r.strikeIntensity - 30) * 0.08 * mediatorFactor * dialogueFactor * tuning.strikeSpreadMult;
        nextStrikeDelta[nId] = (nextStrikeDelta[nId] ?? 0) + transfer;
        links.push({ from: r.id, to: nId, kind: 'strike', intensity: r.strikeIntensity });
      }
      if (r.boomIntensity > 42 && neighbor.boomIntensity < r.boomIntensity - 8) {
        const transfer = (r.boomIntensity - 34) * 0.07;
        nextBoomDelta[nId] = (nextBoomDelta[nId] ?? 0) + transfer;
        links.push({ from: r.id, to: nId, kind: 'boom', intensity: r.boomIntensity });
      }
    }
  }

  for (const [id, d] of Object.entries(nextStrikeDelta) as [RegionId, number][]) {
    state.regions[id].strikeIntensity = clamp(state.regions[id].strikeIntensity + d, 0, 100);
    state.regions[id].tension = clamp(state.regions[id].tension + d * 0.35, 0, 100);
  }
  for (const [id, d] of Object.entries(nextBoomDelta) as [RegionId, number][]) {
    state.regions[id].boomIntensity = clamp(state.regions[id].boomIntensity + d, 0, 100);
    state.regions[id].tech = clamp(state.regions[id].tech + d * 0.15, 0, 100);
  }

  const corridor = getCorridorBonuses(state);
  // Garder les liens les plus visibles (max 14 flux + max 6 corridors)
  state.contagionLinks = [
    ...links.sort((a, b) => b.intensity - a.intensity).slice(0, 14),
    ...corridor.links,
  ];
}

function spawnBubbles(state: GameState): void {
  // Expiration des anciennes bulles (si bulle crise expirée -> petite hausse tension)
  const kept = [];
  for (const b of state.bubbles) {
    if (state.day >= b.expiresDay) {
      if (b.type === 'crisis') {
        state.regions[b.regionId].tension = clamp(state.regions[b.regionId].tension + 4, 0, 100);
        state.regions[b.regionId].strikeIntensity = clamp(state.regions[b.regionId].strikeIntensity + 7, 0, 100);
      }
    } else {
      kept.push(b);
    }
  }
  state.bubbles = kept;

  if (state.bubbles.length >= 4 || state.day - state.lastBubbleSpawnDay < 22) {
    return;
  }

  const r1 = nextRand(state.seed);
  state.seed = r1.nextSeed;
  const r2 = nextRand(state.seed);
  state.seed = r2.nextSeed;

  const regionIds = Object.keys(state.regions) as RegionId[];
  // Pondérer les crises sur régions tendues, booms sur régions dynamiques
  const tenseRegions = regionIds.filter((id) => state.regions[id].tension > 52);
  const boomRegions = regionIds.filter((id) => state.regions[id].boomIntensity > 25 || state.regions[id].tech > 60);

  let type: BubbleType = 'cp';
  let regionId = regionIds[Math.floor(r1.value * regionIds.length)];
  let label = 'Soutien local';
  let cpReward = state.activeTraits.includes('spin_doctor') ? 6 : 4;

  if (r2.value < 0.36 && tenseRegions.length > 0) {
    type = 'crisis';
    regionId = tenseRegions[Math.floor(r1.value * tenseRegions.length)];
    label = 'Foyer de tension';
    cpReward = 3;
  } else if (r2.value > 0.72 && boomRegions.length > 0) {
    type = 'boom';
    regionId = boomRegions[Math.floor(r1.value * boomRegions.length)];
    label = 'Retombée éco';
    cpReward = 4;
  }

  // Éviter 2 bulles sur la même région
  if (state.bubbles.some((b) => b.regionId === regionId)) return;

  state.bubbles.push({
    id: `b-${state.nextBubbleSeq++}`,
    regionId,
    type,
    label,
    createdDay: state.day,
    expiresDay: state.day + 55,
    cpReward,
  });
  state.lastBubbleSpawnDay = state.day;
}

function monthlyMacroTick(state: GameState): void {
  const m = state.macro;
  const init = state.initialMacro;
  const base = FRANCE_MACRO_BASELINE;
  const gdpScale = init.gdpBn / base.gdpBn;
  const pensionScale = init.budget.pensions / 405;
  const tuning = getDifficultyTuning(state.scenarioId, state.activeMutators);

  // Dérive démographique mensuelle réelle des retraites + impact État/Fonctionnaires (ancrés sur le scénario)
  m.pensionDemographicDriftBn = round2(m.pensionDemographicDriftBn + (tuning.demoDriftPerYearBn * pensionScale) / 12);
  const pensionCalc = computePensionImpact(
    m.pensionsPolicy,
    m.pensionDemographicDriftBn,
    state.day,
    init.budget.pensions
  );
  const staffCalc = computeStateStaffImpact(m.stateStaffPolicy, init.budget);

  // 1. Agréger tous les effets structurels actifs pondérés par rampProgress
  const baseGrowth =
    init.gdpGrowthPct < 0
      ? init.gdpGrowthPct + (0.3 - init.gdpGrowthPct) * Math.min(1, state.day / 1200)
      : init.gdpGrowthPct;
  let targetGrowth = baseGrowth + pensionCalc.growthMod + staffCalc.growthMod;
  let targetUnempDelta = 0;
  let reformBudgetDeltaBn = 0;
  let targetPurchasing = init.purchasingPower + pensionCalc.powerMod + staffCalc.powerMod;
  let targetCohesion = init.cohesionServices + pensionCalc.cohesionMod + staffCalc.cohesionMod;
  let targetTech = init.sovereigntyTech;
  let targetTaxRate = init.taxRatePct + m.pensionsPolicy.contributionRateDelta * 0.45;
  let passiveEuDelta = 0;
  let passiveTensionDrift = 0;
  let passiveDestitutionMod = 0;
  let targetPopMod = 0;
  let targetEnergyIndex = init.energyPriceIndex;
  let targetInflationMod = 0;
  let targetCurrencyMod = 0;

  // Bonus des corridors régionaux actifs (Industrie, Tech & Services)
  const corridor = getCorridorBonuses(state);
  targetGrowth += Math.min(0.4, corridor.indCount * 0.1);
  targetTech += Math.min(8, corridor.techCount * 2);
  targetCohesion += Math.min(7.5, corridor.srvCount * 2.5);

  // Bonus trait Inspecteur des Finances
  if (state.activeTraits.includes('bercy_inspector')) {
    reformBudgetDeltaBn += 6;
  }

  for (const ar of Object.values(state.activeReforms)) {
    const def = REFORM_MAP[ar.id];
    if (!def) continue;
    const p = ar.rampProgress;
    const mult = ar.effectMultiplier;
    const imm = def.immediateEffects;
    const lt = def.longTermEffects;

    const budgetIm = (imm.budgetBalanceBn ?? 0) * (1 - p);
    const budgetLt = (lt.budgetBalanceBn ?? 0) * p * mult + ar.extraBudgetBn * Math.max(0.25, p);
    reformBudgetDeltaBn += budgetIm + budgetLt;

    targetGrowth += (lt.gdpGrowthDelta ?? 0) * p * mult;
    targetUnempDelta += (lt.unemploymentDelta ?? 0) * p * mult;
    targetPurchasing += (lt.purchasingPowerDelta ?? 0) * p * mult;
    targetCohesion += (lt.cohesionDelta ?? 0) * p * mult;

    const techTraitMult = state.activeTraits.includes('state_engineer') && def.branch === 'tech' ? 1.2 : 1;
    targetTech += (lt.techDelta ?? 0) * p * mult * techTraitMult;
    targetTaxRate += ((imm.taxRateDelta ?? 0) + (lt.taxRateDelta ?? 0) * p) * mult;
    passiveEuDelta += (lt.euPressureDelta ?? 0) * p * 0.04;
    passiveTensionDrift += (lt.tensionDelta ?? 0) * p * 0.05;
    passiveDestitutionMod += (lt.destitutionDelta ?? 0) * p * 0.03;
    targetPopMod += (lt.popularityDelta ?? 0) * p * mult;
    targetEnergyIndex += (lt.energyPriceDelta ?? 0) * p * mult;
    targetInflationMod += (lt.inflationDelta ?? 0) * p * mult;
    targetCurrencyMod += (lt.currencyDelta ?? 0) * p * mult;
  }

  // 2. Effets permanents des synergies déclenchées et des catastrophes ENCORE actives
  const activeEffectIds = [
    ...state.triggeredCombos.filter((id) => COMBO_MAP[id]?.kind === 'synergy'),
    ...state.activeCatastrophes,
  ];
  for (const comboId of activeEffectIds) {
    const combo = COMBO_MAP[comboId];
    if (!combo) continue;
    targetGrowth += combo.effects.gdpGrowthDelta ?? 0;
    targetUnempDelta += combo.effects.unemploymentDelta ?? 0;
    reformBudgetDeltaBn += combo.effects.budgetBalanceBn ?? 0;
    targetPurchasing += (combo.effects.purchasingPowerDelta ?? 0) * 0.8;
    targetCohesion += (combo.effects.cohesionDelta ?? 0) * 0.8;
    targetTech += (combo.effects.techDelta ?? 0) * 0.8;
    passiveEuDelta += (combo.effects.euPressureDelta ?? 0) * 0.05;
    passiveTensionDrift += (combo.effects.tensionDelta ?? 0) * 0.04;
    targetInflationMod += (combo.effects.inflationDelta ?? 0) * 0.7;
    targetCurrencyMod += (combo.effects.currencyDelta ?? 0) * 0.7;
  }

  const structuralBudgetDeltaBn =
    pensionCalc.netBudgetDeltaBn + staffCalc.netBudgetDeltaBn + reformBudgetDeltaBn * gdpScale;

  // Indice énergie, monnaie et inflation (ancrés sur init)
  m.energyPriceIndex = round1(
    m.energyPriceIndex + (clamp(targetEnergyIndex, 45, 145) - m.energyPriceIndex) * 0.16
  );

  const energyGrowthBonus = (init.energyPriceIndex - m.energyPriceIndex) * 0.011;
  const energyInflationBonus = (m.energyPriceIndex - init.energyPriceIndex) * 0.028;

  if (!m.inEurozone) {
    // Scénario historique hors euro dès J0 (1981) : ancrage monnaie plus élevé qu'une sortie brutale de l'euro
    const fxBase = init.inEurozone ? 78 : 96;
    const desiredCurrency = clamp(
      fxBase +
        targetCurrencyMod +
        (m.sovereigntyTech - init.sovereigntyTech) * 0.35 +
        (init.energyPriceIndex - m.energyPriceIndex) * 0.18 -
        Math.max(0, m.deficitToGdpPct - (init.inEurozone ? 4.2 : 3.4)) * 3.8,
      42,
      110
    );
    m.currencyStrength = round1(m.currencyStrength + (desiredCurrency - m.currencyStrength) * 0.1);
  } else {
    m.currencyStrength = 100;
  }

  const ruralFrondeInfl = m.voterBlocs.rural_drom < 22 ? 0.25 : 0;
  const currencyInflationDrag = !m.inEurozone ? Math.max(0, (100 - m.currencyStrength) * 0.14) : 0;
  const baseInfl =
    !init.inEurozone && init.inflationPct > 4
      ? init.inflationPct * Math.max(0.45, 1 - state.day / 2200)
      : init.inflationPct;
  const desiredInflation = clamp(
    baseInfl + targetInflationMod + energyInflationBonus + currencyInflationDrag + ruralFrondeInfl,
    0.4,
    22
  );
  m.inflationPct = round1(m.inflationPct + (desiredInflation - m.inflationPct) * 0.15);

  if (state.day < state.ministerPenaltyUntilDay) {
    targetGrowth -= 0.15;
  }

  // 3. Impact des grèves et des booms pondérés par le PIB régional
  const avgStrike = getWeightedRegionMetric(state, 'strikeIntensity', 'gdp');
  const avgBoom = getWeightedRegionMetric(state, 'boomIntensity', 'gdp');
  const strikeGrowthDrag = avgStrike > 18 ? -(avgStrike - 18) * 0.025 : 0;
  const boomGrowthBoost = avgBoom > 15 ? (avgBoom - 15) * 0.01 : 0;

  // Fronde (<22%) et Dividende (>=72%) des blocs d'électeurs
  const blocGrowthMod =
    (m.voterBlocs.business < 22 ? -0.18 : m.voterBlocs.business >= 72 ? 0.18 : 0);
  const blocCohesionMod =
    (m.voterBlocs.public_sector < 22 ? -1.8 : m.voterBlocs.public_sector >= 72 ? 1.8 : 0) +
    (m.voterBlocs.retirees >= 72 ? 1.2 : 0);
  const blocPowerMod = m.voterBlocs.workers >= 72 ? 1.0 : 0;
  const blocTensionMod =
    (m.voterBlocs.retirees < 22 ? 0.3 : 0) +
    (m.voterBlocs.workers < 22 ? 0.35 : m.voterBlocs.workers >= 72 ? -0.35 : 0) +
    (m.voterBlocs.public_sector < 22 ? 0.25 : m.voterBlocs.public_sector >= 72 ? -0.25 : 0);
  passiveTensionDrift += blocTensionMod;
  targetCohesion += blocCohesionMod;
  targetPurchasing += blocPowerMod;

  const humanCapitalBoost = ((m.sovereigntyTech - 48) * 0.012 + (m.cohesionServices - 54) * 0.008);

  const desiredGrowth = clamp(
    targetGrowth + strikeGrowthDrag + boomGrowthBoost + humanCapitalBoost + energyGrowthBonus + blocGrowthMod,
    -4.5,
    5.4
  );
  m.gdpGrowthPct = round2(m.gdpGrowthPct + (desiredGrowth - m.gdpGrowthPct) * 0.18);

  // 4. Évolution PIB mensuelle (taux réel + inflation réelle)
  const nominalAnnualGrowth = (m.gdpGrowthPct + clamp(m.inflationPct * 0.85, 0.4, 9)) / 100;
  m.gdpBn = round1(m.gdpBn * (1 + nominalAnnualGrowth / 12));

  // 5. Chômage national (ancré sur init)
  const okunDelta = -(m.gdpGrowthPct - Math.max(0.4, init.gdpGrowthPct)) * 0.42;
  const desiredUnemp = clamp(init.unemploymentPct + targetUnempDelta + okunDelta, 3.2, 18.5);
  m.unemploymentPct = round2(m.unemploymentPct + (desiredUnemp - m.unemploymentPct) * 0.12);

  // 6. Taux OAT 10 ans & charge de la dette
  const debtRef = Math.max(115, init.debtToGdpPct);
  const debtSpread = Math.max(0, (m.debtToGdpPct - debtRef) * 0.045);
  const deficitSpread = Math.max(0, (m.deficitToGdpPct - 3.0) * 0.16);
  const euSpread = m.euPressure > 70 ? (m.euPressure - 70) * 0.018 : 0;
  const credibilityDiscount =
    (state.activeReforms['inst_pluriannuel'] ? 0.25 : 0) +
    (state.activeReforms['stab_gestion_dette'] ? 0.3 : 0) +
    (state.activeReforms['stab_diplomatie_ue'] ? 0.15 : 0) +
    (state.activeTraits.includes('bercy_inspector') ? 0.3 : 0) +
    pensionCalc.oatDiscount;

  const scenario = SCENARIOS.find((s) => s.id === state.scenarioId) ?? SCENARIOS[0];
  const desiredOat = !m.inEurozone
    ? clamp(2.4 + Math.max(0, (m.inflationPct - 3.5) * 0.18) - credibilityDiscount * 0.4, 1.9, 6.8)
    : clamp(
        2.65 + scenario.oatOffset * 0.6 + debtSpread + deficitSpread + euSpread - credibilityDiscount,
        1.8,
        7.5
      );
  m.oatRatePct = round2(m.oatRatePct + (desiredOat - m.oatRatePct) * 0.15);

  const effectiveDebtRate = 0.0175 + Math.max(0, (m.oatRatePct - 2.2) * 0.0045);
  const interestBn = round1(m.debtBn * effectiveDebtRate);
  m.budget.debtInterest = interestBn;

  // 7. Recettes, Dépenses, Déficit et Dette (ancrés sur init)
  m.taxRatePct = round1(clamp(m.taxRatePct + (targetTaxRate - m.taxRatePct) * 0.15, 34, 52));
  const gdpRatio = m.gdpBn / Math.max(1, init.gdpBn);
  const unempCostDeltaBn = (m.unemploymentPct - init.unemploymentPct) * 7.5 * gdpScale;
  const interestDeltaBn = interestBn - init.budget.debtInterest;

  const baseRevenueScaled = init.revenueBn * gdpRatio * (m.taxRatePct / Math.max(1, init.taxRatePct));
  const spendScale = 1 + (gdpRatio - 1) * 0.62;
  const baseSpendingScaled = init.spendingBn * spendScale + unempCostDeltaBn + interestDeltaBn;

  m.budget.pensions = round1(pensionCalc.totalPensionsBn * spendScale);
  m.budget.administration = round1(staffCalc.adminBn * spendScale);
  m.budget.health = round1((init.budget.health + staffCalc.fieldDeltaBn * 0.45) * spendScale);
  m.budget.educationResearch = round1((init.budget.educationResearch + staffCalc.fieldDeltaBn * 0.35) * spendScale);
  m.budget.securityJustice = round1((init.budget.securityJustice + staffCalc.fieldDeltaBn * 0.2) * spendScale);
  m.budget.socialProtection = round1(Math.max(40, init.budget.socialProtection * spendScale + unempCostDeltaBn));
  m.budget.economyEnergy = round1(init.budget.economyEnergy * spendScale);
  m.budget.defense = round1(init.budget.defense * spendScale);
  m.budget.debtInterest = interestBn;

  const scenarioDeficitDecay = scenario.overrideMacro
    ? 0
    : scenario.deficitOffsetBn * Math.max(tuning.deficitDecayFloor, 1 - state.day / 2500);
  const netDeficitBn =
    baseSpendingScaled - baseRevenueScaled - structuralBudgetDeltaBn + scenarioDeficitDecay;

  m.deficitBn = round1(clamp(netDeficitBn, -90, 380));
  m.revenueBn = round1(Math.max(100, baseRevenueScaled + Math.max(0, structuralBudgetDeltaBn * 0.45)));
  m.spendingBn = round1(Math.max(100, m.revenueBn + m.deficitBn));
  m.deficitToGdpPct = round1((m.deficitBn / Math.max(1, m.gdpBn)) * 100);

  m.debtBn = round1(Math.max(20, m.debtBn + m.deficitBn / 12));
  m.debtToGdpPct = round1((m.debtBn / Math.max(1, m.gdpBn)) * 100);

  // 8. Pression UE
  if (!m.inEurozone) {
    m.euPressure = 0;
  } else {
    const euTargetDrift =
      (m.deficitToGdpPct > 3.2 ? (m.deficitToGdpPct - 3.2) * 0.95 : -1.8) +
      (m.debtToGdpPct > 125 ? 0.9 : -0.3) +
      passiveEuDelta;
    m.euPressure = round1(clamp(m.euPressure + euTargetDrift, 0, 100));
  }

  // 9. Indicateurs qualité de vie / souveraineté
  const inflationPowerPenalty = Math.max(0, (m.inflationPct - Math.max(3.0, init.inflationPct * 0.9)) * 2.2);
  const growthPowerBonus =
    (m.gdpGrowthPct - init.gdpGrowthPct) * 3.5 - (m.unemploymentPct - init.unemploymentPct) * 1.4 - inflationPowerPenalty;
  m.purchasingPower = round1(
    clamp(m.purchasingPower + (clamp(targetPurchasing + growthPowerBonus, 10, 98) - m.purchasingPower) * 0.14, 0, 100)
  );
  m.cohesionServices = round1(
    clamp(m.cohesionServices + (clamp(targetCohesion, 10, 98) - m.cohesionServices) * 0.14, 0, 100)
  );
  m.sovereigntyTech = round1(
    clamp(m.sovereigntyTech + (clamp(targetTech, 10, 98) - m.sovereigntyTech) * 0.14, 0, 100)
  );

  // 10. Mise à jour des 18 régions
  const ruralFronde = m.voterBlocs.rural_drom < 22;
  for (const r of Object.values(state.regions)) {
    const rb = REGION_MAP[r.id];
    let regGrowthMod = 0;
    let regTensionMod = 0;
    let regServicesMod = 0;
    let regTechMod = 0;

    if (ruralFronde && (rb.isDrom || rb.profile === 'pme_agri')) {
      regTensionMod += 0.3;
    }

    if (r.activeInvestments.includes('local_industry')) {
      regGrowthMod += 0.45;
      regTechMod += 5;
    }
    if (r.activeInvestments.includes('local_services')) {
      regServicesMod += 11;
      regTensionMod -= 0.7;
    }
    if (r.activeInvestments.includes('local_pilot')) {
      regTechMod += 11;
      regGrowthMod += 0.25;
    }

    for (const ar of Object.values(state.activeReforms)) {
      const def = REFORM_MAP[ar.id];
      if (!def?.regionalBoost) continue;
      const boostProfile = def.regionalBoost[rb.profile];
      const boostDirect = def.regionalBoost[rb.id];
      for (const b of [boostProfile, boostDirect]) {
        if (!b) continue;
        regGrowthMod += (b.growth ?? 0) * ar.rampProgress;
        regTensionMod += (b.tension ?? 0) * ar.rampProgress * 0.08;
        regServicesMod += (b.services ?? 0) * ar.rampProgress;
        regTechMod += (b.tech ?? 0) * ar.rampProgress;
      }
    }

    r.localGrowth = round2(m.gdpGrowthPct * (0.7 + rb.liberalSensitivity * 0.3) + regGrowthMod - r.strikeIntensity * 0.015);
    const desiredRegUnemp = clamp(
      rb.unemploymentRate + (m.unemploymentPct - init.unemploymentPct) * (rb.isDrom ? 1.25 : 1) - regGrowthMod * 0.8,
      2.5,
      32
    );
    r.unemployment = round1(r.unemployment + (desiredRegUnemp - r.unemployment) * 0.18);

    const desiredRegServices = clamp(rb.initialServices + (m.cohesionServices - init.cohesionServices) + regServicesMod, 10, 98);
    r.services = round1(r.services + (desiredRegServices - r.services) * 0.16);

    const desiredRegTech = clamp(rb.initialTech + (m.sovereigntyTech - init.sovereigntyTech) * rb.techSensitivity + regTechMod, 10, 98);
    r.tech = round1(r.tech + (desiredRegTech - r.tech) * 0.16);

    const localMisery =
      (r.unemployment - rb.unemploymentRate) * 0.8 +
      (52 - m.purchasingPower) * 0.055 +
      (50 - r.services) * 0.04;
    r.tension = round1(
      clamp(r.tension + (localMisery + passiveTensionDrift + regTensionMod) * rb.socialSensitivity * 0.5, 4, 100)
    );
  }

  // 11. Calcul des 5 Blocs d'électeurs -> Popularité nationale réelle & Risque de Destitution
  const avgTension = getWeightedRegionMetric(state, 'tension', 'pop');
  const dromAndRuralRegions = Object.values(state.regions).filter(
    (r) => REGION_MAP[r.id].isDrom || REGION_MAP[r.id].profile === 'pme_agri'
  );
  const avgRuralServices =
    dromAndRuralRegions.reduce((s, r) => s + r.services, 0) / Math.max(1, dromAndRuralRegions.length);

  const desiredRetirees = clamp(
    46 +
      (m.cohesionServices - 52) * 0.7 -
      (m.inflationPct - 2.0) * 4.5 +
      pensionCalc.blocDeltas.retirees +
      (m.inEurozone ? 0 : (m.currencyStrength - 90) * 0.35),
    6,
    94
  );
  const desiredWorkers = clamp(
    38 +
      (m.purchasingPower - 50) * 0.95 -
      (m.unemploymentPct - 8.0) * 5.2 +
      pensionCalc.blocDeltas.workers +
      staffCalc.blocDeltas.workers,
    6,
    94
  );
  const desiredBusiness = clamp(
    44 +
      (m.gdpGrowthPct - 0.5) * 10 -
      (m.taxRatePct - 43.6) * 4.5 +
      (100 - m.energyPriceIndex) * 0.45 +
      pensionCalc.blocDeltas.business +
      staffCalc.blocDeltas.business,
    6,
    94
  );
  const desiredPublic = clamp(
    38 +
      (m.cohesionServices - 52) * 0.85 +
      pensionCalc.blocDeltas.public_sector +
      staffCalc.blocDeltas.public_sector,
    6,
    94
  );
  const desiredRural = clamp(
    36 +
      (avgRuralServices - 48) * 0.9 +
      (m.purchasingPower - 50) * 0.55 +
      (100 - m.energyPriceIndex) * 0.35 +
      staffCalc.blocDeltas.rural_drom -
      (m.inflationPct - 2.0) * 2.5,
    6,
    94
  );

  m.voterBlocs.retirees = round1(m.voterBlocs.retirees + (desiredRetirees - m.voterBlocs.retirees) * 0.16);
  m.voterBlocs.workers = round1(m.voterBlocs.workers + (desiredWorkers - m.voterBlocs.workers) * 0.16);
  m.voterBlocs.business = round1(m.voterBlocs.business + (desiredBusiness - m.voterBlocs.business) * 0.16);
  m.voterBlocs.public_sector = round1(
    m.voterBlocs.public_sector + (desiredPublic - m.voterBlocs.public_sector) * 0.16
  );
  m.voterBlocs.rural_drom = round1(m.voterBlocs.rural_drom + (desiredRural - m.voterBlocs.rural_drom) * 0.16);

  const blocWeightedPop =
    m.voterBlocs.retirees * 0.22 +
    m.voterBlocs.workers * 0.28 +
    m.voterBlocs.business * 0.14 +
    m.voterBlocs.public_sector * 0.18 +
    m.voterBlocs.rural_drom * 0.18;

  const desiredPop = clamp(blocWeightedPop + targetPopMod - Math.max(0, avgTension - 52) * 0.3, 5, 92);
  m.popularity = round1(m.popularity + (desiredPop - m.popularity) * 0.18);

  // Sénat : sensible aux territoires ruraux, aux entreprises, à la décentralisation et à la tenue du déficit
  const desiredSenate = clamp(
    24 +
      m.voterBlocs.rural_drom * 0.45 +
      m.voterBlocs.business * 0.3 +
      (m.voterBlocs.rural_drom >= 72 ? 6 : m.voterBlocs.rural_drom < 22 ? -6 : 0) +
      (state.activeReforms['inst_decentralisation'] ? 10 : 0) -
      (state.activeReforms['inst_millefeuille'] ? 7 : 0) -
      Math.max(0, m.deficitToGdpPct - 4.0) * 3.5,
    10,
    90
  );
  m.senateSupport = round1(m.senateSupport + (desiredSenate - m.senateSupport) * 0.1);

  const seatVulnerability = m.assemblySeats < 289 ? (289 - m.assemblySeats) * 0.015 : -0.6;
  const constCalm =
    (state.constitutionalRules.includes('abolish_493') ? -0.9 : 0) +
    (state.constitutionalRules.includes('sixth_republic') ? -1.4 : 0) +
    (state.constitutionalRules.includes('proportional_assembly') ? -0.6 : 0);
  const mediatorCalm = state.activeTraits.includes('social_mediator') ? -0.45 : 0;

  const rawDrift =
    (avgTension > 56 ? (avgTension - 56) * 0.14 : -0.75) +
    (m.popularity < 26 ? (26 - m.popularity) * 0.12 : -0.45) +
    (m.euPressure > 82 ? 1.1 : 0) +
    (avgStrike > 42 ? (avgStrike - 42) * 0.1 : 0) +
    seatVulnerability +
    constCalm +
    mediatorCalm +
    passiveDestitutionMod;

  const destitutionDrift = rawDrift > 0 ? rawDrift * tuning.destitutionMult : rawDrift;
  m.destitutionRisk = round1(clamp(m.destitutionRisk + destitutionDrift, 0, 100));

  // 12. Vérifier combos, sorties de catastrophes et conditions de défaite extrêmes
  checkCombos(state);
  checkCatastropheRecovery(state);

  if (avgStrike >= 68) {
    state.highStrikeDays += 30;
  } else {
    state.highStrikeDays = Math.max(0, state.highStrikeDays - 15);
  }

  if (m.inEurozone && m.euPressure >= 96 && m.debtToGdpPct >= 134) {
    state.euTutelleDays += 30;
  } else {
    state.euTutelleDays = Math.max(0, state.euTutelleDays - 15);
  }

  if (!m.inEurozone && m.currencyStrength < 52 && m.inflationPct > 10.5) {
    state.hyperinflationDays += 30;
  } else {
    state.hyperinflationDays = Math.max(0, state.hyperinflationDays - 15);
  }

  if (m.destitutionRisk >= 100 && !state.censureVote && !state.ending) {
    state.censureVote = {
      reason: 'Crise de régime maximale : l’Assemblée dépose une motion de destitution/censure.',
      forVotes: 0,
      targetForVotes: 305,
      countedSeats: 0,
      resolved: false,
      fallen: false,
    };
    state.speed = 0;
  } else if (
    m.destitutionRisk >= tuning.spontaneousCensureAt &&
    m.assemblySeats < 289 &&
    state.day - state.lastSpontaneousCensureDay >= 270 &&
    !state.censureVote &&
    !state.ending
  ) {
    // En Difficile / Extrême / Cohabitation, l'opposition dépose une censure spontanée sans attendre un 49.3 !
    state.lastSpontaneousCensureDay = state.day;
    const oppSeats = 577 - m.assemblySeats;
    const cohesion = clamp(0.68 + (m.destitutionRisk / 100) * 0.24, 0.65, 0.96);
    state.censureVote = {
      reason: 'Motion de censure spontanée de l’opposition !',
      forVotes: 0,
      targetForVotes: Math.round(clamp(oppSeats * cohesion, 120, 460)),
      countedSeats: 0,
      resolved: false,
      fallen: false,
    };
    state.speed = 0;
    pushNews(state, 'ASSEMBLÉE : L’opposition profite de la crise pour déposer une motion de censure spontanée !', 'danger');
  } else if (state.euTutelleDays >= 90 && !state.ending) {
    state.ending = buildDefeatEnding(state, 'tutelle_eu');
    state.speed = 0;
  } else if (state.hyperinflationDays >= 90 && !state.ending) {
    state.ending = buildDefeatEnding(state, 'hyperinflation');
    state.speed = 0;
  } else if (state.highStrikeDays >= 90 && !state.ending) {
    state.ending = buildDefeatEnding(state, 'general_strike');
    state.speed = 0;
  }

  // Snapshot tous les 180 jours (immuable)
  if (state.day % 180 < 30 && state.history[state.history.length - 1]?.year < round1(state.day / 365)) {
    state.history = [...state.history, createSnapshot(state)];
  }
}

function maybeTriggerCrisisOrAmbientNews(state: GameState): void {
  if (state.activeCrisis || state.censureVote || state.budgetVote || state.electionAn5 || state.ending) return;
  const tuning = getDifficultyTuning(state.scenarioId, state.activeMutators);
  if (state.day - state.lastCrisisCheckDay < tuning.crisisIntervalDays) return;
  state.lastCrisisCheckDay = state.day;

  const r1 = nextRand(state.seed);
  state.seed = r1.nextSeed;

  if (r1.value < tuning.crisisChance) {
    const eligible = CRISIS_EVENTS.filter(
      (e) =>
        !state.seenCrisisIds.includes(e.id) &&
        (e.minDay ?? 0) <= state.day &&
        (!e.minStartYear || state.startYear >= e.minStartYear) &&
        (!e.triggerCondition || e.triggerCondition(state))
    );
    if (eligible.length > 0) {
      const lateMegas = eligible.filter((e) => e.isLateGameMega);
      const pool = lateMegas.length > 0 && state.day >= 2050 ? lateMegas : eligible;
      const r2 = nextRand(state.seed);
      state.seed = r2.nextSeed;
      const ev = pool[Math.floor(r2.value * pool.length)];
      state.seenCrisisIds.push(ev.id);
      state.activeCrisis = {
        eventId: ev.id,
        title: ev.title,
        category: ev.category,
        description: ev.description,
        headline: ev.headline,
        isLateGameMega: ev.isLateGameMega,
        sectorImpact: ev.sectorImpact,
        regionId: ev.targetRegionId,
        choices: ev.choices,
        triggeredDay: state.day,
      };
      if (ev.sectorImpact === 'refinery') {
        state.macro.inflationPct = round1(clamp(state.macro.inflationPct + 0.5, 0.2, 22));
      } else if (ev.sectorImpact === 'agriculture') {
        state.macro.inflationPct = round1(clamp(state.macro.inflationPct + 0.4, 0.2, 22));
        state.macro.voterBlocs.rural_drom = round1(clamp(state.macro.voterBlocs.rural_drom - 5, 0, 100));
      } else if (ev.sectorImpact === 'hospital') {
        state.macro.cohesionServices = round1(clamp(state.macro.cohesionServices - 3, 0, 100));
      } else if (ev.sectorImpact === 'transport') {
        state.regions.idf.tension = clamp(state.regions.idf.tension + 8, 0, 100);
      } else if (ev.sectorImpact === 'drom') {
        for (const rid of ['glp', 'mtq', 'guf', 'reu', 'myt'] as RegionId[]) {
          state.regions[rid].tension = clamp(state.regions[rid].tension + 7, 0, 100);
        }
      }
      if (ev.targetRegionId) {
        state.regions[ev.targetRegionId].strikeIntensity = clamp(
          state.regions[ev.targetRegionId].strikeIntensity + (ev.isLateGameMega ? 26 : 18),
          0,
          100
        );
      }
      pushNews(state, ev.headline, ev.isLateGameMega ? 'danger' : 'warning');
      state.speed = 0;
      return;
    }
  }

  const r3 = nextRand(state.seed);
  state.seed = r3.nextSeed;
  const ambient = AMBIENT_NEWS[Math.floor(r3.value * AMBIENT_NEWS.length)];
  pushNews(state, ambient.text, ambient.tone);
}

function advancePendingLegislation(state: GameState): void {
  const pend = state.pendingLegislation;
  if (!pend) return;

  pend.daysElapsed += 1;
  const reform = REFORM_MAP[pend.reformId];
  if (!reform) {
    state.pendingLegislation = null;
    return;
  }

  // Pendant un référendum, faire évoluer l'estimation OUI en direct (bonus campagne persistant)
  if (pend.procedure === 'referendum') {
    const targetYes = clamp(
      computeReferendumTargetYes(state, reform) + (pend.campaignYesBonus ?? 0),
      15,
      92
    );
    const r = nextRand(state.seed);
    state.seed = r.nextSeed;
    const jitter = (r.value - 0.5) * 2.2;
    pend.yesSharePct = round1(clamp((pend.yesSharePct ?? targetYes) * 0.85 + targetYes * 0.15 + jitter, 15, 92));
  }

  if (pend.daysElapsed < pend.durationDays) return;

  // Fin de la procédure
  if (pend.procedure === 'negotiation') {
    const amendment = reform.amendments?.find((a) => a.id === pend.amendmentId);
    finalizeReformAdoption(
      state,
      reform.id,
      'negotiation',
      amendment?.id,
      amendment?.effectMultiplier ?? 0.88,
      amendment?.budgetDeltaBn ?? 0,
      amendment
        ? {
            tensionDelta: amendment.tensionDelta,
            cohesionDelta: amendment.cohesionDelta,
            popularityDelta: amendment.popularityDelta,
          }
        : undefined
    );
    pushNews(
      state,
      `Promulgation après débat : la réforme « ${reform.name} » est adoptée${amendment ? ` (${amendment.label})` : ''}.`,
      'positive'
    );
  } else {
    // Résultat du référendum
    const yesPct = pend.yesSharePct ?? 50;
    if (yesPct >= 50) {
      finalizeReformAdoption(state, reform.id, 'referendum', undefined, 1.08, 0);
      applyImmediateEffects(state, {
        cpGain: 18,
        destitutionDelta: -12,
        tensionDelta: -10,
        popularityDelta: 8,
      });
      pushNews(
        state,
        `RÉFÉRENDUM GAGNÉ (${yesPct}% OUI) ! La réforme « ${reform.name} » est adoptée avec une légitimité massive.`,
        'positive'
      );
    } else {
      applyImmediateEffects(state, {
        destitutionDelta: 18,
        popularityDelta: -10,
        tensionDelta: 10,
      });
      state.macro.assemblySeats = Math.max(120, state.macro.assemblySeats - 18);
      pushNews(
        state,
        `RÉFÉRENDUM PERDU (${yesPct}% OUI) ! La réforme « ${reform.name} » est rejetée, crise politique à l’Élysée.`,
        'danger'
      );
    }
  }

  state.pendingLegislation = null;
}

export function finalizeReformAdoption(
  state: GameState,
  reformId: string,
  procedure: ActiveReform['procedure'],
  amendmentId: string | undefined,
  effectMultiplier: number,
  extraBudgetBn: number,
  amendmentImmediate?: MetricEffects
): void {
  const reform = REFORM_MAP[reformId];
  if (!reform || state.activeReforms[reformId]) return;

  state.activeReforms[reformId] = {
    id: reformId,
    adoptedDay: state.day,
    procedure,
    amendmentId,
    effectMultiplier,
    extraBudgetBn,
    rampProgress: 0,
    appliedImmediate: true,
  };

  // Fusionner effets immédiats de la réforme + amendement afin que la tension nette soit évaluée en une passe
  const combinedImmediate: MetricEffects = { ...reform.immediateEffects };
  if (amendmentImmediate) {
    if (amendmentImmediate.tensionDelta) {
      combinedImmediate.tensionDelta =
        (combinedImmediate.tensionDelta ?? 0) + amendmentImmediate.tensionDelta;
    }
    if (amendmentImmediate.cohesionDelta) {
      combinedImmediate.cohesionDelta =
        (combinedImmediate.cohesionDelta ?? 0) + amendmentImmediate.cohesionDelta;
    }
    if (amendmentImmediate.popularityDelta) {
      combinedImmediate.popularityDelta =
        (combinedImmediate.popularityDelta ?? 0) + amendmentImmediate.popularityDelta;
    }
  }
  applyImmediateEffects(state, combinedImmediate, 1);

  if (reform.constitutionalRule && !state.constitutionalRules.includes(reform.constitutionalRule)) {
    state.constitutionalRules.push(reform.constitutionalRule);
    if (reform.constitutionalRule === 'exit_eurozone') {
      state.macro.inEurozone = false;
      state.macro.euPressure = 0;
      pushNews(
        state,
        'RUPTURE HISTORIQUE : La France quitte l’UE et la zone euro. Le Nouveau Franc entre en circulation.',
        'warning'
      );
    }
  }

  // Déclencher un léger boom régional si la réforme a un fort boost positif
  if (reform.regionalBoost) {
    for (const r of Object.values(state.regions)) {
      const rb = REGION_MAP[r.id];
      const boostGrowth =
        (reform.regionalBoost[rb.profile]?.growth ?? 0) + (reform.regionalBoost[rb.id]?.growth ?? 0);
      if (boostGrowth >= 0.35) {
        r.boomIntensity = clamp(r.boomIntensity + 18, 0, 100);
      }
    }
  }

  checkCombos(state);
}

function triggerElectionAn5(state: GameState): void {
  const { score, passScore, majorityThreshold } = computeAn5ElectionScore(state);

  let outcome: 'reelected_majority' | 'reelected_cohabitation' | 'defeated';
  let newSeats: number;
  let summary: string;

  if (score >= majorityThreshold) {
    outcome = 'reelected_majority';
    newSeats = Math.min(360, Math.round(292 + (score - majorityThreshold) * 2.1));
    summary = `Réélection solide (${score}/100) ! Vous décrochez une majorité confortable de ${newSeats} sièges pour récolter les fruits de vos réformes.`;
  } else if (score >= passScore) {
    outcome = 'reelected_cohabitation';
    newSeats = Math.round(185 + (score - passScore) * 3.5);
    summary = `Réélection sur le fil (${score}/100), mais l’Assemblée bascule en majorité fragile (${newSeats} sièges). Le second mandat exigera des compromis fins.`;
  } else {
    outcome = 'defeated';
    newSeats = 120;
    summary = `Sanction électorale (${score}/100, seuil requis ${passScore}) : les électeurs sanctionnent le bilan du premier quinquennat.`;
  }

  state.electionAn5 = {
    score,
    outcome,
    newSeats,
    summary,
    availablePromises: AN5_PROMISES,
    selectedPromises: [],
    resolved: false,
  };
  state.speed = 0;
  pushNews(state, `ÉLECTIONS DE L’AN 5 : ${summary}`, outcome === 'defeated' ? 'danger' : 'positive');
}

export function getDoctrineScores(state: GameState): {
  social: number;
  liberal: number;
  tech: number;
  sovereign: number;
} {
  let social = 0;
  let liberal = 0;
  let tech = 0;
  let sovereign = 0;
  for (const id of Object.keys(state.activeReforms)) {
    const r = REFORM_MAP[id];
    if (!r) continue;
    const pts = r.tier * 12;
    if (r.branch === 'social') social += pts;
    if (r.branch === 'liberal') liberal += pts;
    if (r.branch === 'tech') tech += pts;
    if (r.branch === 'sovereign') sovereign += pts;
  }
  return { social, liberal, tech, sovereign };
}

export function buildDefeatEnding(
  state: GameState,
  cause: NonNullable<EndingResult['causeOfDefeat']>
): EndingResult {
  const doctrineScores = getDoctrineScores(state);
  const map: Record<
    NonNullable<EndingResult['causeOfDefeat']>,
    { id: string; title: string; subtitle: string; summary: string }
  > = {
    censure: {
      id: 'defeat_censure',
      title: 'Destitué par Motion de Censure',
      subtitle: 'L’Assemblée a franchi la barre fatale des 289 voix',
      summary:
        'Votre gouvernement tombe sous le coup d’une motion de censure transpartisane. Les cartons quittent Matignon sous les flashs des photographes.',
    },
    tutelle_eu: {
      id: 'defeat_tutelle',
      title: 'Mise sous Tutelle Budgétaire',
      subtitle: 'Bruxelles et les marchés obligataires reprennent la main',
      summary:
        'La dette hors de contrôle et l’envolée du spread OAT contraignent la France à accepter un plan d’ajustement imposé de l’extérieur.',
    },
    general_strike: {
      id: 'defeat_strike',
      title: 'Pays à l’Arrêt Total',
      subtitle: 'Grève générale illimitée de la Manche à la Méditerranée',
      summary:
        'Raffineries, transports, écoles et ports bloqués pendant des mois : l’exécutif est contraint à la démission faute de pouvoir gouverner.',
    },
    election_an5: {
      id: 'defeat_election',
      title: 'Sanction des Urnes (An 5)',
      subtitle: 'Battu dès la fin du premier quinquennat',
      summary:
        'Les Français n’ont pas accordé de second mandat à votre projet. Vos réformes inachevées sont immédiatement détricotées par votre successeur.',
    },
    hyperinflation: {
      id: 'defeat_hyperinflation',
      title: 'Effondrement Monétaire',
      subtitle: 'Le Nouveau Franc décroche sous la spirale inflationniste',
      summary:
        'Sans socle énergétique ni discipline productive suffisante pour soutenir la sortie de l’euro, la dévaluation dégénère en crise des prix et panique économique.',
    },
  };

  const info = map[cause];
  return {
    ...info,
    victory: false,
    grade: 'F',
    scoreTotal: 0,
    scoreMultiplier: 1,
    unlockedChallenges: [],
    causeOfDefeat: cause,
    doctrineScores,
  };
}

export function evaluatePromise(state: GameState, promiseId: string): boolean {
  const p = AN5_PROMISES.find((x) => x.id === promiseId);
  if (!p) return false;
  const m = state.macro;
  const init = state.initialMacro;
  switch (p.checkMetric) {
    case 'deficit_under_3':
      return m.deficitToGdpPct <= Math.min(3.0, init.deficitToGdpPct);
    case 'unemployment_under_7':
      return m.unemploymentPct <= Math.min(7.0, round1(init.unemploymentPct - 0.8));
    case 'tech_over_65':
      return m.sovereigntyTech >= 68;
    case 'cohesion_over_65':
      return m.cohesionServices >= 65;
    case 'purchasing_over_65':
      return m.purchasingPower >= 65;
    case 'debt_stabilized':
      return m.debtToGdpPct <= Math.min(115, init.debtToGdpPct - 2);
  }
}

export interface ScoreBreakdown {
  financeScore: number;
  jobGrowthScore: number;
  societyScore: number;
  promiseBonus: number;
  totalScore: number;
  nextGrade: 'S' | 'A' | 'B' | 'C' | null;
  pointsToNext: number;
}

export function computeScoreBreakdown(state: GameState): ScoreBreakdown {
  const m = state.macro;
  const init = state.initialMacro;

  let promiseBonus = 0;
  for (const pid of state.an5Promises) {
    promiseBonus += evaluatePromise(state, pid) ? 7 : -4;
  }

  // Combiner delta ET bon niveau absolu (corrige le handicap structurel des scénarios partant bas comme 1981)
  const deficitDelta = clamp((init.deficitToGdpPct - m.deficitToGdpPct) * 6, -20, 26);
  const deficitLevel = clamp((3.5 - m.deficitToGdpPct) * 4, -8, 12);
  const debtDelta = clamp((init.debtToGdpPct - m.debtToGdpPct) * 1.1, -20, 22);
  const debtLevel = clamp((90 - m.debtToGdpPct) * 0.2, 0, 10);
  const financeScore = round1(clamp(deficitDelta + deficitLevel, -20, 26) + clamp(debtDelta + debtLevel, -20, 22));

  const jobGrowthScore = round1(
    clamp((init.unemploymentPct - m.unemploymentPct) * 7, -15, 22) +
      clamp((m.gdpGrowthPct - init.gdpGrowthPct) * 8, -12, 18)
  );

  // 2 meilleurs piliers société à 100 % + 3e à 55 % (neutralise le biais contre les doctrines pures)
  const [s1, s2, s3] = [m.purchasingPower, m.cohesionServices, m.sovereigntyTech].sort((a, b) => b - a);
  const societyScore = round1(((s1 - 45) + (s2 - 45) + (s3 - 45) * 0.55) * (3 / 2.55) * 0.55);

  const totalScore = round1(financeScore + jobGrowthScore + societyScore + promiseBonus);

  let nextGrade: ScoreBreakdown['nextGrade'] = null;
  let pointsToNext = 0;
  if (totalScore < 52) {
    nextGrade = 'C';
    pointsToNext = round1(52 - totalScore);
  } else if (totalScore < 92) {
    nextGrade = 'B';
    pointsToNext = round1(92 - totalScore);
  } else if (totalScore < 125) {
    nextGrade = 'A';
    pointsToNext = round1(125 - totalScore);
  } else if (totalScore < 152) {
    nextGrade = 'S';
    pointsToNext = round1(152 - totalScore);
  }

  return {
    financeScore,
    jobGrowthScore,
    societyScore,
    promiseBonus,
    totalScore,
    nextGrade,
    pointsToNext,
  };
}

export function computeEnding(state: GameState): EndingResult {
  const m = state.macro;
  const init = state.initialMacro;
  const doctrineScores = getDoctrineScores(state);
  const { totalScore } = computeScoreBreakdown(state);

  let grade: EndingResult['grade'] = 'C';
  if (totalScore >= 152) grade = 'S';
  else if (totalScore >= 125) grade = 'A';
  else if (totalScore >= 92) grade = 'B';
  else if (totalScore >= 52) grade = 'C';
  else grade = 'F';

  // Détection de l'archétype de France construite
  const { social, liberal, tech, sovereign } = doctrineScores;
  const maxDoc = Math.max(social, liberal, tech, sovereign);

  let id = 'ending_pragmatic';
  let title = 'Équilibre Pragmatique';
  let subtitle = 'Une France réformée par touches successives';
  let summary =
    'Sans céder à une doctrine unique, vous avez stabilisé la trajectoire nationale et préservé l’essentiel des équilibres territoriaux.';

  if (grade === 'F' || (m.cohesionServices < 34 && m.deficitToGdpPct <= 3.5) || (m.deficitToGdpPct > 6.8 && m.cohesionServices >= 65)) {
    id = 'ending_pyrrhus';
    title = 'Victoire à la Pyrrhus';
    subtitle = 'Un pilier sauvé au prix d’un autre fragilisé';
    summary =
      'Vous avez tenu 10 ans au pouvoir, mais le pays reste profondément déséquilibré entre comptes publics et fracture sociale.';
  } else if (state.constitutionalRules.includes('exit_eurozone') || (maxDoc === sovereign && sovereign >= 48)) {
    id = 'ending_sovereign_republic';
    title = state.constitutionalRules.includes('exit_eurozone') ? 'République Souveraine (Hors UE)' : 'Forteresse Énergétique & Productive';
    subtitle = state.constitutionalRules.includes('exit_eurozone')
      ? 'Nouveau Franc stabilisé, énergie bas coût et réindustrialisation'
      : 'Souveraineté énergétique, tarif national et bouclier industriel';
    summary = state.constitutionalRules.includes('exit_eurozone')
      ? 'Malgré la tempête initiale du retour au Franc, l’électricité bon marché et le choc de compétitivité ont relancé l’appareil productif sans tutelle extérieure.'
      : 'En reprenant la main sur le prix de l’électricité et les échanges commerciaux, vous avez reconstruit un socle industriel autonome.';
  } else if (state.constitutionalRules.includes('sixth_republic')) {
    id = 'ending_sixth_republic';
    title = 'La VIe République Apaisée';
    subtitle = 'Refondation démocratique et décentralisation';
    summary =
      'En transformant les institutions elles-mêmes, vous avez désamorcé la crise de régime chronique et redonné le pouvoir d’agir aux territoires.';
  } else if (tech >= 60 && liberal >= 48 && state.triggeredCombos.includes('combo_liberal_tech')) {
    id = 'ending_silicon';
    title = 'Silicon Hexagone';
    subtitle = 'Puissance technologique et financière européenne';
    summary =
      'Capitaux abondants, fiscalité compétitive et clusters IA/énergie ont fait de la France la locomotive d’innovation du continent.';
  } else if (social >= 48 && tech >= 48 && m.cohesionServices >= 62 && m.sovereigntyTech >= 62) {
    id = 'ending_nordic';
    title = 'État Stratège Nordique';
    subtitle = 'Haut niveau de protection sociale et pointe technologique';
    summary =
      'Vous avez réussi la synthèse rare entre services publics d’excellence, dialogue social apaisé et industrie de haute technologie.';
  } else if (maxDoc === tech && tech >= 48) {
    id = 'ending_tech_republic';
    title = 'République Technologique & Industrielle';
    subtitle = 'Souveraineté énergétique, IA et usines décarbonées';
    summary =
      'Les investissements lourds du premier quinquennat dans le nucléaire, l’IA et la réindustrialisation portent pleinement leurs fruits : la France exporte à nouveau.';
  } else if (maxDoc === social && social >= 48) {
    id = 'ending_welfare_state';
    title = 'État-Providence Pérenne';
    subtitle = 'Cohésion sociale blindée et redistribution solvable';
    summary =
      'Aides unifiées, hôpital et école reconstruits : vous avez prouvé qu’un modèle hautement protecteur peut tenir dans la durée grâce à la demande interne et la justice fiscale.';
  } else if (maxDoc === liberal && liberal >= 48) {
    id = 'ending_liberal_power';
    title = 'Puissance Libérale Européenne';
    subtitle = 'Plein emploi, compétitivité et comptes assainis';
    summary =
      'Choc de simplification, baisse des charges et marché du travail fluide ont relancé les entreprises et fait chuter le chômage à son plus bas historique.';
  }

  const mutatorBonus = state.activeMutators.reduce((sum, mid) => {
    const def = MUTATORS.find((x) => x.id === mid);
    return sum + (def?.multiplier ?? 0);
  }, 0);
  const scenario = SCENARIOS.find((s) => s.id === state.scenarioId) ?? SCENARIOS[0];
  const diffMult =
    scenario.difficulty === 'Extrême'
      ? 1.4
      : scenario.difficulty === 'Difficile'
        ? 1.2
        : scenario.difficulty === 'Facile'
          ? 0.8
          : 1.0;
  const scoreMultiplier = round2(diffMult + mutatorBonus);
  const scoreTotal = Math.max(0, Math.round(totalScore * 10 * scoreMultiplier));

  const unlockedChallenges: ChallengeId[] = [];
  if (grade === 'A' || grade === 'S') {
    if (state.article493Count === 0) unlockedChallenges.push('zero_493');
    if (state.constitutionalRules.includes('exit_eurozone') && !m.inEurozone && m.inflationPct < 4.5) {
      unlockedChallenges.push('franc_victory');
    }
    if (state.constitutionalRules.includes('sixth_republic')) unlockedChallenges.push('sixth_rep_win');
  }
  if (grade !== 'F') {
    const debtGoalMet =
      init.debtToGdpPct >= 105 ? m.debtToGdpPct < 105 : m.debtToGdpPct <= init.debtToGdpPct - 5;
    if (debtGoalMet && m.deficitToGdpPct < 2.5) unlockedChallenges.push('debt_under_100');
    const droms = (['glp', 'mtq', 'guf', 'reu', 'myt'] as RegionId[]).map((id) => state.regions[id].unemployment);
    const avgDromUnemp = droms.reduce((s, v) => s + v, 0) / droms.length;
    if (m.unemploymentPct < 5.5 && avgDromUnemp < 15) unlockedChallenges.push('full_employment');
    if (scenario.difficulty === 'Extrême' || state.activeMutators.length >= 2) {
      unlockedChallenges.push('extreme_survivor');
    }
  }

  return {
    id,
    title,
    subtitle,
    victory: grade !== 'F',
    grade,
    scoreTotal,
    scoreMultiplier,
    unlockedChallenges,
    summary,
    doctrineScores,
  };
}

/**
 * Fait avancer la simulation de 1 jour (pur, mute un clone pour immutabilité propre si souhaité).
 */
export function stepDay(prev: GameState): GameState {
  if (
    prev.ending ||
    prev.activeCrisis ||
    prev.budgetVote ||
    Boolean(prev.censureVote) ||
    (prev.electionAn5 && !prev.electionAn5.resolved)
  ) {
    return prev;
  }

  const state: GameState = {
    ...prev,
    activeTraits: [...prev.activeTraits],
    activeMutators: [...prev.activeMutators],
    macro: cloneMacro(prev.macro),
    regions: Object.fromEntries(
      Object.entries(prev.regions).map(([k, v]) => [k, { ...v, activeInvestments: [...v.activeInvestments] }])
    ) as Record<RegionId, RegionState>,
    activeReforms: Object.fromEntries(
      Object.entries(prev.activeReforms).map(([k, v]) => [k, { ...v }])
    ),
    pendingLegislation: prev.pendingLegislation ? { ...prev.pendingLegislation } : null,
    bubbles: prev.bubbles.map((b) => ({ ...b })),
    triggeredCombos: [...prev.triggeredCombos],
    activeCatastrophes: [...(prev.activeCatastrophes ?? [])],
    catastropheCooldownUntil: { ...(prev.catastropheCooldownUntil ?? {}) },
    seenCrisisIds: [...prev.seenCrisisIds],
    constitutionalRules: [...prev.constitutionalRules],
    recent493Days: [...prev.recent493Days],
    destitutionCooldowns: { ...prev.destitutionCooldowns },
    an5Promises: [...prev.an5Promises],
    news: prev.news,
    history: prev.history,
  };

  state.day += 1;

  // 1. Avancer la rampe d'effet différé de chaque réforme active
  for (const ar of Object.values(state.activeReforms)) {
    if (ar.rampProgress >= 1) continue;
    const def = REFORM_MAP[ar.id];
    if (!def) continue;
    const speedFactor = state.activeTraits.includes('state_engineer') && def.branch === 'tech' ? 1.25 : 1;
    const delay = Math.max(30, def.delayDays / speedFactor);
    ar.rampProgress = Math.min(1, ar.rampProgress + 1 / delay);
  }

  // 2. Avancer la loi en débat / référendum
  advancePendingLegislation(state);

  // 3. Tick hebdomadaire (CP, contagion régionale, bulles)
  if (state.day - state.lastWeeklyTickDay >= 7) {
    state.lastWeeklyTickDay = state.day;
    const baseCp = 0.85 + (state.macro.popularity / 100) * 0.75;
    const comBonus = state.activeReforms['stab_com_crise'] ? 0.35 : 0;
    const traitMult = state.activeTraits.includes('spin_doctor') ? 1.3 : 1;
    state.politicalCapital = round1(Math.min(120, state.politicalCapital + (baseCp + comBonus) * traitMult));

    updateRegionalContagion(state);
    spawnBubbles(state);
  }

  // 4. Tick mensuel (macroéconomie, dette, OAT, régions, combos, crises)
  if (state.day - state.lastMonthlyTickDay >= 30) {
    state.lastMonthlyTickDay = state.day;
    monthlyMacroTick(state);
    maybeTriggerCrisisOrAmbientNews(state);
  }

  // 4b. Vote annuel du Budget d'Automne (PLF fin octobre, à partir de l'An 1)
  const currentYear = Math.floor(state.day / 365) + 1;
  const dayInYear = state.day % 365;
  if (
    dayInYear >= 295 &&
    currentYear > state.lastBudgetVoteYear &&
    currentYear < 10 &&
    !state.budgetVote &&
    !state.activeCrisis &&
    !state.censureVote &&
    !state.electionAn5 &&
    !state.ending
  ) {
    state.lastBudgetVoteYear = currentYear;
    if (state.macro.assemblySeats >= 289) {
      state.politicalCapital = round1(Math.min(120, state.politicalCapital + 4));
      pushNews(
        state,
        `PLF AN ${currentYear} : Votre majorité absolue (${state.macro.assemblySeats} sièges) adopte le budget sans friction (+4 CP).`,
        'positive'
      );
    } else {
      const blocs = Object.entries(state.macro.voterBlocs) as [VoterBlocId, number][];
      blocs.sort((a, b) => a[1] - b[1]);
      const demandingBloc = blocs[0][0];
      const concessionMeta: Record<VoterBlocId, { label: string; cost: number }> = {
        retirees: { label: 'Revalorisation des petites pensions & santé', cost: 10 },
        workers: { label: 'Prime pouvoir d’achat & exonération heures sup.', cost: 11 },
        business: { label: 'Allègement fiscal d’urgence PME & énergie', cost: 9 },
        public_sector: { label: 'Enveloppe urgences, école & point d’indice', cost: 11 },
        rural_drom: { label: 'Bouclier carburants, agriculture & Outre-Mer', cost: 8 },
      };
      const cm = concessionMeta[demandingBloc];
      state.budgetVote = {
        year: currentYear,
        deficitBn: state.macro.deficitBn,
        deficitPct: state.macro.deficitToGdpPct,
        pensionsBn: state.macro.budget.pensions,
        demandingBloc,
        concessionLabel: cm.label,
        concessionCostBn: cm.cost,
      };
      state.speed = 0;
      pushNews(
        state,
        `BUDGET D’AUTOMNE (PLF AN ${currentYear}) : Sans majorité absolue, l’adoption du budget est bloquée à l’Assemblée.`,
        'warning'
      );
    }
  }

  // 4c. Législatives partielles (tous les ~560 jours hors année électorale An 5)
  if (
    state.day - state.lastByElectionDay >= 560 &&
    Math.abs(state.day - AN5_DAY) > 180 &&
    state.day < state.maxDays - 180 &&
    !state.ending
  ) {
    state.lastByElectionDay = state.day;
    const popDelta = state.macro.popularity - 44;
    const seatShift = Math.round(clamp(popDelta * 0.35, -16, 16));
    if (seatShift !== 0) {
      const nextSeats = clamp(state.macro.assemblySeats + seatShift, 115, 390);
      const diff = nextSeats - state.macro.assemblySeats;
      state.macro.assemblySeats = nextSeats;
      if (diff !== 0) {
        const absDiff = Math.abs(diff);
        const word = absDiff > 1 ? 'sièges' : 'siège';
        pushNews(
          state,
          `LÉGISLATIVES PARTIELLES : Votre majorité ${diff > 0 ? `gagne ${absDiff} ${word}` : `perd ${absDiff} ${word}`} (${nextSeats}/577 à l’Assemblée).`,
          diff > 0 ? 'positive' : 'warning'
        );
      }
    }
  }

  // 5. Élection de l'An 5
  if (state.day === AN5_DAY && !state.electionAn5 && !state.ending) {
    triggerElectionAn5(state);
  }

  // 6. Fin de partie à l'An 10
  if (state.day >= state.maxDays && !state.ending) {
    state.history = [...state.history, createSnapshot(state)];
    state.ending = computeEnding(state);
    state.speed = 0;
  }

  return state;
}
