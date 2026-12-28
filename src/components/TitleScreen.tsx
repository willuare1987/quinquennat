import React, { useEffect, useMemo, useState } from 'react';
import { COMBOS } from '../data/combos';
import { CHALLENGES, getWeeklyChallengeConfig, MUTATORS, SCENARIOS, TRAITS } from '../data/events';
import { FRANCE_MACRO_BASELINE } from '../data/franceBaseline';
import type { MutatorId, ScenarioDef, ScenarioId, TraitId } from '../data/types';
import {
  checkDesktopUpdate,
  getDesktopVersion,
  isTauriRuntime,
  restartToApplyUpdate,
  type UpdateStatusPayload,
} from '../lib/updater';
import { useGameStore } from '../store/gameStore';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Flame,
  FlaskConical,
  History,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
} from 'lucide-react';

const TOTAL_ENDINGS = 14;

const formatPct = (value: number) =>
  value.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const getDifficultyClasses = (difficulty: ScenarioDef['difficulty']) => {
  switch (difficulty) {
    case 'Facile':
      return {
        badge: 'bg-[#D6F3E7] text-[#0E7A53]',
        dot: 'bg-[#0E7A53]',
      };
    case 'Normal':
      return {
        badge: 'bg-[#DCE1FF] text-[#0037B0]',
        dot: 'bg-[#0037B0]',
      };
    case 'Difficile':
      return {
        badge: 'bg-[#FDEFD2] text-[#9A6300]',
        dot: 'bg-[#9A6300]',
      };
    case 'Extrême':
      return {
        badge: 'bg-[#FFDADA] text-[#BA0035]',
        dot: 'bg-[#BA0035]',
      };
  }
};

