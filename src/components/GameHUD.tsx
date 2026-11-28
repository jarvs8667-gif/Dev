import React from 'react';
import {
  CloudSnow,
  Flame,
  HeartPulse,
  Magnet,
  Moon,
  Pause,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { HudSnapshot, VEHICLES, VehicleId, WeatherType } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  selectedVehicle: VehicleId;
  onToggleMute: () => void;
  onPause: () => void;
  onActivateVehicle: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  selectedVehicle,
  onToggleMute,
  onPause,
  onActivateVehicle,
}) => {
  const vehicleReady = !hud.inVehicle && hud.turboCharge >= 100;
  const canToggleRide = hud.inVehicle || vehicleReady;
  const vName = VEHICLES.find((v) => v.id === selectedVehicle)?.name || 'Vehicle';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Status Row */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Score, Distance & Multiplier */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2.5 rounded-xl border border-cyan-400/25 bg-[#081629]/85 px-3.5 py-2 shadow-lg">
            <div>
              <div className="text-[10px] font-bold tracking-wider text-cyan-300/80 uppercase">
                Score
              </div>
              <div className="tabular-nums text-xl leading-none font-black text-white sm:text-2xl">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div className="h-7 w-px bg-cyan-400/20" />
            <div>
              <div className="text-[10px] font-bold tracking-wider text-slate-300/80 uppercase">
                Dist
              </div>
              <div className="tabular-nums text-sm leading-none font-bold text-cyan-100 sm:text-base">
                {hud.distance}m
              </div>
            </div>
            <div className="ml-1 rounded-lg bg-amber-400/20 px-2 py-1 text-xs font-black text-amber-300 tabular-nums">
              x{hud.multiplier}
            </div>
          </div>

          {/* Active Route / Power-Up Indicators */}
          <div className="flex flex-wrap items-center gap-1.5">
            {hud.routeMode !== 'main' && (
              <div className="flex items-center gap-1.5 rounded-lg border border-cyan-300/50 bg-[#0b2a4a]/90 px-2.5 py-1 text-xs font-extrabold tracking-wide text-cyan-200">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                {hud.routeMode === 'skybridge' ? 'SKYBRIDGE SHORTCUT' : 'ICE TUNNEL EXPRESS'}
              </div>
            )}
            {hud.medkitsDelivered > 0 && (
              <div className="flex items-center gap-1 rounded-lg border border-rose-400/50 bg-[#2c0d19]/90 px-2 py-1 text-xs font-bold text-rose-200 tabular-nums">
                <HeartPulse className="h-3.5 w-3.5 text-rose-400" />
                MED-KIT x{hud.medkitsDelivered}
              </div>
            )}
            {hud.shieldActive && (
              <div className="flex items-center gap-1 rounded-lg border border-sky-400/50 bg-[#0b2742]/90 px-2 py-1 text-xs font-bold text-sky-200">
                <Shield className="h-3.5 w-3.5 text-sky-300" />
                SHIELD
              </div>
            )}
            {hud.magnetTimer > 0 && (
              <div className="flex items-center gap-1 rounded-lg border border-rose-400/50 bg-[#2d1225]/90 px-2 py-1 text-xs font-bold text-rose-200 tabular-nums">
                <Magnet className="h-3.5 w-3.5 text-rose-300" />
                {hud.magnetTimer}s
              </div>
            )}
            {hud.jetpackTimer > 0 && (
              <div className="flex items-center gap-1 rounded-lg border border-orange-400/50 bg-[#2e180c]/90 px-2 py-1 text-xs font-bold text-orange-200 tabular-nums">
                <Flame className="h-3.5 w-3.5 text-orange-300" />
                {hud.jetpackTimer}s
              </div>
            )}
            {hud.inVehicle && (
              <div className="flex items-center gap-1 rounded-lg border border-amber-400/60 bg-[#2b2009]/90 px-2.5 py-1 text-xs font-extrabold text-amber-200 tabular-nums">
                <Zap className="h-3.5 w-3.5 text-amber-300" />
                {vName.toUpperCase()} · {hud.vehicleTimer}s
              </div>
            )}
          </div>
        </div>

        {/* Top-Right: Frost Coins + Audio & Pause Buttons */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-400/35 bg-[#081629]/85 px-3 py-1.5 shadow-lg">
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" fill="#FACC15" stroke="#FEF08A" strokeWidth="2" />
              <path d="M12 6V18M6 12H18M8 8L16 16M16 8L8 16" stroke="#0F172A" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span className="tabular-nums text-base font-black text-amber-300">
              {hud.runCoins}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-600/60 bg-[#081629]/85 text-slate-200 shadow-lg transition hover:border-cyan-400 hover:text-white active:scale-95"
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-600/60 bg-[#081629]/85 text-slate-200 shadow-lg transition hover:border-cyan-400 hover:text-white active:scale-95"
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Transient Event Banner (Top-Center, non-blocking) */}
      {hud.bannerText && (
        <div className="pointer-events-none mx-auto -mt-12 flex items-center justify-center">
          <div
            className={`rounded-xl border px-4 py-1.5 text-center text-xs font-black tracking-widest uppercase shadow-xl sm:text-sm ${
              hud.bannerColor === 'gold'
                ? 'border-amber-300/70 bg-[#2a1f08]/90 text-amber-200'
                : hud.bannerColor === 'violet'
                ? 'border-fuchsia-300/70 bg-[#240d2b]/90 text-fuchsia-200'
                : 'border-cyan-300/70 bg-[#08243d]/90 text-cyan-100'
            }`}
          >
            {hud.bannerText}
          </div>
        </div>
      )}

      {/* Bottom Perimeter: Speed + Weather Readout (Left) + Ergonomic Vehicle/Board Toggle (Right) */}
      <div className="flex items-end justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="rounded-xl border border-slate-700/60 bg-[#081629]/80 px-3 py-1.5 text-xs font-bold text-slate-300 tabular-nums">
            <span className="text-cyan-300">{hud.speedKmh}</span> km/h
          </div>
          <WeatherBadge weather={hud.weather} />
        </div>

        <div className="pointer-events-auto">
          <button
            type="button"
            onClick={onActivateVehicle}
            disabled={!canToggleRide}
            className={`flex min-h-[52px] items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-sm font-black tracking-wide uppercase shadow-xl transition active:scale-95 ${
              hud.inVehicle
                ? 'border-amber-300 bg-[#2f2008]/95 text-amber-200 hover:border-cyan-300'
                : vehicleReady
                ? 'border-cyan-300 bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                : 'border-slate-700 bg-[#081629]/85 text-slate-400'
            }`}
          >
            <Zap className={`h-5 w-5 ${vehicleReady ? 'text-slate-950' : 'text-cyan-400'}`} />
            {hud.inVehicle ? (
              <span className="tabular-nums">BOARD ({hud.vehicleTimer}s)</span>
            ) : vehicleReady ? (
              <span>DRIVE {vName.split(' ')[0]}!</span>
            ) : (
              <span className="tabular-nums">TURBO {hud.turboCharge}%</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

const WeatherBadge: React.FC<{ weather: WeatherType }> = ({ weather }) => {
  if (weather === 'blizzard') {
    return (
      <div className="flex items-center gap-1.5 rounded-xl border border-sky-300/45 bg-[#12263f]/85 px-2.5 py-1.5 text-xs font-extrabold text-sky-100">
        <Wind className="h-3.5 w-3.5 text-cyan-300" />
        Blizzard
      </div>
    );
  }
  if (weather === 'clear') {
    return (
      <div className="flex items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-[#0b1830]/85 px-2.5 py-1.5 text-xs font-extrabold text-indigo-100">
        <Moon className="h-3.5 w-3.5 text-amber-300" />
        Clear Sky
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-[#081629]/85 px-2.5 py-1.5 text-xs font-extrabold text-cyan-100">
      <CloudSnow className="h-3.5 w-3.5 text-cyan-300" />
      Snowfall
    </div>
  );
};
