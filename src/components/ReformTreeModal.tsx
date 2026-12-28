import React, { useState } from 'react';
import { COMBOS } from '../data/combos';
import { REFORMS, REFORM_MAP } from '../data/reforms';
import type { DoctrineBranch, ReformCategory, ReformNode } from '../data/types';
import { canAdoptReform, getReformCostCP } from '../engine/actions';
import { useGameStore } from '../store/gameStore';
import {
  Ban,
  CheckCircle2,
  Cpu,
  Flame,
  Gavel,
  HeartHandshake,
  Landmark,
  Lock,
  Shield,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';

const TABS: { id: ReformCategory; label: string; icon: React.ReactNode }[] = [
  { id: 'reforms', label: '4 Voies de Réformes', icon: <TrendingUp className="w-4 h-4" /> },
  { id: 'institutions', label: 'Institutions & Constitution', icon: <Landmark className="w-4 h-4" /> },
  { id: 'stabilizers', label: 'Stabilisateurs & Boucliers', icon: <Shield className="w-4 h-4" /> },
];

const BRANCH_META: Record<DoctrineBranch, { label: string; accent: string; icon: React.ReactNode }> = {
  social: {
    label: 'Social & Redistribution',
    accent: 'bg-[#E5F2F8] text-[#0C5A73]',
    icon: <HeartHandshake className="w-3.5 h-3.5 text-[#0C5A73]" />,
  },
  liberal: {
    label: 'Libéral & Compétitivité',
    accent: 'bg-[#FDEFD2] text-[#9A6300]',
    icon: <TrendingUp className="w-3.5 h-3.5 text-[#9A6300]" />,
  },
  tech: {
    label: 'Tech & Industrie',
    accent: 'bg-[#ECE9FB] text-[#5B4B9E]',
    icon: <Cpu className="w-3.5 h-3.5 text-[#5B4B9E]" />,
  },
  sovereign: {
    label: 'Énergie & Rupture UE',
    accent: 'bg-[#FFDADA] text-[#BA0035]',
    icon: <Flame className="w-3.5 h-3.5 text-[#BA0035]" />,
  },
  institution: {
    label: 'Institutions',
    accent: 'bg-[#DCE1FF] text-[#0037B0]',
    icon: <Landmark className="w-3.5 h-3.5 text-[#0037B0]" />,
  },
  stabilizer: {
    label: 'Stabilisateurs',
    accent: 'bg-[#D6F3E7] text-[#0E7A53]',
    icon: <Shield className="w-3.5 h-3.5 text-[#0E7A53]" />,
  },
};

interface EffectTag {
  label: string;
  polarity: 'pos' | 'neg' | 'neutral';
}

function formatEffectsSummary(effects: ReformNode['longTermEffects'], isImmediate: boolean): EffectTag[] {
  const tags: EffectTag[] = [];
  const push = (label: string, val: number, goodUp: boolean | null) => {
    const polarity: EffectTag['polarity'] =
      goodUp === null ? 'neutral' : goodUp ? (val > 0 ? 'pos' : 'neg') : val < 0 ? 'pos' : 'neg';
    tags.push({ label, polarity });
  };
  if (effects.gdpGrowthDelta)
    push(`PIB ${effects.gdpGrowthDelta > 0 ? '+' : ''}${effects.gdpGrowthDelta.toFixed(2)} pt`, effects.gdpGrowthDelta, true);
  if (effects.unemploymentDelta)
    push(`Chômage ${effects.unemploymentDelta > 0 ? '+' : ''}${effects.unemploymentDelta.toFixed(2)} pt`, effects.unemploymentDelta, false);
  if (effects.budgetBalanceBn)
    push(
      `Budget ${effects.budgetBalanceBn > 0 ? '+' : ''}${effects.budgetBalanceBn} Md€${isImmediate ? '' : '/an'}`,
      effects.budgetBalanceBn,
      true
    );
  if (effects.taxRateDelta)
    push(`Impôts ${effects.taxRateDelta > 0 ? '+' : ''}${effects.taxRateDelta.toFixed(1)} pt`, effects.taxRateDelta, null);
  if (effects.cpGain)
    push(`+${effects.cpGain} CP`, effects.cpGain, true);
  if (effects.popularityDelta)
    push(`Pop. ${effects.popularityDelta > 0 ? '+' : ''}${effects.popularityDelta}`, effects.popularityDelta, true);
  if (effects.destitutionDelta)
    push(`Censure ${effects.destitutionDelta > 0 ? '+' : ''}${effects.destitutionDelta}`, effects.destitutionDelta, false);
  if (effects.energyPriceDelta)
    push(`Énergie ${effects.energyPriceDelta > 0 ? '+' : ''}${effects.energyPriceDelta} pts`, effects.energyPriceDelta, false);
  if (effects.currencyDelta)
    push(`Monnaie ${effects.currencyDelta > 0 ? '+' : ''}${effects.currencyDelta}%`, effects.currencyDelta, true);
  if (effects.inflationDelta)
    push(`Inflation ${effects.inflationDelta > 0 ? '+' : ''}${effects.inflationDelta} pt`, effects.inflationDelta, false);
  if (effects.purchasingPowerDelta)
    push(`Pouv. d’achat ${effects.purchasingPowerDelta > 0 ? '+' : ''}${effects.purchasingPowerDelta}`, effects.purchasingPowerDelta, true);
  if (effects.cohesionDelta)
    push(`Cohésion ${effects.cohesionDelta > 0 ? '+' : ''}${effects.cohesionDelta}`, effects.cohesionDelta, true);
  if (effects.techDelta)
    push(`Souv./Tech ${effects.techDelta > 0 ? '+' : ''}${effects.techDelta}`, effects.techDelta, true);
  if (effects.tensionDelta)
    push(`Tension ${effects.tensionDelta > 0 ? '+' : ''}${effects.tensionDelta}`, effects.tensionDelta, false);
  if (effects.euPressureDelta)
    push(`Pression UE ${effects.euPressureDelta > 0 ? '+' : ''}${effects.euPressureDelta}`, effects.euPressureDelta, false);
  return tags;
}

export const ReformTreeModal: React.FC = () => {
  const open = useGameStore((s) => s.reformModalOpen);
  const game = useGameStore((s) => s.game);
  const setReformModalOpen = useGameStore((s) => s.setReformModalOpen);
  const doAdoptDirect = useGameStore((s) => s.doAdoptDirect);
  const openVoteModal = useGameStore((s) => s.openVoteModal);

  const [tab, setTab] = useState<ReformCategory>('reforms');
  const [selectedId, setSelectedId] = useState<string>(() => REFORMS.find((r) => r.category === 'reforms')?.id ?? '');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (!open || !game) return null;

  const list = REFORMS.filter((r) => r.category === tab);
  const selected = REFORM_MAP[selectedId] ?? list[0];
  const focusNode = (hoveredId ? REFORM_MAP[hoveredId] : null) ?? selected;
  const check = canAdoptReform(game, selected.id);
  const cost = getReformCostCP(game, selected.id);
  const activeEntry = game.activeReforms[selected.id];

  // Synergies & catastrophes liées à la réforme sélectionnée
  const relatedCombos = COMBOS.filter((c) => c.requiredReforms?.includes(selected.id));
  const immTags = formatEffectsSummary(selected.immediateEffects, true);
  const ltTags = formatEffectsSummary(selected.longTermEffects, false);

  const renderCard = (node: ReformNode) => {
    const adopted = game.activeReforms[node.id];
    const isPending = game.pendingLegislation?.reformId === node.id;
    const avail = canAdoptReform(game, node.id);
    const conflict = node.conflictsWith?.some((cid) => Boolean(game.activeReforms[cid]));
    const isSel = selected.id === node.id;
    const nodeCost = getReformCostCP(game, node.id);

    const isPrereq = focusNode.requires?.includes(node.id);
    const isUnlockedByFocus = node.requires?.includes(focusNode.id);
    const isConflictWithFocus = focusNode.conflictsWith?.includes(node.id);

    let relationBadge: { label: string; cls: string } | null = null;
    if (!isSel && isConflictWithFocus) {
      relationBadge = { label: 'CONFLIT', cls: 'bg-[#FFDADA] text-[#BA0035]' };
    } else if (!isSel && isPrereq) {
      relationBadge = { label: 'PRÉREQUIS', cls: 'bg-[#DCE1FF] text-[#0037B0]' };
    } else if (!isSel && isUnlockedByFocus) {
      relationBadge = { label: 'DÉBLOQUE', cls: 'bg-[#D6F3E7] text-[#0E7A53]' };
    }

    return (
      <button
        key={node.id}
        onClick={() => setSelectedId(node.id)}
        onMouseEnter={() => setHoveredId(node.id)}
        onMouseLeave={() => setHoveredId((c) => (c === node.id ? null : c))}
        className={`w-full text-left p-3 rounded-2xl transition cursor-pointer ${
          isSel
            ? 'bg-[#DCE1FF] text-[#001551] ring-2 ring-[#0037B0] shadow-sm'
            : relationBadge && isConflictWithFocus
              ? 'bg-[#FFDADA]/85 ring-2 ring-[#BA0035]'
              : relationBadge && isPrereq
                ? 'bg-[#DCE1FF]/70 ring-2 ring-[#0037B0]/60'
                : relationBadge && isUnlockedByFocus
                  ? 'bg-[#D6F3E7]/85 ring-2 ring-[#0E7A53]/70'
                  : adopted
                    ? 'bg-[#D6F3E7]/75 hover:bg-[#D6F3E7]'
                    : conflict
                      ? 'bg-[#F4F6FB] opacity-55'
                      : avail.ok
                        ? 'bg-[#ECF1FA] hover:bg-[#E3EAF6]'
                        : 'bg-[#F4F6FB] opacity-75 hover:opacity-100'
        }`}
      >
        <div className="flex items-start justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            {adopted ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0E7A53] shrink-0" />
            ) : conflict ? (
              <Ban className="w-3.5 h-3.5 text-[#BA0035] shrink-0" />
            ) : !avail.ok && avail.reason?.startsWith('Requiert :') ? (
              <Lock className="w-3 h-3 text-[#667085] shrink-0" />
            ) : (
              <span
                className={`text-[9px] font-data font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                  isSel ? 'bg-[#0037B0] text-white' : 'bg-white text-[#434655]'
                }`}
              >
                T{node.tier}
              </span>
            )}
            <span className={`text-xs font-bold truncate ${isSel ? 'text-[#001551]' : 'text-[#0B1C30]'}`}>
              {node.shortName}
            </span>
          </div>
          <span
            className={`text-[10px] font-data font-bold shrink-0 ${
              adopted
                ? 'text-[#0E7A53]'
                : isPending
                  ? 'text-[#9A6300]'
                  : game.politicalCapital >= nodeCost
                    ? 'text-[#9A6300]'
                    : 'text-[#667085]'
            }`}
          >
            {adopted ? `${Math.round(adopted.rampProgress * 100)}%` : isPending ? 'Vote' : `${nodeCost} CP`}
          </span>
        </div>

        <div className="mt-1.5 flex items-center justify-between text-[10px] font-data text-[#667085]">
          <span>{node.isMajor ? 'Vote' : 'Décret'} · {Math.round(node.delayDays / 30)}m</span>
          {relationBadge && (
            <span className={`text-[8px] px-1.5 py-0.5 rounded-full font-bold ${relationBadge.cls}`}>
              {relationBadge.label}
            </span>
          )}
        </div>

        {adopted && adopted.rampProgress < 1 && (
          <div className="mt-2 w-full h-1.5 rounded-full bg-white/80 overflow-hidden">
            <div className="h-full rounded-full bg-[#0E7A53]" style={{ width: `${adopted.rampProgress * 100}%` }} />
          </div>
        )}
      </button>
    );
  };

  const tagClass = (polarity: EffectTag['polarity']) =>
    polarity === 'pos'
      ? 'bg-[#D6F3E7] text-[#0E7A53] font-semibold'
      : polarity === 'neg'
        ? 'bg-[#FFDADA] text-[#BA0035] font-semibold'
        : 'bg-white text-[#434655] font-semibold';

  return (
    <div
      className="fixed inset-0 z-40 bg-[#0B1C30]/45 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => setReformModalOpen(false)}
    >
      <div
        className="w-full max-w-[1260px] h-[88vh] bg-white rounded-3xl sculpted-card flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tricolor-rule w-full shrink-0" />
        {/* En-tête */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#DCE4F2] bg-[#F4F6FB]">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-xl font-bold text-[#0B1C30]">Journal Officiel — Réformes</h2>
            <div className="flex flex-wrap items-center gap-1.5">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setTab(t.id);
                    const first = REFORMS.find((r) => r.category === t.id);
                    if (first) setSelectedId(first.id);
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    tab === t.id ? 'tab-pill-active' : 'tab-pill'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3.5 py-1.5 rounded-full bg-[#FDEFD2] text-[#9A6300] font-data text-xs font-bold">
              {Math.floor(game.politicalCapital)} CP DISPONIBLES
            </div>
            <button
              onClick={() => setReformModalOpen(false)}
              aria-label="Fermer les réformes"
              className="p-2 rounded-full bg-white text-[#434655] hover:bg-[#ECF1FA] hover:text-[#0B1C30] transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Corps : 4 colonnes doctrinales à gauche + fiche à droite */}
        <div className="flex-1 flex overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 bg-white">
            {tab === 'reforms' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                {(['social', 'liberal', 'tech', 'sovereign'] as DoctrineBranch[]).map((branch) => {
                  const meta = BRANCH_META[branch];
                  const nodes = list.filter((r) => r.branch === branch);
                  return (
                    <div key={branch} className="flex flex-col gap-2">
                      <div className={`px-3 py-2 rounded-2xl flex items-center gap-2 ${meta.accent}`}>
                        {meta.icon}
                        <span className="text-[11px] font-data font-bold uppercase tracking-wide">
                          {meta.label}
                        </span>
                      </div>
                      <div className="space-y-2">{nodes.map(renderCard)}</div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {list.map(renderCard)}
              </div>
            )}
          </div>

          {/* Panneau dossier de la réforme sélectionnée */}
          <div className="w-80 xl:w-88 shrink-0 border-l border-[#DCE4F2] bg-[#F4F6FB] p-5 flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="text-[10px] font-data font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#DCE1FF] text-[#0037B0]">
                  Palier {selected.tier} · {selected.isMajor ? 'Loi Majeure' : 'Décret'}
                </span>
                <span className="text-sm font-data font-bold text-[#9A6300]">{cost} CP</span>
              </div>

              <h3 className="font-display text-xl font-bold text-[#0B1C30] leading-snug">{selected.name}</h3>
              <p className="text-xs italic text-[#9A6300] mt-2.5 border-l-2 border-[#9A6300] pl-3">
                {selected.satiricalQuote}
              </p>
              <p className="text-xs text-[#434655] mt-3 leading-relaxed">{selected.description}</p>

              {selected.requires && selected.requires.length > 0 && (
                <div className="mt-3 text-xs">
                  <span className="text-[#667085] font-semibold">Prérequis : </span>
                  {selected.requires.map((rid) => {
                    const has = Boolean(game.activeReforms[rid]);
                    return (
                      <button
                        key={rid}
                        onClick={() => {
                          const target = REFORM_MAP[rid];
                          if (target) setTab(target.category);
                          setSelectedId(rid);
                        }}
                        className={`inline-block mr-1.5 mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-data font-semibold transition cursor-pointer ${
                          has
                            ? 'bg-[#D6F3E7] text-[#0E7A53]'
                            : 'bg-[#DCE1FF] text-[#0037B0] hover:bg-[#CDD4FF]'
                        }`}
                      >
                        {REFORM_MAP[rid]?.shortName ?? rid}
                      </button>
                    );
                  })}
                </div>
              )}

              {selected.conflictsWith && selected.conflictsWith.length > 0 && (
                <div className="mt-2.5 text-xs">
                  <span className="text-[#667085] font-semibold">Incompatible : </span>
                  {selected.conflictsWith.map((cid) => (
                    <span
                      key={cid}
                      className="inline-block mr-1.5 mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-data font-semibold bg-[#FFDADA] text-[#BA0035]"
                    >
                      {REFORM_MAP[cid]?.shortName ?? cid}
                    </span>
                  ))}
                </div>
              )}

              {/* Radar Synergies & Alertes Catastrophes */}
              {relatedCombos.length > 0 && (
                <div className="mt-3.5 space-y-1.5">
                  {relatedCombos.map((c) => {
                    const reqs = c.requiredReforms ?? [];
                    const owned = reqs.filter((id) => Boolean(game.activeReforms[id])).length;
                    const isSyn = c.kind === 'synergy';
                    return (
                      <div
                        key={c.id}
                        className={`px-3 py-2 rounded-xl text-[10px] font-data flex items-center justify-between gap-2 ${
                          isSyn
                            ? 'bg-[#D6F3E7] text-[#0E7A53]'
                            : 'bg-[#FFDADA] text-[#BA0035]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 truncate font-semibold">
                          {isSyn ? <Sparkles className="w-3 h-3 shrink-0" /> : <Flame className="w-3 h-3 shrink-0" />}
                          {isSyn ? '★' : '⚠'} {c.name}
                        </span>
                        <span className="shrink-0 font-bold">
                          {owned}/{reqs.length}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-4 space-y-2.5">
                <div className="bg-[#ECF1FA] rounded-2xl p-3.5">
                  <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#434655] mb-2">
                    Choc Immédiat (Jour 1)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {immTags.map((t) => (
                      <span key={t.label} className={`text-[10px] font-data px-2.5 py-0.5 rounded-full ${tagClass(t.polarity)}`}>
                        {t.label}
                      </span>
                    ))}
                    {immTags.length === 0 && (
                      <span className="text-[11px] text-[#667085]">Aucun choc immédiat</span>
                    )}
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-3.5">
                  <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#0037B0] mb-2">
                    Effet Structurel ({Math.round(selected.delayDays / 30)} mois)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {ltTags.map((t) => (
                      <span key={t.label} className={`text-[10px] font-data px-2.5 py-0.5 rounded-full ${tagClass(t.polarity)}`}>
                        {t.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-[#DCE4F2]">
              {activeEntry ? (
                <div className="w-full py-2.5 rounded-full bg-[#D6F3E7] text-[#0E7A53] text-center text-xs font-data font-bold">
                  ADOPTÉE · DÉPLOIEMENT {Math.round(activeEntry.rampProgress * 100)}%
                </div>
              ) : check.ok ? (
                <button
                  onClick={() => {
                    if (selected.isMajor) {
                      openVoteModal(selected.id);
                    } else {
                      doAdoptDirect(selected.id);
                    }
                  }}
                  className="btn-primary w-full py-3 text-xs uppercase tracking-[0.12em] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Gavel className="w-4 h-4" />
                  {selected.isMajor ? `Choisir la procédure (${cost} CP)` : `Signer le décret (${cost} CP)`}
                </button>
              ) : (
                <div className="w-full py-2.5 rounded-full bg-[#ECF1FA] text-[#667085] text-center text-xs font-data font-semibold">
                  {check.reason}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
