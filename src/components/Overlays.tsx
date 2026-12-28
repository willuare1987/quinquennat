import React, { useEffect, useState } from 'react';
import { COMBO_MAP, COMBOS } from '../data/combos';
import { CHALLENGES, TRAITS } from '../data/events';
import { REGION_MAP } from '../data/franceBaseline';
import { REFORM_MAP } from '../data/reforms';
import { isBudget493Abolished } from '../engine/simulation';
import { useGameStore } from '../store/gameStore';
import {
  Award,
  BookOpen,
  Building2,
  Check,
  Flame,
  Lock,
  Sparkles,
  Trophy,
  Vote,
  X,
} from 'lucide-react';

const SECTOR_BADGE: Record<string, string> = {
  refinery: 'CARBURANT & INFLATION',
  transport: 'TRANSPORTS & BLOCAGE',
  agriculture: 'AGRICULTURE & PRIX',
  hospital: 'SANTÉ & SERVICES PUBLICS',
  drom: 'OUTRE-MER',
  finance: 'MARCHÉS & BANQUES',
};

export const CrisisModal: React.FC = () => {
  const crisis = useGameStore((s) => s.game?.activeCrisis);
  const game = useGameStore((s) => s.game);
  const cp = game?.politicalCapital ?? 0;
  const doResolveCrisis = useGameStore((s) => s.doResolveCrisis);

  if (!crisis || !game) return null;
  const regName = crisis.regionId ? REGION_MAP[crisis.regionId]?.name : 'FRANCE ENTIÈRE';
  const year = game.startYear + Math.floor(game.day / 365);

  // Format « UNE DE QUOTIDIEN SATIRIQUE » (feuille papier journal d'archive + encre noire)
  return (
    <div className="fixed inset-0 z-[60] bg-[#0B1C30]/50 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl my-auto bg-[#F8F4EA] text-[#171614] border-2 border-[#1B1A17] rounded-2xl shadow-2xl overflow-hidden">
        {/* Bandeau journal */}
        <div className="px-6 pt-4 pb-2.5 border-b-4 border-double border-[#1B1A17] bg-[#EFE9DA]">
          <div className="flex items-center justify-between text-[10px] font-data uppercase tracking-[0.2em] text-[#575248]">
            <span>N° {100 + Math.floor(game.day / 7)} · {year}</span>
            <span className="font-bold text-[#BA0035]">
              {crisis.isLateGameMega ? '★ ÉDITION SPÉCIALE DE CRISE ★' : 'ÉDITION DU JOUR'}
            </span>
            <span>{regName}</span>
          </div>
          <div className="text-center font-gazette text-2xl sm:text-3xl font-bold tracking-tight text-[#171614] mt-1">
            LA GAZETTE DE MATIGNON
          </div>
          <div className="mt-1.5 pt-1.5 border-t border-[#1B1A17]/25 flex items-center justify-between text-[10px] font-data text-[#4d483f]">
            <span>
              DETTE {game.macro.debtToGdpPct.toFixed(1)}% · DÉFICIT {game.macro.deficitToGdpPct.toFixed(1)}% · POP. {Math.round(game.macro.popularity)}%
            </span>
            {crisis.sectorImpact && (
              <span className="px-2 py-0.5 bg-[#BA0035] text-[#F8F4EA] font-bold rounded-sm">
                {SECTOR_BADGE[crisis.sectorImpact] ?? crisis.sectorImpact}
              </span>
            )}
          </div>
        </div>

        {/* Corps de la Une */}
        <div className="p-6">
          <h2 className="font-gazette text-2xl sm:text-3xl font-bold leading-tight text-[#171614]">
            {crisis.title}
          </h2>
          <p className="text-sm text-[#3a3630] leading-relaxed mt-2.5 pb-4 border-b border-[#1B1A17]/20">
            {crisis.description}
          </p>

          <div className="text-[10px] font-data uppercase tracking-[0.18em] text-[#575248] mt-4 mb-2.5">
            Arbitrage immédiat de l’Élysée ({Math.floor(cp)} CP disponibles) :
          </div>

          <div className="space-y-2">
            {crisis.choices.map((c) => {
              const missingReforms = (c.requiresReform ?? []).filter((id) => !game.activeReforms[id]);
              const missingTrait = c.requiresTrait && !game.activeTraits.includes(c.requiresTrait);
              const isLocked = missingReforms.length > 0 || Boolean(missingTrait);
              const cost = c.costCP ?? 0;
              const canAfford = !isLocked && cp >= cost;
              const isExclusive = Boolean(c.exclusiveTag);
              const lockHint = [
                ...missingReforms.map((id) => REFORM_MAP[id]?.shortName ?? id),
                ...(missingTrait
                  ? [TRAITS.find((t) => t.id === c.requiresTrait)?.name ?? c.requiresTrait]
                  : []),
              ].join(', ');
              return (
                <button
                  key={c.id}
                  disabled={!canAfford}
                  onClick={() => doResolveCrisis(c.id)}
                  className={`w-full text-left p-3.5 border rounded-xl transition ${
                    isLocked
                      ? 'bg-[#EAE2D2] border-[#1B1A17]/20 opacity-60 cursor-not-allowed'
                      : canAfford
                        ? isExclusive
                          ? 'bg-[#E3F3EC] border-[#0E7A53] hover:bg-[#D6F3E7] cursor-pointer'
                          : 'bg-[#FCF9F2] border-[#1B1A17]/35 hover:border-[#BA0035] hover:bg-white cursor-pointer'
                        : 'bg-[#EAE2D2] border-[#1B1A17]/15 opacity-45 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#171614] flex items-center gap-2 flex-wrap">
                      {isLocked ? (
                        <span className="text-[9px] font-data font-bold px-1.5 py-0.5 bg-[#575248] text-[#F8F4EA] rounded-sm inline-flex items-center gap-1">
                          <Lock className="w-2.5 h-2.5" /> VERROUILLÉ · {c.exclusiveTag ?? 'EXCLUSIF'}
                        </span>
                      ) : isExclusive ? (
                        <span className="text-[9px] font-data font-bold px-1.5 py-0.5 bg-[#0E7A53] text-[#F8F4EA] rounded-sm">
                          ★ {c.exclusiveTag}
                        </span>
                      ) : null}
                      {c.label}
                    </span>
                    {cost > 0 && (
                      <span className="text-xs font-data font-bold px-2.5 py-0.5 rounded-full bg-[#1B1A17] text-[#F8F4EA] shrink-0">
                        {cost} CP
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4f4a40] mt-1">{c.description}</p>
                  {isLocked && (
                    <p className="text-[10px] font-data text-[#BA0035] mt-1">
                      Requiert : {lockHint}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ElectionAn5Modal: React.FC = () => {
  const el = useGameStore((s) => s.game?.electionAn5);
  const doResolveElectionAn5 = useGameStore((s) => s.doResolveElectionAn5);
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    setPicked([]);
  }, [el]);

  if (!el || el.resolved) return null;

  const togglePromise = (id: string) => {
    setPicked((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  return (
    <div className="fixed inset-0 z-[60] bg-[#0B1C30]/50 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl my-auto bg-white rounded-3xl sculpted-card overflow-hidden">
        <div className="tricolor-rule w-full" />
        <div className="px-6 py-4 bg-[#F4F6FB] border-b border-[#DCE4F2]">
          <div className="text-[10px] font-data font-bold uppercase tracking-[0.18em] text-[#0037B0] flex items-center gap-1.5">
            <Vote className="w-4 h-4" /> ÉLECTION PRÉSIDENTIELLE & LÉGISLATIVES — AN 5
          </div>
          <h2 className="font-display text-2xl font-bold text-[#0B1C30] mt-1">
            {el.outcome === 'reelected_majority'
              ? 'Réélection & Majorité Renforcée'
              : el.outcome === 'reelected_cohabitation'
                ? 'Réélection sous Haute Tension'
                : 'Sanction Électorale'}
          </h2>
        </div>

        <div className="p-6 bg-white">
          <p className="text-sm text-[#434655] leading-relaxed mb-4">{el.summary}</p>

          {el.outcome !== 'defeated' && (
            <>
              <div className="text-[11px] font-data font-bold uppercase tracking-wider text-[#9A6300] mb-2.5">
                Choisissez 2 promesses pour le second quinquennat (évaluées à l’An 10) :
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-5">
                {el.availablePromises.map((p) => {
                  const sel = picked.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      onClick={() => togglePromise(p.id)}
                      className={`text-left p-3.5 rounded-2xl transition cursor-pointer ${
                        sel
                          ? 'bg-[#DCE1FF] text-[#001551] ring-2 ring-[#0037B0]'
                          : 'bg-[#ECF1FA] text-[#434655] hover:bg-[#E3EAF6]'
                      }`}
                    >
                      <div className={`flex items-center justify-between gap-2 text-xs font-bold ${sel ? 'text-[#001551]' : 'text-[#0B1C30]'}`}>
                        <span>{p.label}</span>
                        {sel && <Check className="w-4 h-4 text-[#0037B0] shrink-0" />}
                      </div>
                      <div className={`text-[11px] mt-1 ${sel ? 'text-[#0037B0]' : 'text-[#667085]'}`}>{p.description}</div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <button
            disabled={el.outcome !== 'defeated' && picked.length < 2}
            onClick={() => doResolveElectionAn5(picked)}
            className={`w-full py-3 rounded-full font-bold text-xs uppercase tracking-[0.14em] transition ${
              el.outcome === 'defeated' || picked.length === 2
                ? 'btn-primary cursor-pointer'
                : 'bg-[#ECF1FA] text-[#667085] cursor-not-allowed'
            }`}
          >
            {el.outcome === 'defeated'
              ? 'Accepter le verdict des urnes'
              : picked.length === 2
                ? 'Ouvrir le Second Quinquennat (+20 CP)'
                : `Sélectionnez encore ${2 - picked.length} promesse(s)`}
          </button>
        </div>
      </div>
    </div>
  );
};

export const BudgetModal: React.FC = () => {
  const open = useGameStore((s) => s.budgetModalOpen);
  const game = useGameStore((s) => s.game);
  const setBudgetModalOpen = useGameStore((s) => s.setBudgetModalOpen);

  if (!open || !game) return null;
  const b = game.macro.budget;
  const rows = [
    { label: 'Retraites & Vieillesse', val: b.pensions, color: 'bg-[#0037B0]' },
    { label: 'Protection sociale (chômage, famille, aides)', val: b.socialProtection, color: 'bg-[#3C69CC]' },
    { label: 'Santé & Hôpital', val: b.health, color: 'bg-[#0E7A53]' },
    { label: 'Administrations & Collectivités', val: b.administration, color: 'bg-[#667085]' },
    { label: 'Affaires économiques, Transports, Énergie', val: b.economyEnergy, color: 'bg-[#9A6300]' },
    { label: 'Éducation & Recherche', val: b.educationResearch, color: 'bg-[#2E9E75]' },
    { label: 'Charge d’intérêts de la Dette (dynamique)', val: b.debtInterest, color: 'bg-[#BA0035]' },
    { label: 'Défense nationale', val: b.defense, color: 'bg-[#335C85]' },
    { label: 'Ordre, Police & Justice', val: b.securityJustice, color: 'bg-[#434655]' },
  ];

  const total = rows.reduce((s, r) => s + r.val, 0);
  const maxRowVal = Math.max(450, ...rows.map((x) => x.val));

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1C30]/45 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
      onClick={() => setBudgetModalOpen(false)}
    >
      <div
        className="w-full max-w-xl my-auto bg-white rounded-3xl sculpted-card overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tricolor-rule w-full" />
        <div className="px-5 py-3.5 bg-[#F4F6FB] border-b border-[#DCE4F2] flex items-center justify-between">
          <h3 className="font-display text-sm font-bold uppercase tracking-[0.1em] text-[#0B1C30] flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#0037B0]" /> Budget des Administrations Publiques (INSEE)
          </h3>
          <button
            onClick={() => setBudgetModalOpen(false)}
            aria-label="Fermer le budget"
            className="p-2 rounded-full bg-white text-[#434655] hover:bg-[#ECF1FA] hover:text-[#0B1C30] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 bg-white">
          {rows.map((r) => (
            <div key={r.label}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#434655]">{r.label}</span>
                <span className="font-data font-bold text-[#0B1C30]">
                  {Math.round(r.val)} Md€ ({((r.val / total) * 100).toFixed(1)}%)
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#ECF1FA] overflow-hidden">
                <div className={`h-full rounded-full ${r.color}`} style={{ width: `${(r.val / maxRowVal) * 100}%` }} />
              </div>
            </div>
          ))}

          <div className="pt-4 mt-3 border-t border-[#DCE4F2] grid grid-cols-3 gap-2.5 text-center text-xs">
            <div className="bg-[#ECF1FA] rounded-2xl p-3">
              <div className="text-[#667085] text-[10px] font-data font-bold uppercase">Recettes</div>
              <div className="font-data font-bold text-sm text-[#0E7A53] mt-0.5">{Math.round(game.macro.revenueBn)} Md€</div>
            </div>
            <div className="bg-[#ECF1FA] rounded-2xl p-3">
              <div className="text-[#667085] text-[10px] font-data font-bold uppercase">Dépenses</div>
              <div className="font-data font-bold text-sm text-[#9A6300] mt-0.5">{Math.round(game.macro.spendingBn)} Md€</div>
            </div>
            <div className="bg-[#ECF1FA] rounded-2xl p-3">
              <div className="text-[#667085] text-[10px] font-data font-bold uppercase">Prélèvements</div>
              <div className="font-data font-bold text-sm text-[#0037B0] mt-0.5">{game.macro.taxRatePct.toFixed(1)}% PIB</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const CodexModal: React.FC = () => {
  const open = useGameStore((s) => s.codexModalOpen);
  const meta = useGameStore((s) => s.meta);
  const setCodexModalOpen = useGameStore((s) => s.setCodexModalOpen);
  const [tab, setTab] = useState<'challenges' | 'combos'>('challenges');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1C30]/45 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => setCodexModalOpen(false)}
    >
      <div
        className="w-full max-w-3xl max-h-[82vh] bg-white rounded-3xl sculpted-card flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tricolor-rule w-full shrink-0" />
        <div className="px-5 py-3.5 bg-[#F4F6FB] border-b border-[#DCE4F2] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="font-display text-sm font-bold uppercase tracking-[0.1em] text-[#0B1C30] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#0037B0]" /> Archives & Défis
            </h3>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setTab('challenges')}
                className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  tab === 'challenges' ? 'tab-pill-active' : 'tab-pill'
                }`}
              >
                Défis de Mandat ({meta.completedChallenges.length}/{CHALLENGES.length})
              </button>
              <button
                onClick={() => setTab('combos')}
                className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  tab === 'combos' ? 'tab-pill-active' : 'tab-pill'
                }`}
              >
                Synergies & Catastrophes ({meta.discoveredCombos.length}/{COMBOS.length})
              </button>
            </div>
          </div>
          <button
            onClick={() => setCodexModalOpen(false)}
            aria-label="Fermer les archives"
            className="p-2 rounded-full bg-white text-[#434655] hover:bg-[#ECF1FA] hover:text-[#0B1C30] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto bg-white">
          {tab === 'challenges' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CHALLENGES.map((ch) => {
                const done = meta.completedChallenges.includes(ch.id);
                return (
                  <div
                    key={ch.id}
                    className={`p-3.5 rounded-2xl ${
                      done ? 'bg-[#D6F3E7]/85' : 'bg-[#ECF1FA] opacity-85'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className={`flex items-center gap-1.5 ${done ? 'text-[#0E7A53]' : 'text-[#0B1C30]'}`}>
                        <Trophy className={`w-3.5 h-3.5 ${done ? 'text-[#0E7A53]' : 'text-[#9A6300]'}`} />
                        {ch.title}
                      </span>
                      {done && <Check className="w-4 h-4 text-[#0E7A53]" />}
                    </div>
                    <p className="text-[11px] text-[#434655] mt-1">{ch.condition}</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {COMBOS.map((c) => {
                const unlocked = meta.discoveredCombos.includes(c.id);
                const isSyn = c.kind === 'synergy';
                return (
                  <div
                    key={c.id}
                    className={`p-3.5 rounded-2xl ${
                      unlocked
                        ? isSyn
                          ? 'bg-[#D6F3E7]/85'
                          : 'bg-[#FFDADA]/85'
                        : 'bg-[#ECF1FA] opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold mb-1">
                      <span className={`flex items-center gap-1.5 ${unlocked ? (isSyn ? 'text-[#0E7A53]' : 'text-[#BA0035]') : 'text-[#667085]'}`}>
                        {isSyn ? <Sparkles className="w-3.5 h-3.5" /> : <Flame className="w-3.5 h-3.5" />}
                        {unlocked ? c.name : 'Effet non découvert'}
                      </span>
                      <span className="text-[10px] font-data uppercase text-[#667085]">
                        {isSyn ? 'Synergie' : 'Crise'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#434655] leading-relaxed">
                      {unlocked
                        ? c.description
                        : 'Combinez des réformes dans une partie pour débloquer cette entrée.'}
                    </p>
                    {unlocked && c.requiredReforms && c.requiredReforms.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {c.requiredReforms.map((rid) => (
                          <span key={rid} className="text-[9px] font-data font-semibold px-2 py-0.5 rounded-full bg-white text-[#0037B0]">
                            {REFORM_MAP[rid]?.shortName ?? rid}
                          </span>
                        ))}
                      </div>
                    )}
                    {unlocked && !isSyn && c.recoveryHint && (
                      <div className="mt-2 text-[10px] font-data font-semibold text-[#9A6300]">
                        Sortie : {c.recoveryHint}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-[#F4F6FB] border-t border-[#DCE4F2] flex items-center justify-between text-xs text-[#434655]">
          <span className="flex items-center gap-1.5 font-data">
            <Award className="w-4 h-4 text-[#9A6300]" />
            Record : <strong className="text-[#0B1C30]">{meta.bestScore.toLocaleString('fr-FR')} pts</strong> · Victoires :{' '}
            <strong className="text-[#0E7A53]">{meta.gamesWon}</strong>/{meta.gamesPlayed} · Fins :{' '}
            <strong className="text-[#0037B0]">{meta.unlockedEndings.length}</strong>
          </span>
        </div>
      </div>
    </div>
  );
};

export const ComboToast: React.FC = () => {
  const toastId = useGameStore((s) => s.game?.recentComboToast);
  const recoveryId = useGameStore((s) => s.game?.recentRecoveryToast);
  const dismissComboToast = useGameStore((s) => s.dismissComboToast);
  const dismissRecoveryToast = useGameStore((s) => s.dismissRecoveryToast);

  if (toastId) {
    const combo = COMBO_MAP[toastId];
    if (!combo) return null;
    const isSyn = combo.kind === 'synergy';

    return (
      <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[55] max-w-lg w-[90%]">
        <div
          className={`rounded-2xl sculpted-card px-4 py-3.5 flex items-start justify-between gap-3 ${
            isSyn
              ? 'bg-[#D6F3E7] text-[#0E7A53] ring-2 ring-[#0E7A53]'
              : 'bg-[#FFDADA] text-[#40000C] ring-2 ring-[#BA0035]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {isSyn ? (
              <Sparkles className="w-5 h-5 text-[#0E7A53] shrink-0 mt-0.5" />
            ) : (
              <Flame className="w-5 h-5 text-[#BA0035] shrink-0 mt-0.5" />
            )}
            <div>
              <div className="text-[10px] font-data font-bold uppercase tracking-[0.16em] opacity-85">
                {isSyn ? 'Synergie Systémique' : 'Alerte Catastrophe'}
              </div>
              <div className="font-display text-base font-bold text-[#0B1C30]">{combo.name}</div>
              <div className="text-xs text-[#434655] mt-0.5">{combo.description}</div>
              {!isSyn && combo.recoveryHint && (
                <div className="text-[10px] font-data font-semibold text-[#9A6300] mt-1">Sortie : {combo.recoveryHint}</div>
              )}
            </div>
          </div>
          <button onClick={dismissComboToast} className="p-1.5 rounded-full hover:bg-white/60 text-[#0B1C30] cursor-pointer shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  if (recoveryId) {
    const combo = COMBO_MAP[recoveryId];
    return (
      <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[55] max-w-lg w-[90%]">
        <div className="rounded-2xl sculpted-card px-4 py-3.5 flex items-start justify-between gap-3 bg-[#D6F3E7] text-[#0E7A53] ring-2 ring-[#0E7A53]">
          <div className="flex items-start gap-2.5">
            <Check className="w-5 h-5 text-[#0E7A53] shrink-0 mt-0.5" />
            <div>
              <div className="text-[10px] font-data font-bold uppercase tracking-[0.16em] opacity-85">
                Crise Surmontée
              </div>
              <div className="font-display text-base font-bold text-[#0B1C30]">{combo?.name ?? recoveryId}</div>
              <div className="text-xs text-[#434655] mt-0.5">
                Pénalité levée ! +10 CP, -8 % risque de destitution.
              </div>
            </div>
          </div>
          <button onClick={dismissRecoveryToast} className="p-1.5 rounded-full hover:bg-white/60 text-[#0B1C30] cursor-pointer shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return null;
};

export const BudgetVoteModal: React.FC = () => {
  const bv = useGameStore((s) => s.game?.budgetVote);
  const game = useGameStore((s) => s.game);
  const doBudgetVote = useGameStore((s) => s.doBudgetVote);

  if (!bv || !game) return null;
  const abolished493 = isBudget493Abolished(game);
  const lowCpForSpecial = game.politicalCapital < 10;

  return (
    <div className="fixed inset-0 z-[60] bg-[#0B1C30]/50 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-xl my-auto bg-white rounded-3xl sculpted-card overflow-hidden">
        <div className="tricolor-rule w-full" />
        <div className="px-6 py-4 bg-[#F4F6FB] border-b border-[#DCE4F2]">
          <div className="text-[10px] font-data font-bold uppercase tracking-[0.18em] text-[#9A6300]">
            SESSION D’AUTOMNE · PROJET DE LOI DE FINANCES (AN {bv.year})
          </div>
          <h2 className="font-display text-2xl font-bold text-[#0B1C30] mt-1">
            Vote du Budget bloqué à l’Assemblée
          </h2>
        </div>

        <div className="p-6 bg-white">
          <p className="text-sm text-[#434655] leading-relaxed mb-4">
            Avec <strong className="text-[#0B1C30]">{game.macro.assemblySeats} / 577</strong> sièges, vous n’avez pas
            de majorité absolue pour adopter le budget (Déficit :{' '}
            <strong className="font-data text-[#9A6300]">{bv.deficitPct.toFixed(1)}%</strong> · Retraites :{' '}
            <strong className="font-data text-[#9A6300]">{Math.round(bv.pensionsBn)} Md€</strong>). Comment faire passer
            le PLF ?
          </p>

          <div className="space-y-2.5">
            <button
              onClick={() => doBudgetVote('concession')}
              className="w-full text-left p-4 rounded-2xl bg-[#DCE1FF]/60 hover:bg-[#DCE1FF] ring-1 ring-[#0037B0]/30 transition cursor-pointer"
            >
              <div className="text-sm font-bold text-[#001551]">
                {bv.concessionLabel} (+{bv.concessionCostBn} Md€ dette)
              </div>
              <p className="text-xs text-[#434655] mt-0.5">
                Compromis ciblé pour le bloc le plus mécontent (+10 satisfaction) : évite la censure (-5% Destitution).
              </p>
            </button>

            <button
              disabled={abolished493}
              onClick={() => doBudgetVote('article493')}
              className={`w-full text-left p-4 rounded-2xl transition ${
                abolished493
                  ? 'bg-[#F4F6FB] opacity-50 cursor-not-allowed'
                  : 'bg-[#FFDADA]/70 hover:bg-[#FFDADA] ring-1 ring-[#BA0035]/35 cursor-pointer'
              }`}
            >
              <div className="text-sm font-bold text-[#40000C]">
                {abolished493 ? '49.3 Budgétaire indisponible (49.3 aboli)' : 'Engager le 49.3 Budgétaire (0 € de concession)'}
              </div>
              <p className="text-xs text-[#BA0035] mt-0.5">
                Protège la trajectoire de dette, mais déclenche immédiatement une Motion de Censure en direct.
              </p>
            </button>

            <button
              onClick={() => doBudgetVote('special_law')}
              className="w-full text-left p-4 rounded-2xl bg-[#ECF1FA] hover:bg-[#E3EAF6] transition cursor-pointer"
            >
              <div className="text-sm font-bold text-[#0B1C30]">
                Reconduire par Loi Spéciale ({lowCpForSpecial ? 'CP insuffisants : +8% censure' : '-10 CP'})
              </div>
              <p className="text-xs text-[#434655] mt-0.5">
                Évite le vote de censure mais gèle les investissements (-0,25 pt PIB,{' '}
                {lowCpForSpecial ? '-7 Popularité, +8% Destitution' : '-4 Popularité'}).
              </p>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
