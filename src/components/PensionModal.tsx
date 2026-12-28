import React, { useEffect, useState } from 'react';
import type { PensionPolicy, StateStaffPolicy } from '../data/types';
import {
  computePensionImpact,
  computeStateStaffImpact,
  getDifficultyTuning,
  projectPensionTrajectory,
} from '../engine/simulation';
import { useGameStore } from '../store/gameStore';
import { Building2, Coins, Flame, Gavel, Scale, X } from 'lucide-react';

const AGES: PensionPolicy['legalAge'][] = [60, 62, 64, 65, 67];
const YEARS: PensionPolicy['contributionYears'][] = [40, 42, 43, 45];
const INDEXATIONS: { id: PensionPolicy['indexation']; label: string; sub: string }[] = [
  { id: 'full', label: 'Indexation totale', sub: 'Suit l’inflation' },
  { id: 'freeze_high', label: 'Gel > 2 500 €', sub: '+9 Md€/an' },
  { id: 'under_index', label: 'Sous-index. -1 pt', sub: '+17 Md€/an' },
];
const CAPS: { id: PensionPolicy['pensionCap']; label: string }[] = [
  { id: 'none', label: 'Aucun plafond' },
  { id: 'cap_4500', label: 'Plafond 4 500 € (+7 Md€)' },
  { id: 'cap_3500', label: 'Plafond 3 500 € (+14 Md€)' },
];
const FINANCINGS: { id: PensionPolicy['financingSource']; label: string; sub: string }[] = [
  { id: 'none', label: 'Standard', sub: 'Cotisations seules' },
  { id: 'capital_tax', label: 'Taxe Capital / Div.', sub: '+15 Md€ · -Entreprises' },
  { id: 'social_vat', label: 'TVA Sociale +1,5 pt', sub: '+19 Md€ · -Pouv. achat' },
];
const PENIBILITIES: { id: PensionPolicy['penibility']; label: string }[] = [
  { id: 'strict', label: 'Stricte (+6 Md€)' },
  { id: 'standard', label: 'Standard' },
  { id: 'generous', label: 'Généreuse (-9 Md€)' },
];
const CONTRIBS: PensionPolicy['contributionRateDelta'][] = [-1, 0, 1, 2];
const CAP_SHARES: PensionPolicy['capitalizationSharePct'][] = [0, 15, 30];

const ADMIN_DELTAS: StateStaffPolicy['adminStaffDeltaPct'][] = [-20, -10, 0, 10];
const FIELD_DELTAS: StateStaffPolicy['fieldStaffDeltaPct'][] = [-10, 0, 10, 20];

