import React, { useMemo, useState } from 'react';
import { SCENARIOS } from '../data/events';
import { REFORMS, REFORM_MAP } from '../data/reforms';
import type { PensionPolicy, ScenarioId, StateStaffPolicy } from '../data/types';
import {
  type ProgramBenchmarkResult,
  runAllReferenceBenchmarks,
  simulateProgram10Years,
} from '../engine/benchmarks';
import { useGameStore } from '../store/gameStore';
import { BarChart3, Check, FlaskConical, Play, X } from 'lucide-react';

const CUSTOM_POOL = REFORMS;

type LabChartMetric = 'debtToGdpPct' | 'unemploymentPct' | 'gdpGrowthPct' | 'cohesionServices';

const LAB_METRICS: { id: LabChartMetric; label: string; unit: string }[] = [
  { id: 'debtToGdpPct', label: 'Dette', unit: '%' },
  { id: 'unemploymentPct', label: 'Chômage', unit: '%' },
  { id: 'gdpGrowthPct', label: 'PIB', unit: '%' },
  { id: 'cohesionServices', label: 'Cohésion', unit: '' },
];

const LIGHT_STROKE_MAP: Record<string, string> = {
  prog_social_eco: '#006B8F',
  prog_liberal_offre: '#9A6300',
  prog_souverain_franc: '#BA0035',
  prog_social_demo: '#0E7A53',
  prog_tech_indus: '#5B4B9E',
  custom_user: '#0B1C30',
};

function getLightProgramColor(r: ProgramBenchmarkResult): string {
  if (r.programId === 'custom_user') return '#0B1C30';
  return LIGHT_STROKE_MAP[r.programId] ?? r.color;
}

function collectPrereqs(id: string, out: Set<string>): void {
  const node = REFORM_MAP[id];
  if (!node?.requires) return;
  for (const req of node.requires) {
    if (!out.has(req)) {
      out.add(req);
      collectPrereqs(req, out);
    }
  }
}

function collectDependents(id: string, pool: string[]): Set<string> {
  const toRemove = new Set<string>([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const rid of pool) {
      if (toRemove.has(rid)) continue;
      const reqs = REFORM_MAP[rid]?.requires ?? [];
      if (reqs.some((r) => toRemove.has(r))) {
        toRemove.add(rid);
        changed = true;
      }
    }
  }
  return toRemove;
}

