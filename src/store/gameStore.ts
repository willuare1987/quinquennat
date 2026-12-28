import { create } from 'zustand';
import { COMBO_MAP } from '../data/combos';
import { getWeeklyChallengeConfig } from '../data/events';
import type {
  ChallengeId,
  DestitutionActionId,
  GameSpeed,
  GameState,
  MapLayer,
  MutatorId,
  PensionPolicy,
  RegionalActionId,
  RegionId,
  ScenarioId,
  StateStaffPolicy,
  TraitId,
  VoteProcedure,
} from '../data/types';
import {
  adoptReformDirect,
  applyPensionReform,
  applyStateStaffReform,
  boostPendingCampaign,
  dismissCensureModal,
  popBubble,
  resolveBudgetVote,
  resolveCrisisChoice,
  resolveElectionAn5,
  startReformVote,
  stepCensureAnimation,
  triggerDestitutionAction,
  triggerRegionalAction,
} from '../engine/actions';
import { REGIONS_BASELINE } from '../data/franceBaseline';
import { createInitialState, MAX_DAYS, stepDay } from '../engine/simulation';
import { sfx } from '../audio/sfx';

const META_KEY = 'quinquennat_meta_v1';
const SAVE_KEY = 'quinquennat_save_v1';
const MUTED_KEY = 'quinquennat_muted';
const REQUIRED_REGION_IDS: RegionId[] = REGIONS_BASELINE.map((r) => r.id);

function loadMuted(): boolean {
  try {
    return (localStorage.getItem(MUTED_KEY) ?? localStorage.getItem('france_inc_muted')) === '1';
  } catch {
    return false;
  }
}

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function sanitizeStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

function sanitizeNumberRecord(v: unknown): Record<string, number> {
  if (!isPlainRecord(v)) return {};
  const out: Record<string, number> = {};
  for (const [k, val] of Object.entries(v)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    if (typeof val === 'number' && Number.isFinite(val)) out[k] = val;
  }
  return out;
}

export interface MetaProgress {
  gamesPlayed: number;
  gamesWon: number;
  bestScore: number;
  discoveredCombos: string[];
  unlockedEndings: string[];
  unlockedTraits: TraitId[];
  completedChallenges: ChallengeId[];
  weeklyRecords: Record<string, number>;
}

const DEFAULT_META: MetaProgress = {
  gamesPlayed: 0,
  gamesWon: 0,
  bestScore: 0,
  discoveredCombos: [],
  unlockedEndings: [],
  unlockedTraits: ['bercy_inspector', 'tribune'],
  completedChallenges: [],
  weeklyRecords: {},
};

function loadMeta(): MetaProgress {
  try {
    const raw =
      localStorage.getItem(META_KEY) ??
      localStorage.getItem('france_inc_meta_v2') ??
      localStorage.getItem('france_inc_meta_v1');
    if (!raw) return DEFAULT_META;
    const parsed = JSON.parse(raw) as unknown;
    if (!isPlainRecord(parsed)) return DEFAULT_META;
    const gamesPlayed = typeof parsed.gamesPlayed === 'number' && Number.isFinite(parsed.gamesPlayed) ? parsed.gamesPlayed : 0;
    const gamesWon = typeof parsed.gamesWon === 'number' && Number.isFinite(parsed.gamesWon) ? parsed.gamesWon : 0;
    const bestScore = typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) ? parsed.bestScore : 0;
    const validTraits = sanitizeStringArray(parsed.unlockedTraits) as TraitId[];
    return {
      gamesPlayed: Math.max(0, Math.floor(gamesPlayed)),
      gamesWon: Math.max(0, Math.floor(gamesWon)),
      bestScore: Math.max(0, Math.floor(bestScore)),
      discoveredCombos: sanitizeStringArray(parsed.discoveredCombos),
      unlockedEndings: sanitizeStringArray(parsed.unlockedEndings),
      unlockedTraits: Array.from(new Set<TraitId>(['bercy_inspector', 'tribune', ...validTraits])),
      completedChallenges: sanitizeStringArray(parsed.completedChallenges) as ChallengeId[],
      weeklyRecords: sanitizeNumberRecord(parsed.weeklyRecords),
    };
  } catch {
    return DEFAULT_META;
  }
}