export const PensionModal: React.FC = () => {
  const open = useGameStore((s) => s.pensionModalOpen);
  const game = useGameStore((s) => s.game);
  const setPensionModalOpen = useGameStore((s) => s.setPensionModalOpen);
  const doPensionReform = useGameStore((s) => s.doPensionReform);
  const doStateStaffReform = useGameStore((s) => s.doStateStaffReform);

  const [tab, setTab] = useState<'pensions' | 'state'>('pensions');
  const [pDraft, setPDraft] = useState<PensionPolicy | null>(null);
  const [sDraft, setSDraft] = useState<StateStaffPolicy | null>(null);

  useEffect(() => {
    const currentGame = useGameStore.getState().game;
    if (open && currentGame) {
      setPDraft({ ...currentGame.macro.pensionsPolicy });
      setSDraft({ ...currentGame.macro.stateStaffPolicy });
    }
  }, [open]);

  if (!open || !game || !pDraft || !sDraft) return null;

  const tuning = getDifficultyTuning(game.scenarioId, game.activeMutators);
  const abolished493 = game.constitutionalRules.includes('abolish_493');
  const basePensionsBn = game.initialMacro.budget.pensions;

  // === Calculs Retraites + Projection 10 ans ===
  const curP = game.macro.pensionsPolicy;
  const pUnchanged = JSON.stringify(curP) === JSON.stringify(pDraft);
  const pCostNormal = Math.round(15 * tuning.cpCostMult);
  const pCost493 = Math.round(10 * tuning.cpCostMult);
  const curPCalc = computePensionImpact(curP, game.macro.pensionDemographicDriftBn, game.day, basePensionsBn);
  const newPCalc = computePensionImpact(pDraft, game.macro.pensionDemographicDriftBn, game.day, basePensionsBn);
  const pDeltaNow = Math.round((newPCalc.netBudgetDeltaBn - curPCalc.netBudgetDeltaBn) * 10) / 10;

  const projection = projectPensionTrajectory(
    pDraft,
    game.day,
    game.macro.pensionDemographicDriftBn,
    game.scenarioId,
    game.activeMutators,
    curP,
    game.startYear,
    basePensionsBn
  );

  // Dimensions SVG courbe 10 ans (trace effectiveNetBn pour refléter les recettes nouvelles)
  const allVals = projection.points.flatMap((pt) => [pt.statusQuoBn, pt.effectiveNetBn]);
  const minV = Math.floor((Math.min(...allVals) - 15) / 10) * 10;
  const maxV = Math.ceil((Math.max(...allVals) + 15) / 10) * 10;
  const mapX = (i: number) => 36 + (i / 10) * 290;
  const mapY = (v: number) => 112 - ((v - minV) / Math.max(10, maxV - minV)) * 94;

  const statusQuoLine = projection.points.map((pt, i) => `${mapX(i).toFixed(1)},${mapY(pt.statusQuoBn).toFixed(1)}`).join(' ');
  const proposedLine = projection.points.map((pt, i) => `${mapX(i).toFixed(1)},${mapY(pt.effectiveNetBn).toFixed(1)}`).join(' ');

  // === Calculs État & Fonction Publique ===
  const curS = game.macro.stateStaffPolicy;
  const sUnchanged = JSON.stringify(curS) === JSON.stringify(sDraft);
  const sCostNormal = Math.round(14 * tuning.cpCostMult);
  const sCost493 = Math.round(9 * tuning.cpCostMult);
  const curSCalc = computeStateStaffImpact(curS, game.initialMacro.budget);
  const newSCalc = computeStateStaffImpact(sDraft, game.initialMacro.budget);
  const sDeltaNow = Math.round((newSCalc.netBudgetDeltaBn - curSCalc.netBudgetDeltaBn) * 10) / 10;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1C30]/45 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => setPensionModalOpen(false)}
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] bg-white rounded-3xl sculpted-card flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tricolor-rule w-full shrink-0" />
        {/* En-tête onglets */}
        <div className="px-5 py-3.5 bg-[#F4F6FB] border-b border-[#DCE4F2] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setTab('pensions')}
              className={`px-4 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                tab === 'pensions' ? 'tab-pill-active' : 'tab-pill'
              }`}
            >
              <Coins className="w-3.5 h-3.5" /> Retraites ({Math.round(curPCalc.totalPensionsBn)} Md€)
            </button>
            <button
              onClick={() => setTab('state')}
              className={`px-4 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                tab === 'state' ? 'tab-pill-active' : 'tab-pill'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" /> État & Fonctionnaires ({Math.round(curSCalc.adminBn)} Md€ Admin)
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-data text-xs font-bold text-[#9A6300] bg-[#FDEFD2] rounded-full px-3.5 py-1.5">
              {Math.floor(game.politicalCapital)} CP
            </span>
            <button
              onClick={() => setPensionModalOpen(false)}
              aria-label="Fermer État et Retraites"
              className="p-2 rounded-full bg-white text-[#434655] hover:bg-[#ECF1FA] hover:text-[#0B1C30] transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Contenu */}
        {tab === 'pensions' ? (
          <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 bg-white">
            {/* Colonne gauche : les 9 leviers */}
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#434655] mb-1.5">
                    1. Âge légal (±13,5 Md€/an)
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {AGES.map((a) => (
                      <button
                        key={a}
                        onClick={() => setPDraft({ ...pDraft, legalAge: a })}
                        className={`py-2 rounded-xl font-data text-xs font-bold transition cursor-pointer ${
                          pDraft.legalAge === a
                            ? 'bg-[#0037B0] text-white shadow-sm'
                            : 'bg-[#ECF1FA] text-[#0B1C30] hover:bg-[#E3EAF6]'
                        }`}
                      >
                        {a}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#434655] mb-1.5">
                    2. Durée cotisation (±7,5 Md€/annuité)
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {YEARS.map((y) => (
                      <button
                        key={y}
                        onClick={() => setPDraft({ ...pDraft, contributionYears: y })}
                        className={`py-2 rounded-xl font-data text-xs font-bold transition cursor-pointer ${
                          pDraft.contributionYears === y
                            ? 'bg-[#0037B0] text-white shadow-sm'
                            : 'bg-[#ECF1FA] text-[#0B1C30] hover:bg-[#E3EAF6]'
                        }`}
                      >
                        {y}a
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#434655] mb-1.5">
                  3. Indexation des pensions
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {INDEXATIONS.map((idx) => (
                    <button
                      key={idx.id}
                      onClick={() => setPDraft({ ...pDraft, indexation: idx.id })}
                      className={`p-2.5 text-left rounded-2xl transition cursor-pointer ${
                        pDraft.indexation === idx.id
                          ? 'bg-[#DCE1FF] text-[#001551] ring-2 ring-[#0037B0]'
                          : 'bg-[#ECF1FA] text-[#434655] hover:bg-[#E3EAF6]'
                      }`}
                    >
                      <div className={`text-xs font-bold ${pDraft.indexation === idx.id ? 'text-[#001551]' : 'text-[#0B1C30]'}`}>
                        {idx.label}
                      </div>
                      <div className={`text-[10px] ${pDraft.indexation === idx.id ? 'text-[#0037B0]' : 'text-[#667085]'}`}>
                        {idx.sub}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#434655] mb-1.5">
                    4. Plafonnement hautes pensions
                  </div>
                  <div className="space-y-1.5">
                    {CAPS.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => setPDraft({ ...pDraft, pensionCap: c.id })}
                        className={`w-full px-3 py-2 text-left rounded-xl text-xs transition cursor-pointer ${
                          pDraft.pensionCap === c.id
                            ? 'bg-[#DCE1FF] text-[#001551] ring-2 ring-[#0037B0] font-semibold'
                            : 'bg-[#ECF1FA] text-[#434655] hover:bg-[#E3EAF6]'
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#434655] mb-1.5">
                    5. Financement complémentaire
                  </div>
                  <div className="space-y-1.5">
                    {FINANCINGS.map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setPDraft({ ...pDraft, financingSource: f.id })}
                        className={`w-full px-3 py-2 text-left rounded-xl text-xs transition cursor-pointer flex justify-between items-center gap-2 ${
                          pDraft.financingSource === f.id
                            ? 'bg-[#DCE1FF] text-[#001551] ring-2 ring-[#0037B0] font-semibold'
                            : 'bg-[#ECF1FA] text-[#434655] hover:bg-[#E3EAF6]'
                        }`}
                      >
                        <span>{f.label}</span>
                        <span className={`text-[10px] shrink-0 ${pDraft.financingSource === f.id ? 'text-[#0037B0]' : 'text-[#667085]'}`}>
                          {f.sub}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#434655] mb-1.5">
                    6. Cotisations (+13 Md€/pt)
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {CONTRIBS.map((c) => (
                      <button
                        key={c}
                        onClick={() => setPDraft({ ...pDraft, contributionRateDelta: c })}
                        className={`py-2 rounded-xl font-data text-[11px] font-bold transition cursor-pointer ${
                          pDraft.contributionRateDelta === c
                            ? 'bg-[#0037B0] text-white shadow-sm'
                            : 'bg-[#ECF1FA] text-[#0B1C30] hover:bg-[#E3EAF6]'
                        }`}
                      >
                        {c > 0 ? `+${c}` : c}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#434655] mb-1.5">
                    7. Capitalisation
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {CAP_SHARES.map((pct) => (
                      <button
                        key={pct}
                        onClick={() => setPDraft({ ...pDraft, capitalizationSharePct: pct })}
                        className={`py-2 rounded-xl font-data text-[11px] font-bold transition cursor-pointer ${
                          pDraft.capitalizationSharePct === pct
                            ? 'bg-[#0037B0] text-white shadow-sm'
                            : 'bg-[#ECF1FA] text-[#0B1C30] hover:bg-[#E3EAF6]'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#434655] mb-1.5">
                  8. Pénibilité
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {PENIBILITIES.map((pen) => (
                    <button
                      key={pen.id}
                      onClick={() => setPDraft({ ...pDraft, penibility: pen.id })}
                      className={`py-2 px-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        pDraft.penibility === pen.id
                          ? 'bg-[#0037B0] text-white shadow-sm'
                          : 'bg-[#ECF1FA] text-[#0B1C30] hover:bg-[#E3EAF6]'
                      }`}
                    >
                      {pen.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 p-3.5 bg-[#ECF1FA] rounded-2xl">
                <div>
                  <div className="text-xs font-bold text-[#0B1C30]">
                    9. Régimes spéciaux → Régime universel (+7 Md€/an)
                  </div>
                  <div className="text-[10px] text-[#667085] mt-0.5">
                    Grèves ciblées immédiates transports & énergie (IDF, Normandie, PACA)
                  </div>
                </div>
                <button
                  onClick={() => setPDraft({ ...pDraft, specialRegimesAbolished: !pDraft.specialRegimesAbolished })}
                  className={`px-3.5 py-1.5 rounded-full font-data text-[11px] font-bold transition cursor-pointer shrink-0 ${
                    pDraft.specialRegimesAbolished
                      ? 'bg-[#0037B0] text-white shadow-sm'
                      : 'bg-white text-[#434655] hover:bg-[#E3EAF6]'
                  }`}
                >
                  {pDraft.specialRegimesAbolished ? 'SUPPRIMÉS' : 'MAINTENUS'}
                </button>
              </div>
            </div>

            {/* Colonne droite : Projection 10 ans SVG + Réaction Blocs + Vote */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-4">
              <div className="bg-[#F4F6FB] rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-data font-bold uppercase tracking-wider text-[#434655]">
                    Projection 10 ans (Coût net Retraites Md€)
                  </span>
                  <span className="text-[10px] font-data text-[#667085]">
                    Dérive +{tuning.demoDriftPerYearBn} Md€/an
                  </span>
                </div>

                <svg viewBox="0 0 340 132" className="w-full h-auto">
                  <line x1="36" y1="18" x2="326" y2="18" stroke="#D1DCEE" strokeWidth="1" />
                  <line x1="36" y1="65" x2="326" y2="65" stroke="#D1DCEE" strokeWidth="1" />
                  <line x1="36" y1="112" x2="326" y2="112" stroke="#C4C5D7" strokeWidth="1.2" />
                  <text x="4" y="21" fill="#434655" fontSize="8.5" fontFamily="Red Hat Mono, monospace">{maxV}</text>
                  <text x="4" y="68" fill="#434655" fontSize="8.5" fontFamily="Red Hat Mono, monospace">{Math.round((minV + maxV) / 2)}</text>
                  <text x="4" y="115" fill="#434655" fontSize="8.5" fontFamily="Red Hat Mono, monospace">{minV}</text>
                  <text x="36" y="126" fill="#434655" fontSize="8.5" fontFamily="Red Hat Mono, monospace">{projection.points[0].year}</text>
                  <text x="172" y="126" fill="#434655" fontSize="8.5" fontFamily="Red Hat Mono, monospace">{projection.points[5].year}</text>
                  <text x="298" y="126" fill="#434655" fontSize="8.5" fontFamily="Red Hat Mono, monospace">{projection.points[10].year}</text>

                  {/* Courbe Statu Quo (mur démographique) */}
                  <polyline
                    points={statusQuoLine}
                    fill="none"
                    stroke="#BA0035"
                    strokeWidth="1.8"
                    strokeDasharray="4 3"
                  />
                  {/* Courbe Votre Projet (net des recettes complémentaires) */}
                  <polyline points={proposedLine} fill="none" stroke="#0E7A53" strokeWidth="2.5" />
                </svg>

                <div className="flex items-center justify-between text-[10px] font-data mt-1.5 text-[#434655]">
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-[#BA0035] inline-block rounded-full" /> Statu quo ({Math.round(projection.points[10].statusQuoBn)} Md€)
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-[#0E7A53] inline-block rounded-full" /> Coût net ({Math.round(projection.points[10].effectiveNetBn)} Md€)
                  </span>
                </div>

                <div className="mt-3 pt-3 border-t border-[#DCE4F2] grid grid-cols-2 gap-2 text-center">
                  <div className="bg-white rounded-xl p-2.5">
                    <div className="text-[9px] font-data uppercase text-[#667085]">Impact immédiat / an</div>
                    <div className={`font-data text-sm font-bold ${pDeltaNow >= 0 ? 'text-[#0E7A53]' : 'text-[#BA0035]'}`}>
                      {pDeltaNow >= 0 ? `+${pDeltaNow}` : pDeltaNow} Md€
                    </div>
                  </div>
                  <div className="bg-white rounded-xl p-2.5">
                    <div className="text-[9px] font-data uppercase text-[#667085]">Cumul sur 10 ans</div>
                    <div
                      className={`font-data text-sm font-bold ${
                        projection.cumulative10YrDeltaBn >= 0 ? 'text-[#0E7A53]' : 'text-[#BA0035]'
                      }`}
                    >
                      {projection.cumulative10YrDeltaBn >= 0
                        ? `+${Math.round(projection.cumulative10YrDeltaBn)}`
                        : Math.round(projection.cumulative10YrDeltaBn)}{' '}
                      Md€
                    </div>
                  </div>
                </div>
              </div>

              {/* Impact sur les Blocs d'électeurs */}
              <div className="bg-[#ECF1FA] rounded-2xl p-3.5">
                <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#434655] mb-2">
                  Réaction structurelle des électorats
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs font-data">
                  {[
                    { label: 'Retraités', val: newPCalc.blocDeltas.retirees },
                    { label: 'Actifs', val: newPCalc.blocDeltas.workers },
                    { label: 'Entreprises', val: newPCalc.blocDeltas.business },
                    { label: 'Fonctionnaires', val: newPCalc.blocDeltas.public_sector },
                  ].map((b) => (
                    <div key={b.label} className="flex justify-between bg-white rounded-xl px-2.5 py-1.5">
                      <span className="text-[#434655]">{b.label}</span>
                      <span className={`font-bold ${b.val > 0 ? 'text-[#0E7A53]' : b.val < 0 ? 'text-[#BA0035]' : 'text-[#667085]'}`}>
                        {b.val > 0 ? `+${Math.round(b.val)}` : Math.round(b.val)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Boutons de vote */}
              <div className="space-y-2">
                <button
                  disabled={pUnchanged || game.politicalCapital < pCostNormal}
                  onClick={() => doPensionReform(pDraft, false)}
                  className={`w-full py-2.5 rounded-full text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition ${
                    pUnchanged || game.politicalCapital < pCostNormal
                      ? 'bg-[#ECF1FA] text-[#667085] cursor-not-allowed'
                      : 'btn-primary cursor-pointer'
                  }`}
                >
                  <Scale className="w-4 h-4" />
                  {pUnchanged ? 'Ajustez un paramètre' : `Voter par compromis (${pCostNormal} CP)`}
                </button>
                <button
                  disabled={pUnchanged || abolished493 || game.politicalCapital < pCost493}
                  onClick={() => doPensionReform(pDraft, true)}
                  className={`w-full py-2.5 rounded-full text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition ${
                    pUnchanged || abolished493 || game.politicalCapital < pCost493
                      ? 'bg-[#ECF1FA] text-[#667085] cursor-not-allowed'
                      : 'bg-[#BA0035] hover:bg-[#9A002B] text-white shadow-sm cursor-pointer'
                  }`}
                >
                  {abolished493 ? <Gavel className="w-4 h-4" /> : <Flame className="w-4 h-4" />}
                  {abolished493 ? '49.3 Aboli' : `Passer au 49.3 (${pCost493} CP · Censure)`}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ONGLET 2 : ÉTAT & FONCTIONNAIRES */
          <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 bg-white">
            <div className="lg:col-span-7 space-y-4">
              <div className="text-xs text-[#434655] leading-relaxed bg-[#F4F6FB] rounded-2xl p-3.5">
                Arbitrez entre <strong className="text-[#0B1C30]">bureaucratie administrative</strong> ({Math.round(game.initialMacro.budget.administration)} Md€), <strong className="text-[#0B1C30]">métiers de terrain</strong>{' '}
                (Hôpital, École, Police/Justice) et <strong className="text-[#0B1C30]">rémunération des 5,7 M d’agents publics</strong>.
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-data font-bold uppercase text-[#434655] mb-1.5">
                  <span>1. Effectifs Administration Centrale & Bureaucratie</span>
                  <span className="text-[#667085]">-10% ≈ +11 Md€/an</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {ADMIN_DELTAS.map((v) => (
                    <button
                      key={v}
                      onClick={() => setSDraft({ ...sDraft, adminStaffDeltaPct: v })}
                      className={`py-2.5 rounded-xl font-data text-xs font-bold transition cursor-pointer ${
                        sDraft.adminStaffDeltaPct === v
                          ? 'bg-[#0037B0] text-white shadow-sm'
                          : 'bg-[#ECF1FA] text-[#0B1C30] hover:bg-[#E3EAF6]'
                      }`}
                    >
                      {v > 0 ? `+${v}%` : `${v}%`}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-data font-bold uppercase text-[#434655] mb-1.5">
                  <span>2. Effectifs Terrain (Hôpital · École · Police · Justice)</span>
                  <span className="text-[#667085]">+10% = -16 Md€ mais +Cohésion</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {FIELD_DELTAS.map((v) => (
                    <button
                      key={v}
                      onClick={() => setSDraft({ ...sDraft, fieldStaffDeltaPct: v })}
                      className={`py-2.5 rounded-xl font-data text-xs font-bold transition cursor-pointer ${
                        sDraft.fieldStaffDeltaPct === v
                          ? 'bg-[#0037B0] text-white shadow-sm'
                          : 'bg-[#ECF1FA] text-[#0B1C30] hover:bg-[#E3EAF6]'
                      }`}
                    >
                      {v > 0 ? `+${v}%` : `${v}%`}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-data font-bold uppercase text-[#434655] mb-1.5">
                  3. Point d’indice des Fonctionnaires
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'freeze' as const, label: 'Gelé', sub: '+11 Md€ · -14 Fonct.' },
                    { id: 'inflation' as const, label: 'Indexé inflation', sub: 'Équilibre standard' },
                    { id: 'boost_5' as const, label: 'Revalorisé +5 %', sub: '-14 Md€ · +15 Fonct.' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      onClick={() => setSDraft({ ...sDraft, indexPointPolicy: item.id })}
                      className={`p-3 text-left rounded-2xl transition cursor-pointer ${
                        sDraft.indexPointPolicy === item.id
                          ? 'bg-[#DCE1FF] text-[#001551] ring-2 ring-[#0037B0]'
                          : 'bg-[#ECF1FA] text-[#434655] hover:bg-[#E3EAF6]'
                      }`}
                    >
                      <div className={`text-xs font-bold ${sDraft.indexPointPolicy === item.id ? 'text-[#001551]' : 'text-[#0B1C30]'}`}>
                        {item.label}
                      </div>
                      <div className={`text-[10px] mt-0.5 ${sDraft.indexPointPolicy === item.id ? 'text-[#0037B0]' : 'text-[#667085]'}`}>
                        {item.sub}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-data font-bold uppercase text-[#434655] mb-1.5">
                  4. Opérateurs d’État, Agences & Doublons
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'none' as const, label: 'Statu quo', sub: '0 €' },
                    { id: 'rationalize' as const, label: 'Rationalisation', sub: '+13 Md€/an' },
                    { id: 'radical' as const, label: 'Coupe radicale', sub: '+25 Md€ · +Tension locale' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      onClick={() => setSDraft({ ...sDraft, agenciesCut: item.id })}
                      className={`p-3 text-left rounded-2xl transition cursor-pointer ${
                        sDraft.agenciesCut === item.id
                          ? 'bg-[#DCE1FF] text-[#001551] ring-2 ring-[#0037B0]'
                          : 'bg-[#ECF1FA] text-[#434655] hover:bg-[#E3EAF6]'
                      }`}
                    >
                      <div className={`text-xs font-bold ${sDraft.agenciesCut === item.id ? 'text-[#001551]' : 'text-[#0B1C30]'}`}>
                        {item.label}
                      </div>
                      <div className={`text-[10px] mt-0.5 ${sDraft.agenciesCut === item.id ? 'text-[#0037B0]' : 'text-[#667085]'}`}>
                        {item.sub}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between gap-4">
              <div className="bg-[#F4F6FB] rounded-2xl p-4 space-y-3">
                <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#434655]">
                  Impact budgétaire & services publics
                </div>
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="bg-white rounded-xl p-2.5">
                    <div className="text-[9px] font-data uppercase text-[#667085]">Budget Admin</div>
                    <div className="font-data text-base font-bold text-[#0B1C30]">{Math.round(newSCalc.adminBn)} Md€</div>
                  </div>
                  <div className="bg-white rounded-xl p-2.5">
                    <div className="text-[9px] font-data uppercase text-[#667085]">Solde net / an</div>
                    <div className={`font-data text-base font-bold ${sDeltaNow >= 0 ? 'text-[#0E7A53]' : 'text-[#BA0035]'}`}>
                      {sDeltaNow >= 0 ? `+${sDeltaNow}` : sDeltaNow} Md€
                    </div>
                  </div>
                </div>
                <div className="text-xs flex justify-between pt-2.5 border-t border-[#DCE4F2]">
                  <span className="text-[#434655]">Effet Cohésion & Services</span>
                  <span className={`font-data font-bold ${newSCalc.cohesionMod >= 0 ? 'text-[#0E7A53]' : 'text-[#BA0035]'}`}>
                    {newSCalc.cohesionMod >= 0 ? `+${newSCalc.cohesionMod.toFixed(1)}` : newSCalc.cohesionMod.toFixed(1)}
                  </span>
                </div>
              </div>

              <div className="bg-[#ECF1FA] rounded-2xl p-3.5">
                <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#434655] mb-2">
                  Réaction des électorats
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs font-data">
                  {[
                    { label: 'Fonctionnaires', val: newSCalc.blocDeltas.public_sector },
                    { label: 'Territoires', val: newSCalc.blocDeltas.rural_drom },
                    { label: 'Entreprises', val: newSCalc.blocDeltas.business },
                    { label: 'Actifs', val: newSCalc.blocDeltas.workers },
                  ].map((b) => (
                    <div key={b.label} className="flex justify-between bg-white rounded-xl px-2.5 py-1.5">
                      <span className="text-[#434655]">{b.label}</span>
                      <span className={`font-bold ${b.val > 0 ? 'text-[#0E7A53]' : b.val < 0 ? 'text-[#BA0035]' : 'text-[#667085]'}`}>
                        {b.val > 0 ? `+${Math.round(b.val)}` : Math.round(b.val)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <button
                  disabled={sUnchanged || game.politicalCapital < sCostNormal}
                  onClick={() => doStateStaffReform(sDraft, false)}
                  className={`w-full py-2.5 rounded-full text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition ${
                    sUnchanged || game.politicalCapital < sCostNormal
                      ? 'bg-[#ECF1FA] text-[#667085] cursor-not-allowed'
                      : 'btn-primary cursor-pointer'
                  }`}
                >
                  <Scale className="w-4 h-4" />
                  {sUnchanged ? 'Ajustez un paramètre' : `Appliquer par loi (${sCostNormal} CP)`}
                </button>
                <button
                  disabled={sUnchanged || abolished493 || game.politicalCapital < sCost493}
                  onClick={() => doStateStaffReform(sDraft, true)}
                  className={`w-full py-2.5 rounded-full text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition ${
                    sUnchanged || abolished493 || game.politicalCapital < sCost493
                      ? 'bg-[#ECF1FA] text-[#667085] cursor-not-allowed'
                      : 'bg-[#BA0035] hover:bg-[#9A002B] text-white shadow-sm cursor-pointer'
                  }`}
                >
                  {abolished493 ? <Gavel className="w-4 h-4" /> : <Flame className="w-4 h-4" />}
                  {abolished493 ? '49.3 Aboli' : `Imposer au 49.3 (${sCost493} CP)`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
