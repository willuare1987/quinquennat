import { REGION_MAP } from '../data/franceBaseline';
import { REFORM_MAP } from '../data/reforms';
import type {
  DestitutionActionId,
  GameState,
  PensionPolicy,
  RegionalActionId,
  RegionId,
  RegionState,
  StateStaffPolicy,
  VoteProcedure,
} from '../data/types';
import { clamp, nextRand, round1 } from './rng';
import {
  applyImmediateEffects,
  buildDefeatEnding,
  cloneMacro,
  computePensionImpact,
  computeReferendumTargetYes,
  computeStateStaffImpact,
  finalizeReformAdoption,
  getDifficultyTuning,
  getWeightedRegionMetric,
  isBudget493Abolished,
  pushNews,
} from './simulation';

export function inRegionPhrase(rb: { id: RegionId; name: string }): string {
  if (rb.id === 'ges') return 'dans le Grand Est';
  if (rb.id === 'pdl' || rb.id === 'hdf') return `dans les ${rb.name}`;
  if (rb.id === 'reu' || rb.id === 'myt') return `à ${rb.name}`;
  return `en ${rb.name}`;
}

function shallowClone(prev: GameState): GameState {
  return {
    ...prev,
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
    seenCrisisIds: [...prev.seenCrisisIds],
    constitutionalRules: [...prev.constitutionalRules],
    recent493Days: [...prev.recent493Days],
    destitutionCooldowns: { ...prev.destitutionCooldowns },
    an5Promises: [...prev.an5Promises],
    censureVote: prev.censureVote ? { ...prev.censureVote } : null,
    budgetVote: prev.budgetVote ? { ...prev.budgetVote } : null,
    electionAn5: prev.electionAn5 ? { ...prev.electionAn5 } : null,
    activeCrisis: prev.activeCrisis ? { ...prev.activeCrisis } : null,
  };
}

export function getReformCostCP(state: GameState, reformId: string): number {
  const reform = REFORM_MAP[reformId];
  if (!reform) return 999;
  const tuning = getDifficultyTuning(state.scenarioId, state.activeMutators);
  const discount = reform.isMajor && state.activeTraits.includes('tribune') ? 0.8 : 1;
  return Math.round(reform.costCP * discount * tuning.cpCostMult);
}

export function canAdoptReform(state: GameState, reformId: string): { ok: boolean; reason?: string } {
  const reform = REFORM_MAP[reformId];
  if (!reform) return { ok: false, reason: 'Réforme introuvable' };
  if (state.activeReforms[reformId]) return { ok: false, reason: 'Déjà adoptée' };
  if (state.pendingLegislation?.reformId === reformId) return { ok: false, reason: 'En cours de vote' };
  if (reform.isMajor && state.pendingLegislation) {
    return { ok: false, reason: 'Une loi majeure est déjà au Parlement' };
  }
  if (reform.requires) {
    for (const req of reform.requires) {
      if (!state.activeReforms[req]) {
        const reqName = REFORM_MAP[req]?.shortName ?? req;
        return { ok: false, reason: `Requiert : ${reqName}` };
      }
    }
  }
  if (reform.conflictsWith) {
    for (const conf of reform.conflictsWith) {
      if (state.activeReforms[conf]) {
        const confName = REFORM_MAP[conf]?.shortName ?? conf;
        return { ok: false, reason: `Incompatible avec : ${confName}` };
      }
    }
  }
  if (reform.id === 'sov_frexit_franc' && !state.macro.inEurozone) {
    return { ok: false, reason: 'Déjà hors zone euro' };
  }
  const cost = getReformCostCP(state, reformId);
  if (state.politicalCapital < cost) {
    return { ok: false, reason: `Requiert ${cost} CP` };
  }
  return { ok: true };
}

export function adoptReformDirect(prev: GameState, reformId: string): GameState {
  const check = canAdoptReform(prev, reformId);
  if (!check.ok) return prev;
  const reform = REFORM_MAP[reformId];
  const state = shallowClone(prev);
  state.politicalCapital = round1(state.politicalCapital - getReformCostCP(state, reformId));

  finalizeReformAdoption(state, reformId, 'direct', undefined, 1, 0);
  pushNews(state, `Décret signé : « ${reform.name} ». ${reform.satiricalQuote}`, 'positive');
  return state;
}

