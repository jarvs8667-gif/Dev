import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Play,
  RotateCcw,
  SlidersHorizontal,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { DailyMissionsCard } from './components/DailyMissionsCard';
import { GameHUD } from './components/GameHUD';
import { GarageModal } from './components/GarageModal';
import { PetFightModal } from './components/PetFightModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SoundEngine } from './game/audio';
import { applyRunStatsToMissions, generateDailyMissions, getTodayDateKey } from './game/missions';
import { SnowCityEngine } from './game/SnowCityEngine';
import { loadSaveData, persistSaveData } from './game/storage';
import {
  CHARACTERS,
  CharacterId,
  GamePhase,
  HudSnapshot,
  OUTFITS,
  OutfitId,
  PETS,
  PetId,
  RunStats,
  SaveData,
  SKATEBOARDS,
  SkateboardId,
  VEHICLES,
  VehicleId,
} from './game/types';
import { useOnlineStatus } from './hooks/useOnlineStatus';

const INITIAL_HUD: HudSnapshot = {
  score: 0,
  distance: 0,
  runCoins: 0,
  multiplier: 1,
  turboCharge: 100,
  inVehicle: false,
  vehicleTimer: 0,
  shieldActive: false,
  magnetTimer: 0,
  jetpackTimer: 0,
  routeMode: 'main',
  shortcutsTaken: 0,
  medkitsDelivered: 0,
  bannerText: null,
  bannerColor: 'cyan',
  speedKmh: 76,
  isNewBest: false,
  weather: 'light_snow',
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SnowCityEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [garageOpen, setGarageOpen] = useState(false);
  const [petFightOpen, setPetFightOpen] = useState(false);
  const [lastRun, setLastRun] = useState<RunStats | null>(null);

  const isOnline = useOnlineStatus();

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSaveData(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initialSave = loadSaveData();
    const sound = new SoundEngine(initialSave.muted);
    soundRef.current = sound;

    const engine = new SnowCityEngine(
      mount,
      sound,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onPhaseChange: (nextPhase) => setPhase(nextPhase),
        onGameOver: (stats) => {
          setLastRun(stats);
          const today = getTodayDateKey();
          updateSave((prev) => {
            const baseMissions =
              prev.dailyMissionsDate === today ? prev.dailyMissions : generateDailyMissions();
            return {
              ...prev,
              coins: prev.coins + stats.coinsEarned,
              highScore: Math.max(prev.highScore, stats.score),
              bestDistance: Math.max(prev.bestDistance, stats.distance),
              dailyMissionsDate: today,
              dailyMissions: applyRunStatsToMissions(baseMissions, stats),
            };
          });
        },
      },
      {
        charId: initialSave.selectedCharacter,
        boardId: initialSave.selectedBoard,
        vehicleId: initialSave.selectedVehicle,
        outfitId: initialSave.selectedOutfit,
        petId: initialSave.selectedPet,
        highScore: initialSave.highScore,
      },
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      sound.dispose();
      engineRef.current = null;
      soundRef.current = null;
    };
  }, [updateSave]);

  useEffect(() => {
    engineRef.current?.setSuspended(petFightOpen);
  }, [petFightOpen]);

  const handleStartRun = useCallback(() => {
    setGarageOpen(false);
    setPetFightOpen(false);
    setLastRun(null);
    engineRef.current?.startRun();
  }, []);

  const handleToggleMute = useCallback(() => {
    updateSave((prev) => {
      const nextMuted = !prev.muted;
      soundRef.current?.setMuted(nextMuted);
      return { ...prev, muted: nextMuted };
    });
  }, [updateSave]);

  // Enter / Space shortcut on Title or Game Over screens
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (garageOpen || petFightOpen) return;
      if ((phase === 'title' || phase === 'gameover') && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleStartRun();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, garageOpen, petFightOpen, handleStartRun]);

  const syncEngineLoadout = (next: SaveData) => {
    engineRef.current?.setLoadout(
      next.selectedCharacter,
      next.selectedBoard,
      next.selectedVehicle,
      next.selectedOutfit,
      next.selectedPet,
    );
  };

  const handleSelectOrUnlockCharacter = (id: CharacterId) => {
    const def = CHARACTERS.find((c) => c.id === id);
    if (!def) return;
    updateSave((prev) => {
      const unlocked = prev.unlockedCharacters.includes(id);
      if (!unlocked && prev.coins < def.price) return prev;
      const next: SaveData = {
        ...prev,
        coins: unlocked ? prev.coins : prev.coins - def.price,
        unlockedCharacters: unlocked ? prev.unlockedCharacters : [...prev.unlockedCharacters, id],
        selectedCharacter: id,
      };
      syncEngineLoadout(next);
      return next;
    });
  };

  const handleSelectOrUnlockBoard = (id: SkateboardId) => {
    const def = SKATEBOARDS.find((b) => b.id === id);
    if (!def) return;
    updateSave((prev) => {
      const unlocked = prev.unlockedBoards.includes(id);
      if (!unlocked && prev.coins < def.price) return prev;
      const next: SaveData = {
        ...prev,
        coins: unlocked ? prev.coins : prev.coins - def.price,
        unlockedBoards: unlocked ? prev.unlockedBoards : [...prev.unlockedBoards, id],
        selectedBoard: id,
      };
      syncEngineLoadout(next);
      return next;
    });
  };

  const handleSelectOrUnlockVehicle = (id: VehicleId) => {
    const def = VEHICLES.find((v) => v.id === id);
    if (!def) return;
    updateSave((prev) => {
      const unlocked = prev.unlockedVehicles.includes(id);
      if (!unlocked && prev.coins < def.price) return prev;
      const next: SaveData = {
        ...prev,
        coins: unlocked ? prev.coins : prev.coins - def.price,
        unlockedVehicles: unlocked ? prev.unlockedVehicles : [...prev.unlockedVehicles, id],
        selectedVehicle: id,
      };
      syncEngineLoadout(next);
      return next;
    });
  };

  const handleSelectOrUnlockOutfit = (id: OutfitId) => {
    const def = OUTFITS.find((o) => o.id === id);
    if (!def) return;
    updateSave((prev) => {
      const unlocked = prev.unlockedOutfits.includes(id);
      if (!unlocked && prev.coins < def.price) return prev;
      const next: SaveData = {
        ...prev,
        coins: unlocked ? prev.coins : prev.coins - def.price,
        unlockedOutfits: unlocked ? prev.unlockedOutfits : [...prev.unlockedOutfits, id],
        selectedOutfit: id,
      };
      syncEngineLoadout(next);
      return next;
    });
  };

  const handleSelectOrUnlockPet = (id: PetId) => {
    const def = PETS.find((p) => p.id === id);
    if (!def) return;
    updateSave((prev) => {
      const unlocked = prev.unlockedPets.includes(id);
      if (!unlocked && prev.coins < def.price) return prev;
      const next: SaveData = {
        ...prev,
        coins: unlocked ? prev.coins : prev.coins - def.price,
        unlockedPets: unlocked ? prev.unlockedPets : [...prev.unlockedPets, id],
        selectedPet: id,
      };
      syncEngineLoadout(next);
      return next;
    });
  };

  const handlePetFightReward = useCallback(
    (bonusCoins: number) => {
      updateSave((prev) => ({
        ...prev,
        coins: prev.coins + bonusCoins,
      }));
    },
    [updateSave],
  );

  const handleClaimMission = useCallback(
    (missionId: string) => {
      soundRef.current?.unlock();
      soundRef.current?.playTrick();
      updateSave((prev) => {
        let bonus = 0;
        const nextMissions = prev.dailyMissions.map((m) => {
          if (m.id === missionId && !m.claimed && m.progress >= m.target) {
            bonus = m.reward;
            return { ...m, claimed: true };
          }
          return m;
        });
        if (bonus === 0) return prev;
        return {
          ...prev,
          coins: prev.coins + bonus,
          dailyMissions: nextMissions,
        };
      });
    },
    [updateSave],
  );

  const readyToClaimCount = save.dailyMissions.filter(
    (m) => !m.claimed && m.progress >= m.target,
  ).length;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#081526]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="fixed inset-0 h-full w-full" />

      {/* TITLE SCREEN */}
      <AnimatePresence>
        {phase === 'title' && (
          <motion.div
            key="title-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6"
          >
            {/* Top Bar: Best Score, Coins, Audio & Offline Badge */}
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="flex items-start justify-between gap-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                {save.highScore > 0 && (
                  <div className="flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-[#081629]/85 px-3 py-1.5 text-xs font-bold text-cyan-100 tabular-nums">
                    <Trophy className="h-4 w-4 text-amber-300" />
                    BEST {save.highScore.toLocaleString()}
                  </div>
                )}
                <div className="flex items-center gap-2 rounded-xl border border-amber-400/35 bg-[#081629]/85 px-3 py-1.5 text-xs font-black text-amber-300 tabular-nums">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  {save.coins} COINS
                </div>
                {!isOnline && (
                  <div className="flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-[#08241d]/90 px-3 py-1.5 text-xs font-bold text-emerald-200">
                    <WifiOff className="h-3.5 w-3.5" />
                    OFFLINE READY
                  </div>
                )}
              </div>

              <div className="pointer-events-auto flex items-center gap-2">
                <PWAInstallButton />
                <motion.button
                  type="button"
                  onClick={handleToggleMute}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                  aria-label={save.muted ? 'Unmute audio' : 'Mute audio'}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-600/60 bg-[#081629]/85 text-slate-200 transition-colors hover:border-cyan-400 hover:text-white"
                >
                  {save.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                </motion.button>
              </div>
            </motion.div>

            {/* Bespoke SVG Title Lockup over calm sky negative space */}
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26, delay: 0.04 }}
              className="mx-auto -mt-8 flex flex-col items-center text-center sm:-mt-16"
            >
              <svg
                viewBox="0 0 540 130"
                className="h-auto w-[300px] drop-shadow-[0_6px_18px_rgba(0,0,0,0.65)] sm:w-[460px]"
                aria-label="Slid Surfers: Snow City"
              >
                <defs>
                  <linearGradient id="titleIce" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="55%" stopColor="#67e8f9" />
                    <stop offset="100%" stopColor="#0284c7" />
                  </linearGradient>
                  <linearGradient id="titleGold" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="100%" stopColor="#f59e0b" />
                  </linearGradient>
                </defs>
                <text
                  x="270"
                  y="64"
                  textAnchor="middle"
                  fill="url(#titleIce)"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  fontWeight="900"
                  fontSize="56"
                  letterSpacing="3"
                >
                  SLID SURFERS
                </text>
                <path
                  d="M72 80H468"
                  stroke="#38bdf8"
                  strokeWidth="3"
                  strokeLinecap="round"
                  opacity="0.7"
                />
                <text
                  x="270"
                  y="112"
                  textAnchor="middle"
                  fill="url(#titleGold)"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  fontWeight="800"
                  fontSize="24"
                  letterSpacing="9"
                >
                  SNOW CITY OPEN RUN
                </text>
              </svg>
            </motion.div>

            {/* Bottom Section: Daily Missions + Action Dock */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28, delay: 0.08 }}
              className="pointer-events-auto flex w-full flex-col gap-3 pb-1 md:flex-row md:items-end md:justify-between"
            >
              <div className="mx-auto w-full max-w-md md:mx-0 md:max-w-[330px]">
                <DailyMissionsCard
                  missions={save.dailyMissions}
                  onClaimReward={handleClaimMission}
                />
              </div>

              <div className="mx-auto flex w-full max-w-md flex-col items-center gap-2.5 md:mx-0">
                <div className="flex w-full items-center gap-2.5">
                  <motion.button
                    type="button"
                    onClick={handleStartRun}
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    whileHover={{ scale: 1.025 }}
                    whileTap={{ scale: 0.965 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 26 }}
                    className="flex min-h-[54px] flex-1 items-center justify-center gap-2 rounded-2xl bg-cyan-400 px-5 py-3.5 text-base font-black tracking-wider text-slate-950 uppercase shadow-xl transition-colors hover:bg-cyan-300"
                  >
                    <Play className="h-5 w-5 fill-slate-950" />
                    Start Run
                  </motion.button>

                  <motion.button
                    type="button"
                    onClick={() => setPetFightOpen(true)}
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.965 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 26, delay: 0.04 }}
                    className="flex min-h-[54px] items-center justify-center gap-1.5 rounded-2xl border border-amber-400/55 bg-[#291e08]/95 px-4 py-3.5 text-xs font-black tracking-wide text-amber-200 uppercase shadow-xl transition-colors hover:border-amber-300 hover:bg-[#38290b] sm:text-sm"
                  >
                    <Swords className="h-4 w-4 text-amber-300" />
                    Pet Fight
                  </motion.button>

                  <motion.button
                    type="button"
                    onClick={() => setGarageOpen(true)}
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.965 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 26, delay: 0.08 }}
                    className="flex min-h-[54px] items-center justify-center gap-1.5 rounded-2xl border border-cyan-400/45 bg-[#081629]/90 px-4 py-3.5 text-xs font-black tracking-wide text-cyan-100 uppercase shadow-xl transition-colors hover:border-cyan-300 hover:bg-[#0f2745] sm:text-sm"
                  >
                    <SlidersHorizontal className="h-4 w-4 text-cyan-300" />
                    Garage
                  </motion.button>
                </div>

                <p className="rounded-lg bg-[#081629]/80 px-3 py-1 text-center text-[11px] font-medium tracking-wide text-slate-300">
                  Swipe / WASD Move · Up/Space Jump · Down Slide · Double-Tap/E Board↔Vehicle
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ACTIVE GAMEPLAY HUD */}
      {phase === 'playing' && (
        <GameHUD
          hud={hud}
          muted={save.muted}
          selectedVehicle={save.selectedVehicle}
          onToggleMute={handleToggleMute}
          onPause={() => engineRef.current?.pause()}
          onActivateVehicle={() => engineRef.current?.activateVehicle()}
        />
      )}

      {/* PAUSE MODAL */}
      <AnimatePresence>
        {phase === 'paused' && (
          <motion.div
            key="pause-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 6 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className="w-full max-w-sm rounded-2xl border border-cyan-400/35 bg-[#0a1a30] p-6 text-center shadow-2xl"
            >
              <h2 className="text-2xl font-black tracking-wide text-white">PAUSED</h2>
              <p className="mt-1 text-xs font-semibold text-cyan-200/80 tabular-nums">
                {hud.score.toLocaleString()} pts · {hud.distance}m · {hud.runCoins} coins
              </p>

              <div className="mt-6 flex flex-col gap-3">
                <motion.button
                  type="button"
                  onClick={() => engineRef.current?.resume()}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-cyan-400 py-3 text-sm font-black tracking-wider text-slate-950 uppercase transition-colors hover:bg-cyan-300"
                >
                  <Play className="h-4 w-4 fill-slate-950" />
                  Resume Run
                </motion.button>
                <motion.button
                  type="button"
                  onClick={handleToggleMute}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-800/80 py-2.5 text-sm font-bold text-slate-200 transition-colors hover:bg-slate-800"
                >
                  {save.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  {save.muted ? 'Sound: Muted' : 'Sound: On'}
                </motion.button>
                <motion.button
                  type="button"
                  onClick={() => engineRef.current?.returnToTitle()}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  className="min-h-[46px] rounded-xl border border-slate-700 bg-[#081322] py-2.5 text-sm font-bold text-slate-300 transition-colors hover:text-white"
                >
                  Quit to Title
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* GAME OVER MODAL */}
      <AnimatePresence>
        {phase === 'gameover' && lastRun && (
          <motion.div
            key="gameover-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 6 }}
              transition={{ type: 'spring', stiffness: 400, damping: 29 }}
              className="w-full max-w-md rounded-2xl border border-cyan-400/35 bg-[#0a1a30] p-6 text-center shadow-2xl"
            >
              {lastRun.isNewBest && (
                <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-400/20 px-3 py-1 text-xs font-black tracking-wider text-amber-300 uppercase">
                  <Trophy className="h-3.5 w-3.5" /> New High Score!
                </div>
              )}
              <h2 className="text-2xl font-black tracking-tight text-white">RUN COMPLETE</h2>

              <div className="mt-4 grid grid-cols-2 gap-3 text-left">
                <div className="rounded-xl border border-slate-700/70 bg-[#0e213a] p-3">
                  <div className="text-[11px] font-bold text-cyan-300/80 uppercase">Score</div>
                  <div className="tabular-nums text-xl font-black text-white">
                    {lastRun.score.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-700/70 bg-[#0e213a] p-3">
                  <div className="text-[11px] font-bold text-cyan-300/80 uppercase">Distance</div>
                  <div className="tabular-nums text-xl font-black text-white">
                    {lastRun.distance}m
                  </div>
                </div>
                <div className="rounded-xl border border-slate-700/70 bg-[#0e213a] p-3">
                  <div className="text-[11px] font-bold text-amber-300/80 uppercase">Coins Earned</div>
                  <div className="tabular-nums text-xl font-black text-amber-300">
                    +{lastRun.coinsEarned}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-700/70 bg-[#0e213a] p-3">
                  <div className="text-[11px] font-bold text-sky-300/80 uppercase">Shortcuts</div>
                  <div className="tabular-nums text-xl font-black text-sky-200">
                    {lastRun.shortcutsTaken}
                  </div>
                </div>
              </div>

              {readyToClaimCount > 0 && (
                <div className="mt-3 rounded-xl border border-amber-400/50 bg-[#251c08] px-3 py-2 text-xs font-extrabold text-amber-200">
                  {readyToClaimCount} Daily Mission{readyToClaimCount > 1 ? 's' : ''} complete! Claim bonus coins on the Title screen.
                </div>
              )}

              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <motion.button
                  type="button"
                  onClick={handleStartRun}
                  whileHover={{ scale: 1.025 }}
                  whileTap={{ scale: 0.965 }}
                  className="flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-3 text-sm font-black tracking-wider text-slate-950 uppercase transition-colors hover:bg-cyan-300"
                >
                  <RotateCcw className="h-4 w-4" />
                  Run Again
                </motion.button>
                <motion.button
                  type="button"
                  onClick={() => setPetFightOpen(true)}
                  whileHover={{ scale: 1.025 }}
                  whileTap={{ scale: 0.965 }}
                  className="flex min-h-[50px] items-center justify-center gap-1.5 rounded-xl border border-amber-400/50 bg-[#291e08] px-3.5 py-3 text-sm font-black text-amber-200 uppercase transition-colors hover:border-amber-300"
                >
                  <Swords className="h-4 w-4 text-amber-300" />
                  Pet Fight
                </motion.button>
                <motion.button
                  type="button"
                  onClick={() => setGarageOpen(true)}
                  whileHover={{ scale: 1.025 }}
                  whileTap={{ scale: 0.965 }}
                  className="flex min-h-[50px] items-center justify-center gap-1.5 rounded-xl border border-cyan-400/45 bg-[#0e223d] px-3.5 py-3 text-sm font-black text-cyan-100 uppercase transition-colors hover:border-cyan-300"
                >
                  <SlidersHorizontal className="h-4 w-4 text-cyan-300" />
                  Garage
                </motion.button>
                <motion.button
                  type="button"
                  onClick={() => engineRef.current?.returnToTitle()}
                  whileHover={{ scale: 1.025 }}
                  whileTap={{ scale: 0.965 }}
                  className="min-h-[50px] rounded-xl border border-slate-700 bg-[#081322] px-3.5 py-3 text-sm font-bold text-slate-300 transition-colors hover:text-white"
                >
                  Title
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* GARAGE / LOADOUT MODAL */}
      <AnimatePresence>
        {garageOpen && (
          <GarageModal
            key="garage-modal"
            save={save}
            onClose={() => setGarageOpen(false)}
            onSelectOrUnlockCharacter={handleSelectOrUnlockCharacter}
            onSelectOrUnlockBoard={handleSelectOrUnlockBoard}
            onSelectOrUnlockVehicle={handleSelectOrUnlockVehicle}
            onSelectOrUnlockOutfit={handleSelectOrUnlockOutfit}
            onSelectOrUnlockPet={handleSelectOrUnlockPet}
          />
        )}
      </AnimatePresence>

      {/* PET FIGHT ARENA MINI-GAME */}
      <AnimatePresence>
        {petFightOpen && (
          <PetFightModal
            key="pet-fight-modal"
            selectedPet={save.selectedPet}
            coins={save.coins}
            sound={soundRef.current}
            onWinCoins={handlePetFightReward}
            onClose={() => setPetFightOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
