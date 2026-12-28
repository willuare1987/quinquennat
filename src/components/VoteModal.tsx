import React, { useEffect, useState } from 'react';
import { REFORM_MAP } from '../data/reforms';
import { getReformCostCP } from '../engine/actions';
import { computeReferendumTargetYes } from '../engine/simulation';
import { useGameStore } from '../store/gameStore';
import { AlertTriangle, Flame, Gavel, Scale, Vote, X } from 'lucide-react';

export const VoteModal: React.FC = () => {
  const reformId = useGameStore((s) => s.voteModalReformId);
  const game = useGameStore((s) => s.game);
  const openVoteModal = useGameStore((s) => s.openVoteModal);
  const doStartVote = useGameStore((s) => s.doStartVote);

  const reform = reformId ? REFORM_MAP[reformId] : null;
  const [selectedAmendmentId, setSelectedAmendmentId] = useState<string>('');

  useEffect(() => {
    setSelectedAmendmentId(reform?.amendments?.[0]?.id ?? '');
  }, [reformId, reform]);

  if (!reformId || !reform || !game) return null;

  const validAmendment = reform.amendments?.some((a) => a.id === selectedAmendmentId)
    ? selectedAmendmentId
    : reform.amendments?.[0]?.id ?? '';
  const cost = getReformCostCP(game, reform.id);
  const abolished493 = game.constitutionalRules.includes('abolish_493');
  const senateHostile = game.macro.senateSupport < 45;
  const baseDebate = game.activeReforms['inst_ordonnances'] ? 42 : 60;
  const debateDays = senateHostile ? Math.round(baseDebate * 1.35) : baseDebate;
  const estRefYes = Math.round(computeReferendumTargetYes(game, reform));

  const oppSeats = 577 - game.macro.assemblySeats;
  const censureRiskLabel =
    oppSeats < 289 ? 'FAIBLE (Maj. absolue)' : oppSeats < 340 ? 'ÉLEVÉ (Maj. relative)' : 'CRITIQUE (Minorité)';

  return (
    <div className="fixed inset-0 z-[60] bg-[#0B1C30]/50 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-3xl max-h-[92vh] my-auto bg-white rounded-3xl sculpted-card overflow-y-auto">
        <div className="tricolor-rule w-full" />
        <div className="px-6 py-4 bg-[#F4F6FB] border-b border-[#DCE4F2] flex items-center justify-between">
          <div>
            <div className="text-[10px] font-data font-bold uppercase tracking-[0.18em] text-[#9A6300]">
              Procédure Législative · Coût {cost} CP
            </div>
            <h2 className="font-display text-xl font-bold text-[#0B1C30] mt-0.5">{reform.name}</h2>
          </div>
          <button
            onClick={() => openVoteModal(null)}
            className="p-2 rounded-full bg-white text-[#434655] hover:bg-[#ECF1FA] hover:text-[#0B1C30] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4 bg-white">
          {/* Débat & Amendements */}
          <div className="bg-[#ECF1FA] rounded-2xl p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-[#0037B0] font-bold text-xs uppercase tracking-wider mb-1.5">
                <Scale className="w-4 h-4" /> Débat & Amendements
              </div>
              <p className="text-xs text-[#434655] leading-relaxed mb-3">
                Navette de <strong className="text-[#0B1C30]">{debateDays} jours</strong>. Faible risque de censure,
                mais concédez un amendement à l’Assemblée :
              </p>

              {reform.amendments && (
                <div className="space-y-2 mb-4">
                  {reform.amendments.map((am) => {
                    const checked = validAmendment === am.id;
                    return (
                      <button
                        key={am.id}
                        type="button"
                        onClick={() => setSelectedAmendmentId(am.id)}
                        className={`w-full text-left p-2.5 rounded-xl text-xs transition cursor-pointer ${
                          checked
                            ? 'bg-[#DCE1FF] text-[#001551] ring-2 ring-[#0037B0]'
                            : 'bg-white text-[#434655] hover:bg-[#F4F6FB]'
                        }`}
                      >
                        <div className="font-bold">{am.label}</div>
                        <div className={`text-[10px] mt-0.5 ${checked ? 'text-[#0037B0]' : 'text-[#667085]'}`}>
                          {am.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              onClick={() => doStartVote(reform.id, 'negotiation', validAmendment)}
              className="btn-primary w-full py-2.5 text-xs uppercase tracking-wider cursor-pointer"
            >
              Déposer au Parlement
            </button>
          </div>

          {/* 49.3 */}
          <div className="bg-[#FFDADA]/45 rounded-2xl p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-[#BA0035] font-bold text-xs uppercase tracking-wider mb-1.5">
                <Flame className="w-4 h-4" /> Article 49.3
              </div>
              <p className="text-xs text-[#434655] leading-relaxed mb-3">
                Adoption <strong className="text-[#0B1C30]">immédiate à 100 %</strong> sans amendement. Déclenche une{' '}
                <strong className="text-[#0B1C30]">Motion de Censure en direct</strong>.
              </p>

              <div className="bg-white/90 rounded-xl p-3 text-xs space-y-1.5 mb-4">
                <div className="flex justify-between font-data">
                  <span className="text-[#434655]">Vos sièges</span>
                  <span className="font-bold text-[#0B1C30]">{game.macro.assemblySeats} / 577</span>
                </div>
                <div className="flex justify-between font-data">
                  <span className="text-[#434655]">Risque</span>
                  <span className="font-bold text-[#BA0035] text-[10px]">{censureRiskLabel}</span>
                </div>
                <div className="flex items-center gap-1 text-[10px] font-semibold text-[#BA0035] pt-1.5 border-t border-[#FFDADA]">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> +9 Tension · Pic Destitution
                </div>
              </div>
            </div>

            <button
              disabled={abolished493}
              onClick={() => doStartVote(reform.id, 'article493')}
              className={`w-full py-2.5 rounded-full font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition ${
                abolished493
                  ? 'bg-[#ECF1FA] text-[#667085] cursor-not-allowed'
                  : 'bg-[#BA0035] hover:bg-[#9A002B] text-white shadow-sm cursor-pointer'
              }`}
            >
              <Gavel className="w-3.5 h-3.5" />
              {abolished493 ? '49.3 Aboli' : 'Engager le 49.3'}
            </button>
          </div>

          {/* Référendum */}
          <div className="bg-[#FDEFD2]/65 rounded-2xl p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-[#9A6300] font-bold text-xs uppercase tracking-wider mb-1.5">
                <Vote className="w-4 h-4" /> Référendum National
              </div>
              <p className="text-xs text-[#434655] leading-relaxed mb-3">
                Campagne de <strong className="text-[#0B1C30]">32 jours</strong> face au peuple français :
              </p>

              <div className="bg-white/90 rounded-xl p-3 text-xs space-y-1.5 mb-4">
                <div className="flex justify-between items-center font-data">
                  <span className="text-[#434655]">Sondage OUI</span>
                  <span
                    className={`font-bold text-sm ${
                      estRefYes >= 52 ? 'text-[#0E7A53]' : estRefYes >= 45 ? 'text-[#9A6300]' : 'text-[#BA0035]'
                    }`}
                  >
                    ~{estRefYes}%
                  </span>
                </div>
                <div className="text-[10px] font-semibold text-[#0E7A53]">OUI : Loi à 108 %, +18 CP, -12 Destitution</div>
                <div className="text-[10px] font-semibold text-[#BA0035]">NON : Rejet, +18 Destitution, -18 sièges</div>
              </div>
            </div>

            <button
              onClick={() => doStartVote(reform.id, 'referendum')}
              className="w-full py-2.5 rounded-full bg-[#9A6300] hover:bg-[#7D5000] text-white font-bold text-xs uppercase tracking-wider shadow-sm transition cursor-pointer"
            >
              Convoquer les Urnes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