export function startReformVote(
  prev: GameState,
  reformId: string,
  procedure: VoteProcedure,
  amendmentId?: string
): GameState {
  const check = canAdoptReform(prev, reformId);
  if (!check.ok) return prev;

  const reform = REFORM_MAP[reformId];
  if (procedure === 'article493' && prev.constitutionalRules.includes('abolish_493')) {
    return prev;
  }

  const state = shallowClone(prev);
  state.politicalCapital = round1(state.politicalCapital - getReformCostCP(state, reformId));

  if (procedure === 'negotiation') {
    const senateHostile = state.macro.senateSupport < 45;
    const baseDuration = state.activeReforms['inst_ordonnances'] ? 42 : 60;
    const finalDuration = senateHostile ? Math.round(baseDuration * 1.35) : baseDuration;
    state.pendingLegislation = {
      reformId,
      procedure: 'negotiation',
      startedDay: state.day,
      durationDays: finalDuration,
      daysElapsed: 0,
      amendmentId: amendmentId ?? reform.amendments?.[0]?.id,
    };
    pushNews(
      state,
      `Dépôt au Parlement : « ${reform.name} » (${finalDuration}j de navette${senateHostile ? ' — ralentie par un Sénat hostile' : ''}).`,
      'neutral'
    );
    return state;
  }

  if (procedure === 'referendum') {
    const initialYes = computeReferendumTargetYes(state, reform);
    state.pendingLegislation = {
      reformId,
      procedure: 'referendum',
      startedDay: state.day,
      durationDays: 32,
      daysElapsed: 0,
      yesSharePct: initialYes,
    };
    pushNews(
      state,
      `RÉFÉRENDUM CONVOQUÉ sur « ${reform.name} » ! Campagne éclair de 32 jours (sondage initial : ${initialYes}% OUI).`,
      'warning'
    );
    return state;
  }

  // Procédure 49.3 : application immédiate 100%, pic de tension + test de Motion de Censure en direct !
  state.article493Count += 1;
  state.recent493Days.push(state.day);
  finalizeReformAdoption(state, reformId, 'article493', undefined, 1.0, 0);

  const avgTension = getWeightedRegionMetric(state, 'tension', 'pop');
  const destitutionSpike = clamp(12 + state.article493Count * 2.5 + (state.macro.assemblySeats < 250 ? 6 : 0), 8, 28);
  applyImmediateEffects(state, {
    tensionDelta: 9,
    destitutionDelta: destitutionSpike,
    popularityDelta: -6,
  });

  // Calcul des voix POUR la motion de censure (seuil fatal = 289 / 577)
  const oppositionSeats = 577 - state.macro.assemblySeats;
  const r = nextRand(state.seed);
  state.seed = r.nextSeed;

  // Une part de l'opposition s'abstient ou ne vote pas ensemble, mais colère + destitution + 49.3 répétés soudent l'opposition !
  const cohesionOpp = clamp(
    0.58 +
      (avgTension / 100) * 0.24 +
      (state.macro.destitutionRisk / 100) * 0.2 +
      Math.min(0.14, state.article493Count * 0.03) -
      (state.activeTraits.includes('social_mediator') ? 0.07 : 0) +
      (r.value - 0.5) * 0.1,
    0.35,
    0.98
  );
  const targetForVotes = Math.round(clamp(oppositionSeats * cohesionOpp, 40, 460));

  state.censureVote = {
    reason: `Recours au 49.3 (n°${state.article493Count}) sur « ${reform.shortName} »`,
    reformName: reform.name,
    forVotes: 0,
    targetForVotes,
    countedSeats: 0,
    resolved: false,
    fallen: false,
  };
  state.speed = 0;

  pushNews(
    state,
    `49.3 ENGAGÉ sur « ${reform.name} » ! L’opposition dépose immédiatement une motion de censure.`,
    'danger'
  );
  return state;
}

export function stepCensureAnimation(prev: GameState, stepSeats = 29): GameState {
  if (!prev.censureVote || prev.censureVote.resolved) return prev;
  const state = shallowClone(prev);
  const cv = state.censureVote!;

  const nextCounted = Math.min(577, cv.countedSeats + stepSeats);
  const ratio = nextCounted / 577;
  cv.countedSeats = nextCounted;
  cv.forVotes = Math.round(cv.targetForVotes * ratio);

  if (nextCounted >= 577) {
    cv.forVotes = cv.targetForVotes;
    cv.resolved = true;
    cv.fallen = cv.forVotes >= 289;
    if (cv.fallen) {
      state.ending = buildDefeatEnding(state, 'censure');
      pushNews(
        state,
        `MOTION DE CENSURE ADOPTÉE (${cv.forVotes} voix sur 289 requises) ! Le gouvernement est renversé.`,
        'danger'
      );
    } else {
      pushNews(
        state,
        `Motion de censure rejetée (${cv.forVotes} voix / 289). Vous survivez au vote à l’Assemblée.`,
        'warning'
      );
    }
  }

  return state;
}

export function dismissCensureModal(prev: GameState): GameState {
  if (!prev.censureVote || !prev.censureVote.resolved) return prev;
  const state = shallowClone(prev);
  state.censureVote = null;
  if (!state.ending) state.speed = 1;
  return state;
}

