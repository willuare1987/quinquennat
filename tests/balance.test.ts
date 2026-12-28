import { describe, expect, it } from 'vitest';
import { REFORM_MAP } from '../src/data/reforms';
import type { GameState, VoteProcedure } from '../src/data/types';
import {
  adoptReformDirect,
  applyPensionReform,
  applyStateStaffReform,
  canAdoptReform,
  dismissCensureModal,
  getReformCostCP,
  popBubble,
  resolveBudgetVote,
  resolveCrisisChoice,
  resolveElectionAn5,
  startReformVote,
  stepCensureAnimation,
  triggerDestitutionAction,
  triggerRegionalAction,
} from '../src/engine/actions';
import { createInitialState, isBudget493Abolished, projectPensionTrajectory, stepDay, AN5_DAY } from '../src/engine/simulation';
import { boostPendingCampaign } from '../src/engine/actions';
import { clamp } from '../src/engine/rng';
import { REFERENCE_PROGRAMS, runAllReferenceBenchmarks, simulateProgram10Years } from '../src/engine/benchmarks';
import { REGIONS_BASELINE } from '../src/data/franceBaseline';

function runBot(
  plan: { id: string; procedure?: VoteProcedure; amendmentIdx?: number }[],
  opts?: { use493Everywhere?: boolean; ignoreBubbles?: boolean; seed?: number }
): GameState {
  let state = createInitialState('standard_2026', [], opts?.seed ?? 4242);
  let planIdx = 0;

  for (let i = 0; i < 4200 && !state.ending; i++) {
    // Résoudre censure en cours
    if (state.censureVote) {
      while (state.censureVote && !state.censureVote.resolved) {
        state = stepCensureAnimation(state, 100);
      }
      if (state.ending) break;
      state = dismissCensureModal(state);
      continue;
    }

    // Résoudre élection An 5
    if (state.electionAn5 && !state.electionAn5.resolved) {
      state = resolveElectionAn5(state, ['prom_unemployment', 'prom_cohesion']);
      if (state.ending) break;
      continue;
    }

    // Résoudre vote du Budget d'Automne (PLF)
    if (state.budgetVote) {
      state = resolveBudgetVote(state, opts?.use493Everywhere ? 'article493' : 'concession');
      continue;
    }

    // Résoudre crise active (premier choix abordable ou dernier choix)
    if (state.activeCrisis) {
      const affordable = state.activeCrisis.choices.find(
        (c) => (c.costCP ?? 0) <= state.politicalCapital
      );
      const picked = affordable ?? state.activeCrisis.choices[state.activeCrisis.choices.length - 1];
      state = resolveCrisisChoice(state, picked.id);
      continue;
    }

    // Cliquer les bulles de la carte
    if (!opts?.ignoreBubbles && state.bubbles.length > 0) {
      state = popBubble(state, state.bubbles[0].id);
    }

    // Soupape ministre fusible si crise de régime monte trop
    if (
      !opts?.use493Everywhere &&
      state.macro.destitutionRisk > 68 &&
      state.day >= state.destitutionCooldowns.fuse_minister &&
      state.politicalCapital >= 8
    ) {
      state = triggerDestitutionAction(state, 'fuse_minister');
    }

    // Tenter d'adopter la prochaine réforme du plan
    if (planIdx < plan.length && !state.pendingLegislation) {
      const item = plan[planIdx];
      const check = canAdoptReform(state, item.id);
      if (check.ok) {
        const def = REFORM_MAP[item.id];
        if (!def.isMajor) {
          state = adoptReformDirect(state, item.id);
        } else {
          const proc = opts?.use493Everywhere ? 'article493' : (item.procedure ?? 'negotiation');
          const amId = def.amendments?.[item.amendmentIdx ?? 0]?.id;
          state = startReformVote(state, item.id, proc, amId);
        }
        planIdx++;
      } else if (check.reason === 'Déjà adoptée' || check.reason?.startsWith('Incompatible')) {
        planIdx++;
      }
    }

    state = stepDay(state);
  }

  return state;
}

