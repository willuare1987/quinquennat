import React, { useEffect, useMemo } from 'react';
import { useGameStore } from '../store/gameStore';
import { AlertOctagon, CheckCircle2, Flame } from 'lucide-react';

interface SeatCoord {
  x: number;
  y: number;
  idx: number;
}

function buildHemicycleSeats(): SeatCoord[] {
  const rows = [42, 48, 54, 60, 66, 72, 76, 79, 80]; // 577 sièges
  const seats: SeatCoord[] = [];
  let idx = 0;

  rows.forEach((count, rowIdx) => {
    const radius = 80 + rowIdx * 15;
    for (let i = 0; i < count; i++) {
      const angle = Math.PI - (i / (count - 1)) * Math.PI;
      const x = 240 + Math.cos(angle) * radius;
      const y = 220 - Math.sin(angle) * radius;
      seats.push({ x, y, idx: idx++ });
    }
  });

  return seats.sort((a, b) => a.x - b.x);
}

export const CensureModal: React.FC = () => {
  const censure = useGameStore((s) => s.game?.censureVote);
  const doStepCensure = useGameStore((s) => s.doStepCensure);
  const doDismissCensure = useGameStore((s) => s.doDismissCensure);

  const seats = useMemo(() => buildHemicycleSeats(), []);
  const hasCensure = Boolean(censure);
  const isResolved = censure?.resolved ?? false;

  useEffect(() => {
    if (!hasCensure || isResolved) return;
    const timer = window.setInterval(() => {
      doStepCensure();
    }, 110);
    return () => window.clearInterval(timer);
  }, [hasCensure, isResolved, doStepCensure]);

  if (!censure) return null;

  const thresholdPct = (289 / 577) * 100;
  const forPct = Math.min(100, (censure.forVotes / 577) * 100);

  return (
    <div className="fixed inset-0 z-[60] bg-[#0B1C30]/55 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl my-auto bg-white rounded-3xl sculpted-card overflow-hidden">
        <div className="tricolor-rule w-full" />
        <div className="px-6 py-4 bg-[#FFDADA] border-b border-[#F3BFC9] flex items-center justify-between gap-4">
          <div>
            <div className="text-[10px] font-data font-bold uppercase tracking-[0.18em] text-[#BA0035] flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" /> SCRUTIN PUBLIC — PALAIS-BOURBON
            </div>
            <h2 className="font-display text-xl font-bold text-[#40000C] mt-0.5">{censure.reason}</h2>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[10px] font-data font-bold uppercase text-[#BA0035]">Seuil fatal</div>
            <div className="text-xl font-data font-bold text-[#40000C]">289 / 577</div>
          </div>
        </div>

        <div className="p-6 flex flex-col items-center bg-white">
          <div className="w-full bg-[#F4F6FB] rounded-2xl p-4 flex flex-col items-center">
            <svg viewBox="0 0 480 285" className="w-full max-w-[500px] h-auto">
              {seats.map((s, orderIdx) => {
                const counted = orderIdx < censure.countedSeats;
                const isFor = orderIdx < censure.forVotes;
                const isThresholdSeat = orderIdx === 288;
                const fill = !counted ? '#DCE4F2' : isFor ? '#BA0035' : '#0037B0';
                return (
                  <circle
                    key={s.idx}
                    cx={s.x}
                    cy={s.y}
                    r={isThresholdSeat ? '4.2' : '3.1'}
                    fill={fill}
                    stroke={isThresholdSeat ? '#0B1C30' : 'none'}
                    strokeWidth={isThresholdSeat ? '1.6' : '0'}
                    opacity={counted ? 0.96 : 0.85}
                  />
                );
              })}
              <text x="240" y="250" textAnchor="middle" fill="#434655" fontSize="10.5" fontWeight="600" fontFamily="Red Hat Mono, monospace">
                DÉPOUILLEMENT EN DIRECT ({censure.countedSeats} / 577)
              </text>
              <text
                x="240"
                y="278"
                textAnchor="middle"
                fill={censure.forVotes >= 289 ? '#BA0035' : '#0B1C30'}
                fontSize="26"
                fontWeight="700"
                fontFamily="Red Hat Mono, monospace"
              >
                {censure.forVotes} VOIX POUR
              </text>
            </svg>
          </div>

          <div className="w-full mt-4">
            <div className="relative w-full h-3.5 rounded-full bg-[#ECF1FA] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-100 ${
                  censure.forVotes >= 289 ? 'bg-[#BA0035]' : 'bg-[#9A6300]'
                }`}
                style={{ width: `${forPct}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-1 bg-[#0B1C30]"
                style={{ left: `${thresholdPct}%` }}
                title="Seuil fatal : 289 voix"
              />
            </div>
            <div className="flex justify-between text-[10px] font-data text-[#434655] mt-1.5">
              <span>0</span>
              <span className="text-[#0B1C30] font-bold">289 (Chute du gouvernement)</span>
              <span>577</span>
            </div>
          </div>

          {censure.resolved && (
            <div className="mt-5 w-full flex flex-col items-center gap-3">
              {censure.fallen ? (
                <div className="w-full p-3.5 rounded-2xl bg-[#FFDADA] text-[#40000C] text-center text-sm font-bold flex items-center justify-center gap-2">
                  <AlertOctagon className="w-5 h-5 text-[#BA0035]" />
                  MOTION ADOPTÉE ({censure.forVotes} voix) — VOUS ÊTES DESTITUÉ !
                </div>
              ) : (
                <div className="w-full p-3.5 rounded-2xl bg-[#D6F3E7] text-[#0E7A53] text-center text-sm font-bold flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-[#0E7A53]" />
                  MOTION REJETÉE ({censure.forVotes} voix / 289) — Vous conservez Matignon !
                </div>
              )}

              <button
                onClick={doDismissCensure}
                className="btn-primary px-6 py-2.5 text-xs uppercase tracking-widest cursor-pointer"
              >
                {censure.fallen ? 'Voir le bilan de fin' : 'Reprendre la séance'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