export function popBubble(prev: GameState, bubbleId: string): GameState {
  const bubble = prev.bubbles.find((b) => b.id === bubbleId);
  if (!bubble) return prev;

  const state = shallowClone(prev);
  state.bubbles = state.bubbles.filter((b) => b.id !== bubbleId);
  state.politicalCapital = round1(Math.min(120, state.politicalCapital + bubble.cpReward));

  const reg = state.regions[bubble.regionId];
  const rb = REGION_MAP[bubble.regionId];

  if (bubble.type === 'crisis') {
    reg.tension = clamp(reg.tension - 8, 0, 100);
    reg.strikeIntensity = clamp(reg.strikeIntensity - 16, 0, 100);
    pushNews(state, `Intervention rapide ${inRegionPhrase(rb)} : foyer de tension contenu (+${bubble.cpReward} CP).`, 'neutral');
  } else if (bubble.type === 'boom') {
    reg.boomIntensity = clamp(reg.boomIntensity + 12, 0, 100);
    state.macro.debtBn = round1(Math.max(20, state.macro.debtBn - 2));
    state.macro.debtToGdpPct = round1((state.macro.debtBn / state.macro.gdpBn) * 100);
    pushNews(state, `Retombée économique captée ${inRegionPhrase(rb)} (+${bubble.cpReward} CP, +2 Md€ recettes).`, 'positive');
  }

  return state;
}

export function boostPendingCampaign(prev: GameState, kind: 'tv' | 'field'): GameState {
  if (!prev.pendingLegislation || prev.pendingLegislation.campaignBoostUsed) return prev;
  if (prev.politicalCapital < 5) return prev;

  const state = shallowClone(prev);
  const pend = state.pendingLegislation!;
  state.politicalCapital = round1(state.politicalCapital - 5);
  pend.campaignBoostUsed = true;

  if (pend.procedure === 'referendum') {
    const bonus = kind === 'tv' ? 6 : 4;
    pend.campaignYesBonus = (pend.campaignYesBonus ?? 0) + bonus;
    pend.yesSharePct = round1(clamp((pend.yesSharePct ?? 50) + bonus, 15, 92));
    if (kind === 'field') {
      applyImmediateEffects(state, { tensionDelta: -4 });
      const blocs = Object.entries(state.macro.voterBlocs) as [keyof GameState['macro']['voterBlocs'], number][];
      blocs.sort((a, b) => a[1] - b[1]);
      const lowest = blocs[0][0];
      state.macro.voterBlocs[lowest] = round1(clamp(state.macro.voterBlocs[lowest] + 3, 0, 100));
    }
    pushNews(
      state,
      `CAMPAGNE ${kind === 'tv' ? 'TV' : 'TERRAIN'} : +${bonus} pts durables d’intentions OUI sur le référendum.`,
      'positive'
    );
  } else {
    const savedDays = kind === 'tv' ? 16 : 10;
    pend.daysElapsed = Math.min(pend.durationDays - 1, pend.daysElapsed + savedDays);
    if (kind === 'field') {
      applyImmediateEffects(state, { tensionDelta: -4 });
      state.macro.senateSupport = round1(clamp(state.macro.senateSupport + 3, 10, 90));
    }
    pushNews(
      state,
      `CAMPAGNE ${kind === 'tv' ? 'TV' : 'TERRAIN'} : Débat accéléré à l’Assemblée (-${savedDays}j${kind === 'field' ? ', -4 Tension, +3 Sénat' : ''}).`,
      'neutral'
    );
  }
  return state;
}

export function resolveCrisisChoice(prev: GameState, choiceId: string): GameState {
  if (!prev.activeCrisis) return prev;
  const choice = prev.activeCrisis.choices.find((c) => c.id === choiceId);
  if (!choice) return prev;
  if (choice.requiresReform && !choice.requiresReform.every((id) => Boolean(prev.activeReforms[id]))) {
    return prev;
  }
  if (choice.requiresTrait && !prev.activeTraits.includes(choice.requiresTrait)) {
    return prev;
  }

  const cost = choice.costCP ?? 0;
  if (prev.politicalCapital < cost) return prev;

  const state = shallowClone(prev);
  state.politicalCapital = round1(state.politicalCapital - cost);
  // Coût/gain budgétaire ponctuel de crise appliqué à 100 % sur la dette (pas proratisé à 25 %)
  if (choice.effects.budgetBalanceBn) {
    state.macro.debtBn = round1(Math.max(20, state.macro.debtBn - choice.effects.budgetBalanceBn));
    state.macro.debtToGdpPct = round1((state.macro.debtBn / Math.max(1, state.macro.gdpBn)) * 100);
  }
  applyImmediateEffects(state, { ...choice.effects, budgetBalanceBn: 0 }, 1);

  if (choice.calmRegion && state.activeCrisis?.regionId) {
    const r = state.regions[state.activeCrisis.regionId];
    r.strikeIntensity = clamp(r.strikeIntensity - 26, 0, 100);
    r.tension = clamp(r.tension - 12, 0, 100);
  }

  pushNews(state, `Décision de crise (${state.activeCrisis!.title}) : ${choice.label}.`, 'neutral');
  state.activeCrisis = null;
  if (!state.ending) state.speed = 1;
  return state;
}