export const ProgramLabModal: React.FC = () => {
  const open = useGameStore((s) => s.programLabOpen);
  const setProgramLabOpen = useGameStore((s) => s.setProgramLabOpen);
  const startNewGame = useGameStore((s) => s.startNewGame);

  const [scenarioId, setScenarioId] = useState<ScenarioId>('standard_2026');
  const [tab, setTab] = useState<'compare' | 'custom'>('compare');
  const [customName, setCustomName] = useState('Mon Programme Test');
  const [customReforms, setCustomReforms] = useState<string[]>([
    'stab_fraude_fiscale',
    'stab_dialogue_social',
    'tech_nucleaire',
    'tech_ia_data',
    'soc_hopital_ecole',
  ]);
  const [legalAge, setLegalAge] = useState<PensionPolicy['legalAge']>(64);
  const [adminDelta, setAdminDelta] = useState<StateStaffPolicy['adminStaffDeltaPct']>(-10);
  const [fieldDelta, setFieldDelta] = useState<StateStaffPolicy['fieldStaffDeltaPct']>(10);
  const [customResult, setCustomResult] = useState<ProgramBenchmarkResult | null>(null);
  const [chartMetric, setChartMetric] = useState<LabChartMetric>('debtToGdpPct');
  const [selectionHint, setSelectionHint] = useState<string | null>(null);

  const refResults = useMemo(() => {
    if (!open) return [];
    return runAllReferenceBenchmarks(scenarioId, 20261227, []);
  }, [open, scenarioId]);

  if (!open) return null;

  const toggleReform = (id: string) => {
    setSelectionHint(null);
    setCustomReforms((prev) => {
      if (prev.includes(id)) {
        const drop = collectDependents(id, prev);
        if (drop.size > 1) {
          setSelectionHint(`Retrait en cascade : ${drop.size - 1} mesure(s) dépendante(s) retirée(s).`);
        }
        return prev.filter((x) => !drop.has(x));
      }
      const node = REFORM_MAP[id];
      if (!node) return prev;
      // Bloquer si conflit direct avec une mesure déjà sélectionnée
      const conflictId = node.conflictsWith?.find((cid) => prev.includes(cid));
      if (conflictId) {
        setSelectionHint(`Incompatible avec « ${REFORM_MAP[conflictId]?.shortName ?? conflictId} ».`);
        return prev;
      }
      // Calculer les prérequis manquants (récursivement)
      const needed = new Set<string>([id]);
      collectPrereqs(id, needed);
      // Vérifier qu'aucun prérequis n'est en conflit avec la sélection ou entre eux
      for (const nid of needed) {
        const nDef = REFORM_MAP[nid];
        const conf = nDef?.conflictsWith?.find((cid) => prev.includes(cid) || needed.has(cid));
        if (conf) {
          setSelectionHint(
            `Prérequis « ${nDef.shortName} » incompatible avec « ${REFORM_MAP[conf]?.shortName ?? conf} ».`
          );
          return prev;
        }
      }
      const merged = Array.from(new Set([...prev, ...needed]));
      if (merged.length > 10) {
        setSelectionHint(
          `Limite de 10 mesures dépassée (${merged.length}/10 avec prérequis) — retirez une mesure d’abord.`
        );
        return prev;
      }
      if (needed.size > 1) {
        setSelectionHint(`+${needed.size - 1} prérequis ajouté(s) automatiquement.`);
      }
      return merged;
    });
  };

  const runCustom = () => {
    const res = simulateProgram10Years(
      {
        id: 'custom_user',
        name: customName.trim() || 'Programme Personnalisé',
        shortName: customName.trim() || 'Custom',
        tagline: 'Simulation personnalisée sur 10 ans',
        color: '#ebe6da',
        reforms: customReforms,
        pensionPolicy: { legalAge },
        stateStaffPolicy: { adminStaffDeltaPct: adminDelta, fieldStaffDeltaPct: fieldDelta },
      },
      scenarioId,
      20261227,
      []
    );
    setCustomResult(res);
  };

  const mergedTable = customResult
    ? [customResult, ...refResults].sort((a, b) => b.ending.scoreTotal - a.ending.scoreTotal)
    : refResults;

  const activeMetricMeta = LAB_METRICS.find((x) => x.id === chartMetric) ?? LAB_METRICS[0];
  const allSeriesPts = mergedTable.flatMap((r) => r.history.map((p) => p[chartMetric]));
  const chartMinRaw = allSeriesPts.length ? Math.min(...allSeriesPts) : 0;
  const chartMaxRaw = allSeriesPts.length ? Math.max(...allSeriesPts) : 100;
  const chartPad = Math.max(1, (chartMaxRaw - chartMinRaw) * 0.14);
  const cMin = chartMinRaw - chartPad;
  const cMax = chartMaxRaw + chartPad;
  const cMapX = (yr: number) => 42 + (Math.min(10, Math.max(0, yr)) / 10) * 536;
  const cMapY = (val: number) => 144 - ((val - cMin) / Math.max(0.1, cMax - cMin)) * 124;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1C30]/45 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
      onClick={() => setProgramLabOpen(false)}
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] my-auto bg-white rounded-3xl sculpted-card flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tricolor-rule w-full shrink-0" />
        <div className="px-5 py-3 bg-[#F4F6FB] border-b border-[#DCE4F2] flex flex-wrap lg:flex-nowrap items-center justify-between gap-2">
          <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 min-w-0">
            <h2 className="font-display text-lg font-bold text-[#0B1C30] flex items-center gap-2 whitespace-nowrap shrink-0">
              <FlaskConical className="w-4 h-4 text-[#0037B0] shrink-0" /> Banc d’Essai 10 ans
            </h2>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setTab('compare')}
                className={`px-3 py-1 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  tab === 'compare' ? 'tab-pill-active' : 'tab-pill'
                }`}
              >
                5 Programmes de Référence
              </button>
              <button
                onClick={() => setTab('custom')}
                className={`px-3 py-1 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  tab === 'custom' ? 'tab-pill-active' : 'tab-pill'
                }`}
              >
                Composer un Programme Libre
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={scenarioId}
              onChange={(e) => {
                setScenarioId(e.target.value as ScenarioId);
                setCustomResult(null);
              }}
              className="bg-white border border-[#DCE4F2] rounded-full text-xs font-data font-medium text-[#0B1C30] px-3 py-1 max-w-[230px] truncate focus:outline-none focus:ring-2 focus:ring-[#0037B0]"
            >
              {SCENARIOS.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>

            <button
              onClick={() => setProgramLabOpen(false)}
              aria-label="Fermer le banc d’essai"
              className="p-2 rounded-full bg-white text-[#434655] hover:bg-[#ECF1FA] hover:text-[#0B1C30] transition cursor-pointer"
              title="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 bg-white">
          {tab === 'compare' ? (
            <div className="space-y-4">
              <p className="text-xs text-[#434655]">
                Simulation réelle sur 10 ans (3 650 jours, mêmes crises et même seed) des 5 grands courants programmatiques
                exécutés par l’IA. Ces projections illustrent les compromis économiques du moteur — pas une prédiction réelle.
              </p>

              <div className="overflow-x-auto rounded-2xl bg-[#F4F6FB] p-1">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="text-[10px] font-data font-bold uppercase text-[#667085] border-b border-[#DCE4F2]">
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Programme</th>
                      <th className="py-2.5 px-3">Rang</th>
                      <th className="py-2.5 px-3">Score</th>
                      <th className="py-2.5 px-3">PIB</th>
                      <th className="py-2.5 px-3">Dette</th>
                      <th className="py-2.5 px-3">Déficit</th>
                      <th className="py-2.5 px-3">Chômage</th>
                      <th className="py-2.5 px-3">Cohésion</th>
                      <th className="py-2.5 px-3">Souv.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE4F2]/70">
                    {mergedTable.map((r, idx) => {
                      const isCustom = r.programId === 'custom_user';
                      const lineColor = getLightProgramColor(r);
                      return (
                        <tr key={r.programId} className={isCustom ? 'bg-[#DCE1FF]/70' : 'hover:bg-[#ECF1FA] transition'}>
                          <td className="py-2.5 px-3 font-data text-[#667085]">{idx + 1}</td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2 font-bold text-[#0B1C30]">
                              <span className="w-2.5 h-2.5 rounded-full inline-block shrink-0" style={{ backgroundColor: lineColor }} />
                              {r.name}
                            </div>
                            <div className="text-[10px] text-[#667085] mt-0.5">{r.tagline}</div>
                          </td>
                          <td className="py-2.5 px-3 font-data font-bold">
                            <span
                              className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[11px] ${
                                r.ending.grade === 'S'
                                  ? 'bg-[#FDEFD2] text-[#9A6300]'
                                  : r.ending.grade === 'A'
                                    ? 'bg-[#D6F3E7] text-[#0E7A53]'
                                    : r.ending.grade === 'F'
                                      ? 'bg-[#FFDADA] text-[#BA0035]'
                                      : 'bg-[#DCE1FF] text-[#0037B0]'
                              }`}
                            >
                              {r.ending.grade}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-data font-bold text-[#0B1C30]">
                            {r.ending.victory ? r.ending.scoreTotal : `Chute An ${(r.finalDay / 365).toFixed(1)}`}
                          </td>
                          <td className="py-2.5 px-3 font-data text-[#0B1C30]">
                            {r.finalMacro.gdpGrowthPct >= 0 ? '+' : ''}
                            {r.finalMacro.gdpGrowthPct.toFixed(1)}%
                          </td>
                          <td className="py-2.5 px-3 font-data text-[#0B1C30]">{r.finalMacro.debtToGdpPct.toFixed(1)}%</td>
                          <td className="py-2.5 px-3 font-data text-[#0B1C30]">{r.finalMacro.deficitToGdpPct.toFixed(1)}%</td>
                          <td className="py-2.5 px-3 font-data text-[#0B1C30]">{r.finalMacro.unemploymentPct.toFixed(1)}%</td>
                          <td className="py-2.5 px-3 font-data text-[#0B1C30]">{Math.round(r.finalMacro.cohesionServices)}</td>
                          <td className="py-2.5 px-3 font-data text-[#0B1C30]">{Math.round(r.finalMacro.sovereigntyTech)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Graphique compact des trajectoires 10 ans */}
              <div className="bg-[#F4F6FB] rounded-2xl p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <span className="text-[10px] font-data font-bold uppercase tracking-wider text-[#434655]">
                    Trajectoires comparées (An 0 → An 10)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {LAB_METRICS.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setChartMetric(m.id)}
                        className={`px-3 py-1 text-[10px] font-data font-semibold cursor-pointer ${
                          chartMetric === m.id ? 'tab-pill-active' : 'tab-pill'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <svg viewBox="0 0 600 166" className="w-full h-auto">
                  {[0, 0.5, 1].map((t) => {
                    const y = 20 + t * 124;
                    const val = cMax - t * (cMax - cMin);
                    return (
                      <g key={t}>
                        <line x1="42" y1={y} x2="578" y2={y} stroke="#D1DCEE" strokeWidth="1" />
                        <text x="4" y={y + 3} fill="#434655" fontSize="8.8" fontFamily="Red Hat Mono, monospace">
                          {val.toFixed(chartMetric === 'gdpGrowthPct' ? 1 : 0)}{activeMetricMeta.unit}
                        </text>
                      </g>
                    );
                  })}
                  {mergedTable.map((r) => {
                    if (!r.history.length) return null;
                    const poly = r.history
                      .map((p) => `${cMapX(p.year).toFixed(1)},${cMapY(p[chartMetric]).toFixed(1)}`)
                      .join(' ');
                    const strokeColor = r.programId === 'custom_user' ? '#0B1C30' : getLightProgramColor(r);
                    return (
                      <polyline
                        key={r.programId}
                        points={poly}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={r.programId === 'custom_user' ? '2.8' : '2.0'}
                        strokeDasharray={r.programId === 'custom_user' ? undefined : '0'}
                        opacity={r.programId === 'custom_user' ? 1 : 0.9}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    );
                  })}
                  <text x="42" y="159" fill="#434655" fontSize="8.5" fontFamily="Red Hat Mono, monospace">An 0</text>
                  <text x="298" y="159" fill="#434655" fontSize="8.5" fontFamily="Red Hat Mono, monospace">An 5</text>
                  <text x="552" y="159" fill="#434655" fontSize="8.5" fontFamily="Red Hat Mono, monospace">An 10</text>
                </svg>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={() => {
                    setProgramLabOpen(false);
                    startNewGame(scenarioId, [], []);
                  }}
                  className="btn-primary px-5 py-2.5 text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" /> Jouer ce scénario pour battre les programmes
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="text-[10px] font-data font-bold uppercase text-[#434655] block mb-1.5">
                      Nom du programme / candidat (local uniquement)
                    </label>
                    <input
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      maxLength={40}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#F4F6FB] border border-[#DCE4F2] text-sm text-[#0B1C30] focus:outline-none focus:ring-2 focus:ring-[#0037B0]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-data font-bold uppercase text-[#434655] block mb-1.5">Âge Retraite</label>
                    <div className="grid grid-cols-5 gap-1">
                      {([60, 62, 64, 65, 67] as const).map((a) => (
                        <button
                          key={a}
                          onClick={() => setLegalAge(a)}
                          className={`py-2 rounded-xl font-data text-xs font-bold transition cursor-pointer ${
                            legalAge === a
                              ? 'bg-[#0037B0] text-white shadow-sm'
                              : 'bg-[#ECF1FA] text-[#434655] hover:bg-[#E3EAF6]'
                          }`}
                        >
                          {a}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="text-[10px] font-data font-bold uppercase text-[#434655] mb-1.5">Effectifs Bureaucratie</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {([-20, -10, 0, 10] as const).map((v) => (
                        <button
                          key={v}
                          onClick={() => setAdminDelta(v)}
                          className={`py-2 rounded-xl font-data text-xs font-bold transition cursor-pointer ${
                            adminDelta === v
                              ? 'bg-[#0037B0] text-white shadow-sm'
                              : 'bg-[#ECF1FA] text-[#434655] hover:bg-[#E3EAF6]'
                          }`}
                        >
                          {v > 0 ? `+${v}%` : `${v}%`}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-data font-bold uppercase text-[#434655] mb-1.5">Terrain (Hôpital/École/Police)</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {([-10, 0, 10, 20] as const).map((v) => (
                        <button
                          key={v}
                          onClick={() => setFieldDelta(v)}
                          className={`py-2 rounded-xl font-data text-xs font-bold transition cursor-pointer ${
                            fieldDelta === v
                              ? 'bg-[#0037B0] text-white shadow-sm'
                              : 'bg-[#ECF1FA] text-[#434655] hover:bg-[#E3EAF6]'
                          }`}
                        >
                          {v > 0 ? `+${v}%` : `${v}%`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[10px] font-data font-bold uppercase text-[#434655] mb-1.5">
                    <span>Mesures phares du programme (max 10 · T1/T2/T3)</span>
                    <span className={customReforms.length >= 10 ? 'text-[#9A6300]' : 'text-[#667085]'}>{customReforms.length} / 10</span>
                  </div>
                  {selectionHint && (
                    <div className="mb-2 px-3 py-2 rounded-xl bg-[#FDEFD2] text-[10px] font-data font-semibold text-[#9A6300]">
                      {selectionHint}
                    </div>
                  )}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-64 overflow-y-auto pr-1">
                    {CUSTOM_POOL.map((r) => {
                      const picked = customReforms.includes(r.id);
                      const conflictWith = !picked
                        ? r.conflictsWith?.find((cid) => customReforms.includes(cid))
                        : undefined;
                      const isBlocked = Boolean(conflictWith);
                      return (
                        <button
                          key={r.id}
                          onClick={() => toggleReform(r.id)}
                          title={
                            conflictWith
                              ? `Incompatible avec ${REFORM_MAP[conflictWith]?.shortName ?? conflictWith}`
                              : r.requires?.length
                                ? `Prérequis : ${r.requires.map((x) => REFORM_MAP[x]?.shortName ?? x).join(', ')}`
                                : r.description
                          }
                          className={`px-2.5 py-2 text-left rounded-xl text-[11px] flex items-center justify-between gap-1 transition ${
                            picked
                              ? 'bg-[#DCE1FF] text-[#001551] ring-2 ring-[#0037B0] font-semibold cursor-pointer'
                              : isBlocked
                                ? 'bg-[#F4F6FB] text-[#667085] opacity-55 cursor-not-allowed'
                                : 'bg-[#ECF1FA] text-[#434655] hover:bg-[#E3EAF6] cursor-pointer'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`text-[8px] font-data font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                                picked ? 'bg-[#0037B0] text-white' : 'bg-white text-[#667085]'
                              }`}
                            >
                              T{r.tier}
                            </span>
                            <span className="truncate">{r.shortName}</span>
                          </span>
                          {picked ? (
                            <Check className="w-3.5 h-3.5 text-[#0037B0] shrink-0" />
                          ) : isBlocked ? (
                            <span className="text-[9px] font-data font-bold text-[#BA0035] shrink-0">!</span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4 flex flex-col justify-between gap-3 bg-[#F4F6FB] rounded-2xl p-4">
                <div>
                  <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#0037B0] mb-2.5 flex items-center gap-1.5">
                    <BarChart3 className="w-3.5 h-3.5" /> Résultat Simulation 10 ans
                  </div>
                  {customResult ? (
                    <div className="space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-lg font-bold text-[#0B1C30]">{customResult.ending.title}</span>
                        <span className="font-data text-sm font-bold px-2.5 py-1 rounded-full bg-[#FDEFD2] text-[#9A6300] shrink-0">
                          Rang {customResult.ending.grade}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 font-data text-[11px] text-[#0B1C30]">
                        <div className="bg-white rounded-xl p-2.5 font-semibold">Score : {customResult.ending.scoreTotal}</div>
                        <div className="bg-white rounded-xl p-2.5 font-semibold">Dette : {customResult.finalMacro.debtToGdpPct.toFixed(1)}%</div>
                        <div className="bg-white rounded-xl p-2.5 font-semibold">Déficit : {customResult.finalMacro.deficitToGdpPct.toFixed(1)}%</div>
                        <div className="bg-white rounded-xl p-2.5 font-semibold">Chômage : {customResult.finalMacro.unemploymentPct.toFixed(1)}%</div>
                        <div className="bg-white rounded-xl p-2.5 font-semibold">Cohésion : {Math.round(customResult.finalMacro.cohesionServices)}</div>
                        <div className="bg-white rounded-xl p-2.5 font-semibold">Souv. : {Math.round(customResult.finalMacro.sovereigntyTech)}</div>
                      </div>
                      <button
                        onClick={() => setTab('compare')}
                        className="w-full mt-2 py-2.5 rounded-full bg-[#DCE1FF] text-[#001551] hover:bg-[#CDD4FF] text-xs font-bold transition cursor-pointer"
                      >
                        Voir dans le classement comparatif
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-[#667085] leading-relaxed">
                      Sélectionnez les mesures clés (T1, T2 ou T3), l’âge légal de retraite et la politique fonction publique, puis
                      lancez la simulation instantanée sur 10 ans.
                    </p>
                  )}
                </div>

                <button
                  onClick={runCustom}
                  className="btn-primary w-full py-3 text-xs uppercase tracking-wider cursor-pointer"
                >
                  Simuler 10 ans maintenant
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