function saveMeta(meta: MetaProgress): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

function loadSavedGame(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY) ?? localStorage.getItem('france_inc_save_v7');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    const hasAllRegions =
      isPlainRecord(parsed?.regions) &&
      REQUIRED_REGION_IDS.every((id) => isPlainRecord(parsed.regions[id]));
    const macroValid =
      isPlainRecord(parsed?.macro) &&
      Number.isFinite(parsed.macro.gdpBn) &&
      parsed.macro.gdpBn > 0 &&
      Number.isFinite(parsed.macro.debtBn) &&
      Number.isFinite(parsed.macro.taxRatePct) &&
      parsed.macro.taxRatePct > 0 &&
      typeof parsed.macro.inEurozone === 'boolean' &&
      isPlainRecord(parsed.macro.budget) &&
      isPlainRecord(parsed.macro.pensionsPolicy) &&
      isPlainRecord(parsed.macro.stateStaffPolicy) &&
      isPlainRecord(parsed.macro.voterBlocs);
    const arraysValid =
      Array.isArray(parsed?.activeTraits) &&
      Array.isArray(parsed?.activeMutators) &&
      Array.isArray(parsed?.activeCatastrophes) &&
      Array.isArray(parsed?.triggeredCombos) &&
      Array.isArray(parsed?.bubbles) &&
      Array.isArray(parsed?.contagionLinks) &&
      Array.isArray(parsed?.seenCrisisIds) &&
      Array.isArray(parsed?.constitutionalRules) &&
      Array.isArray(parsed?.recent493Days) &&
      Array.isArray(parsed?.an5Promises) &&
      Array.isArray(parsed?.news) &&
      Array.isArray(parsed?.history);
    if (
      !isPlainRecord(parsed) ||
      typeof parsed.day !== 'number' ||
      !Number.isFinite(parsed.day) ||
      parsed.day < 0 ||
      parsed.day > MAX_DAYS ||
      typeof parsed.startYear !== 'number' ||
      !Number.isFinite(parsed.startYear) ||
      typeof parsed.initialSeed !== 'number' ||
      !Number.isFinite(parsed.initialSeed) ||
      !isPlainRecord(parsed.initialMacro) ||
      !isPlainRecord(parsed.activeReforms) ||
      !isPlainRecord(parsed.destitutionCooldowns) ||
      !hasAllRegions ||
      !macroValid ||
      !arraysValid
    ) {
      localStorage.removeItem(SAVE_KEY);
      return null;
    }
    if (!isPlainRecord(parsed.catastropheCooldownUntil)) {
      parsed.catastropheCooldownUntil = {};
    }
    return parsed;
  } catch {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    return null;
  }
}