export function triggerDestitutionAction(prev: GameState, actionId: DestitutionActionId): GameState {
  if (prev.day < prev.destitutionCooldowns[actionId]) return prev;

  const state = shallowClone(prev);

  if (actionId === 'fuse_minister') {
    if (prev.activeMutators.includes('no_fuse')) return prev;
    if (state.politicalCapital < 8) return prev;
    state.politicalCapital = round1(state.politicalCapital - 8);
    state.destitutionCooldowns.fuse_minister = state.day + 365;
    state.ministerPenaltyUntilDay = state.day + 180;
    applyImmediateEffects(state, {
      destitutionDelta: -16,
      tensionDelta: -8,
      popularityDelta: 4,
    });
    pushNews(
      state,
      'REMANIEMENT : Un ministre fusible quitte le gouvernement. La pression retombe, mais son ministère tourne au ralenti 6 mois.',
      'warning'
    );
    return state;
  }

  if (actionId === 'purge_blockage') {
    if (state.politicalCapital < 14) return prev;
    state.politicalCapital = round1(state.politicalCapital - 14);
    state.destitutionCooldowns.purge_blockage = state.day + 450;

    // Accélère toutes les réformes actives en cours de montée en charge + accélère la loi en cours
    for (const ar of Object.values(state.activeReforms)) {
      ar.rampProgress = Math.min(1, ar.rampProgress + 0.35);
    }
    if (state.pendingLegislation) {
      state.pendingLegislation.daysElapsed = Math.min(
        state.pendingLegislation.durationDays - 1,
        state.pendingLegislation.daysElapsed + 20
      );
    }
    applyImmediateEffects(state, {
      tensionDelta: 7,
      destitutionDelta: 6,
      popularityDelta: -4,
    });
    pushNews(
      state,
      'DESTITUTION ADMINISTRATIVE : Plusieurs hauts dirigeants limogés pour débloquer vos réformes. Scandale éditorial à Paris.',
      'warning'
    );
    return state;
  }

  // dissolve_assembly : pari poker
  if (state.politicalCapital < 20) return prev;
  state.politicalCapital = round1(state.politicalCapital - 20);
  state.destitutionCooldowns.dissolve_assembly = state.day + 730;

  const r = nextRand(state.seed);
  state.seed = r.nextSeed;

  // Chance de succès basée sur popularité + bilan économique
  const pop = state.macro.popularity;
  const roll = pop + (r.value - 0.5) * 28;
  let newSeats: number;

  if (roll >= 56) {
    newSeats = Math.round(clamp(290 + (roll - 56) * 2.5, 290, 355));
    state.macro.assemblySeats = newSeats;
    state.macro.destitutionRisk = clamp(state.macro.destitutionRisk - 20, 0, 100);
    pushNews(
      state,
      `DISSOLUTION GAGNÉE ! Vous retrouvez une majorité absolue de ${newSeats} sièges à l’Assemblée !`,
      'positive'
    );
  } else if (roll >= 38) {
    newSeats = Math.round(clamp(200 + (roll - 38) * 4.5, 195, 275));
    state.macro.assemblySeats = newSeats;
    state.macro.destitutionRisk = clamp(state.macro.destitutionRisk - 5, 0, 100);
    pushNews(
      state,
      `DISSOLUTION INDÉCISE : Assemblée toujours fragmentée (${newSeats} sièges).`,
      'warning'
    );
  } else {
    newSeats = Math.round(clamp(135 + roll * 1.2, 130, 185));
    state.macro.assemblySeats = newSeats;
    state.macro.destitutionRisk = clamp(state.macro.destitutionRisk + 14, 0, 100);
    pushNews(
      state,
      `DISSOLUTION RATÉE ! Chute à ${newSeats} sièges — vous basculez en cohabitation très hostile.`,
      'danger'
    );
  }

  return state;
}

export function resolveElectionAn5(prev: GameState, selectedPromises: string[]): GameState {
  if (!prev.electionAn5 || prev.electionAn5.resolved) return prev;
  const state = shallowClone(prev);
  const el = state.electionAn5!;

  el.selectedPromises = selectedPromises.slice(0, 2);
  el.resolved = true;

  if (el.outcome === 'defeated') {
    state.ending = buildDefeatEnding(state, 'election_an5');
    state.speed = 0;
    return state;
  }

  state.macro.assemblySeats = el.newSeats;
  state.macro.destitutionRisk = clamp(state.macro.destitutionRisk - 18, 0, 100);
  state.politicalCapital = round1(Math.min(120, state.politicalCapital + 20));
  state.an5Promises = el.selectedPromises;
  state.electionAn5 = null;
  state.speed = 1;

  pushNews(
    state,
    `Second quinquennat lancé (${el.newSeats} sièges, +20 CP). Vos ${el.selectedPromises.length} promesses seront jugées à l’An 10 !`,
    'positive'
  );
  return state;
}

