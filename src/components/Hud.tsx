import React, { useEffect, useRef, useState } from 'react';
import { COMBO_MAP } from '../data/combos';
import { AN5_PROMISES, VOTER_BLOC_META } from '../data/events';
import { REFORM_MAP, REFORMS } from '../data/reforms';
import type { DestitutionActionId, GameSpeed, MapLayer, VoterBlocId } from '../data/types';
import { AN5_DAY, computeAn5ElectionScore, evaluatePromise } from '../engine/simulation';
import { useGameStore } from '../store/gameStore';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Building2,
  Coins,
  Compass,
  FastForward,
  Flame,
  Gavel,
  Home,
  LineChart,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
  Users,
  UserX,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';

const MONTHS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];

function fmtDec(value: number, digits = 1): string {
  return value.toFixed(digits).replace('.', ',');
}

function formatDateFromDay(day: number, startYear: number): string {
  const yearOffset = Math.floor(day / 365);
  const dayInYear = day % 365;
  const monthIdx = Math.min(11, Math.floor(dayInYear / 30.42));
  const year = startYear + yearOffset;
  return `${MONTHS[monthIdx].toUpperCase()} ${year} · AN ${yearOffset + 1}`;
}

const DestitutionDial: React.FC<{ value: number; seats: number }> = ({ value, seats }) => {
  const clamped = Math.max(0, Math.min(100, value));
  const angleDeg = -90 + (clamped / 100) * 180;
  const danger = clamped >= 70;

  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 92 54" className="w-20 h-12 shrink-0">
        <path d="M 10 46 A 36 36 0 0 1 82 46" fill="none" stroke="#E3EAF6" strokeWidth="6" strokeLinecap="round" />
        <path d="M 10 46 A 36 36 0 0 1 34 12" fill="none" stroke="#0E7A53" strokeWidth="4.5" strokeLinecap="round" opacity="0.82" />
        <path d="M 34 12 A 36 36 0 0 1 66 17" fill="none" stroke="#C48300" strokeWidth="4.5" opacity="0.82" />
        <path d="M 66 17 A 36 36 0 0 1 82 46" fill="none" stroke="#BA0035" strokeWidth="4.5" strokeLinecap="round" opacity="0.92" />
        <g transform={`translate(46, 46) rotate(${angleDeg})`}>
          <line x1="0" y1="0" x2="0" y2="-29" stroke={danger ? '#BA0035' : '#0B1C30'} strokeWidth="2.2" strokeLinecap="round" />
          <circle r="3.4" fill="#0037B0" stroke="#FFFFFF" strokeWidth="1" />
        </g>
      </svg>
      <div className="leading-tight">
        <div className="text-[9px] font-data font-semibold uppercase tracking-[0.14em] text-[#667085]">Destitution</div>
        <div className={`font-data text-base font-bold ${danger ? 'text-[#BA0035]' : 'text-[#0B1C30]'}`}>
          {Math.round(clamped)}%
        </div>
        <div
          className={`text-[10px] font-data font-semibold ${
            seats >= 289 ? 'text-[#0E7A53]' : seats >= 210 ? 'text-[#9A6300]' : 'text-[#BA0035]'
          }`}
        >
          {seats}/577 sièges
        </div>
      </div>
    </div>
  );
};

