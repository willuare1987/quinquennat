import React, { useMemo, useState } from 'react';
import { runAllReferenceBenchmarks } from '../engine/benchmarks';
import { useGameStore } from '../store/gameStore';
import { LineChart, X } from 'lucide-react';

type ChartView = 'finances' | 'economy' | 'society' | 'pensions_fx';

interface Series {
  label: string;
  color: string;
  values: number[];
  unit: string;
}

const LIGHT_GHOST_COLOR: Record<string, string> = {
  prog_social_eco: '#006B8F',
  prog_liberal_offre: '#9A6300',
  prog_souverain_franc: '#BA0035',
  prog_social_demo: '#0E7A53',
  prog_tech_indus: '#5B4B9E',
  custom_user: '#0B1C30',
};

export const HistoryModal: React.FC = () => {
  const open = useGameStore((s) => s.historyModalOpen);
  const game = useGameStore((s) => s.game);
  const setHistoryModalOpen = useGameStore((s) => s.setHistoryModalOpen);
  const [view, setView] = useState<ChartView>('finances');
  const [ghostId, setGhostId] = useState<string>('');

  const ghosts = useMemo(() => {
    if (!open || !game) return [];
    return runAllReferenceBenchmarks(game.scenarioId, game.initialSeed, game.activeMutators);
  }, [open, game?.scenarioId, game?.initialSeed, game?.activeMutators]);

  if (!open || !game) return null;
  const activeGhost = ghosts.find((g) => g.programId === ghostId) ?? null;

  // Toujours inclure le point en direct actuel
  const pts = [
    ...game.history,
    {
      year: Math.round((game.day / 365) * 10) / 10,
      gdpGrowthPct: game.macro.gdpGrowthPct,
      debtToGdpPct: game.macro.debtToGdpPct,
      deficitToGdpPct: game.macro.deficitToGdpPct,
      unemploymentPct: game.macro.unemploymentPct,
      purchasingPower: game.macro.purchasingPower,
      cohesionServices: game.macro.cohesionServices,
      sovereigntyTech: game.macro.sovereigntyTech,
      destitutionRisk: game.macro.destitutionRisk,
      pensionsBn: game.macro.budget.pensions,
      inflationPct: game.macro.inflationPct,
      currencyStrength: game.macro.currencyStrength,
    },
  ];

  const seriesByView: Record<ChartView, Series[]> = {
    finances: [
      { label: 'Dette / PIB', color: '#BA0035', values: pts.map((p) => p.debtToGdpPct), unit: '%' },
      { label: 'Déficit / PIB', color: '#9A6300', values: pts.map((p) => p.deficitToGdpPct), unit: '%' },
    ],
    economy: [
      { label: 'Chômage BIT', color: '#9A6300', values: pts.map((p) => p.unemploymentPct), unit: '%' },
      { label: 'Croissance PIB', color: '#0E7A53', values: pts.map((p) => p.gdpGrowthPct), unit: '%' },
      { label: 'Inflation', color: '#BA0035', values: pts.map((p) => p.inflationPct), unit: '%' },
    ],
    society: [
      { label: 'Pouvoir d’achat', color: '#9A6300', values: pts.map((p) => p.purchasingPower), unit: '' },
      { label: 'Cohésion', color: '#0037B0', values: pts.map((p) => p.cohesionServices), unit: '' },
      { label: 'Souveraineté', color: '#0E7A53', values: pts.map((p) => p.sovereigntyTech), unit: '' },
    ],
    pensions_fx: [
      { label: 'Retraites (Md€)', color: '#BA0035', values: pts.map((p) => p.pensionsBn), unit: ' Md' },
      { label: 'Monnaie (base 100)', color: '#0037B0', values: pts.map((p) => p.currencyStrength), unit: '' },
    ],
  };

  const activeSeries = seriesByView[view];
  const isDualAxis = view === 'finances' || view === 'pensions_fx';
  const maxYear = Math.max(1, pts[pts.length - 1].year);

  const visibleGhostPoints = activeGhost
    ? activeGhost.history.filter((p) => p.year <= maxYear)
    : [];
  const ghostValues: number[] = visibleGhostPoints.map((p) => {
    if (view === 'finances') return p.debtToGdpPct;
    if (view === 'economy') return p.unemploymentPct;
    if (view === 'society') return p.cohesionServices;
    return p.pensionsBn;
  });
  const ghostMetricLabel =
    view === 'finances'
      ? 'Dette'
      : view === 'economy'
        ? 'Chômage'
        : view === 'society'
          ? 'Cohésion'
          : 'Retraites';
  const ghostStrokeColor = activeGhost
    ? (LIGHT_GHOST_COLOR[activeGhost.programId] ?? activeGhost.color)
    : '#434655';

  const leftSeries = isDualAxis ? [activeSeries[0]] : activeSeries;
  const rightSeries = isDualAxis ? activeSeries[1] : null;
  const rightUnit = view === 'finances' ? '%' : '';
  const rightColor = view === 'finances' ? '#9A6300' : '#0037B0';

  const allLeftY = [...leftSeries.flatMap((s) => s.values), ...ghostValues];
  const rawMin = Math.min(...allLeftY);
  const rawMax = Math.max(...allLeftY);
  const pad = Math.max(1, (rawMax - rawMin) * 0.15);
  const minY = rawMin - pad;
  const maxY = rawMax + pad;

  const rVals = rightSeries ? rightSeries.values : [0, 1];
  const rRawMin = Math.min(...rVals);
  const rRawMax = Math.max(...rVals);
  const rPad = Math.max(0.5, (rRawMax - rRawMin) * 0.2);
  const minRY = rRawMin - rPad;
  const maxRY = rRawMax + rPad;

  const mapX = (yr: number) => 48 + (yr / maxYear) * 510;
  const mapY = (val: number) => 220 - ((val - minY) / Math.max(0.1, maxY - minY)) * 185;
  const mapRY = (val: number) => 220 - ((val - minRY) / Math.max(0.1, maxRY - minRY)) * 185;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1C30]/45 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
      onClick={() => setHistoryModalOpen(false)}
    >
      <div
        className="w-full max-w-3xl my-auto bg-white rounded-3xl sculpted-card overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tricolor-rule w-full" />
        <div className="px-5 py-3.5 bg-[#F4F6FB] border-b border-[#DCE4F2] flex items-center justify-between">
          <h3 className="font-display text-sm font-bold uppercase tracking-[0.1em] text-[#0B1C30] flex items-center gap-2">
            <LineChart className="w-4 h-4 text-[#0037B0]" /> Chronique & Courbes Macroéconomiques
          </h3>
          <button
            onClick={() => setHistoryModalOpen(false)}
            aria-label="Fermer l’historique"
            className="p-2 rounded-full bg-white text-[#434655] hover:bg-[#ECF1FA] hover:text-[#0B1C30] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'finances', label: 'Dette & Déficit' },
                  { id: 'economy', label: 'Croissance, Chômage & Inflation' },
                  { id: 'society', label: 'Pouvoir d’achat, Cohésion & Tech' },
                  { id: 'pensions_fx', label: 'Retraites & Monnaie' },
                ] as { id: ChartView; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setView(t.id)}
                  className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    view === t.id ? 'tab-pill-active' : 'tab-pill'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <select
              value={ghostId}
              onChange={(e) => setGhostId(e.target.value)}
              className="bg-[#F4F6FB] border border-[#DCE4F2] rounded-full text-[11px] font-data font-medium text-[#0B1C30] px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0037B0]"
            >
              <option value="">Fantôme : Aucun</option>
              {ghosts.map((g) => (
                <option key={g.programId} value={g.programId}>
                  Fantôme : {g.shortName} (Rang {g.ending.grade})
                </option>
              ))}
            </select>
          </div>

          <div className="bg-[#F4F6FB] rounded-2xl p-4">
            <svg viewBox="0 0 610 250" className="w-full h-auto">
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = 35 + t * 185;
                const val = maxY - t * (maxY - minY);
                const rVal = maxRY - t * (maxRY - minRY);
                return (
                  <g key={t}>
                    <line x1="48" y1={y} x2="558" y2={y} stroke="#D1DCEE" strokeWidth="1" />
                    <text x="4" y={y + 3} fill={isDualAxis ? '#BA0035' : '#434655'} fontSize="9.2" fontWeight="600" fontFamily="Red Hat Mono, monospace">
                      {val.toFixed(1)}
                    </text>
                    {isDualAxis && (
                      <text x="564" y={y + 3} fill={rightColor} fontSize="9.2" fontWeight="600" fontFamily="Red Hat Mono, monospace">
                        {rVal.toFixed(view === 'finances' ? 1 : 0)}{rightUnit}
                      </text>
                    )}
                  </g>
                );
              })}

              {activeGhost && visibleGhostPoints.length > 0 && (
                <polyline
                  points={visibleGhostPoints
                    .map((p, idx) => `${mapX(Math.min(maxYear, p.year)).toFixed(1)},${mapY(ghostValues[idx]).toFixed(1)}`)
                    .join(' ')}
                  fill="none"
                  stroke={ghostStrokeColor}
                  strokeWidth="1.9"
                  strokeDasharray="5 4"
                  opacity="0.88"
                />
              )}

              {leftSeries.map((ser) => {
                const poly = pts
                  .map((p, idx) => `${mapX(p.year).toFixed(1)},${mapY(ser.values[idx]).toFixed(1)}`)
                  .join(' ');
                const lastIdx = pts.length - 1;
                return (
                  <g key={ser.label}>
                    <polyline points={poly} fill="none" stroke={ser.color} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
                    <circle cx={mapX(pts[lastIdx].year)} cy={mapY(ser.values[lastIdx])} r="4" fill={ser.color} stroke="#FFFFFF" strokeWidth="1.2" />
                  </g>
                );
              })}

              {rightSeries && (
                <g>
                  <polyline
                    points={pts
                      .map((p, idx) => `${mapX(p.year).toFixed(1)},${mapRY(rightSeries.values[idx]).toFixed(1)}`)
                      .join(' ')}
                    fill="none"
                    stroke={rightSeries.color}
                    strokeWidth="2.2"
                    strokeDasharray="4 2.5"
                    strokeLinejoin="round"
                  />
                  <circle
                    cx={mapX(pts[pts.length - 1].year)}
                    cy={mapRY(rightSeries.values[rightSeries.values.length - 1])}
                    r="3.8"
                    fill={rightSeries.color}
                    stroke="#FFFFFF"
                    strokeWidth="1.2"
                  />
                </g>
              )}

              <text x="48" y="240" fill="#434655" fontSize="9.5" fontFamily="Red Hat Mono, monospace">
                An 0 ({game.startYear})
              </text>
              <text x="515" y="240" fill="#434655" fontSize="9.5" fontFamily="Red Hat Mono, monospace">
                An {maxYear.toFixed(1)}
              </text>
            </svg>

            <div className="mt-3 pt-3 border-t border-[#DCE4F2] flex flex-wrap items-center gap-4 text-xs font-data">
              {activeSeries.map((ser) => (
                <div key={ser.label} className="flex items-center gap-2">
                  <span className="w-3 h-1.5 rounded-full inline-block" style={{ backgroundColor: ser.color }} />
                  <span className="text-[#434655]">{ser.label} :</span>
                  <strong className="text-[#0B1C30]">
                    {ser.values[ser.values.length - 1].toFixed(1)}
                    {ser.unit}
                  </strong>
                </div>
              ))}
              {activeGhost && (
                <div className="flex items-center gap-2">
                  <span className="w-4 border-t-2 border-dashed inline-block" style={{ borderColor: ghostStrokeColor }} />
                  <span className="text-[#434655]">
                    Fantôme ({ghostMetricLabel}) : {activeGhost.shortName}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
