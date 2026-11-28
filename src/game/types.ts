export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type CharacterId = 'kai' | 'nova' | 'blaze';
export type SkateboardId = 'frostbite' | 'solarflare' | 'cybercarve';
export type VehicleId = 'snowmobile' | 'icebuggy' | 'cryojet';

export type RouteMode = 'main' | 'skybridge' | 'icetunnel';

export type PowerUpType = 'magnet' | 'shield' | 'jetpack' | 'vehicle' | 'medkit';

export type OutfitId = 'parka' | 'medic' | 'temple_gold' | 'cyber_neon';
export type PetId = 'wolf' | 'penguin' | 'dragon';

export interface OutfitDef {
  id: OutfitId;
  name: string;
  subtitle: string;
  price: number;
  primaryColor: number;
  trimColor: number;
  badgeHex: string;
}

export interface PetDef {
  id: PetId;
  name: string;
  title: string;
  skillName: string;
  bonusLabel: string;
  price: number;
  bodyColor: number;
  accentColor: number;
  maxHp: number;
  atk: number;
  badgeHex: string;
}

export const OUTFITS: OutfitDef[] = [
  {
    id: 'parka',
    name: 'Arctic Parka',
    subtitle: 'Insulated snow-city street wear',
    price: 0,
    primaryColor: 0x0ea5e9,
    trimColor: 0x38bdf8,
    badgeHex: '#38bdf8',
  },
  {
    id: 'medic',
    name: 'Hospital Medic Suit',
    subtitle: 'Rescue responder gear with red cross',
    price: 90,
    primaryColor: 0xf8fafc,
    trimColor: 0xef4444,
    badgeHex: '#ef4444',
  },
  {
    id: 'temple_gold',
    name: 'Relic Temple Armor',
    subtitle: 'Ancient gold & obsidian runner plates',
    price: 180,
    primaryColor: 0x1e293b,
    trimColor: 0xfacc15,
    badgeHex: '#facc15',
  },
  {
    id: 'cyber_neon',
    name: 'Cyber Neon Coat',
    subtitle: 'Electric prism street cloak',
    price: 260,
    primaryColor: 0x312e81,
    trimColor: 0xe879f9,
    badgeHex: '#e879f9',
  },
];

export const PETS: PetDef[] = [
  {
    id: 'wolf',
    name: 'Frost Wolf',
    title: 'Glacier Stalker',
    skillName: 'Glacier Fang',
    bonusLabel: 'Fast cooldowns · +10% Pet ATK',
    price: 0,
    bodyColor: 0xe2e8f0,
    accentColor: 0x38bdf8,
    maxHp: 115,
    atk: 22,
    badgeHex: '#38bdf8',
  },
  {
    id: 'penguin',
    name: 'Cyber Penguin',
    title: 'Tactical Wingman',
    skillName: 'Cryo Laser',
    bonusLabel: 'Balanced guard & high burst',
    price: 130,
    bodyColor: 0x1e293b,
    accentColor: 0xfacc15,
    maxHp: 110,
    atk: 26,
    badgeHex: '#facc15',
  },
  {
    id: 'dragon',
    name: 'Blizzard Dragon',
    title: 'Mythic Sky Guardian',
    skillName: 'Arctic Nova',
    bonusLabel: 'Max HP & massive arena damage',
    price: 280,
    bodyColor: 0x7c3aed,
    accentColor: 0x22d3ee,
    maxHp: 140,
    atk: 30,
    badgeHex: '#a855f7',
  },
];

export interface CharacterDef {
  id: CharacterId;
  name: string;
  title: string;
  effectLabel: string;
  price: number;
  jacketColor: number;
  accentColor: number;
  scarfColor: number;
  visorColor: number;
  auraHex: string;
}

export interface SkateboardDef {
  id: SkateboardId;
  name: string;
  subtitle: string;
  price: number;
  deckColor: number;
  glowColor: number;
  isHover: boolean;
}

