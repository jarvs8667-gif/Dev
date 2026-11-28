import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Heart, Shield, Sparkles, Swords, Trophy, X, Zap } from 'lucide-react';
import { SoundEngine } from '../game/audio';
import {
  ArenaSnapshot,
  ENEMY_PETS,
  PetArenaEngine,
} from '../game/PetArenaEngine';
import { EnemyPetId } from '../game/models';
import { PetId, PETS } from '../game/types';

interface PetFightModalProps {
  selectedPet: PetId;
  coins: number;
  sound: SoundEngine | null;
  onWinCoins: (amount: number) => void;
  onClose: () => void;
}

export const PetFightModal: React.FC<PetFightModalProps> = ({
  selectedPet,
  coins,
  sound,
  onWinCoins,
  onClose,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const arenaRef = useRef<PetArenaEngine | null>(null);
  const onWinRef = useRef(onWinCoins);
  onWinRef.current = onWinCoins;

  const pet = PETS.find((p) => p.id === selectedPet) || PETS[0];
  const [enemyId, setEnemyId] = useState<EnemyPetId>('golem');
  const enemyDef = ENEMY_PETS.find((e) => e.id === enemyId) || ENEMY_PETS[0];

  const [hud, setHud] = useState<ArenaSnapshot>({
    petHp: pet.maxHp,
    petMaxHp: pet.maxHp,
    enemyHp: enemyDef.maxHp,
    enemyMaxHp: enemyDef.maxHp,
    energy: 60,
    guardCooldown: 0,
    skillReady: true,
    guardActive: false,
    enemyTelegraph: 'none',
    outcome: 'fighting',
    statusText: 'Move with Joystick / WASD · Strike, Blast or Guard!',
  });

  // Virtual joystick UI state
  const joyPadRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const arena = new PetArenaEngine(
      mount,
      sound,
      {
        onHudUpdate: (snap) => setHud(snap),
        onBattleEnd: (_outcome, rewardCoins) => {
          onWinRef.current(rewardCoins);
        },
      },
      selectedPet,
      'golem',
    );
    arenaRef.current = arena;

    return () => {
      arena.dispose();
      arenaRef.current = null;
    };
  }, [selectedPet, sound]);

  const handleSelectEnemy = useCallback(
    (nextEnemyId: EnemyPetId) => {
      setEnemyId(nextEnemyId);
      arenaRef.current?.resetMatch(selectedPet, nextEnemyId);
    },
    [selectedPet],
  );

  const updateJoystick = (clientX: number, clientY: number) => {
    const pad = joyPadRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.38;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    arenaRef.current?.setMoveInput(dx / maxR, dy / maxR);
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    arenaRef.current?.setMoveInput(0, 0);
  };

  const nextEnemyIdx = ENEMY_PETS.findIndex((e) => e.id === enemyId);
  const hasNextBoss = nextEnemyIdx >= 0 && nextEnemyIdx < ENEMY_PETS.length - 1;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.985 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="fixed inset-0 z-40 overflow-hidden bg-[#081526]"
    >
      {/* Fullscreen Dedicated 3D Arena Canvas */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {/* Non-occluding Perimeter Combat HUD */}
      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
        {/* TOP ROW: Player Pet HP | Enemy Selector | AI Boss HP & Coins/Exit */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-start justify-between gap-2">
            {/* Player Pet Bars */}
            <div className="w-[42%] max-w-[260px] rounded-xl border border-cyan-400/35 bg-[#081629]/88 p-2.5 shadow-lg">
              <div className="flex items-center justify-between text-xs font-black text-white">
                <span className="truncate">{pet.name} (YOU)</span>
                <span className="tabular-nums text-emerald-300">
                  {hud.petHp}/{hud.petMaxHp}
                </span>
              </div>
              <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all duration-100"
                  style={{ width: `${(hud.petHp / Math.max(1, hud.petMaxHp)) * 100}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[10px] font-bold text-cyan-300">
                <span>ENERGY</span>
                <span className="tabular-nums">{hud.energy}%</span>
              </div>
              <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-cyan-400 transition-all duration-100"
                  style={{ width: `${hud.energy}%` }}
                />
              </div>
            </div>

            {/* Center: Coins & Opponent Tier Tabs (Desktop/Tablet) */}
            <div className="pointer-events-auto hidden flex-col items-center gap-1.5 md:flex">
              <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#081629]/90 p-1">
                {ENEMY_PETS.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => handleSelectEnemy(e.id)}
                    className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-black transition ${
                      enemyId === e.id
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {e.name} (+{e.reward})
                  </button>
                ))}
              </div>
            </div>

            {/* Enemy AI Pet Bars + Coins + Close */}
            <div className="flex items-start gap-2">
              <div className="w-[155px] rounded-xl border border-rose-400/35 bg-[#1b0f24]/88 p-2.5 shadow-lg sm:w-[220px]">
                <div className="flex items-center justify-between text-xs font-black text-white">
                  <span className="truncate">{enemyDef.name} (AI)</span>
                  <span className="tabular-nums text-rose-300">
                    {hud.enemyHp}/{hud.enemyMaxHp}
                  </span>
                </div>
                <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-rose-500 transition-all duration-100"
                    style={{ width: `${(hud.enemyHp / Math.max(1, hud.enemyMaxHp)) * 100}%` }}
                  />
                </div>
                <div className="mt-1 text-[10px] font-bold text-amber-300 tabular-nums">
                  Win Reward: +{enemyDef.reward} Coins
                </div>
              </div>

              <div className="pointer-events-auto flex flex-col items-end gap-1.5">
                <motion.button
                  type="button"
                  onClick={onClose}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.94 }}
                  aria-label="Exit Pet Fight Arena"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-600/70 bg-[#081629]/90 text-slate-200 shadow-lg transition-colors hover:border-cyan-400 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </motion.button>
                <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-[#081629]/90 px-2.5 py-1 text-xs font-black text-amber-300 tabular-nums">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  {coins}
                </div>
              </div>
            </div>
          </div>

          {/* Mobile Opponent Selector */}
          <div className="pointer-events-auto flex items-center justify-center gap-1.5 md:hidden">
            {ENEMY_PETS.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => handleSelectEnemy(e.id)}
                className={`min-h-[38px] rounded-lg border px-2.5 py-1 text-[11px] font-black transition ${
                  enemyId === e.id
                    ? 'border-amber-300 bg-amber-400 text-slate-950'
                    : 'border-slate-700 bg-[#081629]/85 text-slate-300'
                }`}
              >
                {e.name} (+{e.reward})
              </button>
            ))}
          </div>

          {/* AI Telegraph Warning */}
          {hud.enemyTelegraph !== 'none' && hud.outcome === 'fighting' && (
            <div className="mx-auto rounded-xl border border-amber-300 bg-[#2e1e06]/95 px-4 py-1 text-xs font-black tracking-wider text-amber-200 uppercase shadow-lg">
              {hud.enemyTelegraph === 'melee'
                ? 'AI CHARGING LUNGE — DODGE OR GUARD!'
                : 'AI FIRING CRYO BOLT — STRAFE!'}
            </div>
          )}
        </div>

        {/* BOTTOM ROW: Virtual Joystick (Left) + Status (Center) + Combat Action Buttons (Right) */}
        {hud.outcome === 'fighting' && (
          <div className="flex items-end justify-between gap-2 pb-1">
            {/* Left: Smooth Touch/Mouse Virtual Analog Joystick */}
            <div
              ref={joyPadRef}
              onPointerDown={(e) => {
                joyPointerId.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateJoystick(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (joyPointerId.current !== e.pointerId) return;
                updateJoystick(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (joyPointerId.current === e.pointerId) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                  resetJoystick();
                }
              }}
              onPointerCancel={resetJoystick}
              className="pointer-events-auto relative flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-cyan-400/45 bg-[#081629]/80 shadow-xl select-none sm:h-32 sm:w-32"
            >
              <div className="h-12 w-12 rounded-full border border-cyan-300/30 bg-cyan-400/10" />
              <div
                className="absolute h-12 w-12 rounded-full border-2 border-cyan-200 bg-cyan-400/90 shadow-lg"
                style={{
                  transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                }}
              />
              <span className="pointer-events-none absolute -bottom-5 text-[10px] font-bold tracking-wider text-cyan-200/80 uppercase">
                Move Pet
              </span>
            </div>

            {/* Center Combat Status Pill */}
            <div className="hidden max-w-sm flex-col items-center gap-1 md:flex">
              <div className="rounded-xl border border-slate-700/80 bg-[#081629]/88 px-3.5 py-1.5 text-center text-xs font-bold text-cyan-100">
                {hud.statusText}
              </div>
              <div className="text-[11px] font-semibold text-slate-300">
                WASD/Arrows Move · Space/J Strike · K/E Blast · Shift/L Guard
              </div>
            </div>

            {/* Right: 3 Tactile Combat Controls */}
            <div className="pointer-events-auto flex items-end gap-2">
              <button
                type="button"
                onClick={() => arenaRef.current?.guardDash()}
                disabled={hud.guardCooldown > 0}
                className={`flex h-14 min-w-[68px] flex-col items-center justify-center rounded-2xl border px-3 shadow-xl transition active:scale-95 sm:h-16 sm:min-w-[78px] ${
                  hud.guardActive
                    ? 'border-emerald-300 bg-emerald-500 text-slate-950'
                    : hud.guardCooldown > 0
                    ? 'border-slate-700 bg-[#081629]/85 text-slate-400'
                    : 'border-emerald-400/60 bg-[#0d2d28]/95 text-emerald-200 hover:border-emerald-300'
                }`}
              >
                <Shield className="h-5 w-5" />
                <span className="mt-0.5 text-[10px] font-black uppercase tabular-nums">
                  {hud.guardCooldown > 0 ? `${hud.guardCooldown}s` : 'Guard'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => arenaRef.current?.useSkill()}
                disabled={!hud.skillReady}
                className={`flex h-14 min-w-[72px] flex-col items-center justify-center rounded-2xl border px-3 shadow-xl transition active:scale-95 sm:h-16 sm:min-w-[84px] ${
                  hud.skillReady
                    ? 'border-amber-300 bg-amber-400 text-slate-950 hover:bg-amber-300'
                    : 'border-slate-700 bg-[#081629]/85 text-slate-500'
                }`}
              >
                <Zap className="h-5 w-5" />
                <span className="mt-0.5 text-[10px] font-black uppercase">
                  {pet.skillName.split(' ')[0]}
                </span>
              </button>

              <button
                type="button"
                onClick={() => arenaRef.current?.strike()}
                className="flex h-16 min-w-[76px] flex-col items-center justify-center rounded-2xl border border-cyan-300 bg-cyan-500 px-3.5 text-slate-950 shadow-xl transition hover:bg-cyan-400 active:scale-95 sm:h-[72px] sm:min-w-[90px]"
              >
                <Swords className="h-6 w-6" />
                <span className="mt-0.5 text-xs font-black uppercase">Strike</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Match Outcome Modal */}
      <AnimatePresence>
        {hud.outcome !== 'fighting' && (
          <motion.div
            key="pet-outcome-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/70 p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 6 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className="w-full max-w-md rounded-2xl border border-amber-400/50 bg-[#0a1a30] p-6 text-center shadow-2xl"
            >
              <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-400/20 px-3 py-1 text-xs font-black tracking-wider text-amber-300 uppercase">
                {hud.outcome === 'win' ? (
                  <>
                    <Trophy className="h-4 w-4" /> Arena Victory! +{enemyDef.reward} Coins
                  </>
                ) : (
                  <>
                    <Heart className="h-4 w-4 text-rose-400" /> Good Fight! +15 Coins
                  </>
                )}
              </div>

              <h3 className="text-2xl font-black text-white">
                {hud.outcome === 'win' ? `${enemyDef.name} Defeated!` : `${pet.name} Knocked Out`}
              </h3>
              <p className="mt-1.5 text-xs font-semibold text-cyan-200/80">{hud.statusText}</p>

              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.025 }}
                  whileTap={{ scale: 0.965 }}
                  onClick={() =>
                    handleSelectEnemy(
                      hud.outcome === 'win' && hasNextBoss
                        ? ENEMY_PETS[nextEnemyIdx + 1].id
                        : enemyId,
                    )
                  }
                  className="flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-black tracking-wide text-slate-950 uppercase transition-colors hover:bg-amber-300"
                >
                  <Swords className="h-4 w-4" />
                  {hud.outcome === 'win' && hasNextBoss
                    ? `Fight ${ENEMY_PETS[nextEnemyIdx + 1].name}`
                    : 'Rematch'}
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.025 }}
                  whileTap={{ scale: 0.965 }}
                  onClick={onClose}
                  className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-cyan-400/45 bg-[#0e223d] px-5 py-3 text-sm font-black text-cyan-100 uppercase transition-colors hover:border-cyan-300"
                >
                  <Sparkles className="h-4 w-4 text-cyan-300" />
                  Back to City
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
