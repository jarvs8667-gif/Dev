import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Lock, Sparkles, X } from 'lucide-react';
import {
  CHARACTERS,
  CharacterId,
  OUTFITS,
  OutfitId,
  PETS,
  PetId,
  SaveData,
  SKATEBOARDS,
  SkateboardId,
  VEHICLES,
  VehicleId,
} from '../game/types';

interface GarageModalProps {
  save: SaveData;
  onClose: () => void;
  onSelectOrUnlockCharacter: (id: CharacterId) => void;
  onSelectOrUnlockBoard: (id: SkateboardId) => void;
  onSelectOrUnlockVehicle: (id: VehicleId) => void;
  onSelectOrUnlockOutfit: (id: OutfitId) => void;
  onSelectOrUnlockPet: (id: PetId) => void;
}

type TabKey = 'characters' | 'outfits' | 'pets' | 'boards' | 'vehicles';

export const GarageModal: React.FC<GarageModalProps> = ({
  save,
  onClose,
  onSelectOrUnlockCharacter,
  onSelectOrUnlockBoard,
  onSelectOrUnlockVehicle,
  onSelectOrUnlockOutfit,
  onSelectOrUnlockPet,
}) => {
  const [tab, setTab] = useState<TabKey>('characters');

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3 sm:p-6"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.93, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 8 }}
        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-cyan-400/35 bg-[#0a1a30] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-700/70 px-5 py-4">
          <div>
            <h2 className="text-xl font-black tracking-tight text-white">SNOW CITY GARAGE</h2>
            <p className="text-xs text-cyan-200/80">
              Equip surfers, dress outfits, pets, skateboards & turbo vehicles
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-[#1a2234] px-3 py-1.5">
              <span className="h-3 w-3 rounded-full bg-amber-400" />
              <span className="tabular-nums text-sm font-black text-amber-300">
                {save.coins}
              </span>
            </div>
            <motion.button
              type="button"
              onClick={onClose}
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.94 }}
              aria-label="Close garage"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
            >
              <X className="h-5 w-5" />
            </motion.button>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-2 border-b border-slate-800 bg-[#081426] p-3 sm:grid-cols-5">
          {(
            [
              { key: 'characters', label: 'Surfers' },
              { key: 'outfits', label: 'Dress' },
              { key: 'pets', label: 'Pets' },
              { key: 'boards', label: 'Boards' },
              { key: 'vehicles', label: 'Vehicles' },
            ] as const
          ).map((t) => (
            <motion.button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              className={`min-h-[44px] rounded-xl px-2.5 py-2 text-xs font-extrabold tracking-wide uppercase transition-colors ${
                tab === t.key
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {t.label}
            </motion.button>
          ))}
        </div>

        {/* Content List */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
          {tab === 'characters' &&
            CHARACTERS.map((char) => {
              const unlocked = save.unlockedCharacters.includes(char.id);
              const selected = save.selectedCharacter === char.id;
              const canAfford = save.coins >= char.price;

              return (
                <div
                  key={char.id}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                    selected
                      ? 'border-cyan-400 bg-[#102948]'
                      : 'border-slate-700/70 bg-[#0e2038]'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 font-black text-slate-950"
                      style={{ backgroundColor: char.auraHex }}
                    >
                      {char.name[0]}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-black text-white">{char.name}</span>
                        <span className="text-xs font-semibold text-slate-400">{char.title}</span>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                        <Sparkles className="h-3.5 w-3.5" />
                        Effect: {char.effectLabel}
                      </div>
                    </div>
                  </div>

                  <motion.button
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onSelectOrUnlockCharacter(char.id)}
                    whileHover={unlocked || canAfford ? { scale: 1.025 } : undefined}
                    whileTap={unlocked || canAfford ? { scale: 0.96 } : undefined}
                    className={`flex min-h-[44px] min-w-[128px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black uppercase transition-colors ${
                      selected
                        ? 'bg-emerald-500 text-slate-950'
                        : unlocked
                        ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                        : canAfford
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                    }`}
                  >
                    {selected ? (
                      <>
                        <Check className="h-4 w-4" /> Equipped
                      </>
                    ) : unlocked ? (
                      'Equip'
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" /> {char.price} Coins
                      </>
                    )}
                  </motion.button>
                </div>
              );
            })}

          {tab === 'outfits' &&
            OUTFITS.map((outfit) => {
              const unlocked = save.unlockedOutfits.includes(outfit.id);
              const selected = save.selectedOutfit === outfit.id;
              const canAfford = save.coins >= outfit.price;

              return (
                <div
                  key={outfit.id}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                    selected
                      ? 'border-cyan-400 bg-[#102948]'
                      : 'border-slate-700/70 bg-[#0e2038]'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 text-xs font-black text-slate-950"
                      style={{ backgroundColor: outfit.badgeHex }}
                    >
                      DRESS
                    </div>
                    <div>
                      <div className="text-base font-black text-white">{outfit.name}</div>
                      <p className="mt-1 text-xs text-slate-300">{outfit.subtitle}</p>
                    </div>
                  </div>

                  <motion.button
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onSelectOrUnlockOutfit(outfit.id)}
                    whileHover={unlocked || canAfford ? { scale: 1.025 } : undefined}
                    whileTap={unlocked || canAfford ? { scale: 0.96 } : undefined}
                    className={`flex min-h-[44px] min-w-[128px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black uppercase transition-colors ${
                      selected
                        ? 'bg-emerald-500 text-slate-950'
                        : unlocked
                        ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                        : canAfford
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                    }`}
                  >
                    {selected ? (
                      <>
                        <Check className="h-4 w-4" /> Equipped
                      </>
                    ) : unlocked ? (
                      'Equip'
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" /> {outfit.price} Coins
                      </>
                    )}
                  </motion.button>
                </div>
              );
            })}

          {tab === 'pets' &&
            PETS.map((pet) => {
              const unlocked = save.unlockedPets.includes(pet.id);
              const selected = save.selectedPet === pet.id;
              const canAfford = save.coins >= pet.price;

              return (
                <div
                  key={pet.id}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                    selected
                      ? 'border-cyan-400 bg-[#102948]'
                      : 'border-slate-700/70 bg-[#0e2038]'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 text-xs font-black text-slate-950"
                      style={{ backgroundColor: pet.badgeHex }}
                    >
                      PET
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-black text-white">{pet.name}</span>
                        <span className="text-xs font-semibold text-slate-400">{pet.title}</span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-cyan-300">
                        Arena: {pet.skillName} · {pet.maxHp} HP / {pet.atk} ATK
                      </p>
                    </div>
                  </div>

                  <motion.button
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onSelectOrUnlockPet(pet.id)}
                    whileHover={unlocked || canAfford ? { scale: 1.025 } : undefined}
                    whileTap={unlocked || canAfford ? { scale: 0.96 } : undefined}
                    className={`flex min-h-[44px] min-w-[128px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black uppercase transition-colors ${
                      selected
                        ? 'bg-emerald-500 text-slate-950'
                        : unlocked
                        ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                        : canAfford
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                    }`}
                  >
                    {selected ? (
                      <>
                        <Check className="h-4 w-4" /> Equipped
                      </>
                    ) : unlocked ? (
                      'Equip'
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" /> {pet.price} Coins
                      </>
                    )}
                  </motion.button>
                </div>
              );
            })}

          {tab === 'boards' &&
            SKATEBOARDS.map((board) => {
              const unlocked = save.unlockedBoards.includes(board.id);
              const selected = save.selectedBoard === board.id;
              const canAfford = save.coins >= board.price;

              return (
                <div
                  key={board.id}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                    selected
                      ? 'border-cyan-400 bg-[#102948]'
                      : 'border-slate-700/70 bg-[#0e2038]'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-black text-white">{board.name}</span>
                      {board.isHover && (
                        <span className="rounded bg-amber-400/20 px-2 py-0.5 text-[10px] font-black text-amber-300 uppercase">
                          Mag-Lev
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-300">{board.subtitle}</p>
                  </div>

                  <motion.button
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onSelectOrUnlockBoard(board.id)}
                    whileHover={unlocked || canAfford ? { scale: 1.025 } : undefined}
                    whileTap={unlocked || canAfford ? { scale: 0.96 } : undefined}
                    className={`flex min-h-[44px] min-w-[128px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black uppercase transition-colors ${
                      selected
                        ? 'bg-emerald-500 text-slate-950'
                        : unlocked
                        ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                        : canAfford
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                    }`}
                  >
                    {selected ? (
                      <>
                        <Check className="h-4 w-4" /> Equipped
                      </>
                    ) : unlocked ? (
                      'Equip'
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" /> {board.price} Coins
                      </>
                    )}
                  </motion.button>
                </div>
              );
            })}

          {tab === 'vehicles' &&
            VEHICLES.map((vehicle) => {
              const unlocked = save.unlockedVehicles.includes(vehicle.id);
              const selected = save.selectedVehicle === vehicle.id;
              const canAfford = save.coins >= vehicle.price;

              return (
                <div
                  key={vehicle.id}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                    selected
                      ? 'border-cyan-400 bg-[#102948]'
                      : 'border-slate-700/70 bg-[#0e2038]'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-black text-white">{vehicle.name}</span>
                      <span className="rounded bg-cyan-400/20 px-2 py-0.5 text-[10px] font-black text-cyan-300">
                        +{Math.round((vehicle.speedBonus - 1) * 100)}% SPD
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">{vehicle.subtitle}</p>
                  </div>

                  <motion.button
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onSelectOrUnlockVehicle(vehicle.id)}
                    whileHover={unlocked || canAfford ? { scale: 1.025 } : undefined}
                    whileTap={unlocked || canAfford ? { scale: 0.96 } : undefined}
                    className={`flex min-h-[44px] min-w-[128px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black uppercase transition-colors ${
                      selected
                        ? 'bg-emerald-500 text-slate-950'
                        : unlocked
                        ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                        : canAfford
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                    }`}
                  >
                    {selected ? (
                      <>
                        <Check className="h-4 w-4" /> Equipped
                      </>
                    ) : unlocked ? (
                      'Equip'
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" /> {vehicle.price} Coins
                      </>
                    )}
                  </motion.button>
                </div>
              );
            })}
        </div>
      </motion.div>
    </motion.div>
  );
};
