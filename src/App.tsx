import React, { useEffect } from 'react';
import { CensureModal } from './components/CensureModal';
import { EndScreen } from './components/EndScreen';
import { HistoryModal } from './components/HistoryModal';
import { FloatingHud } from './components/Hud';
import { MapFrance } from './components/MapFrance';
import {
  BudgetModal,
  BudgetVoteModal,
  CodexModal,
  ComboToast,
  CrisisModal,
  ElectionAn5Modal,
} from './components/Overlays';
import { PensionModal } from './components/PensionModal';
import { ProgramLabModal } from './components/ProgramLabModal';
import { ReformTreeModal } from './components/ReformTreeModal';
import { TitleScreen } from './components/TitleScreen';
import { VoteModal } from './components/VoteModal';
import { useGameStore } from './store/gameStore';

const SPEED_INTERVAL_MS: Record<number, number> = {
  1: 240,
  2: 120,
  4: 55,
};

export const App: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const speed = useGameStore((s) => s.game?.speed ?? 0);
  const tickDay = useGameStore((s) => s.tickDay);
  const setSpeed = useGameStore((s) => s.setSpeed);
  const togglePause = useGameStore((s) => s.togglePause);
  const reformModalOpen = useGameStore((s) => s.reformModalOpen);
  const pensionModalOpen = useGameStore((s) => s.pensionModalOpen);
  const historyModalOpen = useGameStore((s) => s.historyModalOpen);
  const programLabOpen = useGameStore((s) => s.programLabOpen);
  const budgetModalOpen = useGameStore((s) => s.budgetModalOpen);
  const codexModalOpen = useGameStore((s) => s.codexModalOpen);
  const voteModalReformId = useGameStore((s) => s.voteModalReformId);
  const selectedRegionId = useGameStore((s) => s.selectedRegionId);
  const crisisDrawerOpen = useGameStore((s) => s.crisisDrawerOpen);
  const hasBlockingEvent = useGameStore((s) =>
    Boolean(
      s.game?.activeCrisis ||
        s.game?.censureVote ||
        s.game?.budgetVote ||
        (s.game?.electionAn5 && !s.game.electionAn5.resolved) ||
        s.game?.ending
    )
  );
  const setReformModalOpen = useGameStore((s) => s.setReformModalOpen);
  const setPensionModalOpen = useGameStore((s) => s.setPensionModalOpen);
  const setHistoryModalOpen = useGameStore((s) => s.setHistoryModalOpen);
  const setProgramLabOpen = useGameStore((s) => s.setProgramLabOpen);
  const setBudgetModalOpen = useGameStore((s) => s.setBudgetModalOpen);
  const setCodexModalOpen = useGameStore((s) => s.setCodexModalOpen);
  const openVoteModal = useGameStore((s) => s.openVoteModal);
  const selectRegion = useGameStore((s) => s.selectRegion);
  const setCrisisDrawerOpen = useGameStore((s) => s.setCrisisDrawerOpen);

  useEffect(() => {
    if (screen !== 'playing' || speed === 0) return;
    const ms = SPEED_INTERVAL_MS[speed] ?? 240;
    const id = window.setInterval(() => {
      tickDay();
    }, ms);
    return () => window.clearInterval(id);
  }, [screen, speed, tickDay]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isTextInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.code === 'Escape') {
        if (voteModalReformId) openVoteModal(null);
        else if (programLabOpen) setProgramLabOpen(false);
        else if (codexModalOpen) setCodexModalOpen(false);
        else if (budgetModalOpen) setBudgetModalOpen(false);
        else if (historyModalOpen) setHistoryModalOpen(false);
        else if (pensionModalOpen) setPensionModalOpen(false);
        else if (reformModalOpen) setReformModalOpen(false);
        else if (selectedRegionId) selectRegion(null);
        else if (crisisDrawerOpen) setCrisisDrawerOpen(false);
        return;
      }

      const anyOverlay =
        reformModalOpen ||
        pensionModalOpen ||
        historyModalOpen ||
        programLabOpen ||
        budgetModalOpen ||
        codexModalOpen ||
        Boolean(voteModalReformId) ||
        hasBlockingEvent;

      if (screen !== 'playing' || anyOverlay || isTextInput) return;
      if (e.code === 'Space') {
        if (e.repeat) return;
        e.preventDefault();
        togglePause();
      } else if (e.code === 'Digit1') {
        setSpeed(1);
      } else if (e.code === 'Digit2') {
        setSpeed(2);
      } else if (e.code === 'Digit3') {
        setSpeed(4);
      } else if (e.code === 'KeyR') {
        setReformModalOpen(true);
      } else if (e.code === 'KeyE') {
        setPensionModalOpen(true);
      } else if (e.code === 'KeyC') {
        setCrisisDrawerOpen(!crisisDrawerOpen);
      } else if (e.code === 'KeyH') {
        setHistoryModalOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    screen,
    reformModalOpen,
    pensionModalOpen,
    historyModalOpen,
    programLabOpen,
    budgetModalOpen,
    codexModalOpen,
    voteModalReformId,
    selectedRegionId,
    crisisDrawerOpen,
    hasBlockingEvent,
    setSpeed,
    togglePause,
    openVoteModal,
    setProgramLabOpen,
    setCodexModalOpen,
    setBudgetModalOpen,
    setHistoryModalOpen,
    setPensionModalOpen,
    setReformModalOpen,
    selectRegion,
    setCrisisDrawerOpen,
  ]);

  if (screen === 'title') {
    return (
      <>
        <TitleScreen />
        <CodexModal />
        <ProgramLabModal />
      </>
    );
  }

  return (
    <div className="h-screen w-screen relative bg-[#101216] text-[#edeae2] overflow-hidden">
      {/* Carte IGN 100% plein écran + dossier régional contextuel */}
      <MapFrance />

      {/* HUD flottant de jeu vidéo (zéro navbar horizontale SaaS) */}
      <FloatingHud />

      {/* Modales et surcouches */}
      <ComboToast />
      <ReformTreeModal />
      <PensionModal />
      <HistoryModal />
      <ProgramLabModal />
      <VoteModal />
      <BudgetVoteModal />
      <CensureModal />
      <CrisisModal />
      <ElectionAn5Modal />
      <BudgetModal />
      <CodexModal />
      <EndScreen />
    </div>
  );
};

export default App;