export interface VehicleDef {
  id: VehicleId;
  name: string;
  subtitle: string;
  price: number;
  bodyColor: number;
  accentColor: number;
  speedBonus: number;
}

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'kai',
    name: 'KAI',
    title: 'Neon Freerunner',
    effectLabel: 'Crimson Ribbon & Frost Spray',
    price: 0,
    jacketColor: 0x0ea5e9,
    accentColor: 0x38bdf8,
    scarfColor: 0xf43f5e,
    visorColor: 0x22d3ee,
    auraHex: '#22d3ee',
  },
  {
    id: 'nova',
    name: 'NOVA',
    title: 'Frost Cyber-Skater',
    effectLabel: 'Prism Trail & Electric Sparks',
    price: 120,
    jacketColor: 0x8b5cf6,
    accentColor: 0xe879f9,
    scarfColor: 0x22d3ee,
    visorColor: 0xf0abfc,
    auraHex: '#e879f9',
  },
  {
    id: 'blaze',
    name: 'BLAZE',
    title: 'Alpine Daredevil',
    effectLabel: 'Solar Flame Wake & Gold Aura',
    price: 260,
    jacketColor: 0xf97316,
    accentColor: 0xfacc15,
    scarfColor: 0xfef08a,
    visorColor: 0xfbbf24,
    auraHex: '#facc15',
  },
];

export const SKATEBOARDS: SkateboardDef[] = [
  {
    id: 'frostbite',
    name: 'Frostbite Deck',
    subtitle: 'Carved ice-edge street cruiser',
    price: 0,
    deckColor: 0x0284c7,
    glowColor: 0x38bdf8,
    isHover: false,
  },
  {
    id: 'solarflare',
    name: 'Solar Hoverboard',
    subtitle: 'Twin-thruster mag-lev glider',
    price: 150,
    deckColor: 0xd97706,
    glowColor: 0xfef08a,
    isHover: true,
  },
  {
    id: 'cybercarve',
    name: 'Cyber-Carve Pro',
    subtitle: 'Carbon-weave neon longboard',
    price: 300,
    deckColor: 0x312e81,
    glowColor: 0xe879f9,
    isHover: false,
  },
];

export const VEHICLES: VehicleDef[] = [
  {
    id: 'snowmobile',
    name: 'Arctic Snowmobile',
    subtitle: 'Twin-ski turbo sled · Smashes barriers',
    price: 0,
    bodyColor: 0x0284c7,
    accentColor: 0x22d3ee,
    speedBonus: 1.32,
  },
  {
    id: 'icebuggy',
    name: 'Glacier Ice Buggy',
    subtitle: '4x4 studded drift kart · Wide magnet',
    price: 200,
    bodyColor: 0xef4444,
    accentColor: 0xfacc15,
    speedBonus: 1.36,
  },
  {
    id: 'cryojet',
    name: 'Cryo-Jet Hover',
    subtitle: 'Supersonic turbine sled · Max velocity',
    price: 420,
    bodyColor: 0x1e293b,
    accentColor: 0x38bdf8,
    speedBonus: 1.44,
  },
];

export type MissionKind =
  | 'coins'
  | 'shortcuts'
  | 'distance'
  | 'vehicles'
  | 'smashes'
  | 'tricks'
  | 'powerups'
  | 'medkits'
  | 'vehicle_time';

export interface DailyMission {
  id: string;
  kind: MissionKind;
  title: string;
  target: number;
  progress: number;
  reward: number;
  claimed: boolean;
}

export interface RunStats {
  score: number;
  distance: number;
  coinsEarned: number;
  shortcutsTaken: number;
  vehiclesUsed: number;
  obstaclesSmashed: number;
  tricksLanded: number;
  powerUpsPicked: number;
  medkitsDelivered: number;
  vehicleDriveSeconds: number;
  isNewBest: boolean;
}

export interface SaveData {
  coins: number;
  highScore: number;
  bestDistance: number;
  unlockedCharacters: CharacterId[];
  unlockedBoards: SkateboardId[];
  unlockedVehicles: VehicleId[];
  unlockedOutfits: OutfitId[];
  unlockedPets: PetId[];
  selectedCharacter: CharacterId;
  selectedBoard: SkateboardId;
  selectedVehicle: VehicleId;
  selectedOutfit: OutfitId;
  selectedPet: PetId;
  muted: boolean;
  dailyMissionsDate: string;
  dailyMissions: DailyMission[];
}

export type WeatherType = 'light_snow' | 'blizzard' | 'clear';

export interface HudSnapshot {
  score: number;
  distance: number;
  runCoins: number;
  multiplier: number;
  turboCharge: number; // 0..100
  inVehicle: boolean;
  vehicleTimer: number;
  shieldActive: boolean;
  magnetTimer: number;
  jetpackTimer: number;
  routeMode: RouteMode;
  shortcutsTaken: number;
  medkitsDelivered: number;
  bannerText: string | null;
  bannerColor: 'cyan' | 'gold' | 'violet';
  speedKmh: number;
  isNewBest: boolean;
  weather: WeatherType;
}