export const FloatingHud: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const setSpeed = useGameStore((s) => s.setSpeed);
  const returnToTitle = useGameStore((s) => s.returnToTitle);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setLayer = useGameStore((s) => s.setLayer);
  const setCodexModalOpen = useGameStore((s) => s.setCodexModalOpen);
  const setReformModalOpen = useGameStore((s) => s.setReformModalOpen);
  const setPensionModalOpen = useGameStore((s) => s.setPensionModalOpen);
  const setHistoryModalOpen = useGameStore((s) => s.setHistoryModalOpen);
  const setBudgetModalOpen = useGameStore((s) => s.setBudgetModalOpen);
  const crisisDrawerOpen = useGameStore((s) => s.crisisDrawerOpen);
  const setCrisisDrawerOpen = useGameStore((s) => s.setCrisisDrawerOpen);
  const doDestitutionAction = useGameStore((s) => s.doDestitutionAction);
  const doCampaignBoost = useGameStore((s) => s.doCampaignBoost);

  const [newsOpen, setNewsOpen] = useState(false);
  const newsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!newsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNewsOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      if (newsRef.current && !newsRef.current.contains(e.target as Node)) {
        setNewsOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, [newsOpen]);

  if (!game) return null;

  const m = game.macro;
  const init = game.initialMacro;
  const latestNews = game.news[0];
  const pending = game.pendingLegislation;
  const pendingReform = pending ? REFORM_MAP[pending.reformId] : null;
  const progressPct = Math.min(100, (game.day / game.maxDays) * 100);
  const noFuse = game.activeMutators.includes('no_fuse');
  const an5Compass = computeAn5ElectionScore(game);

  const crisisActions: {
    id: DestitutionActionId;
    label: string;
    cost: number;
    desc: string;
    disabledByMutator?: boolean;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'fuse_minister',
      label: 'Ministre Fusible',
      cost: 8,
      disabledByMutator: noFuse,
      desc: noFuse ? 'Désactivé (Mutateur Sans Filet)' : '-16% Destitution, -8 Tension · malus PIB 6 mois',
      icon: <UserX className="w-3.5 h-3.5 text-[#9A6300]" />,
    },
    {
      id: 'purge_blockage',
      label: 'Destituer un Blocage',
      cost: 14,
      desc: '+35% vitesse réformes actives · +6% Destitution',
      icon: <Zap className="w-3.5 h-3.5 text-[#0037B0]" />,
    },
    {
      id: 'dissolve_assembly',
      label: 'Dissoudre l’Assemblée',
      cost: 20,
      desc: 'Pari sur les 577 sièges selon popularité',
      icon: <Gavel className="w-3.5 h-3.5 text-[#BA0035]" />,
    },
  ];

  const bottomMetrics: {
    label: string;
    value: string;
    delta: number;
    deltaText: string;
    goodUp: boolean;
    onClick: () => void;
    title: string;
  }[] = [
    {
      label: 'PIB',
      value: `${m.gdpGrowthPct >= 0 ? '+' : ''}${fmtDec(m.gdpGrowthPct, 1)}%`,
      delta: m.gdpGrowthPct - init.gdpGrowthPct,
      deltaText: `${m.gdpGrowthPct - init.gdpGrowthPct >= 0 ? '+' : ''}${fmtDec(m.gdpGrowthPct - init.gdpGrowthPct, 1)}`,
      goodUp: true,
      onClick: () => setLayer('growth' as MapLayer),
      title: 'Afficher calque Croissance',
    },
    {
      label: 'Dette',
      value: `${m.debtToGdpPct.toFixed(0)}%`,
      delta: m.debtToGdpPct - init.debtToGdpPct,
      deltaText: `${m.debtToGdpPct - init.debtToGdpPct >= 0 ? '+' : ''}${(m.debtToGdpPct - init.debtToGdpPct).toFixed(0)}`,
      goodUp: false,
      onClick: () => setBudgetModalOpen(true),
      title: 'Ouvrir le Budget de l’État',
    },
    {
      label: 'Déficit',
      value: `${fmtDec(m.deficitToGdpPct, 1)}%`,
      delta: m.deficitToGdpPct - init.deficitToGdpPct,
      deltaText: `${m.deficitToGdpPct - init.deficitToGdpPct >= 0 ? '+' : ''}${fmtDec(m.deficitToGdpPct - init.deficitToGdpPct, 1)}`,
      goodUp: false,
      onClick: () => setBudgetModalOpen(true),
      title: 'Ouvrir le Budget de l’État',
    },
    {
      label: 'Chômage',
      value: `${fmtDec(m.unemploymentPct, 1)}%`,
      delta: m.unemploymentPct - init.unemploymentPct,
      deltaText: `${m.unemploymentPct - init.unemploymentPct >= 0 ? '+' : ''}${fmtDec(m.unemploymentPct - init.unemploymentPct, 1)}`,
      goodUp: false,
      onClick: () => setLayer('unemployment' as MapLayer),
      title: 'Afficher calque Chômage',
    },
    {
      label: 'P. Achat',
      value: `${Math.round(m.purchasingPower)}`,
      delta: m.purchasingPower - init.purchasingPower,
      deltaText: `${m.purchasingPower - init.purchasingPower >= 0 ? '+' : ''}${Math.round(m.purchasingPower - init.purchasingPower)}`,
      goodUp: true,
      onClick: () => setLayer('tension' as MapLayer),
      title: 'Afficher calque Tension',
    },
    {
      label: 'Cohésion',
      value: `${Math.round(m.cohesionServices)}`,
      delta: m.cohesionServices - init.cohesionServices,
      deltaText: `${m.cohesionServices - init.cohesionServices >= 0 ? '+' : ''}${Math.round(m.cohesionServices - init.cohesionServices)}`,
      goodUp: true,
      onClick: () => setLayer('services' as MapLayer),
      title: 'Afficher calque Services',
    },
    {
      label: 'Souv.',
      value: `${Math.round(m.sovereigntyTech)}`,
      delta: m.sovereigntyTech - init.sovereigntyTech,
      deltaText: `${m.sovereigntyTech - init.sovereigntyTech >= 0 ? '+' : ''}${Math.round(m.sovereigntyTech - init.sovereigntyTech)}`,
      goodUp: true,
      onClick: () => setLayer('tech' as MapLayer),
      title: 'Afficher calque Tech',
    },
  ];

  const activeCatastrophes = game.activeCatastrophes ?? [];

  const afpBadgeColor =
    latestNews?.tone === 'danger'
      ? 'bg-[#BA0035]'
      : latestNews?.tone === 'positive'
        ? 'bg-[#0E7A53]'
        : latestNews?.tone === 'warning'
          ? 'bg-[#9A6300]'
          : 'bg-[#0037B0]';

  return (
    <>
      {/* ÎLOT HAUT-GAUCHE : Calendrier & Vitesse */}
      <div className="fixed top-3 left-4 z-30 flex items-center gap-2 rounded-2xl surface-panel px-2.5 py-2">
        <button
          onClick={returnToTitle}
          title="Menu principal"
          aria-label="Menu principal"
          className="p-1.5 rounded-full text-[#434655] hover:text-[#0B1C30] hover:bg-[#ECF1FA] transition cursor-pointer"
        >
          <Home className="w-4 h-4" />
        </button>

        <div className="px-1">
          <div className="flex items-center gap-1.5 text-[11px] font-data font-bold text-[#0B1C30] leading-none">
            <span>{formatDateFromDay(game.day, game.startYear)}</span>
            {game.speed === 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[8px] font-bold bg-[#FFDADA] text-[#BA0035]">
                PAUSE · ESPACE
              </span>
            )}
          </div>
          <div className="mt-1.5 relative w-32 h-1.5 rounded-full bg-[#DAE3F2] overflow-hidden">
            <div className="h-full rounded-full bg-[#0037B0] transition-all" style={{ width: `${progressPct}%` }} />
            <div className="absolute top-0 bottom-0 w-0.5 bg-[#BA0035]" style={{ left: '50%' }} title="An 5" />
          </div>
        </div>

        <div className="flex items-center gap-0.5 bg-[#ECF1FA] rounded-full p-0.5">
          {([0, 1, 2, 4] as GameSpeed[]).map((spd) => {
            const active = game.speed === spd;
            return (
              <button
                key={spd}
                onClick={() => setSpeed(spd)}
                aria-label={spd === 0 ? 'Pause' : `Vitesse ×${spd}`}
                className={`px-2 py-1 rounded-full text-[10px] font-data font-bold flex items-center gap-0.5 transition cursor-pointer ${
                  active
                    ? spd === 0
                      ? 'bg-[#BA0035] text-white'
                      : 'bg-[#0037B0] text-white'
                    : 'text-[#434655] hover:text-[#0B1C30]'
                }`}
              >
                {spd === 0 ? <Pause className="w-3 h-3" /> : spd === 1 ? <Play className="w-3 h-3" /> : <FastForward className="w-3 h-3" />}
                {spd > 1 && <span>{spd}</span>}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => setHistoryModalOpen(true)}
          title="Courbes historiques"
          aria-label="Courbes historiques"
          className="p-1.5 rounded-full text-[#434655] hover:text-[#0037B0] hover:bg-[#ECF1FA] transition cursor-pointer"
        >
          <LineChart className="w-4 h-4" />
        </button>
        <button
          onClick={() => setCodexModalOpen(true)}
          title="Archives, Combos & Défis"
          aria-label="Archives, Combos et Défis"
          className="p-1.5 rounded-full text-[#434655] hover:text-[#9A6300] hover:bg-[#ECF1FA] transition cursor-pointer"
        >
          <BookOpen className="w-4 h-4" />
        </button>
        <button
          onClick={toggleMute}
          title={muted ? 'Activer son' : 'Couper son'}
          aria-label={muted ? 'Activer le son' : 'Couper le son'}
          className="p-1.5 rounded-full text-[#434655] hover:text-[#0B1C30] hover:bg-[#ECF1FA] transition cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4 text-[#747686]" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* ÎLOT HAUT-CENTRE : Dépêche AFP cliquable + barre loi en cours */}
      <div className="fixed top-[66px] 2xl:top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 max-w-[440px] w-full px-2 pointer-events-none">
        {latestNews && (
          <div ref={newsRef} className="relative w-full hidden md:flex flex-col items-center pointer-events-auto">
            <button
              onClick={() => setNewsOpen((o) => !o)}
              className="rounded-full surface-panel px-3 py-1.5 text-xs flex items-center gap-2 max-w-full cursor-pointer transition hover:bg-white"
            >
              <span
                className={`px-1.5 py-0.5 rounded-full font-data text-[9px] font-bold uppercase tracking-[0.12em] text-white shrink-0 ${afpBadgeColor}`}
              >
                AFP
              </span>
              <span className="truncate font-gazette text-[13px] text-[#0B1C30]">{latestNews.text}</span>
            </button>

            {newsOpen && (
              <div className="absolute top-full mt-1.5 w-full max-w-[440px] bg-white rounded-2xl sculpted-card border border-[#DCE4F2] p-2.5 z-40 max-h-60 overflow-y-auto space-y-1">
                <div className="flex items-center justify-between px-1 pb-1.5 border-b border-[#DCE4F2] text-[9px] font-data font-semibold uppercase tracking-[0.1em] text-[#667085]">
                  <span>Dernières dépêches ({Math.min(8, game.news.length)}/{game.news.length})</span>
                  <button
                    onClick={() => setNewsOpen(false)}
                    aria-label="Fermer les dépêches"
                    className="p-0.5 rounded-full hover:bg-[#ECF1FA] hover:text-[#0B1C30] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {game.news.slice(0, 8).map((n) => (
                  <div
                    key={n.id}
                    className="px-1.5 py-1.5 text-[11px] border-b border-[#ECF1FA] last:border-b-0 flex gap-2"
                  >
                    <span className="font-data text-[9px] font-semibold text-[#667085] shrink-0 pt-0.5">
                      An {Math.floor(n.day / 365) + 1}
                    </span>
                    <span
                      className={
                        n.tone === 'danger'
                          ? 'text-[#BA0035] font-medium'
                          : n.tone === 'positive'
                            ? 'text-[#0E7A53] font-medium'
                            : n.tone === 'warning'
                              ? 'text-[#9A6300] font-medium'
                              : 'text-[#0B1C30]'
                      }
                    >
                      {n.text}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {pending && pendingReform && (
          <div className="px-3 py-1 rounded-full bg-[#DCE1FF]/95 border border-[#0037B0]/20 text-[#001551] text-[11px] font-data font-semibold flex items-center gap-2 sculpted-pill max-w-full pointer-events-auto">
            <Activity className="w-3.5 h-3.5 text-[#0037B0] animate-pulse shrink-0" />
            <span className="truncate">
              {pending.procedure === 'referendum' ? 'RÉFÉRENDUM' : 'PARLEMENT'} : {pendingReform.shortName}
            </span>
            {pending.procedure === 'referendum' && pending.yesSharePct !== undefined && (
              <span className={pending.yesSharePct >= 50 ? 'text-[#0E7A53] font-bold shrink-0' : 'text-[#BA0035] font-bold shrink-0'}>
                OUI {fmtDec(pending.yesSharePct, 1)}%
              </span>
            )}
            {!pending.campaignBoostUsed && (
              <div className="flex items-center gap-1 ml-1 pl-2 border-l border-[#0037B0]/20 shrink-0">
                <button
                  disabled={game.politicalCapital < 5}
                  onClick={() => doCampaignBoost('tv')}
                  className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#0037B0] hover:bg-[#002B8A] text-white disabled:opacity-40 transition cursor-pointer"
                  title={pending.procedure === 'referendum' ? 'Passage TV (+6 pts OUI, 5 CP)' : 'Passage TV (-14j débat, 5 CP)'}
                >
                  TV · 5 CP
                </button>
                <button
                  disabled={game.politicalCapital < 5}
                  onClick={() => doCampaignBoost('field')}
                  className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#0E7A53] hover:bg-[#0A6242] text-white disabled:opacity-40 transition cursor-pointer"
                  title={pending.procedure === 'referendum' ? 'Terrain (+5 pts OUI, -3 Tension, 5 CP)' : 'Terrain (-10j débat, -4 Tension, 5 CP)'}
                >
                  Terrain · 5 CP
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ÎLOT HAUT-DROIT : Cadran Destitution + Monnaie/Énergie */}
      <div className="fixed top-3 right-4 z-30 flex items-center gap-3 rounded-2xl surface-panel px-3.5 py-1.5">
        <DestitutionDial value={m.destitutionRisk} seats={m.assemblySeats} />
        <div className="h-10 w-px bg-[#DCE4F2]" />
        <div className="text-[10px] font-data leading-snug space-y-0.5">
          <div className={m.inEurozone ? 'text-[#0037B0] font-semibold' : 'text-[#9A6300] font-bold'}>
            {m.inEurozone ? 'EUR 1,00' : `FRF ${fmtDec(m.currencyStrength / 100, 2)}`} · Infl. {fmtDec(m.inflationPct, 1)}%
          </div>
          <div className={m.energyPriceIndex <= 75 ? 'text-[#0E7A53] font-semibold' : 'text-[#434655]'}>
            Énergie : {Math.round(m.energyPriceIndex)} · OAT {fmtDec(m.oatRatePct, 2)}%
          </div>
          <div className="text-[#434655]">
            {m.inEurozone ? `UE : ${Math.round(m.euPressure)}` : 'Hors UE'} · Sénat{' '}
            <span className={m.senateSupport < 45 ? 'text-[#BA0035] font-bold' : 'text-[#0E7A53] font-bold'}>
              {Math.round(m.senateSupport)}%
            </span>
          </div>
        </div>
      </div>

      {/* TIROIR DROIT REPLIABLE : Boussole, 5 Blocs, Bercy & Leviers de Crise */}
      {crisisDrawerOpen && (
        <aside className="fixed top-20 right-4 bottom-20 z-30 w-80 rounded-2xl surface-panel flex flex-col overflow-y-auto p-3.5 gap-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-[#DCE4F2]">
            <span className="text-[10px] font-data font-bold uppercase tracking-[0.14em] text-[#0B1C30]">
              Cabinet de Crise & Électorats
            </span>
            <button
              onClick={() => setCrisisDrawerOpen(false)}
              aria-label="Fermer le cabinet de crise"
              className="p-1 rounded-full text-[#434655] hover:text-[#0B1C30] hover:bg-[#ECF1FA] transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Boussole de Mandat */}
          <div className="bg-[#ECF1FA] rounded-2xl p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-data font-semibold uppercase text-[#434655] flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[#9A6300]" /> Boussole de Mandat
              </span>
              {game.day < AN5_DAY && (
                <span className="text-[10px] font-data font-bold text-[#9A6300]">
                  An 5 : {an5Compass.score}/100
                </span>
              )}
            </div>
            {game.day < AN5_DAY ? (
              <div>
                <div className="relative w-full h-2.5 rounded-full bg-[#DAE3F2] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      an5Compass.score >= an5Compass.majorityThreshold
                        ? 'bg-[#0E7A53]'
                        : an5Compass.score >= an5Compass.passScore
                          ? 'bg-[#C48300]'
                          : 'bg-[#BA0035]'
                    }`}
                    style={{ width: `${an5Compass.score}%` }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-[#0B1C30]"
                    style={{ left: `${an5Compass.passScore}%` }}
                    title={`Seuil réélection : ${an5Compass.passScore}`}
                  />
                </div>
                <div className="flex justify-between text-[9px] font-data font-semibold text-[#667085] mt-1.5">
                  <span>Seuil : {an5Compass.passScore}</span>
                  <span>Majorité : {an5Compass.majorityThreshold}</span>
                </div>
              </div>
            ) : game.an5Promises.length > 0 ? (
              <div className="space-y-1.5">
                {game.an5Promises.map((pid) => {
                  const p = AN5_PROMISES.find((x) => x.id === pid);
                  const ok = evaluatePromise(game, pid);
                  if (!p) return null;
                  return (
                    <div key={pid} className="flex items-center justify-between text-[10px] gap-2">
                      <span className="text-[#0B1C30] truncate font-medium">{p.label}</span>
                      <span className={`font-data font-bold shrink-0 ${ok ? 'text-[#0E7A53]' : 'text-[#BA0035]'}`}>
                        {ok ? 'TENUE' : 'EN COURS'}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-[10px] text-[#434655]">Second quinquennat en cours.</div>
            )}
          </div>

          {/* 5 BLOCS D'ÉLECTEURS */}
          <div className="bg-[#ECF1FA] rounded-2xl p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-data font-semibold uppercase text-[#434655] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#0037B0]" /> 5 Blocs d’Électeurs
              </span>
              <span className="text-[10px] font-data font-bold text-[#0B1C30]">Pop. {Math.round(m.popularity)}%</span>
            </div>
            <div className="space-y-2">
              {(Object.keys(VOTER_BLOC_META) as VoterBlocId[]).map((bid) => {
                const val = m.voterBlocs[bid];
                const barColor =
                  val >= 72 ? 'bg-[#0E7A53]' : val >= 38 ? 'bg-[#0037B0]' : val < 22 ? 'bg-[#BA0035]' : 'bg-[#C48300]';
                const statusHint =
                  val < 22
                    ? ' — Fronde active (malus politique/tension)'
                    : val >= 72
                      ? ' — Dividende actif (bonus stabilité/CP)'
                      : ' — Fronde < 22% · Dividende ≥ 72%';
                return (
                  <div key={bid} title={`${VOTER_BLOC_META[bid].desc}${statusHint}`}>
                    <div className="flex justify-between items-center text-[11px] mb-1">
                      <span className="text-[#0B1C30] font-medium flex items-center gap-1.5">
                        {VOTER_BLOC_META[bid].short}
                        {val < 22 && (
                          <span className="text-[8px] font-data font-bold px-1.5 py-0.5 rounded-full bg-[#FFDADA] text-[#BA0035]">
                            Fronde
                          </span>
                        )}
                        {val >= 72 && (
                          <span className="text-[8px] font-data font-bold px-1.5 py-0.5 rounded-full bg-[#D6F3E7] text-[#0E7A53]">
                            Dividende
                          </span>
                        )}
                      </span>
                      <span className="font-data font-bold text-[#0B1C30]">{Math.round(val)}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#DAE3F2] overflow-hidden">
                      <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${val}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Comptes publics */}
          <div className="bg-[#ECF1FA] rounded-2xl p-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-[#DCE4F2]">
              <span className="font-data font-semibold text-[10px] uppercase text-[#434655] flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#0037B0]" /> Comptes Publics
              </span>
              <button
                onClick={() => setBudgetModalOpen(true)}
                className="text-[10px] font-data font-bold underline text-[#0037B0] hover:text-[#002B8A] cursor-pointer"
              >
                Détails
              </button>
            </div>
            <div className="flex justify-between">
              <span className="text-[#434655]">PIB / Dette</span>
              <span className="font-data font-bold text-[#0B1C30]">
                {Math.round(m.gdpBn)} / {Math.round(m.debtBn)} Md
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#434655]">Retraites / Admin</span>
              <span className="font-data font-bold text-[#9A6300]">
                {Math.round(m.budget.pensions)} / {Math.round(m.budget.administration)} Md
              </span>
            </div>
          </div>

          {/* Armes de Crise */}
          <div className="bg-[#ECF1FA] rounded-2xl p-3">
            <div className="text-[10px] font-data font-semibold uppercase text-[#434655] mb-2 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-[#9A6300]" /> Leviers de Crise
            </div>
            <div className="space-y-1.5">
              {crisisActions.map((act) => {
                const readyDay = game.destitutionCooldowns[act.id];
                const onCd = game.day < readyDay;
                const daysLeft = Math.max(0, readyDay - game.day);
                const canAfford = !act.disabledByMutator && game.politicalCapital >= act.cost && !onCd;
                return (
                  <button
                    key={act.id}
                    disabled={!canAfford}
                    onClick={() => doDestitutionAction(act.id)}
                    className={`w-full text-left p-2.5 rounded-xl border transition ${
                      canAfford
                        ? 'bg-white border-[#DCE4F2] hover:bg-[#DCE1FF]/40 hover:border-[#0037B0]/30 cursor-pointer'
                        : 'bg-white/55 border-transparent opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-[#0B1C30]">
                      <span className="flex items-center gap-1.5">
                        {act.icon} {act.label}
                      </span>
                      <span className="font-data text-[10px] font-bold text-[#0037B0]">
                        {act.disabledByMutator ? 'OFF' : onCd ? `${daysLeft}j` : `${act.cost} CP`}
                      </span>
                    </div>
                    <div className="text-[10px] text-[#434655] mt-0.5">{act.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Synergies & Catastrophes actives */}
          <div className="bg-[#ECF1FA] rounded-2xl p-3 flex-1">
            <div className="text-[10px] font-data font-semibold uppercase text-[#434655] mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#9A6300]" /> Effets ({game.triggeredCombos.length})
            </div>
            {game.triggeredCombos.length === 0 ? (
              <p className="text-[11px] text-[#667085]">Aucun effet systémique déclenché.</p>
            ) : (
              <div className="space-y-1.5">
                {game.triggeredCombos.map((cid) => {
                  const c = COMBO_MAP[cid];
                  if (!c) return null;
                  const syn = c.kind === 'synergy';
                  const stillActive = syn || activeCatastrophes.includes(cid);
                  return (
                    <div
                      key={cid}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center justify-between gap-1 ${
                        syn
                          ? 'bg-[#D6F3E7] text-[#0E7A53]'
                          : stillActive
                            ? 'bg-[#FFDADA] text-[#BA0035]'
                            : 'bg-white/60 text-[#667085] line-through'
                      }`}
                      title={!syn && stillActive ? c.recoveryHint : undefined}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        {syn ? <Sparkles className="w-3 h-3 shrink-0" /> : <Flame className="w-3 h-3 shrink-0" />}
                        <span className="truncate">{c.name}</span>
                      </span>
                      {!syn && !stillActive && <span className="text-[9px] font-data font-bold no-underline shrink-0">LEVÉE</span>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* DOCK BAS FLOTTANT */}
      <div className="fixed bottom-3 left-4 right-4 z-30 flex items-end justify-between gap-3 pointer-events-none">
        <div className="hidden md:flex items-center gap-1 rounded-2xl surface-panel p-1 pointer-events-auto">
          {bottomMetrics.map((item) => {
            const improved = item.goodUp ? item.delta > 0.15 : item.delta < -0.15;
            const worsened = item.goodUp ? item.delta < -0.15 : item.delta > 0.15;
            const deltaColor = improved
              ? 'text-[#0E7A53]'
              : worsened
                ? 'text-[#BA0035]'
                : 'text-[#667085]';
            return (
              <button
                key={item.label}
                onClick={item.onClick}
                title={item.title}
                className="px-1.5 xl:px-2 py-1 min-w-[58px] xl:min-w-[70px] rounded-xl bg-[#ECF1FA]/70 hover:bg-[#DCE1FF]/60 text-left transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1 text-[9px] font-data font-semibold uppercase text-[#667085]">
                  <span>{item.label}</span>
                  {(improved || worsened) && <span className={deltaColor}>{item.deltaText}</span>}
                </div>
                <div className="text-xs font-data font-bold text-[#0B1C30]">{item.value}</div>
              </button>
            );
          })}
        </div>

        {/* 3 Boutons Commandement */}
        <div className="flex items-center gap-2 ml-auto pointer-events-auto">
          <button
            onClick={() => setCrisisDrawerOpen(!crisisDrawerOpen)}
            className={`px-3.5 py-2.5 rounded-full text-xs font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              crisisDrawerOpen
                ? 'bg-[#DCE1FF] text-[#001551] ring-2 ring-[#0037B0] sculpted-pill'
                : 'surface-panel text-[#0B1C30] hover:bg-white'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 text-[#0037B0]" />
            <span>Blocs & Crise</span>
          </button>

          <button
            onClick={() => setPensionModalOpen(true)}
            className="px-3.5 py-2 rounded-full bg-white hover:bg-[#ECF1FA] border border-[#0037B0]/25 text-[#0B1C30] text-xs font-semibold flex items-center gap-2 sculpted-pill transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Coins className="w-4 h-4 text-[#0037B0]" />
            <div className="text-left leading-tight">
              <div className="text-[9px] font-data font-bold uppercase text-[#0037B0]">État & Retraites</div>
              <div className="font-data text-xs font-bold text-[#0B1C30]">{Math.round(m.budget.pensions)} Md€</div>
            </div>
          </button>

          <button
            onClick={() => setReformModalOpen(true)}
            className="btn-primary px-4 py-2 flex items-center gap-3 cursor-pointer whitespace-nowrap shrink-0"
          >
            <div className="text-left leading-tight">
              <div className="text-[9px] font-data uppercase font-bold tracking-wider text-white/80">
                Réformes & Lois
              </div>
              <div className="text-xs font-bold text-white">
                {Object.keys(game.activeReforms).length}/{REFORMS.length}
              </div>
            </div>
            <div className="h-6 w-px bg-white/25" />
            <div className="font-data text-base font-bold text-white">{Math.floor(game.politicalCapital)} CP</div>
          </button>
        </div>
      </div>
    </>
  );
};
