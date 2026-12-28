import { REFORM_MAP } from '../data/reforms';
import type {
  EndingResult,
  MacroState,
  MutatorId,
  PensionPolicy,
  ScenarioId,
  SnapshotPoint,
  StateStaffPolicy,
} from '../data/types';
import {
  adoptReformDirect,
  applyPensionReform,
  applyStateStaffReform,
  canAdoptReform,
  dismissCensureModal,
  popBubble,
  resolveBudgetVote,
  resolveCrisisChoice,
  resolveElectionAn5,
  startReformVote,
  stepCensureAnimation,
  triggerDestitutionAction,
} from './actions';
import { computeEnding, createInitialState, getDifficultyTuning, stepDay } from './simulation';

export interface PoliticalProgramDef {
  id: string;
  name: string;
  shortName: string;
  tagline: string;
  color: string;
  reforms: string[];
  pensionPolicy?: Partial<PensionPolicy>;
  stateStaffPolicy?: Partial<StateStaffPolicy>;
  use493Fallback?: boolean;
}

export interface ProgramBenchmarkResult {
  programId: string;
  name: string;
  shortName: string;
  tagline: string;
  color: string;
  ending: EndingResult;
  finalMacro: MacroState;
  finalDay: number;
  history: SnapshotPoint[];
}

export const REFERENCE_PROGRAMS: PoliticalProgramDef[] = [
  {
    id: 'prog_social_eco',
    name: 'Rupture Sociale & Redistributive',
    shortName: 'Social-Redistributif',
    tagline: 'Retraite 62 ans financée par taxe capital, aides unifiées, plan hôpital/école et lutte anti-évasion.',
    color: '#5ea8be',
    reforms: [
      'stab_fraude_fiscale',
      'stab_fraude_sociale',
      'stab_dialogue_social',
      'soc_aides_unifiees',
      'soc_hopital_ecole',
      'soc_tax_capital',
      'stab_diplomatie_ue',
      'stab_plan_drom',
      'stab_formation',
      'soc_smic_salaires',
      'soc_retraite_solidaire',
      'soc_revenu_universel',
    ],
    pensionPolicy: {
      legalAge: 62,
      contributionYears: 42,
      financingSource: 'capital_tax',
      penibility: 'generous',
    },
    stateStaffPolicy: {
      adminStaffDeltaPct: 0,
      fieldStaffDeltaPct: 10,
      indexPointPolicy: 'boost_5',
      agenciesCut: 'none',
    },
  },
  {
    id: 'prog_liberal_offre',
    name: 'Offre Libérale & Rigueur',
    shortName: 'Libéral-Offre',
    tagline: 'Choc de baisse des charges, flexisécurité, retraite 65 ans + capitalisation, coupe bureaucratique.',
    color: '#bfa060',
    reforms: [
      'lib_simplification',
      'stab_dialogue_social',
      'stab_diplomatie_ue',
      'lib_baisse_charges',
      'lib_flexisecurite',
      'stab_gestion_dette',
      'lib_flat_tax',
      'lib_concurrence',
      'lib_capitalisation',
      'lib_choc_fiscal',
    ],
    pensionPolicy: {
      legalAge: 65,
      contributionYears: 45,
      indexation: 'freeze_high',
      capitalizationSharePct: 15,
    },
    stateStaffPolicy: {
      adminStaffDeltaPct: -20,
      fieldStaffDeltaPct: 0,
      indexPointPolicy: 'freeze',
      agenciesCut: 'rationalize',
    },
  },
  {
    id: 'prog_souverain_franc',
    name: 'Souveraineté Énergétique & Franc',
    shortName: 'Souverain-Franc',
    tagline: 'Tarif électricité national, droits de douane, nucléaire EPR2, sortie de l’euro et réindustrialisation.',
    color: '#e3746c',
    reforms: [
      'stab_fraude_fiscale',
      'sov_exit_arhen',
      'tech_nucleaire',
      'sov_tarifs_douane',
      'sov_plan_energie_hydro',
      'sov_controle_capitaux',
      'stab_dialogue_social',
      'sov_frexit_franc',
      'tech_reindus',
    ],
    pensionPolicy: {
      legalAge: 64,
      indexation: 'full',
      financingSource: 'social_vat',
    },
    stateStaffPolicy: {
      adminStaffDeltaPct: -10,
      fieldStaffDeltaPct: 10,
      indexPointPolicy: 'inflation',
      agenciesCut: 'rationalize',
    },
  },
  {
    id: 'prog_social_demo',
    name: 'Social-Démocrate / État Stratège',
    shortName: 'Social-Démocrate',
    tagline: 'Compromis européen, dialogue social, hôpital/école, plan logement, formation et État réorganisé.',
    color: '#6dc298',
    reforms: [
      'inst_digital_state',
      'stab_fraude_fiscale',
      'stab_fraude_sociale',
      'stab_dialogue_social',
      'stab_diplomatie_ue',
      'soc_hopital_ecole',
      'stab_logement',
      'stab_formation',
      'tech_cir_brevets',
      'tech_ia_data',
      'tech_stem',
      'stab_plan_drom',
    ],
    pensionPolicy: {
      legalAge: 64,
      indexation: 'freeze_high',
      pensionCap: 'cap_4500',
      penibility: 'standard',
    },
    stateStaffPolicy: {
      adminStaffDeltaPct: -10,
      fieldStaffDeltaPct: 10,
      indexPointPolicy: 'inflation',
      agenciesCut: 'rationalize',
    },
  },
  {
    id: 'prog_tech_indus',
    name: 'Puissance Tech & Industrielle',
    shortName: 'Tech-Industrie',
    tagline: 'Nucléaire EPR2, supercalculateurs IA, réindustrialisation, filières STEM et préférence européenne.',
    color: '#8e8fd4',
    reforms: [
      'inst_digital_state',
      'tech_cir_brevets',
      'stab_diplomatie_ue',
      'tech_nucleaire',
      'tech_ia_data',
      'stab_fraude_fiscale',
      'tech_reindus',
      'tech_stem',
      'tech_commande_publique',
      'tech_fret_hydrogene',
    ],
    pensionPolicy: {
      legalAge: 65,
      capitalizationSharePct: 15,
    },
    stateStaffPolicy: {
      adminStaffDeltaPct: -10,
      fieldStaffDeltaPct: 0,
      indexPointPolicy: 'inflation',
      agenciesCut: 'rationalize',
    },
  },
];