export interface RegionalActionMeta {
  id: RegionalActionId;
  label: string;
  shortTag: string;
  costCP: number;
  costDebtBn: number;
  permanent: boolean;
  description: string;
}

export const REGIONAL_ACTIONS: RegionalActionMeta[] = [
  {
    id: 'local_industry',
    label: 'Zone Franche & Usine Pilote',
    shortTag: 'IND',
    costCP: 8,
    costDebtBn: 3,
    permanent: true,
    description: '+0,45% croissance locale, -1,1 pt chômage, lance une vague d’essor vers les régions voisines.',
  },
  {
    id: 'local_services',
    label: 'Plan Urgence Hôpital & Services',
    shortTag: 'SRV',
    costCP: 7,
    costDebtBn: 2.5,
    permanent: true,
    description: '+14 Services publics locaux, -14 Tension et apaise durablement le territoire.',
  },
  {
    id: 'local_pilot',
    label: 'Hub Tech & Énergie Régional',
    shortTag: 'HUB',
    costCP: 9,
    costDebtBn: 2,
    permanent: true,
    description: '+14 Tech locale, +2 Souveraineté nationale, diffuse l’innovation aux voisins.',
  },
  {
    id: 'local_negotiate',
    label: 'Table Ronde & Contre-Feu Grève',
    shortTag: 'NEG',
    costCP: 6,
    costDebtBn: 1.5,
    permanent: false,
    description: 'Coupe net la grève locale (-48%) et -15 Tension pour stopper la contagion sur la carte.',
  },
  {
    id: 'local_order',
    label: 'Réquisition & Maintien de l’Ordre',
    shortTag: 'ORD',
    costCP: 4,
    costDebtBn: 0,
    permanent: false,
    description: 'Écrase la grève locale (-58%) à 0 €, mais +10 Tension chez les voisins et +4% Destitution.',
  },
];

export function triggerRegionalAction(
  prev: GameState,
  regionId: RegionId,
  actionId: RegionalActionId
): GameState {
  const meta = REGIONAL_ACTIONS.find((a) => a.id === actionId);
  const regPrev = prev.regions[regionId];
  if (!meta || !regPrev) return prev;

  if (prev.politicalCapital < meta.costCP) return prev;
  if (prev.day < regPrev.actionCooldownUntilDay) return prev;
  if (meta.permanent && regPrev.activeInvestments.includes(actionId)) return prev;
  if (meta.permanent && regPrev.activeInvestments.length >= 2) return prev;

  const state = shallowClone(prev);
  const reg = state.regions[regionId];
  const rb = REGION_MAP[regionId];

  state.politicalCapital = round1(state.politicalCapital - meta.costCP);
  state.macro.debtBn = round1(Math.max(20, state.macro.debtBn + meta.costDebtBn));
  state.macro.debtToGdpPct = round1((state.macro.debtBn / state.macro.gdpBn) * 100);
  reg.actionCooldownUntilDay = state.day + 110;

  if (meta.permanent) {
    reg.activeInvestments.push(actionId);
  }

  const place = inRegionPhrase(rb);
  switch (actionId) {
    case 'local_industry':
      reg.unemployment = round1(Math.max(2.5, reg.unemployment - 1.1));
      reg.boomIntensity = clamp(reg.boomIntensity + 38, 0, 100);
      reg.tech = clamp(reg.tech + 6, 0, 100);
      reg.tension = clamp(reg.tension - 6, 0, 100);
      pushNews(state, `Implantation d’une Zone Franche industrielle ${place} (-${meta.costDebtBn} Md€).`, 'positive');
      break;
    case 'local_services':
      reg.services = clamp(reg.services + 14, 0, 100);
      reg.tension = clamp(reg.tension - 14, 0, 100);
      reg.strikeIntensity = clamp(reg.strikeIntensity - 18, 0, 100);
      state.macro.cohesionServices = round1(clamp(state.macro.cohesionServices + 1.5, 0, 100));
      pushNews(state, `Plan d’urgence services publics et hôpitaux déployé ${place}.`, 'positive');
      break;
    case 'local_pilot':
      reg.tech = clamp(reg.tech + 14, 0, 100);
      reg.boomIntensity = clamp(reg.boomIntensity + 28, 0, 100);
      state.macro.sovereigntyTech = round1(clamp(state.macro.sovereigntyTech + 2, 0, 100));
      pushNews(
        state,
        `${rb.id === 'reu' ? 'La Réunion' : `La région ${rb.name}`} est désignée Territoire Pilote Tech & Énergie !`,
        'positive'
      );
      break;
    case 'local_negotiate':
      reg.strikeIntensity = clamp(reg.strikeIntensity - 48, 0, 100);
      reg.tension = clamp(reg.tension - 15, 0, 100);
      pushNews(state, `Protocole territorial signé ${place} : la grève recule net.`, 'neutral');
      break;
    case 'local_order':
      reg.strikeIntensity = clamp(reg.strikeIntensity - 58, 0, 100);
      reg.tension = clamp(reg.tension + 5, 0, 100);
      state.macro.destitutionRisk = round1(clamp(state.macro.destitutionRisk + 4, 0, 100));
      for (const nId of rb.neighbors) {
        state.regions[nId].tension = clamp(state.regions[nId].tension + 10, 0, 100);
      }
      pushNews(
        state,
        `Réquisition ordonnée ${place} : activité reprise de force, colère dans les régions voisines.`,
        'warning'
      );
      break;
  }

  return state;
}