function saveGame(state: GameState | null): void {
  try {
    if (!state || state.ending) {
      localStorage.removeItem(SAVE_KEY);
    } else {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore storage errors
  }
}

interface UIStore {
  screen: 'title' | 'playing';
  game: GameState | null;
  hasSavedGame: boolean;
  meta: MetaProgress;
  selectedLayer: MapLayer;
  selectedRegionId: RegionId | null;
  reformModalOpen: boolean;
  pensionModalOpen: boolean;
  historyModalOpen: boolean;
  programLabOpen: boolean;
  budgetModalOpen: boolean;
  codexModalOpen: boolean;
  crisisDrawerOpen: boolean;
  voteModalReformId: string | null;
  muted: boolean;

  // Actions
  startNewGame: (
    scenarioId: ScenarioId,
    traits: TraitId[],
    mutators?: MutatorId[],
    customSeed?: number
  ) => void;
  startWeeklyChallenge: () => void;
  resumeSavedGame: () => void;
  returnToTitle: () => void;
  tickDay: () => void;
  setSpeed: (speed: GameSpeed) => void;
  togglePause: () => void;
  setLayer: (layer: MapLayer) => void;
  selectRegion: (id: RegionId | null) => void;
  setReformModalOpen: (open: boolean) => void;
  setPensionModalOpen: (open: boolean) => void;
  setHistoryModalOpen: (open: boolean) => void;
  setProgramLabOpen: (open: boolean) => void;
  setBudgetModalOpen: (open: boolean) => void;
  setCodexModalOpen: (open: boolean) => void;
  setCrisisDrawerOpen: (open: boolean) => void;
  openVoteModal: (reformId: string | null) => void;
  toggleMute: () => void;
  dismissComboToast: () => void;
  dismissRecoveryToast: () => void;

  // Gameplay actions
  doAdoptDirect: (reformId: string) => void;
  doStartVote: (reformId: string, procedure: VoteProcedure, amendmentId?: string) => void;
  doCampaignBoost: (kind: 'tv' | 'field') => void;
  doStepCensure: () => void;
  doDismissCensure: () => void;
  doPopBubble: (bubbleId: string) => void;
  doResolveCrisis: (choiceId: string) => void;
  doDestitutionAction: (actionId: DestitutionActionId) => void;
  doRegionalAction: (regionId: RegionId, actionId: RegionalActionId) => void;
  doPensionReform: (policy: PensionPolicy, use493: boolean) => void;
  doStateStaffReform: (policy: StateStaffPolicy, use493: boolean) => void;
  doBudgetVote: (choice: 'concession' | 'article493' | 'special_law') => void;
  doResolveElectionAn5: (promises: string[]) => void;
}

function syncMetaWithState(meta: MetaProgress, next: GameState, prev: GameState | null): MetaProgress {
  let changed = false;
  const updated: MetaProgress = {
    ...meta,
    discoveredCombos: [...meta.discoveredCombos],
    unlockedEndings: [...meta.unlockedEndings],
    unlockedTraits: [...meta.unlockedTraits],
    completedChallenges: [...meta.completedChallenges],
    weeklyRecords: { ...meta.weeklyRecords },
  };

  for (const cid of next.triggeredCombos) {
    if (!updated.discoveredCombos.includes(cid)) {
      updated.discoveredCombos.push(cid);
      changed = true;
    }
  }

  if (next.ending && !prev?.ending) {
    updated.gamesPlayed += 1;
    if (next.ending.victory) updated.gamesWon += 1;
    if (next.ending.scoreTotal > updated.bestScore) {
      updated.bestScore = next.ending.scoreTotal;
    }
    if (next.weeklyChallengeKey) {
      const prevBest = updated.weeklyRecords[next.weeklyChallengeKey] ?? 0;
      if (next.ending.scoreTotal > prevBest) {
        updated.weeklyRecords[next.weeklyChallengeKey] = next.ending.scoreTotal;
      }
    }
    if (!updated.unlockedEndings.includes(next.ending.id)) {
      updated.unlockedEndings.push(next.ending.id);
    }
    for (const ch of next.ending.unlockedChallenges) {
      if (!updated.completedChallenges.includes(ch)) {
        updated.completedChallenges.push(ch);
      }
    }
    if (!updated.unlockedTraits.includes('state_engineer')) {
      updated.unlockedTraits.push('state_engineer');
    }
    if (!updated.unlockedTraits.includes('social_mediator')) {
      updated.unlockedTraits.push('social_mediator');
    }
    if (next.ending.victory && !updated.unlockedTraits.includes('spin_doctor')) {
      updated.unlockedTraits.push('spin_doctor');
    }
    changed = true;
  }

  if (changed) saveMeta(updated);
  return changed ? updated : meta;
}

const initialMuted = loadMuted();
sfx.muted = initialMuted;

export const useGameStore = create<UIStore>((set, get) => ({
  screen: 'title',
  game: null,
  hasSavedGame: Boolean(loadSavedGame()),
  meta: loadMeta(),
  selectedLayer: 'tension',
  selectedRegionId: null,
  reformModalOpen: false,
  pensionModalOpen: false,
  historyModalOpen: false,
  programLabOpen: false,
  budgetModalOpen: false,
  codexModalOpen: false,
  crisisDrawerOpen: false,
  voteModalReformId: null,
  muted: initialMuted,

  startNewGame: (scenarioId, traits, mutators = [], customSeed) => {
    const seed =
      typeof customSeed === 'number' && Number.isFinite(customSeed)
        ? Math.floor(customSeed) >>> 0
        : Math.floor(Date.now() % 100000000);
    const fresh = createInitialState(scenarioId, traits, seed, mutators, null);
    saveGame(fresh);
    set({
      screen: 'playing',
      game: fresh,
      hasSavedGame: true,
      selectedLayer: 'tension',
      selectedRegionId: null,
      reformModalOpen: false,
      pensionModalOpen: false,
      historyModalOpen: false,
      programLabOpen: false,
      budgetModalOpen: false,
      codexModalOpen: false,
      crisisDrawerOpen: false,
      voteModalReformId: null,
    });
  },

  startWeeklyChallenge: () => {
    const cfg = getWeeklyChallengeConfig();
    const fresh = createInitialState(cfg.scenarioId, [], cfg.seed, cfg.mutators, cfg.key);
    saveGame(fresh);
    set({
      screen: 'playing',
      game: fresh,
      hasSavedGame: true,
      selectedLayer: 'tension',
      selectedRegionId: null,
      reformModalOpen: false,
      pensionModalOpen: false,
      historyModalOpen: false,
      programLabOpen: false,
      budgetModalOpen: false,
      codexModalOpen: false,
      crisisDrawerOpen: false,
      voteModalReformId: null,
    });
  },

  resumeSavedGame: () => {
    const saved = loadSavedGame();
    if (!saved) return;
    const isBlocked = Boolean(
      saved.activeCrisis ||
        saved.censureVote ||
        saved.budgetVote ||
        (saved.electionAn5 && !saved.electionAn5.resolved) ||
        saved.ending
    );
    set({
      screen: 'playing',
      game: { ...saved, speed: isBlocked ? 0 : 1 },
      selectedRegionId: null,
      reformModalOpen: false,
      pensionModalOpen: false,
      historyModalOpen: false,
      programLabOpen: false,
      budgetModalOpen: false,
      codexModalOpen: false,
      crisisDrawerOpen: false,
      voteModalReformId: null,
    });
  },

  returnToTitle: () => {
    const g = get().game;
    if (g && !g.ending) saveGame(g);
    set({
      screen: 'title',
      hasSavedGame: Boolean(loadSavedGame()),
      selectedRegionId: null,
      reformModalOpen: false,
      pensionModalOpen: false,
      historyModalOpen: false,
      programLabOpen: false,
      budgetModalOpen: false,
      codexModalOpen: false,
      crisisDrawerOpen: false,
      voteModalReformId: null,
    });
  },

  tickDay: () => {
    const { game, meta } = get();
    if (!game || game.speed === 0) return;

    const next = stepDay(game);
    if (next === game) return;

    if (next.recentComboToast && next.recentComboToast !== game.recentComboToast) {
      const c = COMBO_MAP[next.recentComboToast];
      sfx.combo(c?.kind === 'synergy');
    }
    if (next.activeCrisis && !game.activeCrisis) {
      sfx.alert();
    }
    if (next.censureVote && !game.censureVote) {
      sfx.alert();
    }
    if (next.day % 90 === 0 && !next.ending) {
      saveGame(next);
    }

    const nextMeta = syncMetaWithState(meta, next, game);
    if (next.ending) saveGame(null);

    set({ game: next, meta: nextMeta, hasSavedGame: !next.ending });
  },

  setSpeed: (speed) => {
    const g = get().game;
    if (!g) return;
    set({ game: { ...g, speed } });
  },

  togglePause: () => {
    const st = get();
    const g = st.game;
    if (!g) return;
    if (
      g.speed === 0 &&
      (g.activeCrisis ||
        g.censureVote ||
        g.budgetVote ||
        (g.electionAn5 && !g.electionAn5.resolved) ||
        g.ending ||
        st.reformModalOpen ||
        st.pensionModalOpen ||
        st.historyModalOpen ||
        st.programLabOpen ||
        st.budgetModalOpen ||
        st.codexModalOpen ||
        Boolean(st.voteModalReformId))
    ) {
      return;
    }
    set({ game: { ...g, speed: g.speed === 0 ? 1 : 0 } });
  },

  setLayer: (selectedLayer) => set({ selectedLayer }),
  selectRegion: (selectedRegionId) => {
    const narrow = typeof window !== 'undefined' && window.innerWidth < 1280;
    if (selectedRegionId && narrow) {
      set({ selectedRegionId, crisisDrawerOpen: false });
    } else {
      set({ selectedRegionId });
    }
  },

  setReformModalOpen: (open) => {
    const g = get().game;
    if (g && open && g.speed > 0) {
      set({ reformModalOpen: true, game: { ...g, speed: 0 } });
    } else {
      set({ reformModalOpen: open });
    }
  },

  setPensionModalOpen: (open) => {
    const g = get().game;
    if (g && open && g.speed > 0) {
      set({ pensionModalOpen: true, game: { ...g, speed: 0 } });
    } else {
      set({ pensionModalOpen: open });
    }
  },

  setHistoryModalOpen: (open) => {
    const g = get().game;
    if (g && open && g.speed > 0) {
      set({ historyModalOpen: true, game: { ...g, speed: 0 } });
    } else {
      set({ historyModalOpen: open });
    }
  },
  setProgramLabOpen: (open) => {
    const g = get().game;
    if (g && open && g.speed > 0) {
      set({ programLabOpen: true, game: { ...g, speed: 0 } });
    } else {
      set({ programLabOpen: open });
    }
  },
  setBudgetModalOpen: (open) => {
    const g = get().game;
    if (g && open && g.speed > 0) {
      set({ budgetModalOpen: true, game: { ...g, speed: 0 } });
    } else {
      set({ budgetModalOpen: open });
    }
  },
  setCodexModalOpen: (open) => {
    const g = get().game;
    if (g && open && g.speed > 0) {
      set({ codexModalOpen: true, game: { ...g, speed: 0 } });
    } else {
      set({ codexModalOpen: open });
    }
  },
  setCrisisDrawerOpen: (crisisDrawerOpen) => {
    const narrow = typeof window !== 'undefined' && window.innerWidth < 1280;
    if (crisisDrawerOpen && narrow) {
      set({ crisisDrawerOpen: true, selectedRegionId: null });
    } else {
      set({ crisisDrawerOpen });
    }
  },
  openVoteModal: (voteModalReformId) => set({ voteModalReformId }),

  toggleMute: () => {
    const next = !get().muted;
    sfx.muted = next;
    try {
      localStorage.setItem(MUTED_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
    set({ muted: next });
  },

  dismissComboToast: () => {
    const g = get().game;
    if (!g) return;
    set({ game: { ...g, recentComboToast: null } });
  },

  dismissRecoveryToast: () => {
    const g = get().game;
    if (!g) return;
    set({ game: { ...g, recentRecoveryToast: null } });
  },

  doAdoptDirect: (reformId) => {
    const { game, meta } = get();
    if (!game) return;
    const next = adoptReformDirect(game, reformId);
    if (next === game) return;
    if (next.recentComboToast && next.recentComboToast !== game.recentComboToast) {
      sfx.combo(COMBO_MAP[next.recentComboToast]?.kind === 'synergy');
    } else {
      sfx.gavel();
    }
    const nextMeta = syncMetaWithState(meta, next, game);
    saveGame(next);
    set({ game: next, meta: nextMeta });
  },

  doStartVote: (reformId, procedure, amendmentId) => {
    const { game, meta } = get();
    if (!game) return;
    const next = startReformVote(game, reformId, procedure, amendmentId);
    if (next === game) return;
    if (next.censureVote && !game.censureVote) {
      sfx.alert();
    } else if (next.recentComboToast && next.recentComboToast !== game.recentComboToast) {
      sfx.combo(COMBO_MAP[next.recentComboToast]?.kind === 'synergy');
    } else {
      sfx.gavel();
    }
    const nextMeta = syncMetaWithState(meta, next, game);
    saveGame(next);
    set({
      game: next,
      meta: nextMeta,
      voteModalReformId: null,
      reformModalOpen: false,
    });
  },

  doCampaignBoost: (kind) => {
    const { game } = get();
    if (!game) return;
    const next = boostPendingCampaign(game, kind);
    if (next === game) return;
    sfx.gavel();
    saveGame(next);
    set({ game: next });
  },

  doStepCensure: () => {
    const { game, meta } = get();
    if (!game?.censureVote || game.censureVote.resolved) return;
    const next = stepCensureAnimation(game, 24);
    sfx.seatTick(next.censureVote!.forVotes > game.censureVote.forVotes);
    const nextMeta = syncMetaWithState(meta, next, game);
    if (next.ending) saveGame(null);
    set({ game: next, meta: nextMeta, hasSavedGame: !next.ending });
  },

  doDismissCensure: () => {
    const { game } = get();
    if (!game) return;
    const next = dismissCensureModal(game);
    saveGame(next);
    set({ game: next });
  },

  doPopBubble: (bubbleId) => {
    const { game } = get();
    if (!game) return;
    const b = game.bubbles.find((x) => x.id === bubbleId);
    const next = popBubble(game, bubbleId);
    if (b) sfx.bubblePop(b.type);
    saveGame(next);
    set({ game: next });
  },

  doResolveCrisis: (choiceId) => {
    const { game, meta } = get();
    if (!game) return;
    const next = resolveCrisisChoice(game, choiceId);
    if (next === game) return;
    sfx.gavel();
    const nextMeta = syncMetaWithState(meta, next, game);
    saveGame(next);
    set({ game: next, meta: nextMeta });
  },

  doDestitutionAction: (actionId) => {
    const { game } = get();
    if (!game) return;
    const next = triggerDestitutionAction(game, actionId);
    if (next === game) return;
    sfx.alert();
    saveGame(next);
    set({ game: next });
  },

  doRegionalAction: (regionId, actionId) => {
    const { game } = get();
    if (!game) return;
    const next = triggerRegionalAction(game, regionId, actionId);
    if (next === game) return;
    sfx.gavel();
    saveGame(next);
    set({ game: next });
  },

  doPensionReform: (policy, use493) => {
    const { game, meta } = get();
    if (!game) return;
    const next = applyPensionReform(game, policy, use493);
    if (next === game) return;
    if (next.censureVote && !game.censureVote) sfx.alert();
    else sfx.gavel();
    const nextMeta = syncMetaWithState(meta, next, game);
    saveGame(next);
    set({ game: next, meta: nextMeta, pensionModalOpen: false });
  },

  doStateStaffReform: (policy, use493) => {
    const { game, meta } = get();
    if (!game) return;
    const next = applyStateStaffReform(game, policy, use493);
    if (next === game) return;
    if (next.censureVote && !game.censureVote) sfx.alert();
    else sfx.gavel();
    const nextMeta = syncMetaWithState(meta, next, game);
    saveGame(next);
    set({ game: next, meta: nextMeta, pensionModalOpen: false });
  },

  doBudgetVote: (choice) => {
    const { game, meta } = get();
    if (!game) return;
    const next = resolveBudgetVote(game, choice);
    if (next === game) return;
    if (next.censureVote && !game.censureVote) sfx.alert();
    else sfx.gavel();
    const nextMeta = syncMetaWithState(meta, next, game);
    saveGame(next);
    set({ game: next, meta: nextMeta });
  },

  doResolveElectionAn5: (promises) => {
    const { game, meta } = get();
    if (!game) return;
    const next = resolveElectionAn5(game, promises);
    sfx.gavel();
    const nextMeta = syncMetaWithState(meta, next, game);
    saveGame(next);
    set({ game: next, meta: nextMeta, hasSavedGame: !next.ending });
  },
}));