export function simulateProgram10Years(
  program: PoliticalProgramDef,
  scenarioId: ScenarioId,
  seed: number,
  activeMutators: MutatorId[] = []
): ProgramBenchmarkResult {
  let state = createInitialState(scenarioId, [], seed, activeMutators, null);
  const remainingReforms = [...program.reforms];
  let pensionDone = !program.pensionPolicy;
  let staffDone = !program.stateStaffPolicy;

  for (let tick = 0; tick < 4200 && !state.ending; tick++) {
    if (state.censureVote) {
      while (state.censureVote && !state.censureVote.resolved) {
        state = stepCensureAnimation(state, 120);
      }
      if (state.ending) break;
      state = dismissCensureModal(state);
      continue;
    }

    if (state.budgetVote) {
      state = resolveBudgetVote(state, 'concession');
      continue;
    }

    if (state.electionAn5 && !state.electionAn5.resolved) {
      state = resolveElectionAn5(state, ['prom_unemployment', 'prom_cohesion']);
      if (state.ending) break;
      continue;
    }

    if (state.activeCrisis) {
      const eligibleChoices = state.activeCrisis.choices.filter(
        (c) =>
          (c.costCP ?? 0) <= state.politicalCapital &&
          (!c.requiresReform || c.requiresReform.every((id) => Boolean(state.activeReforms[id]))) &&
          (!c.requiresTrait || state.activeTraits.includes(c.requiresTrait))
      );
      const exclusive = eligibleChoices.find((c) => Boolean(c.exclusiveTag));
      const fallback = state.activeCrisis.choices.find((c) => !c.requiresReform && !c.requiresTrait);
      const picked =
        exclusive ??
        eligibleChoices[0] ??
        fallback ??
        state.activeCrisis.choices[state.activeCrisis.choices.length - 1];
      state = resolveCrisisChoice(state, picked.id);
      continue;
    }

    if (state.bubbles.length > 0) {
      state = popBubble(state, state.bubbles[0].id);
    }

    if (
      !state.activeMutators.includes('no_fuse') &&
      state.macro.destitutionRisk > 64 &&
      state.day >= state.destitutionCooldowns.fuse_minister &&
      state.politicalCapital >= 8
    ) {
      state = triggerDestitutionAction(state, 'fuse_minister');
    }

    // Appliquer les réglages Retraites / État dès la fin de l'An 1 si CP suffisant (coût réel)
    const tuning = getDifficultyTuning(state.scenarioId, state.activeMutators);
    const pensionCost = Math.round(15 * tuning.cpCostMult);
    if (!pensionDone && state.day >= 220 && state.politicalCapital >= pensionCost) {
      const merged: PensionPolicy = { ...state.macro.pensionsPolicy, ...program.pensionPolicy };
      if (JSON.stringify(merged) === JSON.stringify(state.macro.pensionsPolicy)) {
        pensionDone = true;
      } else {
        const next = applyPensionReform(state, merged, false);
        if (next !== state) {
          state = next;
          pensionDone = true;
        }
      }
    }

    const staffCost = Math.round(14 * tuning.cpCostMult);
    if (!staffDone && state.day >= 420 && state.politicalCapital >= staffCost) {
      const merged: StateStaffPolicy = { ...state.macro.stateStaffPolicy, ...program.stateStaffPolicy };
      if (JSON.stringify(merged) === JSON.stringify(state.macro.stateStaffPolicy)) {
        staffDone = true;
      } else {
        const next = applyStateStaffReform(state, merged, false);
        if (next !== state) {
          state = next;
          staffDone = true;
        }
      }
    }

    // Dérouler dynamiquement la liste de réformes (purge les adoptées/incompatibles, choisit la 1re adoptable)
    if (remainingReforms.length > 0 && !state.pendingLegislation) {
      for (let i = remainingReforms.length - 1; i >= 0; i--) {
        const rid = remainingReforms[i];
        const check = canAdoptReform(state, rid);
        if (check.reason === 'Déjà adoptée' || check.reason?.startsWith('Incompatible')) {
          remainingReforms.splice(i, 1);
        }
      }
      for (let i = 0; i < remainingReforms.length; i++) {
        const rid = remainingReforms[i];
        const check = canAdoptReform(state, rid);
        if (check.ok) {
          const def = REFORM_MAP[rid];
          if (!def.isMajor) {
            state = adoptReformDirect(state, rid);
          } else {
            const amId = def.amendments?.[0]?.id;
            state = startReformVote(state, rid, program.use493Fallback ? 'article493' : 'negotiation', amId);
          }
          remainingReforms.splice(i, 1);
          break;
        }
      }
    }

    state = stepDay(state);
  }

  return {
    programId: program.id,
    name: program.name,
    shortName: program.shortName,
    tagline: program.tagline,
    color: program.color,
    ending: state.ending ?? computeEnding(state),
    finalMacro: state.macro,
    finalDay: state.day,
    history: state.history,
  };
}

const benchCache = new Map<string, ProgramBenchmarkResult[]>();

export function runAllReferenceBenchmarks(
  scenarioId: ScenarioId,
  seed: number,
  activeMutators: MutatorId[] = []
): ProgramBenchmarkResult[] {
  const key = `${scenarioId}:${seed}:${[...activeMutators].sort().join(',')}`;
  const cached = benchCache.get(key);
  if (cached) return cached;

  const results = REFERENCE_PROGRAMS.map((p) =>
    simulateProgram10Years(p, scenarioId, seed, activeMutators)
  ).sort((a, b) => b.ending.scoreTotal - a.ending.scoreTotal);

  if (benchCache.size >= 20) {
    const oldestKey = benchCache.keys().next().value;
    if (oldestKey !== undefined) benchCache.delete(oldestKey);
  }
  benchCache.set(key, results);
  return results;
}