export function applyPensionReform(
  prev: GameState,
  nextPolicy: PensionPolicy,
  use493: boolean
): GameState {
  const old = prev.macro.pensionsPolicy;
  const unchanged =
    old.legalAge === nextPolicy.legalAge &&
    old.contributionYears === nextPolicy.contributionYears &&
    old.indexation === nextPolicy.indexation &&
    old.pensionCap === nextPolicy.pensionCap &&
    old.contributionRateDelta === nextPolicy.contributionRateDelta &&
    old.financingSource === nextPolicy.financingSource &&
    old.penibility === nextPolicy.penibility &&
    old.specialRegimesAbolished === nextPolicy.specialRegimesAbolished &&
    old.capitalizationSharePct === nextPolicy.capitalizationSharePct;
  if (unchanged) return prev;
  if (use493 && prev.constitutionalRules.includes('abolish_493')) return prev;

  const tuning = getDifficultyTuning(prev.scenarioId, prev.activeMutators);
  const costCP = Math.round((use493 ? 10 : 15) * tuning.cpCostMult);
  if (prev.politicalCapital < costCP) return prev;

  const state = shallowClone(prev);
  state.politicalCapital = round1(state.politicalCapital - costCP);
  state.macro.pensionsPolicy = { ...nextPolicy };

  const calc = computePensionImpact(
    nextPolicy,
    state.macro.pensionDemographicDriftBn,
    state.day,
    state.initialMacro.budget.pensions
  );
  state.macro.budget.pensions = calc.totalPensionsBn;

  const ageHardening = nextPolicy.legalAge - old.legalAge;
  const yearsHardening = nextPolicy.contributionYears - old.contributionYears;
  const indexRank = (v: PensionPolicy['indexation']) => (v === 'full' ? 0 : v === 'freeze_high' ? 1 : 2);
  const indexHardening = indexRank(nextPolicy.indexation) - indexRank(old.indexation);
  const capRank = (v: PensionPolicy['pensionCap']) => (v === 'none' ? 0 : v === 'cap_4500' ? 1 : 2);
  const capHardening = capRank(nextPolicy.pensionCap) - capRank(old.pensionCap);
  const contribHardening = nextPolicy.contributionRateDelta - old.contributionRateDelta;
  const specialHardening = nextPolicy.specialRegimesAbolished && !old.specialRegimesAbolished ? 1 : 0;

  const penibilityShock =
    (nextPolicy.penibility === 'strict' && old.penibility !== 'strict' ? 5 : 0) +
    (nextPolicy.penibility === 'generous' && old.penibility !== 'generous' ? -4 : 0);
  const capShock = Math.max(0, nextPolicy.capitalizationSharePct - old.capitalizationSharePct) * 0.25;
  const capitalTaxShock = nextPolicy.financingSource === 'capital_tax' && old.financingSource !== 'capital_tax' ? 2.5 : 0;

  const angerDelta =
    ageHardening * 6.5 +
    yearsHardening * 3.5 +
    indexHardening * 4.5 +
    capHardening * 3 +
    Math.max(0, contribHardening) * 3.5 +
    specialHardening * 6.5 +
    penibilityShock +
    capShock +
    capitalTaxShock +
    (nextPolicy.financingSource === 'social_vat' && old.financingSource !== 'social_vat' ? 6 : 0) +
    (use493 ? 8 : 0);

  const popDelta =
    -ageHardening * 4 -
    yearsHardening * 2 -
    indexHardening * 4 -
    capHardening * 2.5 -
    Math.max(0, contribHardening) * 2.5 -
    (use493 ? 5 : 0);

  applyImmediateEffects(state, {
    tensionDelta: clamp(angerDelta, -14, 24),
    popularityDelta: clamp(popDelta, -18, 12),
    destitutionDelta: angerDelta > 4 ? Math.round(angerDelta * 0.52) : angerDelta < -2 ? -4 : 0,
    euPressureDelta: ageHardening > 0 || indexHardening > 0 || yearsHardening > 0 ? -8 : ageHardening < 0 ? 10 : 0,
  });

  if (specialHardening > 0) {
    for (const rid of ['idf', 'nor', 'paca'] as RegionId[]) {
      state.regions[rid].strikeIntensity = clamp(state.regions[rid].strikeIntensity + 24, 0, 100);
    }
  }

  if (use493) {
    state.article493Count += 1;
    state.recent493Days.push(state.day);
    const oppSeats = 577 - state.macro.assemblySeats;
    const avgTension = getWeightedRegionMetric(state, 'tension', 'pop');
    const r = nextRand(state.seed);
    state.seed = r.nextSeed;
    const cohesionOpp = clamp(
      0.6 + (avgTension / 100) * 0.24 + (state.macro.destitutionRisk / 100) * 0.18 + (r.value - 0.5) * 0.1,
      0.4,
      0.98
    );
    state.censureVote = {
      reason: `49.3 sur la Réforme des Retraites (${nextPolicy.legalAge} ans · ${nextPolicy.contributionYears} annuités)`,
      forVotes: 0,
      targetForVotes: Math.round(clamp(oppSeats * cohesionOpp, 40, 460)),
      countedSeats: 0,
      resolved: false,
      fallen: false,
    };
    state.speed = 0;
    pushNews(
      state,
      `49.3 RETRAITES (${nextPolicy.legalAge} ans, ${nextPolicy.contributionYears} ann., ${Math.round(calc.totalPensionsBn)} Md€) ! Motion de censure immédiate.`,
      'danger'
    );
  } else {
    pushNews(
      state,
      `Réforme des Retraites promulguée : ${nextPolicy.legalAge} ans · ${nextPolicy.contributionYears} annuités · poste ${Math.round(calc.totalPensionsBn)} Md€/an.`,
      angerDelta > 6 ? 'warning' : 'positive'
    );
  }

  return state;
}

