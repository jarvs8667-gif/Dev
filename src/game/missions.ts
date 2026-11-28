import { DailyMission, MissionKind, RunStats } from './types';

interface MissionTemplate {
  id: string;
  kind: MissionKind;
  title: string;
  target: number;
  reward: number;
}

const HOSPITAL_MISSIONS: MissionTemplate[] = [
  { id: 'hosp_medkits_2', kind: 'medkits', title: 'Hospital: Deliver 2 Med-Kits', target: 2, reward: 95 },
  { id: 'hosp_medkits_4', kind: 'medkits', title: 'Hospital: Deliver 4 Med-Kits', target: 4, reward: 150 },
  { id: 'hosp_drive_25', kind: 'vehicle_time', title: 'Hospital Drive: 25s in Vehicle', target: 25, reward: 120 },
];

const MISSION_POOL: MissionTemplate[] = [
  { id: 'coins_50', kind: 'coins', title: 'Collect 50 coins', target: 50, reward: 60 },
  { id: 'coins_120', kind: 'coins', title: 'Collect 120 coins', target: 120, reward: 110 },
  { id: 'shortcut_1', kind: 'shortcuts', title: 'Use a shortcut route', target: 1, reward: 75 },
  { id: 'shortcut_3', kind: 'shortcuts', title: 'Use 3 shortcut routes', target: 3, reward: 145 },
  { id: 'dist_500', kind: 'distance', title: 'Surf 500m total', target: 500, reward: 70 },
  { id: 'dist_1500', kind: 'distance', title: 'Surf 1,500m total', target: 1500, reward: 135 },
  { id: 'vehicle_1', kind: 'vehicles', title: 'Drive a Vehicle', target: 1, reward: 80 },
  { id: 'smash_3', kind: 'smashes', title: 'Smash 3 obstacles', target: 3, reward: 120 },
  { id: 'trick_3', kind: 'tricks', title: 'Land 3 ramp tricks', target: 3, reward: 85 },
  { id: 'powerup_2', kind: 'powerups', title: 'Grab 2 power-ups', target: 2, reward: 75 },
];

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Picks 3 daily objectives: 1 Hospital Rescue mission + 2 random varied objectives.
 */
export function generateDailyMissions(): DailyMission[] {
  const hospitalChoice = HOSPITAL_MISSIONS[Math.floor(Math.random() * HOSPITAL_MISSIONS.length)];

  const byKind = new Map<MissionKind, MissionTemplate[]>();
  for (const tpl of MISSION_POOL) {
    const list = byKind.get(tpl.kind) || [];
    list.push(tpl);
    byKind.set(tpl.kind, list);
  }

  const kinds = Array.from(byKind.keys());
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }

  const picked = [
    hospitalChoice,
    ...kinds.slice(0, 2).map((kind) => {
      const variants = byKind.get(kind)!;
      return variants[Math.floor(Math.random() * variants.length)];
    }),
  ];

  return picked.map((chosen) => ({
    id: chosen.id,
    kind: chosen.kind,
    title: chosen.title,
    target: chosen.target,
    progress: 0,
    reward: chosen.reward,
    claimed: false,
  }));
}

export function applyRunStatsToMissions(
  missions: DailyMission[],
  stats: RunStats,
): DailyMission[] {
  return missions.map((m) => {
    if (m.claimed || m.progress >= m.target) return m;
    let delta = 0;
    switch (m.kind) {
      case 'coins':
        delta = stats.coinsEarned;
        break;
      case 'shortcuts':
        delta = stats.shortcutsTaken;
        break;
      case 'distance':
        delta = stats.distance;
        break;
      case 'vehicles':
        delta = stats.vehiclesUsed;
        break;
      case 'smashes':
        delta = stats.obstaclesSmashed;
        break;
      case 'tricks':
        delta = stats.tricksLanded;
        break;
      case 'powerups':
        delta = stats.powerUpsPicked;
        break;
      case 'medkits':
        delta = stats.medkitsDelivered;
        break;
      case 'vehicle_time':
        delta = stats.vehicleDriveSeconds;
        break;
    }
    if (delta <= 0) return m;
    return {
      ...m,
      progress: Math.min(m.target, m.progress + delta),
    };
  });
}