export const TitleScreen: React.FC = () => {
  const startNewGame = useGameStore((s) => s.startNewGame);
  const startWeeklyChallenge = useGameStore((s) => s.startWeeklyChallenge);
  const resumeSavedGame = useGameStore((s) => s.resumeSavedGame);
  const hasSavedGame = useGameStore((s) => s.hasSavedGame);
  const meta = useGameStore((s) => s.meta);
  const setCodexModalOpen = useGameStore((s) => s.setCodexModalOpen);
  const setProgramLabOpen = useGameStore((s) => s.setProgramLabOpen);

  const [eraTab, setEraTab] = useState<'actuel' | 'historique' | 'weekly'>('actuel');
  const [scenarioId, setScenarioId] = useState<ScenarioId>('standard_2026');
  const [selectedTraits, setSelectedTraits] = useState<TraitId[]>(['bercy_inspector']);
  const [selectedMutators, setSelectedMutators] = useState<MutatorId[]>([]);
  const [mutatorsOpen, setMutatorsOpen] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateStatusPayload>({ status: 'idle' });
  const [appVersion, setAppVersion] = useState<string>(__APP_VERSION__);

  const isDesktop = isTauriRuntime();
  const weekly = useMemo(() => getWeeklyChallengeConfig(), []);
  const weeklyScenario = SCENARIOS.find((s) => s.id === weekly.scenarioId) ?? SCENARIOS[0];
  const weeklyBest = meta.weeklyRecords[weekly.key] ?? 0;

  useEffect(() => {
    void getDesktopVersion().then(setAppVersion);
  }, []);

  const toggleTrait = (id: TraitId) => {
    if (!meta.unlockedTraits.includes(id)) return;
    setSelectedTraits((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const toggleMutator = (id: MutatorId) => {
    setSelectedMutators((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const visibleScenarios = SCENARIOS.filter((s) => s.era === eraTab);
  const heroScenario =
    eraTab === 'weekly'
      ? weeklyScenario
      : (SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0]);

  const heroDebt = heroScenario.overrideMacro?.debtToGdpPct ?? FRANCE_MACRO_BASELINE.debtToGdpPct;
  const heroDeficit =
    heroScenario.overrideMacro?.deficitToGdpPct ??
    Math.round(
      ((FRANCE_MACRO_BASELINE.deficitBn + heroScenario.deficitOffsetBn) /
        FRANCE_MACRO_BASELINE.gdpBn) *
        1000
    ) / 10;
  const heroSeats =
    selectedMutators.includes('ungovernable') && eraTab !== 'weekly'
      ? Math.min(145, heroScenario.initialSeats)
      : heroScenario.initialSeats;

  const debtPctBar = Math.min(100, Math.max(6, (heroDebt / 150) * 100));
  const debtBarColor =
    heroDebt <= 60
      ? 'bg-[#0E7A53]'
      : heroDebt <= 100
        ? 'bg-[#0037B0]'
        : heroDebt <= 125
          ? 'bg-[#9A6300]'
          : 'bg-[#BA0035]';

  const deficitPctBar = Math.min(100, Math.max(8, (heroDeficit / 9) * 100));
  const deficitBarColor =
    heroDeficit <= 3 ? 'bg-[#0E7A53]' : heroDeficit <= 5.5 ? 'bg-[#9A6300]' : 'bg-[#BA0035]';

  const seatsRatioPct = Math.min(100, Math.max(0, (heroSeats / 577) * 100));
  const seatsArcColor =
    heroSeats >= 289 ? '#0E7A53' : heroSeats >= 180 ? '#0037B0' : '#BA0035';

  const heroDiff = getDifficultyClasses(heroScenario.difficulty);
  const contextLabel =
    eraTab === 'weekly'
      ? `Défi Hebdo · Seed #${weekly.seed}`
      : heroScenario.era === 'historique'
        ? `Historique · ${heroScenario.startYear}`
        : 'Scénario principal';

  const mutatorBonus = selectedMutators.reduce(
    (s, id) => s + (MUTATORS.find((m) => m.id === id)?.multiplier ?? 0),
    0
  );
  const completionPct = Math.min(
    100,
    Math.round(
      ((meta.discoveredCombos.length + meta.completedChallenges.length + meta.unlockedEndings.length) /
        (COMBOS.length + CHALLENGES.length + TOTAL_ENDINGS)) *
        100
    )
  );
  const updateBusy =
    updateInfo.status === 'checking' ||
    updateInfo.status === 'downloading' ||
    updateInfo.status === 'installing';

  const weeklyMutatorName = MUTATORS.find((m) => m.id === weekly.mutators[0])?.name;

  return (
    <div className="min-h-screen w-full bg-[#F4F6FB] text-[#0B1C30] overflow-y-auto overflow-x-hidden flex flex-col justify-between">
      <div className="tricolor-rule w-full shrink-0" />

      <div className="max-w-[1380px] w-full mx-auto px-5 lg:px-8 py-5 flex-1 flex flex-col justify-between gap-4">
        {/* Top block: Header + Update banner + Filters + Hero + Secondary cards */}
        <div className="flex flex-col gap-4 min-w-0">
          {/* Header row */}
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <img
                src="./icon.png"
                alt="Quinquennat"
                className="w-12 h-12 rounded-2xl shadow-md shrink-0"
              />
              <div className="min-w-0">
                <h1 className="font-display text-3xl xl:text-[42px] font-extrabold tracking-tight text-[#0B1C30] leading-none">
                  Quinquennat
                </h1>
                <p className="text-xs font-data text-[#434655] mt-1 truncate">
                  Simulation politique &amp; économique · v{appVersion}
                  {isDesktop ? ' · TAURI' : ''}
                </p>
              </div>
            </div>

            <nav
              aria-label="Actions rapides"
              className="bg-white rounded-full p-1 sculpted-pill flex flex-wrap items-center gap-1"
            >
              {hasSavedGame && (
                <button
                  type="button"
                  onClick={resumeSavedGame}
                  className="rounded-full px-3.5 py-2 text-xs font-bold bg-[#D6F3E7] text-[#0E7A53] hover:bg-[#bce8d6] inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reprendre</span>
                </button>
              )}

              {isDesktop && (
                <button
                  type="button"
                  disabled={updateBusy}
                  onClick={() => {
                    if (updateInfo.status === 'downloaded') {
                      void restartToApplyUpdate(setUpdateInfo).then((res) => {
                        if (res) setUpdateInfo(res);
                      });
                    } else {
                      setUpdateInfo({ status: 'checking' });
                      void checkDesktopUpdate(setUpdateInfo).then(setUpdateInfo);
                    }
                  }}
                  className={`rounded-full px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                    updateBusy
                      ? 'bg-[#ECF1FA] text-[#667085] cursor-not-allowed opacity-80'
                      : updateInfo.status === 'downloaded'
                        ? 'bg-[#0E7A53] text-white hover:bg-[#0b6343] cursor-pointer'
                        : 'text-[#0B1C30] hover:bg-[#ECF1FA] cursor-pointer'
                  }`}
                >
                  {updateInfo.status === 'downloaded' ? (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      <span>Redémarrer (v{updateInfo.version})</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw
                        className={`w-3.5 h-3.5 text-[#0037B0] ${
                          updateInfo.status === 'checking' ? 'animate-spin' : ''
                        }`}
                      />
                      <span>
                        {updateInfo.status === 'checking'
                          ? 'Vérification...'
                          : updateInfo.status === 'downloading'
                            ? `Téléch. ${Math.round(updateInfo.progressPct ?? 0)}%`
                            : updateInfo.status === 'installing'
                              ? 'Installation...'
                              : updateInfo.status === 'not-available'
                                ? 'À jour'
                                : 'Mises à jour'}
                      </span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setProgramLabOpen(true)}
                className="rounded-full px-3.5 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#ECF1FA] inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <FlaskConical className="w-3.5 h-3.5 text-[#0037B0]" />
                <span>Banc d’Essai 10 ans</span>
              </button>

              <button
                type="button"
                onClick={() => setCodexModalOpen(true)}
                className="rounded-full px-3.5 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#ECF1FA] inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#0037B0]" />
                <span>Archives &amp; Défis ({completionPct}%)</span>
              </button>

              <div className="bg-[#ECF1FA] text-[#434655] rounded-full px-3.5 py-2 text-xs font-data inline-flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-[#9A6300] shrink-0" />
                <span>
                  {meta.bestScore.toLocaleString('fr-FR')} pts · {meta.completedChallenges.length}/
                  {CHALLENGES.length} défis
                </span>
              </div>
            </nav>
          </header>

          {updateInfo.message && (
            <div
              role="status"
              className="bg-[#DCE1FF]/70 text-[#001551] rounded-full px-4 py-1.5 text-xs font-medium self-start"
            >
              {updateInfo.message}
            </div>
          )}

          {/* Scenario filters row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Époque du scénario">
              <button
                type="button"
                aria-pressed={eraTab === 'actuel'}
                onClick={() => {
                  setEraTab('actuel');
                  setScenarioId('standard_2026');
                }}
                className={`px-4 py-2 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                  eraTab === 'actuel' ? 'tab-pill-active' : 'tab-pill'
                }`}
              >
                France 2026 (5)
              </button>
              <button
                type="button"
                aria-pressed={eraTab === 'historique'}
                onClick={() => {
                  setEraTab('historique');
                  setScenarioId('france_1981');
                }}
                className={`px-4 py-2 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                  eraTab === 'historique' ? 'tab-pill-active' : 'tab-pill'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>1981 · 2008 · 2040</span>
              </button>
              <button
                type="button"
                aria-pressed={eraTab === 'weekly'}
                onClick={() => setEraTab('weekly')}
                className={`px-4 py-2 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                  eraTab === 'weekly' ? 'tab-pill-active' : 'tab-pill'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Défi Hebdo</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                aria-expanded={mutatorsOpen}
                aria-controls="mutators-drawer"
                onClick={() => setMutatorsOpen((o) => !o)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition sculpted-pill ${
                  selectedMutators.length > 0
                    ? 'bg-[#FFDADA] text-[#BA0035]'
                    : 'bg-white text-[#434655] hover:bg-[#ECF1FA] hover:text-[#0B1C30]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Mutateurs</span>
                {selectedMutators.length > 0 && (
                  <span className="font-data font-bold">
                    {selectedMutators.length} · +{Math.round(mutatorBonus * 100)}%
                  </span>
                )}
                {mutatorsOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
              <span className="text-xs text-[#434655] font-data hidden sm:inline">
                10 ans · 2 quinquennats · 18 régions
              </span>
            </div>
          </div>

          {/* Mutators drawer */}
          {mutatorsOpen && (
            <div
              id="mutators-drawer"
              className="bg-white rounded-2xl sculpted-pill p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2"
            >
              {MUTATORS.map((mut) => {
                const active = selectedMutators.includes(mut.id);
                return (
                  <button
                    key={mut.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleMutator(mut.id)}
                    className={`text-left p-3 rounded-xl transition cursor-pointer ${
                      active
                        ? 'bg-[#FFDADA]/70 ring-1 ring-[#BA0035] text-[#0B1C30]'
                        : 'bg-[#ECF1FA]/70 hover:bg-[#ECF1FA] text-[#434655]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="inline-flex items-center gap-1.5 text-[#0B1C30]">
                        <Flame
                          className={`w-3.5 h-3.5 shrink-0 ${
                            active ? 'text-[#BA0035]' : 'text-[#667085]'
                          }`}
                        />
                        {mut.name}
                      </span>
                      <span
                        className={`text-[11px] font-data shrink-0 ${
                          active ? 'text-[#BA0035]' : 'text-[#9A6300]'
                        }`}
                      >
                        +{Math.round(mut.multiplier * 100)}%
                      </span>
                    </div>
                    <p className="text-[11px] text-[#434655] mt-1 leading-snug">{mut.description}</p>
                  </button>
                );
              })}
            </div>
          )}

          {/* Hero Scenario Card */}
          <section className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl bg-white sculpted-card overflow-hidden">
            <div className="lg:col-span-7 p-6 xl:p-7 flex flex-col justify-between gap-4 min-w-0">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full px-3 py-1 text-[11px] font-semibold bg-[#ECF1FA] text-[#434655] inline-flex items-center gap-1.5">
                    {eraTab === 'weekly' && <Calendar className="w-3 h-3 text-[#0037B0]" />}
                    {contextLabel}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold inline-flex items-center gap-1.5 ${heroDiff.badge}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${heroDiff.dot}`} />
                    {heroScenario.difficulty}
                  </span>
                  {selectedMutators.length > 0 && eraTab !== 'weekly' && (
                    <span className="rounded-full px-3 py-1 text-[11px] font-data font-semibold bg-[#FFDADA] text-[#BA0035]">
                      {selectedMutators.length} mutateur(s) · +{Math.round(mutatorBonus * 100)}% score
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="font-display text-2xl xl:text-[32px] font-bold tracking-tight text-[#0B1C30] leading-tight">
                    {heroScenario.name}
                  </h2>
                  <p className="text-xs font-semibold text-[#0037B0] mt-1">{heroScenario.subtitle}</p>
                </div>

                <p className="text-sm text-[#434655] leading-relaxed max-w-2xl">
                  {heroScenario.description}
                </p>
              </div>

              <div className="space-y-3">
                {/* 3 sculpted micro-visualization tiles */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Dette */}
                  <div className="bg-[#ECF1FA] rounded-2xl p-3.5 flex flex-col justify-between gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#434655]">
                        Dette
                      </span>
                      <span className="text-[10px] font-data text-[#434655]">INSEE</span>
                    </div>
                    <div className="font-data text-lg font-semibold text-[#0B1C30] leading-none">
                      {formatPct(heroDebt)} % PIB
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#DAE3F2] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${debtBarColor}`}
                        style={{ width: `${debtPctBar}%` }}
                      />
                    </div>
                  </div>

                  {/* Déficit */}
                  <div className="bg-[#ECF1FA] rounded-2xl p-3.5 flex flex-col justify-between gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#434655]">
                        Déficit
                      </span>
                      <span className="text-[10px] font-data text-[#434655]">Solde public</span>
                    </div>
                    <div className="font-data text-lg font-semibold text-[#0B1C30] leading-none">
                      {formatPct(heroDeficit)} %
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#DAE3F2] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${deficitBarColor}`}
                        style={{ width: `${deficitPctBar}%` }}
                      />
                    </div>
                  </div>

                  {/* Sièges + Hémicycle SVG */}
                  <div className="bg-[#ECF1FA] rounded-2xl p-3.5 flex flex-col justify-between gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#434655]">
                        Sièges
                      </span>
                      <span className="font-data text-sm font-semibold text-[#0B1C30]">
                        {heroSeats}/577
                      </span>
                    </div>
                    <div className="flex items-center justify-center">
                      <svg
                        viewBox="0 0 84 44"
                        className="w-full max-w-[116px] h-[36px]"
                        role="img"
                        aria-label={`${heroSeats} sièges sur 577 à l'Assemblée nationale`}
                      >
                        <path
                          d="M 8 40 A 34 34 0 0 1 76 40"
                          fill="none"
                          stroke="#DAE3F2"
                          strokeWidth="8"
                          strokeLinecap="round"
                        />
                        <path
                          d="M 8 40 A 34 34 0 0 1 76 40"
                          fill="none"
                          stroke={seatsArcColor}
                          strokeWidth="8"
                          strokeLinecap="round"
                          pathLength="100"
                          strokeDasharray={`${seatsRatioPct} 100`}
                          className="transition-all duration-300"
                        />
                        <line
                          x1="42"
                          y1="2"
                          x2="42"
                          y2="12"
                          stroke="#0B1C30"
                          strokeWidth="1.5"
                          strokeDasharray="2 1.5"
                          opacity="0.55"
                        />
                      </svg>
                    </div>
                    <div className="text-[10px] font-data text-[#434655] text-center">
                      Seuil : 289 · Sénat {heroScenario.initialSenateSupport}%
                    </div>
                  </div>
                </div>

                {eraTab === 'weekly' && (
                  <div className="bg-[#DCE1FF]/55 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#001551]">
                    <span className="font-medium">
                      {weekly.label} · Mutateur imposé :{' '}
                      <strong className="font-bold text-[#0037B0]">{weeklyMutatorName}</strong>
                    </span>
                    <span className="font-data font-semibold">
                      Record perso :{' '}
                      {weeklyBest > 0 ? `${weeklyBest.toLocaleString('fr-FR')} pts` : '—'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 relative bg-[#ECF1FA] min-h-[220px]">
              <img
                src="./keyart-france-relief.jpg"
                alt="Carte architecturale en relief de la France"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute bottom-3 right-3 rounded-full bg-white/85 backdrop-blur-md px-3.5 py-1.5 text-[11px] font-data font-semibold text-[#0B1C30] sculpted-pill">
                {eraTab === 'weekly' ? `Seed #${weekly.seed}` : `Départ ${heroScenario.startYear}`}
              </div>
            </div>
          </section>

          {/* Secondary Scenarios Horizontal Row */}
          {eraTab !== 'weekly' && (
            <div
              className={`grid grid-cols-2 sm:grid-cols-3 gap-3 ${
                eraTab === 'historique' ? 'lg:grid-cols-3' : 'lg:grid-cols-5'
              }`}
              role="group"
              aria-label="Sélection du scénario"
            >
              {visibleScenarios.map((sc) => {
                const active = scenarioId === sc.id;
                const diff = getDifficultyClasses(sc.difficulty);
                const cardSeats = selectedMutators.includes('ungovernable')
                  ? Math.min(145, sc.initialSeats)
                  : sc.initialSeats;

                return (
                  <button
                    key={sc.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setScenarioId(sc.id)}
                    className={`rounded-2xl p-3.5 text-left sculpted-pill transition cursor-pointer flex flex-col justify-between gap-2 ${
                      active
                        ? 'ring-2 ring-[#0037B0] bg-[#F4F7FF]'
                        : 'bg-white hover:bg-[#F9FBFF]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#434655]">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${diff.dot}`} />
                        {sc.difficulty}
                      </span>
                      <span className="text-[10px] font-data text-[#434655]">{sc.startYear}</span>
                    </div>
                    <div className="font-display text-sm font-bold text-[#0B1C30] leading-snug line-clamp-2">
                      {sc.name}
                    </div>
                    <div className="text-[11px] font-data text-[#434655]">
                      {cardSeats}/577 sièges
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Sculpted Cabinet & Primary Launch Footer */}
        <footer className="bg-white rounded-3xl sculpted-card px-5 xl:px-7 py-4 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex flex-col gap-2 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#0B1C30]">
                Cabinet de l’Élysée (max 2)
              </span>
              <span className="rounded-full px-2.5 py-0.5 text-[11px] font-data font-semibold bg-[#ECF1FA] text-[#0037B0]">
                {eraTab === 'weekly' ? 'Désactivé (Défi Hebdo)' : `${selectedTraits.length}/2`}
              </span>
            </div>

            <div
              className={`flex flex-wrap items-center gap-2 ${
                eraTab === 'weekly' ? 'opacity-50 pointer-events-none' : ''
              }`}
              role="group"
              aria-label="Traits du Cabinet de l'Élysée"
            >
              {TRAITS.map((tr) => {
                const unlocked = meta.unlockedTraits.includes(tr.id);
                const picked = eraTab !== 'weekly' && selectedTraits.includes(tr.id);

                return (
                  <button
                    key={tr.id}
                    type="button"
                    disabled={!unlocked || eraTab === 'weekly'}
                    aria-pressed={picked}
                    title={
                      unlocked
                        ? `${tr.role} — ${tr.description}`
                        : `Verrouillé — ${tr.unlockRequirement}`
                    }
                    onClick={() => toggleTrait(tr.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                      !unlocked
                        ? 'bg-[#F4F6FB] text-[#667085] cursor-not-allowed'
                        : picked
                          ? 'bg-[#0037B0] text-white cursor-pointer shadow-sm'
                          : 'bg-[#ECF1FA] text-[#0B1C30] hover:bg-[#DAE3F2] cursor-pointer'
                    }`}
                  >
                    {!unlocked ? (
                      <Lock className="w-3 h-3 shrink-0" />
                    ) : picked ? (
                      <Check className="w-3 h-3 stroke-[3] shrink-0" />
                    ) : null}
                    <span>{tr.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              eraTab === 'weekly'
                ? startWeeklyChallenge()
                : startNewGame(scenarioId, selectedTraits, selectedMutators)
            }
            className="btn-primary px-7 py-3.5 text-sm inline-flex items-center justify-center gap-2.5 shrink-0 cursor-pointer w-full sm:w-auto"
          >
            {eraTab === 'weekly' ? (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>Lancer le Défi Hebdo</span>
              </>
            ) : (
              <>
                <span>Ouvrir le Conseil des Ministres</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </footer>
      </div>
    </div>
  );
};