export function applyStateStaffReform(
  prev: GameState,
  nextPolicy: StateStaffPolicy,
  use493: boolean
): GameState {
  const old = prev.macro.stateStaffPolicy;
  const unchanged =
    old.adminStaffDeltaPct === nextPolicy.adminStaffDeltaPct &&
    old.fieldStaffDeltaPct === nextPolicy.fieldStaffDeltaPct &&
    old.indexPointPolicy === nextPolicy.indexPointPolicy &&
    old.agenciesCut === nextPolicy.agenciesCut;
  if (unchanged) return prev;
  if (use493 && prev.constitutionalRules.includes('abolish_493')) return prev;

  const tuning = getDifficultyTuning(prev.scenarioId, prev.activeMutators);
  const costCP = Math.round((use493 ? 9 : 14) * tuning.cpCostMult);
  if (prev.politicalCapital < costCP) return prev;

  const state = shallowClone(prev);
  state.politicalCapital = round1(state.politicalCapital - costCP);
  state.macro.stateStaffPolicy = { ...nextPolicy };

  const calc = computeStateStaffImpact(nextPolicy, state.initialMacro.budget);
  state.macro.budget.administration = calc.adminBn;
  state.macro.budget.health = round1(state.initialMacro.budget.health + calc.fieldDeltaBn * 0.45);
  state.macro.budget.educationResearch = round1(
    state.initialMacro.budget.educationResearch + calc.fieldDeltaBn * 0.35
  );
  state.macro.budget.securityJustice = round1(
    state.initialMacro.budget.securityJustice + calc.fieldDeltaBn * 0.2
  );

  const adminCut = old.adminStaffDeltaPct - nextPolicy.adminStaffDeltaPct; // >0 = suppression postes admin
  const fieldCut = old.fieldStaffDeltaPct - nextPolicy.fieldStaffDeltaPct; // >0 = suppression terrain
  const freezeShock = nextPolicy.indexPointPolicy === 'freeze' && old.indexPointPolicy !== 'freeze' ? 8 : 0;
  const boostRelief = nextPolicy.indexPointPolicy === 'boost_5' && old.indexPointPolicy !== 'boost_5' ? -7 : 0;
  const agencyShock =
    nextPolicy.agenciesCut === 'radical' && old.agenciesCut !== 'radical'
      ? 6
      : nextPolicy.agenciesCut === 'rationalize' && old.agenciesCut === 'none'
        ? 3
        : 0;

  const anger = clamp(adminCut * 0.35 + fieldCut * 0.75 + freezeShock + boostRelief + agencyShock + (use493 ? 7 : 0), -14, 22);

  applyImmediateEffects(state, {
    tensionDelta: anger,
    destitutionDelta: anger > 5 ? Math.round(anger * 0.5) : anger < -2 ? -3 : 0,
    cohesionDelta: clamp((nextPolicy.fieldStaffDeltaPct - old.fieldStaffDeltaPct) * 0.4, -8, 10),
  });

  if (use493) {
    state.article493Count += 1;
    state.recent493Days.push(state.day);
    const oppSeats = 577 - state.macro.assemblySeats;
    const avgTension = getWeightedRegionMetric(state, 'tension', 'pop');
    const r = nextRand(state.seed);
    state.seed = r.nextSeed;
    const cohesionOpp = clamp(
      0.58 + (avgTension / 100) * 0.24 + (state.macro.destitutionRisk / 100) * 0.18 + (r.value - 0.5) * 0.1,
      0.4,
      0.98
    );
    state.censureVote = {
      reason: '49.3 sur la Réforme de l’État & de la Fonction Publique',
      forVotes: 0,
      targetForVotes: Math.round(clamp(oppSeats * cohesionOpp, 40, 460)),
      countedSeats: 0,
      resolved: false,
      fallen: false,
    };
    state.speed = 0;
    pushNews(state, '49.3 FONCTION PUBLIQUE : Réorganisation de l’État imposée, motion de censure déposée !', 'danger');
  } else {
    pushNews(
      state,
      `Réforme de l’État adoptée (Admin ${nextPolicy.adminStaffDeltaPct >= 0 ? '+' : ''}${nextPolicy.adminStaffDeltaPct}%, Terrain ${nextPolicy.fieldStaffDeltaPct >= 0 ? '+' : ''}${nextPolicy.fieldStaffDeltaPct}%, solde ${calc.netBudgetDeltaBn >= 0 ? '+' : ''}${calc.netBudgetDeltaBn} Md€/an).`,
      anger > 6 ? 'warning' : 'positive'
    );
  }

  return state;
}