describe('Quinquennat — Équilibrage multi-doctrines', () => {
  it('Build Sociale / État-Providence est viable et aboutit à une France à forte cohésion', () => {
    const endState = runBot([
      { id: 'stab_fraude_fiscale' },
      { id: 'stab_dialogue_social' },
      { id: 'soc_aides_unifiees', procedure: 'negotiation', amendmentIdx: 0 },
      { id: 'soc_hopital_ecole', procedure: 'negotiation', amendmentIdx: 0 },
      { id: 'soc_tax_capital', procedure: 'negotiation', amendmentIdx: 0 },
      { id: 'stab_diplomatie_ue' },
      { id: 'stab_plan_drom' },
      { id: 'stab_formation' },
      { id: 'soc_smic_salaires', procedure: 'negotiation', amendmentIdx: 0 },
      { id: 'soc_retraite_solidaire', procedure: 'negotiation', amendmentIdx: 0 },
      { id: 'soc_revenu_universel', procedure: 'negotiation', amendmentIdx: 0 },
    ]);

    expect(endState.ending, JSON.stringify({ day: endState.day, ending: endState.ending, macro: endState.macro })).not.toBeNull();
    expect(endState.ending?.victory, JSON.stringify({ day: endState.day, ending: endState.ending, unemp: endState.macro.unemploymentPct, deficit: endState.macro.deficitToGdpPct, cohesion: endState.macro.cohesionServices, pop: endState.macro.popularity, dest: endState.macro.destitutionRisk })).toBe(true);
    expect(endState.ending?.id).toBe('ending_welfare_state');
    expect(endState.triggeredCombos).toContain('combo_modele_protecteur');
    expect(endState.macro.cohesionServices).toBeGreaterThanOrEqual(66);
  });

  it('Build Libérale / Compétitivité est viable et fait chuter chômage & déficit', () => {
    const endState = runBot([
      { id: 'lib_simplification' },
      { id: 'stab_dialogue_social' },
      { id: 'stab_diplomatie_ue' },
      { id: 'lib_baisse_charges', procedure: 'negotiation', amendmentIdx: 1 },
      { id: 'lib_flexisecurite', procedure: 'negotiation', amendmentIdx: 0 },
      { id: 'stab_gestion_dette' },
      { id: 'lib_flat_tax', procedure: 'negotiation', amendmentIdx: 0 },
      { id: 'lib_concurrence', procedure: 'negotiation', amendmentIdx: 0 },
      { id: 'lib_capitalisation', procedure: 'negotiation', amendmentIdx: 0 },
      { id: 'lib_choc_fiscal', procedure: 'negotiation', amendmentIdx: 0 },
    ]);

    expect(endState.ending, JSON.stringify({ day: endState.day, ending: endState.ending, macro: endState.macro })).not.toBeNull();
    expect(endState.ending?.victory, JSON.stringify({ day: endState.day, ending: endState.ending, unemp: endState.macro.unemploymentPct, deficit: endState.macro.deficitToGdpPct, cohesion: endState.macro.cohesionServices, pop: endState.macro.popularity, dest: endState.macro.destitutionRisk })).toBe(true);
    expect(endState.ending?.id).toBe('ending_liberal_power');
    expect(endState.triggeredCombos).toContain('combo_aimant_capitaux');
    expect(endState.macro.unemploymentPct).toBeLessThan(6.8);
  });

  it('Build Tech & Souveraineté est viable et produit une République Technologique', () => {
    const endState = runBot([
      { id: 'tech_cir_brevets' },
      { id: 'stab_diplomatie_ue' },
      { id: 'tech_nucleaire', procedure: 'negotiation', amendmentIdx: 0 },
      { id: 'tech_ia_data', procedure: 'negotiation', amendmentIdx: 0 },
      { id: 'stab_fraude_fiscale' },
      { id: 'tech_reindus', procedure: 'negotiation', amendmentIdx: 1 },
      { id: 'tech_stem' },
      { id: 'tech_commande_publique', procedure: 'negotiation', amendmentIdx: 0 },
      { id: 'tech_fret_hydrogene', procedure: 'negotiation', amendmentIdx: 0 },
    ]);

    expect(endState.ending, JSON.stringify({ day: endState.day, ending: endState.ending, macro: endState.macro })).not.toBeNull();
    expect(endState.ending?.victory, JSON.stringify({ day: endState.day, ending: endState.ending, unemp: endState.macro.unemploymentPct, deficit: endState.macro.deficitToGdpPct, cohesion: endState.macro.cohesionServices, pop: endState.macro.popularity, dest: endState.macro.destitutionRisk })).toBe(true);
    expect(endState.ending?.id).toBe('ending_tech_republic');
    expect(endState.triggeredCombos).toContain('combo_souverainete_ia');
    expect(endState.macro.sovereigntyTech).toBeGreaterThanOrEqual(75);
  });

  it('Build Incohérente / 49.3 en rafale déclenche catastrophes et chute du gouvernement', () => {
    const endState = runBot(
      [
        { id: 'lib_baisse_charges' },
        { id: 'soc_aides_unifiees' },
        { id: 'lib_flexisecurite' },
        { id: 'lib_capitalisation' },
        { id: 'soc_hopital_ecole' },
        { id: 'lib_flat_tax' },
      ],
      { use493Everywhere: true, ignoreBubbles: true }
    );

    expect(endState.ending).not.toBeNull();
    expect(endState.ending?.victory).toBe(false);
  });

  it('Build Souveraineté / Énergie bas coût / Frexit & Retour au Franc est viable et mène à République Souveraine', () => {
    const endState = runBot([
      { id: 'stab_fraude_fiscale' },
      { id: 'sov_exit_arhen', procedure: 'negotiation', amendmentIdx: 0 },
      { id: 'tech_nucleaire', procedure: 'negotiation', amendmentIdx: 1 },
      { id: 'sov_tarifs_douane', procedure: 'negotiation', amendmentIdx: 0 },
      { id: 'sov_plan_energie_hydro', procedure: 'negotiation', amendmentIdx: 0 },
      { id: 'sov_controle_capitaux', procedure: 'negotiation', amendmentIdx: 1 },
      { id: 'stab_dialogue_social' },
      { id: 'sov_frexit_franc', procedure: 'negotiation', amendmentIdx: 0 },
      { id: 'tech_reindus', procedure: 'negotiation', amendmentIdx: 0 },
    ]);

    expect(endState.ending, JSON.stringify({ day: endState.day, ending: endState.ending, macro: endState.macro })).not.toBeNull();
    expect(
      endState.ending?.victory,
      JSON.stringify({
        day: endState.day,
        ending: endState.ending,
        inEuro: endState.macro.inEurozone,
        currency: endState.macro.currencyStrength,
        energy: endState.macro.energyPriceIndex,
        inflation: endState.macro.inflationPct,
        unemp: endState.macro.unemploymentPct,
      })
    ).toBe(true);
    expect(endState.macro.inEurozone).toBe(false);
    expect(endState.macro.energyPriceIndex).toBeLessThan(70);
    expect(endState.ending?.id).toBe('ending_sovereign_republic');
    expect(endState.triggeredCombos).toContain('combo_forteresse_souveraine');
  });

  it('Les actions régionales individuelles modifient concrètement la région ciblée et respectent leur cooldown', () => {
    let state = createInitialState('standard_2026', [], 99);
    const beforeUnemp = state.regions.hdf.unemployment;
    state = triggerRegionalAction(state, 'hdf', 'local_industry');
    expect(state.regions.hdf.unemployment).toBeLessThan(beforeUnemp);
    expect(state.regions.hdf.activeInvestments).toContain('local_industry');
    expect(state.regions.hdf.boomIntensity).toBeGreaterThan(25);

    const cpBefore = state.politicalCapital;
    state = triggerRegionalAction(state, 'hdf', 'local_services');
    expect(state.politicalCapital).toBe(cpBefore);
  });

  it('Le dossier Retraites influence dynamiquement le poste 405 Md€ et la dérive démographique agit', () => {
    let state = createInitialState('standard_2026', [], 77);
    const startPensions = state.macro.budget.pensions;

    // Avancer 1 an sans toucher aux retraites -> le mur démographique fait grimper la facture
    for (let i = 0; i < 370; i++) {
      if (state.activeCrisis) state = resolveCrisisChoice(state, state.activeCrisis.choices[0].id);
      if (state.budgetVote) state = resolveBudgetVote(state, 'concession');
      state = stepDay(state);
    }
    expect(state.macro.budget.pensions).toBeGreaterThan(startPensions + 5);

    // Appliquer une réforme retraites (65 ans + gel hautes pensions) -> baisse immédiate du poste
    const beforeReform = state.macro.budget.pensions;
    state.politicalCapital = 30;
    state = applyPensionReform(
      state,
      {
        ...state.macro.pensionsPolicy,
        legalAge: 65,
        indexation: 'freeze_high',
      },
      false
    );
    expect(state.macro.budget.pensions).toBeLessThan(beforeReform - 18);
  });

  it('Le mode Extrême (Choc de la Dette) est réellement plus exigeant que Normal', () => {
    const normal = createInitialState('standard_2026', [], 101);
    const extreme = createInitialState('debt_shock', [], 101);

    expect(getReformCostCP(extreme, 'soc_aides_unifiees')).toBeGreaterThan(
      getReformCostCP(normal, 'soc_aides_unifiees')
    );

    // En laissant couler sans réforme sur 3 ans, Extrême dérive nettement plus vite que Normal
    let sNorm = normal;
    let sExt = extreme;
    for (let i = 0; i < 900 && !sExt.ending; i++) {
      if (sNorm.activeCrisis) sNorm = resolveCrisisChoice(sNorm, sNorm.activeCrisis.choices[sNorm.activeCrisis.choices.length - 1].id);
      if (sNorm.budgetVote) sNorm = resolveBudgetVote(sNorm, 'special_law');
      if (sNorm.censureVote) {
        while (sNorm.censureVote && !sNorm.censureVote.resolved) sNorm = stepCensureAnimation(sNorm, 200);
        if (!sNorm.ending) sNorm = dismissCensureModal(sNorm);
      }
      if (!sNorm.ending) sNorm = stepDay(sNorm);

      if (sExt.activeCrisis) sExt = resolveCrisisChoice(sExt, sExt.activeCrisis.choices[sExt.activeCrisis.choices.length - 1].id);
      if (sExt.budgetVote) sExt = resolveBudgetVote(sExt, 'special_law');
      if (sExt.censureVote) {
        while (sExt.censureVote && !sExt.censureVote.resolved) sExt = stepCensureAnimation(sExt, 200);
        if (!sExt.ending) sExt = dismissCensureModal(sExt);
      }
      if (!sExt.ending) sExt = stepDay(sExt);
    }

    expect(sExt.ending !== null || sExt.macro.debtToGdpPct > sNorm.macro.debtToGdpPct + 4).toBe(true);
  });

  it('La projection Retraites 10 ans et le dossier État/Fonctionnaires fonctionnent avec les 5 Blocs', () => {
    let state = createInitialState('standard_2026', [], 55, ['demographic_wall', 'ungovernable']);
    expect(state.macro.assemblySeats).toBeLessThanOrEqual(145);

    const proj = projectPensionTrajectory(
      { ...state.macro.pensionsPolicy, legalAge: 65, contributionYears: 45, capitalizationSharePct: 30 },
      0,
      0,
      'standard_2026',
      ['demographic_wall']
    );
    expect(proj.points.length).toBe(11);
    expect(proj.cumulative10YrDeltaBn).toBeGreaterThan(250);

    // Couper la bureaucratie tout en recrutant sur le terrain (Hôpital/École/Police)
    const adminBefore = state.macro.budget.administration;
    const healthBefore = state.macro.budget.health;
    state.politicalCapital = 40;
    state = applyStateStaffReform(
      state,
      {
        adminStaffDeltaPct: -20,
        fieldStaffDeltaPct: 10,
        indexPointPolicy: 'inflation',
        agenciesCut: 'rationalize',
      },
      false
    );
    expect(state.macro.budget.administration).toBeLessThan(adminBefore - 25);
    expect(state.macro.budget.health).toBeGreaterThan(healthBefore);
  });

  it('Les scénarios historiques (1981 / 2008 / 2040) et le Sénat hostile fonctionnent', () => {
    const s1981 = createInitialState('france_1981', [], 1981);
    expect(s1981.startYear).toBe(1981);
    expect(s1981.macro.inEurozone).toBe(false);
    expect(s1981.macro.debtToGdpPct).toBeLessThan(25);
    expect(s1981.macro.inflationPct).toBeGreaterThan(10);

    const s2040 = createInitialState('france_2040', [], 2040);
    expect(s2040.startYear).toBe(2040);
    expect(s2040.macro.budget.pensions).toBeGreaterThanOrEqual(490);
    expect(s2040.macro.senateSupport).toBeLessThan(45);

    // Un Sénat hostile (<45) rallonge la durée de navette parlementaire
    const sHostile = startReformVote(s2040, 'soc_aides_unifiees', 'negotiation');
    const sFriendly = startReformVote(createInitialState('absolute_majority', [], 1), 'soc_aides_unifiees', 'negotiation');
    expect(sHostile.pendingLegislation!.durationDays).toBeGreaterThan(
      sFriendly.pendingLegislation!.durationDays
    );
  });

  it('Les 5 Programmes Fantômes de référence simulent 10 ans de façon déterministe et diversifiée', () => {
    const results = runAllReferenceBenchmarks('standard_2026', 20261227, []);
    expect(results.length).toBe(5);
    const winners = results.filter((r) => r.ending.victory);
    expect(winners.length).toBeGreaterThanOrEqual(4);
    // Vérifier qu'ils produisent bien des profils macro différents (dette/chômage/cohésion)
    const uniqueDebts = new Set(results.map((r) => Math.round(r.finalMacro.debtToGdpPct)));
    expect(uniqueDebts.size).toBeGreaterThanOrEqual(3);
    // Vérifier que les rangs ne sont plus tous bloqués à S
    const grades = new Set(results.map((r) => r.ending.grade));
    const summary = results.map((r) => `${r.programId}:${r.ending.grade}:${r.ending.scoreTotal}`).join(', ');
    expect(grades.size, summary).toBeGreaterThanOrEqual(2);
  });

  it('C1: france_1981 conserve une dette cohérente (< 500 Md€) après 60 jours sans saut artificiel', () => {
    let s = createInitialState('france_1981', [], 1981);
    for (let i = 0; i < 65; i++) {
      if (s.activeCrisis) s = resolveCrisisChoice(s, s.activeCrisis.choices[0].id);
      if (s.budgetVote) s = resolveBudgetVote(s, 'concession');
      s = stepDay(s);
    }
    expect(s.macro.debtBn).toBeLessThan(500);
    expect(s.macro.debtToGdpPct).toBeLessThan(30);
  });

  it('C2: prog_social_eco et prog_social_demo contiennent le prérequis stab_fraude_sociale et ne bloquent pas', () => {
    for (const pid of ['prog_social_eco', 'prog_social_demo']) {
      const prog = REFERENCE_PROGRAMS.find((p) => p.id === pid)!;
      expect(prog.reforms).toContain('stab_fraude_sociale');
      expect(prog.reforms).toContain('stab_formation');
      const res = simulateProgram10Years(prog, 'standard_2026', 20261227, []);
      expect(res.ending).toBeDefined();
      expect(res.ending.victory).toBe(true);
    }
  });

  it('M2: am_493_budget conserve le 49.3 budgétaire disponible malgré inst_abolish_493', () => {
    const s = createInitialState('standard_2026', [], 10);
    s.constitutionalRules.push('abolish_493');
    s.activeReforms['inst_abolish_493'] = {
      id: 'inst_abolish_493',
      adoptedDay: 10,
      procedure: 'negotiation',
      amendmentId: 'am_493_budget',
      effectMultiplier: 0.75,
      extraBudgetBn: 4,
      rampProgress: 1,
      appliedImmediate: true,
    };
    expect(isBudget493Abolished(s)).toBe(false);
    s.activeReforms['inst_abolish_493'].amendmentId = 'am_493_total';
    expect(isBudget493Abolished(s)).toBe(true);
  });

  it('Sortie de catastrophe: cat_liz_truss est levée quand le déficit repasse sous 4,8 %', () => {
    let s = createInitialState('standard_2026', [], 12);
    s.triggeredCombos.push('cat_liz_truss');
    s.activeCatastrophes.push('cat_liz_truss');
    s.macro.deficitToGdpPct = 3.2;
    s.macro.deficitBn = 96;
    // Ajouter suffisamment d'économies structurelles pour rester < 4.8 % au tick mensuel
    s.activeReforms['stab_fraude_fiscale'] = {
      id: 'stab_fraude_fiscale',
      adoptedDay: 0,
      procedure: 'direct',
      effectMultiplier: 1.5,
      extraBudgetBn: 80,
      rampProgress: 1,
      appliedImmediate: true,
    };
    for (let i = 0; i < 32; i++) {
      if (s.activeCrisis) s = resolveCrisisChoice(s, s.activeCrisis.choices[0].id);
      s = stepDay(s);
    }
    expect(s.activeCatastrophes).not.toContain('cat_liz_truss');
    expect(s.recentRecoveryToast).toBe('cat_liz_truss');
  });

  it('franceBaseline: somme gdpShare = 1.000 et aucun DROM relié à idf', () => {
    const sum = REGIONS_BASELINE.reduce((acc, r) => acc + r.gdpShare, 0);
    expect(Math.round(sum * 1000) / 1000).toBe(1.0);
    for (const r of REGIONS_BASELINE.filter((x) => x.isDrom)) {
      expect(r.neighbors).not.toContain('idf');
    }
  });

  it('v0.5.0 — Scénarios historiques 1981/2008/2040 : budgets cohérents, inflation 1981 réaliste et survie 2040 > J90', () => {
    // 1981 : aucun bond budgétaire à J30, somme cohérente, inflation > 7 % à J90
    let s81 = createInitialState('france_1981', [], 1981);
    const admin81Start = s81.macro.budget.administration;
    const pen81Start = s81.macro.budget.pensions;
    for (let i = 0; i < 180; i++) {
      if (s81.activeCrisis) s81 = resolveCrisisChoice(s81, s81.activeCrisis.choices[0].id);
      if (s81.budgetVote) s81 = resolveBudgetVote(s81, 'concession');
      s81 = stepDay(s81);
      if (i === 89) {
        expect(s81.macro.inflationPct).toBeGreaterThan(7.0);
      }
    }
    expect(Math.abs(s81.macro.budget.administration - admin81Start)).toBeLessThan(20);
    expect(Math.abs(s81.macro.budget.pensions - pen81Start)).toBeLessThan(25);
    const sum81 = Object.values(s81.macro.budget).reduce((a, b) => a + b, 0);
    expect(Math.abs(s81.macro.spendingBn - sum81)).toBeLessThan(5);

    // 2008 : aucun bond budgétaire à J30 et somme cohérente à J180
    let s08 = createInitialState('france_2008', [], 2008);
    const admin08Start = s08.macro.budget.administration;
    for (let i = 0; i < 180; i++) {
      if (s08.activeCrisis) s08 = resolveCrisisChoice(s08, s08.activeCrisis.choices[0].id);
      if (s08.budgetVote) s08 = resolveBudgetVote(s08, 'concession');
      s08 = stepDay(s08);
    }
    expect(Math.abs(s08.macro.budget.administration - admin08Start)).toBeLessThan(20);
    const sum08 = Object.values(s08.macro.budget).reduce((a, b) => a + b, 0);
    expect(Math.abs(s08.macro.spendingBn - sum08)).toBeLessThan(5);

    // 2040 : survit au-delà de J90 (pas de mort scriptée cat_boule_neige)
    let s40 = createInitialState('france_2040', [], 2040);
    for (let i = 0; i < 120 && !s40.ending; i++) {
      if (s40.activeCrisis) s40 = resolveCrisisChoice(s40, s40.activeCrisis.choices[0].id);
      if (s40.budgetVote) s40 = resolveBudgetVote(s40, 'concession');
      s40 = stepDay(s40);
    }
    expect(s40.day).toBeGreaterThan(90);
    expect(s40.activeCatastrophes).not.toContain('cat_boule_neige');
  });

  it('v0.5.0 — initialSeed reste immuable malgré l’avancement du RNG', () => {
    let s = createInitialState('standard_2026', [], 987654);
    expect(s.initialSeed).toBe(987654);
    for (let i = 0; i < 90; i++) {
      if (s.activeCrisis) s = resolveCrisisChoice(s, s.activeCrisis.choices[0].id);
      s = stepDay(s);
    }
    expect(s.initialSeed).toBe(987654);
    expect(s.seed).not.toBe(987654);
  });

  it('v0.5.0 — boostPendingCampaign persiste jusqu’au jour 25', () => {
    let s = createInitialState('standard_2026', [], 333);
    s.politicalCapital = 30;
    s = startReformVote(s, 'soc_aides_unifiees', 'referendum');
    const beforeBoost = s.pendingLegislation?.yesSharePct ?? 0;
    s = boostPendingCampaign(s, 'tv');
    expect(s.pendingLegislation?.campaignYesBonus).toBeGreaterThan(0);
    expect(s.pendingLegislation?.yesSharePct).toBeGreaterThan(beforeBoost);
    for (let i = 0; i < 25; i++) {
      if (!s.pendingLegislation) break;
      if (s.activeCrisis) s = resolveCrisisChoice(s, s.activeCrisis.choices[0].id);
      s = stepDay(s);
    }
    if (s.pendingLegislation) {
      expect(s.pendingLegislation.campaignYesBonus).toBeGreaterThan(0);
    }
  });

  it('v0.5.0 — cat_fracture_sociale levée par soc_aides_unifiees et cat_fuite_cerveaux bloquée par stab_dialogue_social', () => {
    let sFrac = createInitialState('standard_2026', [], 14);
    sFrac.triggeredCombos.push('cat_fracture_sociale');
    sFrac.activeCatastrophes.push('cat_fracture_sociale');
    sFrac.activeReforms['soc_aides_unifiees'] = {
      id: 'soc_aides_unifiees',
      adoptedDay: 0,
      procedure: 'direct',
      effectMultiplier: 1,
      extraBudgetBn: 0,
      rampProgress: 1,
      appliedImmediate: true,
    };
    for (let i = 0; i < 32; i++) {
      if (sFrac.activeCrisis) sFrac = resolveCrisisChoice(sFrac, sFrac.activeCrisis.choices[0].id);
      sFrac = stepDay(sFrac);
    }
    expect(sFrac.activeCatastrophes).not.toContain('cat_fracture_sociale');

    let sBrain = createInitialState('standard_2026', [], 15);
    for (const rid of ['soc_tax_capital', 'soc_smic_salaires', 'inst_ordonnances', 'stab_dialogue_social']) {
      sBrain.activeReforms[rid] = {
        id: rid,
        adoptedDay: 0,
        procedure: 'direct',
        effectMultiplier: 1,
        extraBudgetBn: 0,
        rampProgress: 1,
        appliedImmediate: true,
      };
    }
    for (let i = 0; i < 32; i++) {
      if (sBrain.activeCrisis) sBrain = resolveCrisisChoice(sBrain, sBrain.activeCrisis.choices[0].id);
      sBrain = stepDay(sBrain);
    }
    expect(sBrain.activeCatastrophes).not.toContain('cat_fuite_cerveaux');
  });

  it('v0.5.0 — clamp(NaN, 0, 100) === 0 et reelected_majority garantit >= 289 sièges', () => {
    expect(clamp(Number.NaN, 0, 100)).toBe(0);
    expect(clamp(Number.POSITIVE_INFINITY, 0, 100)).toBe(0);

    let s = createInitialState('standard_2026', [], 2027);
    s.day = AN5_DAY - 1;
    s.macro.popularity = 78;
    s.macro.purchasingPower = 75;
    s.macro.cohesionServices = 75;
    s.macro.unemploymentPct = 5.0;
    s.macro.gdpGrowthPct = 2.6;
    s.macro.deficitToGdpPct = 2.2;
    s = stepDay(s);
    expect(s.electionAn5?.outcome).toBe('reelected_majority');
    s = resolveElectionAn5(s, ['prom_unemployment', 'prom_cohesion']);
    expect(s.macro.assemblySeats).toBeGreaterThanOrEqual(289);
  });
});
