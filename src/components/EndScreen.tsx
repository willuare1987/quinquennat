import React, { useMemo, useState } from 'react';
import { AN5_PROMISES, CHALLENGES } from '../data/events';
import { runAllReferenceBenchmarks } from '../engine/benchmarks';
import { computeScoreBreakdown, evaluatePromise } from '../engine/simulation';
import { useGameStore } from '../store/gameStore';
import { Award, Check, CheckCircle2, Copy, Home, RotateCcw, Trophy, XCircle } from 'lucide-react';

interface RadarAxis {
  label: string;
  initial: number;
  final: number;
}

function buildRadarPolygon(values: number[], cx: number, cy: number, radius: number): string {
  return values
    .map((val, idx) => {
      const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / values.length;
      const r = (Math.max(5, Math.min(100, val)) / 100) * radius;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export const EndScreen: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const returnToTitle = useGameStore((s) => s.returnToTitle);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const startWeeklyChallenge = useGameStore((s) => s.startWeeklyChallenge);
  const [copied, setCopied] = useState(false);

  const benchmarks = useMemo(() => {
    if (!game?.ending) return [];
    return runAllReferenceBenchmarks(game.scenarioId, game.initialSeed, game.activeMutators);
  }, [game?.ending, game?.scenarioId, game?.initialSeed, game?.activeMutators]);

  if (!game?.ending || game.censureVote) return null;

  const end = game.ending;
  const breakdown = computeScoreBreakdown(game);
  const ranking = [
    {
      id: 'player',
      name: 'VOTRE MANDAT',
      grade: end.grade,
      score: end.scoreTotal,
      debt: game.macro.debtToGdpPct,
      unemp: game.macro.unemploymentPct,
      isPlayer: true,
    },
    ...benchmarks.map((b) => ({
      id: b.programId,
      name: b.shortName,
      grade: b.ending.grade,
      score: b.ending.scoreTotal,
      debt: b.finalMacro.debtToGdpPct,
      unemp: b.finalMacro.unemploymentPct,
      isPlayer: false,
    })),
  ].sort((a, b) => b.score - a.score);
  const m = game.macro;
  const init = game.initialMacro;

  const copySummary = async () => {
    const rankPos = ranking.findIndex((r) => r.isPlayer) + 1;
    const text = [
      `Quinquennat — ${end.title} (Rang ${end.grade})`,
      `Score : ${end.scoreTotal.toLocaleString('fr-FR')} pts (#${rankPos}/${ranking.length}) | An ${(game.day / 365).toFixed(1)}`,
      `PIB ${m.gdpGrowthPct >= 0 ? '+' : ''}${m.gdpGrowthPct.toFixed(1)}% | Dette ${m.debtToGdpPct.toFixed(1)}% | Déficit ${m.deficitToGdpPct.toFixed(1)}% | Chômage ${m.unemploymentPct.toFixed(1)}%`,
      `Cohésion ${Math.round(m.cohesionServices)} | Souveraineté ${Math.round(m.sovereigntyTech)} | Seed #${game.initialSeed}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const axes: RadarAxis[] = [
    {
      label: 'Croissance',
      initial: Math.min(100, Math.max(10, (init.gdpGrowthPct + 1.5) * 20)),
      final: Math.min(100, Math.max(10, (m.gdpGrowthPct + 1.5) * 20)),
    },
    {
      label: 'Emploi',
      initial: Math.min(100, Math.max(10, (14 - init.unemploymentPct) * 10)),
      final: Math.min(100, Math.max(10, (14 - m.unemploymentPct) * 10)),
    },
    {
      label: 'Finances',
      initial: Math.min(100, Math.max(10, (9 - init.deficitToGdpPct) * 11)),
      final: Math.min(100, Math.max(10, (9 - m.deficitToGdpPct) * 11)),
    },
    {
      label: 'Pouv. d’achat',
      initial: init.purchasingPower,
      final: m.purchasingPower,
    },
    {
      label: 'Cohésion',
      initial: init.cohesionServices,
      final: m.cohesionServices,
    },
    {
      label: 'Souveraineté',
      initial: init.sovereigntyTech,
      final: m.sovereigntyTech,
    },
  ];

  const gradeColors: Record<typeof end.grade, string> = {
    S: 'text-[#9A6300] bg-[#FDEFD2] ring-2 ring-[#9A6300]',
    A: 'text-[#0E7A53] bg-[#D6F3E7] ring-2 ring-[#0E7A53]',
    B: 'text-[#0037B0] bg-[#DCE1FF] ring-2 ring-[#0037B0]',
    C: 'text-[#434655] bg-[#ECF1FA] ring-2 ring-[#667085]',
    F: 'text-[#BA0035] bg-[#FFDADA] ring-2 ring-[#BA0035]',
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1C30]/55 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl my-auto bg-white rounded-3xl sculpted-card overflow-hidden">
        <div className="tricolor-rule w-full" />
        <div
          className={`px-6 py-5 border-b flex items-center justify-between gap-4 ${
            end.victory ? 'bg-[#F4F6FB] border-[#DCE4F2]' : 'bg-[#FFDADA]/70 border-[#F3BFC9]'
          }`}
        >
          <div>
            <div className={`text-[10px] font-data font-bold uppercase tracking-[0.2em] flex items-center gap-1.5 ${end.victory ? 'text-[#0037B0]' : 'text-[#BA0035]'}`}>
              <Award className="w-3.5 h-3.5" />
              {!end.causeOfDefeat
                ? `BILAN DE FIN DE MANDAT — AN ${(game.day / 365).toFixed(1)}`
                : `FIN PRÉMATURÉE — AN ${(game.day / 365).toFixed(1)}`}
            </div>
            <h1 className="font-display text-3xl font-bold text-[#0B1C30] mt-1">{end.title}</h1>
            <p className="text-sm text-[#434655]">{end.subtitle}</p>
            <div className="mt-1.5 text-xs font-data text-[#667085]">
              Score : <strong className="text-[#0B1C30]">{end.scoreTotal.toLocaleString('fr-FR')} pts</strong> (×
              {end.scoreMultiplier.toFixed(2)}) · Seed #{game.initialSeed}
            </div>
          </div>

          <div
            className={`w-16 h-16 rounded-2xl -rotate-6 flex flex-col items-center justify-center shrink-0 sculpted-card ${gradeColors[end.grade]}`}
          >
            <span className="text-[9px] font-data uppercase font-bold opacity-80">Rang</span>
            <span className="font-display text-3xl font-bold leading-none">{end.grade}</span>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 bg-white">
          <div className="md:col-span-5 flex flex-col items-center justify-center bg-[#F4F6FB] rounded-2xl p-4">
            <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#667085] mb-2">
              Jour 1 (pointillé) vs Votre France ({end.victory ? 'bleu' : 'rouge'})
            </div>
            <svg viewBox="0 0 296 240" className="w-full max-w-[296px]">
              {[25, 50, 75, 100].map((ring) => (
                <polygon
                  key={ring}
                  points={buildRadarPolygon(axes.map(() => ring), 148, 120, 78)}
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth="1"
                />
              ))}
              {axes.map((a, idx) => {
                const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length;
                const x2 = 148 + Math.cos(angle) * 78;
                const y2 = 120 + Math.sin(angle) * 78;
                const cosA = Math.cos(angle);
                const lx = 148 + cosA * 94;
                const ly = 120 + Math.sin(angle) * 94;
                const anchor: 'start' | 'middle' | 'end' =
                  cosA > 0.25 ? 'start' : cosA < -0.25 ? 'end' : 'middle';
                return (
                  <g key={a.label}>
                    <line x1="148" y1="120" x2={x2} y2={y2} stroke="#CBD5E1" />
                    <text x={lx} y={ly + 3} textAnchor={anchor} fill="#0B1C30" fontSize="9.5" fontWeight="600">
                      {a.label}
                    </text>
                  </g>
                );
              })}
              <polygon
                points={buildRadarPolygon(axes.map((a) => a.initial), 148, 120, 78)}
                fill="rgba(102, 112, 133, 0.12)"
                stroke="#667085"
                strokeWidth="1.6"
                strokeDasharray="3 2"
              />
              <polygon
                points={buildRadarPolygon(axes.map((a) => a.final), 148, 120, 78)}
                fill={end.victory ? 'rgba(0, 55, 176, 0.18)' : 'rgba(186, 0, 53, 0.20)'}
                stroke={end.victory ? '#0037B0' : '#BA0035'}
                strokeWidth="2.4"
              />
            </svg>

            <div className="w-full mt-3 grid grid-cols-2 gap-1.5 text-center text-[10px] font-data font-semibold">
              <div className="bg-white rounded-xl py-1.5 text-[#0B1C30]">
                <span className="text-[#0C5A73]">Social</span> : {end.doctrineScores.social}
              </div>
              <div className="bg-white rounded-xl py-1.5 text-[#0B1C30]">
                <span className="text-[#9A6300]">Libéral</span> : {end.doctrineScores.liberal}
              </div>
              <div className="bg-white rounded-xl py-1.5 text-[#0B1C30]">
                <span className="text-[#5B4B9E]">Tech</span> : {end.doctrineScores.tech}
              </div>
              <div className="bg-white rounded-xl py-1.5 text-[#0B1C30]">
                <span className="text-[#BA0035]">Souverain</span> : {end.doctrineScores.sovereign}
              </div>
            </div>
          </div>

          <div className="md:col-span-7 flex flex-col justify-between gap-4">
            <div>
              <p className="text-sm text-[#434655] leading-relaxed mb-4">{end.summary}</p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <div className="bg-[#ECF1FA] rounded-2xl p-3">
                  <div className="text-[#667085] text-[10px] font-data font-bold uppercase">Croissance</div>
                  <div className="font-data font-bold text-sm text-[#0B1C30] mt-0.5">
                    {m.gdpGrowthPct >= 0 ? '+' : ''}
                    {m.gdpGrowthPct.toFixed(2)}%
                  </div>
                  <div className="text-[10px] text-[#667085]">
                    Départ : {init.gdpGrowthPct >= 0 ? '+' : ''}
                    {init.gdpGrowthPct}%
                  </div>
                </div>
                <div className="bg-[#ECF1FA] rounded-2xl p-3">
                  <div className="text-[#667085] text-[10px] font-data font-bold uppercase">Dette / PIB</div>
                  <div className="font-data font-bold text-sm text-[#0B1C30] mt-0.5">{m.debtToGdpPct.toFixed(1)}%</div>
                  <div className="text-[10px] text-[#667085]">Départ : {init.debtToGdpPct}%</div>
                </div>
                <div className="bg-[#ECF1FA] rounded-2xl p-3">
                  <div className="text-[#667085] text-[10px] font-data font-bold uppercase">Déficit / PIB</div>
                  <div className="font-data font-bold text-sm text-[#0B1C30] mt-0.5">{m.deficitToGdpPct.toFixed(1)}%</div>
                  <div className="text-[10px] text-[#667085]">Départ : {init.deficitToGdpPct}%</div>
                </div>
                <div className="bg-[#ECF1FA] rounded-2xl p-3">
                  <div className="text-[#667085] text-[10px] font-data font-bold uppercase">Chômage BIT</div>
                  <div className="font-data font-bold text-sm text-[#0B1C30] mt-0.5">{m.unemploymentPct.toFixed(1)}%</div>
                  <div className="text-[10px] text-[#667085]">Départ : {init.unemploymentPct}%</div>
                </div>
                <div className="bg-[#ECF1FA] rounded-2xl p-3">
                  <div className="text-[#667085] text-[10px] font-data font-bold uppercase">Monnaie & Infl.</div>
                  <div className="font-data font-bold text-sm text-[#0B1C30] mt-0.5">
                    {m.inEurozone ? 'EUR' : `${(m.currencyStrength / 100).toFixed(2)} FRF`} · {m.inflationPct.toFixed(1)}%
                  </div>
                  <div className="text-[10px] text-[#667085]">Énergie : {Math.round(m.energyPriceIndex)}</div>
                </div>
                <div className="bg-[#ECF1FA] rounded-2xl p-3">
                  <div className="text-[#667085] text-[10px] font-data font-bold uppercase">Cohésion / Souv.</div>
                  <div className="font-data font-bold text-sm text-[#0B1C30] mt-0.5">
                    {Math.round(m.cohesionServices)} / {Math.round(m.sovereigntyTech)}
                  </div>
                  <div className="text-[10px] text-[#667085]">
                    Départ : {init.cohesionServices} / {init.sovereigntyTech}
                  </div>
                </div>
              </div>

              {/* Détail de calcul du score */}
              {!end.causeOfDefeat && (
                <div className="mt-3 bg-[#F4F6FB] rounded-2xl p-3 text-[10px] font-data">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[#434655] mb-1.5">
                    <span className="uppercase font-bold tracking-wider">Détail du score (base {breakdown.totalScore.toFixed(1)})</span>
                    {breakdown.nextGrade && (
                      <span className="text-[#9A6300] font-bold">
                        +{breakdown.pointsToNext.toFixed(1)} pts pour rang {breakdown.nextGrade}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[#0B1C30] font-semibold">
                    <span>Finances : {breakdown.financeScore >= 0 ? '+' : ''}{breakdown.financeScore}</span>
                    <span>Emploi/PIB : {breakdown.jobGrowthScore >= 0 ? '+' : ''}{breakdown.jobGrowthScore}</span>
                    <span>Société : {breakdown.societyScore >= 0 ? '+' : ''}{breakdown.societyScore}</span>
                    <span>Promesses : {breakdown.promiseBonus >= 0 ? '+' : ''}{breakdown.promiseBonus}</span>
                  </div>
                </div>
              )}

              {end.unlockedChallenges.length > 0 && (
                <div className="mt-3 bg-[#D6F3E7] rounded-2xl p-3">
                  <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#0E7A53] mb-1.5 flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5" /> Défis accomplis sur ce mandat
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {end.unlockedChallenges.map((cid) => {
                      const def = CHALLENGES.find((x) => x.id === cid);
                      return (
                        <span
                          key={cid}
                          className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white text-[#0E7A53]"
                        >
                          {def?.title ?? cid}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Classement comparatif vs les 5 Programmes Fantômes sur la même seed */}
              {ranking.length > 1 && (
                <div className="mt-3 bg-[#F4F6FB] rounded-2xl p-3">
                  <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#0037B0] mb-2">
                    Comparatif 10 ans (même seed) : Vous vs 5 Programmes de Référence
                  </div>
                  <div className="space-y-1 text-[11px] font-data">
                    {ranking.map((row, idx) => (
                      <div
                        key={row.id}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl ${
                          row.isPlayer ? 'bg-[#DCE1FF] text-[#001551] font-bold ring-1 ring-[#0037B0]' : 'text-[#434655]'
                        }`}
                      >
                        <span>
                          #{idx + 1} {row.name}
                        </span>
                        <span className="flex gap-3">
                          <span>Rang {row.grade}</span>
                          <span>Dette {row.debt.toFixed(0)}%</span>
                          <span>Chôm. {row.unemp.toFixed(1)}%</span>
                          <span className={row.isPlayer ? 'text-[#0037B0]' : 'text-[#9A6300]'}>{row.score} pts</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {game.an5Promises.length > 0 && (
                <div className="mt-3 bg-[#F4F6FB] rounded-2xl p-3">
                  <div className="text-[10px] font-data font-bold uppercase tracking-wider text-[#667085] mb-2">
                    Promesses de l’An 5
                  </div>
                  <div className="space-y-1.5">
                    {game.an5Promises.map((pid) => {
                      const p = AN5_PROMISES.find((x) => x.id === pid);
                      const ok = evaluatePromise(game, pid);
                      if (!p) return null;
                      return (
                        <div key={pid} className="flex items-center justify-between text-xs">
                          <span className="text-[#0B1C30] font-medium">{p.label}</span>
                          {ok ? (
                            <span className="inline-flex items-center gap-1 text-[#0E7A53] font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Tenue
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#BA0035] font-bold">
                              <XCircle className="w-3.5 h-3.5" /> Manquée
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                onClick={() =>
                  game.weeklyChallengeKey
                    ? startWeeklyChallenge()
                    : startNewGame(game.scenarioId, game.activeTraits, game.activeMutators)
                }
                className="btn-primary flex-1 min-w-[160px] py-3 text-xs uppercase tracking-[0.12em] flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {game.weeklyChallengeKey ? 'Rejouer le défi hebdo' : 'Nouvelle partie'}
              </button>
              {!game.weeklyChallengeKey && (
                <button
                  onClick={() =>
                    startNewGame(game.scenarioId, game.activeTraits, game.activeMutators, game.initialSeed)
                  }
                  className="px-4 py-3 rounded-full bg-[#ECF1FA] hover:bg-[#E3EAF6] text-[#0B1C30] font-bold text-xs uppercase tracking-wider transition cursor-pointer"
                >
                  Rejouer cette seed
                </button>
              )}
              <button
                onClick={copySummary}
                className="px-4 py-3 rounded-full bg-[#ECF1FA] hover:bg-[#E3EAF6] text-[#0B1C30] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#0E7A53]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copié' : 'Copier'}
              </button>
              <button
                onClick={returnToTitle}
                className="px-4 py-3 rounded-full bg-[#ECF1FA] hover:bg-[#E3EAF6] text-[#0B1C30] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer"
              >
                <Home className="w-4 h-4" /> Menu
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