export function resolveBudgetVote(
  prev: GameState,
  choice: 'concession' | 'article493' | 'special_law'
): GameState {
  if (!prev.budgetVote) return prev;
  if (choice === 'article493' && isBudget493Abolished(prev)) return prev;

  const state = shallowClone(prev);
  const bv = state.budgetVote!;
  const year = bv.year;
  state.budgetVote = null;

  if (choice === 'concession') {
    const cost = bv.concessionCostBn ?? 11;
    state.macro.debtBn = round1(Math.max(20, state.macro.debtBn + cost));
    state.macro.debtToGdpPct = round1((state.macro.debtBn / state.macro.gdpBn) * 100);
    if (bv.demandingBloc) {
      state.macro.voterBlocs[bv.demandingBloc] = round1(
        clamp(state.macro.voterBlocs[bv.demandingBloc] + 10, 0, 100)
      );
    }
    applyImmediateEffects(state, {
      tensionDelta: -4,
      destitutionDelta: -5,
      euPressureDelta: 4,
    });
    pushNews(
      state,
      `PLF AN ${year} voté par compromis : ${cost} Md€ de concessions (${bv.concessionLabel}) évitent la censure.`,
      'neutral'
    );
    state.speed = 1;
    return state;
  }

  if (choice === 'special_law') {
    const hadEnoughCP = state.politicalCapital >= 10;
    state.politicalCapital = round1(Math.max(0, state.politicalCapital - 10));
    applyImmediateEffects(state, {
      gdpGrowthDelta: -0.25,
      popularityDelta: hadEnoughCP ? -4 : -7,
      destitutionDelta: hadEnoughCP ? 4 : 8,
    });
    pushNews(
      state,
      hadEnoughCP
        ? `PLF AN ${year} : Recours à une loi spéciale de reconduction budgétaire (-10 CP, gel des investissements).`
        : `PLF AN ${year} : Loi spéciale imposée dans la faiblesse politique (+8 % censure, gel des investissements).`,
      'warning'
    );
    state.speed = 1;
    return state;
  }

  // 49.3 Budgétaire
  state.article493Count += 1;
  state.recent493Days.push(state.day);
  applyImmediateEffects(state, {
    tensionDelta: 6,
    destitutionDelta: 10,
    popularityDelta: -4,
  });
  const oppSeats = 577 - state.macro.assemblySeats;
  const avgTension = getWeightedRegionMetric(state, 'tension', 'pop');
  const r = nextRand(state.seed);
  state.seed = r.nextSeed;
  const cohesionOpp = clamp(
    0.58 + (avgTension / 100) * 0.22 + (state.macro.destitutionRisk / 100) * 0.2 + (r.value - 0.5) * 0.1,
    0.38,
    0.97
  );
  state.censureVote = {
    reason: `49.3 Budgétaire sur le PLF de l’An ${year}`,
    forVotes: 0,
    targetForVotes: Math.round(clamp(oppSeats * cohesionOpp, 40, 460)),
    countedSeats: 0,
    resolved: false,
    fallen: false,
  };
  state.speed = 0;
  pushNews(state, `49.3 BUDGÉTAIRE (PLF An ${year}) ! L’Assemblée se réunit pour la motion de censure.`, 'danger');
  return state;
}
