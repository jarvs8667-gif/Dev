import React from 'react';
import { motion } from 'motion/react';
import { Check, Gift, Target } from 'lucide-react';
import { DailyMission } from '../game/types';

interface DailyMissionsCardProps {
  missions: DailyMission[];
  onClaimReward: (missionId: string) => void;
}

export const DailyMissionsCard: React.FC<DailyMissionsCardProps> = ({
  missions,
  onClaimReward,
}) => {
  const claimedCount = missions.filter((m) => m.claimed).length;

  return (
    <div className="w-full rounded-2xl border border-cyan-400/35 bg-[#081629]/88 p-3 shadow-xl">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Target className="h-4 w-4 text-cyan-300" />
          <span className="text-xs font-black tracking-wider text-white uppercase">
            Daily Missions
          </span>
        </div>
        <span className="tabular-nums text-[11px] font-bold text-cyan-300">
          {claimedCount}/{missions.length} Claimed
        </span>
      </div>

      <div className="space-y-2">
        {missions.map((m) => {
          const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
          const isComplete = m.progress >= m.target;

          return (
            <div
              key={m.id}
              className={`flex items-center justify-between gap-2.5 rounded-xl border px-2.5 py-2 ${
                m.claimed
                  ? 'border-emerald-500/35 bg-[#092221]/80'
                  : isComplete
                  ? 'border-amber-400/60 bg-[#251c08]/85'
                  : 'border-slate-700/70 bg-[#0d1f38]/85'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`truncate text-xs font-bold ${
                      m.claimed ? 'text-emerald-200 line-through' : 'text-slate-100'
                    }`}
                  >
                    {m.title}
                  </span>
                  <span className="tabular-nums shrink-0 text-[11px] font-bold text-cyan-200">
                    {m.progress}/{m.target}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      m.claimed
                        ? 'bg-emerald-400'
                        : isComplete
                        ? 'bg-amber-400'
                        : 'bg-cyan-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {m.claimed ? (
                <div className="flex h-8 w-[76px] shrink-0 items-center justify-center gap-1 rounded-lg bg-emerald-500/20 text-[11px] font-black text-emerald-300">
                  <Check className="h-3.5 w-3.5" />
                  DONE
                </div>
              ) : isComplete ? (
                <motion.button
                  type="button"
                  onClick={() => onClaimReward(m.id)}
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.94 }}
                  className="flex h-8 w-[76px] shrink-0 items-center justify-center gap-1 rounded-lg bg-amber-400 px-2 text-[11px] font-black text-slate-950 transition-colors hover:bg-amber-300"
                >
                  <Gift className="h-3.5 w-3.5" />
                  +{m.reward}
                </motion.button>
              ) : (
                <div className="flex h-8 w-[76px] shrink-0 items-center justify-center gap-1 rounded-lg border border-amber-400/25 bg-[#182235] text-[11px] font-extrabold text-amber-300 tabular-nums">
                  +{m.reward}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
