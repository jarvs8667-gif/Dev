import { generateDailyMissions, getTodayDateKey } from './missions';
import {
  CharacterId,
  DailyMission,
  OutfitId,
  PetId,
  SaveData,
  SkateboardId,
  VehicleId,
} from './types';

const STORAGE_KEY = 'slid_surfers_snow_city_v1';

function createDefaultSave(): SaveData {
  return {
    coins: 100,
    highScore: 0,
    bestDistance: 0,
    unlockedCharacters: ['kai'],
    unlockedBoards: ['frostbite'],
    unlockedVehicles: ['snowmobile'],
    unlockedOutfits: ['parka'],
    unlockedPets: ['wolf'],
    selectedCharacter: 'kai',
    selectedBoard: 'frostbite',
    selectedVehicle: 'snowmobile',
    selectedOutfit: 'parka',
    selectedPet: 'wolf',
    muted: false,
    dailyMissionsDate: getTodayDateKey(),
    dailyMissions: generateDailyMissions(),
  };
}

export function loadSaveData(): SaveData {
  const today = getTodayDateKey();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const hasValidTodayMissions =
      parsed.dailyMissionsDate === today &&
      Array.isArray(parsed.dailyMissions) &&
      parsed.dailyMissions.length === 3;

    const dailyMissions: DailyMission[] = hasValidTodayMissions
      ? (parsed.dailyMissions as DailyMission[])
      : generateDailyMissions();

    const loaded: SaveData = {
      coins: typeof parsed.coins === 'number' ? Math.max(0, Math.floor(parsed.coins)) : 100,
      highScore: typeof parsed.highScore === 'number' ? Math.max(0, Math.floor(parsed.highScore)) : 0,
      bestDistance: typeof parsed.bestDistance === 'number' ? Math.max(0, Math.floor(parsed.bestDistance)) : 0,
      unlockedCharacters: Array.isArray(parsed.unlockedCharacters) && parsed.unlockedCharacters.length > 0
        ? (parsed.unlockedCharacters as CharacterId[])
        : ['kai'],
      unlockedBoards: Array.isArray(parsed.unlockedBoards) && parsed.unlockedBoards.length > 0
        ? (parsed.unlockedBoards as SkateboardId[])
        : ['frostbite'],
      unlockedVehicles: Array.isArray(parsed.unlockedVehicles) && parsed.unlockedVehicles.length > 0
        ? (parsed.unlockedVehicles as VehicleId[])
        : ['snowmobile'],
      unlockedOutfits: Array.isArray(parsed.unlockedOutfits) && parsed.unlockedOutfits.length > 0
        ? (parsed.unlockedOutfits as OutfitId[])
        : ['parka'],
      unlockedPets: Array.isArray(parsed.unlockedPets) && parsed.unlockedPets.length > 0
        ? (parsed.unlockedPets as PetId[])
        : ['wolf'],
      selectedCharacter: parsed.selectedCharacter || 'kai',
      selectedBoard: parsed.selectedBoard || 'frostbite',
      selectedVehicle: parsed.selectedVehicle || 'snowmobile',
      selectedOutfit: parsed.selectedOutfit || 'parka',
      selectedPet: parsed.selectedPet || 'wolf',
      muted: Boolean(parsed.muted),
      dailyMissionsDate: today,
      dailyMissions,
    };
    if (!hasValidTodayMissions) {
      persistSaveData(loaded);
    }
    return loaded;
  } catch {
    return createDefaultSave();
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted private browsing
  }
}
