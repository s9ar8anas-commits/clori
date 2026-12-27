import { ZoneDefinition } from '../types/curriculum';
import {
  AvatarCustomization,
  DailyActivity,
  GameSettings,
  NotebookEntry,
  SAVE_SCHEMA_VERSION,
  SaveDataV1,
  ZONE_UNLOCK_THRESHOLD,
  ZoneProgress,
} from '../types/game';
import { validateSaveData } from '../utils/validation';

export const SAVE_STORAGE_KEY = 'echoes_of_babel_save_v1';

export function todayIsoDate(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultAvatar(): AvatarCustomization {
  return {
    skinTone: '#c9966f',
    hairColor: '#2d2119',
    tunicColor: '#2f657a',
    cloakColor: '#b8683c',
    bootColor: '#4c3422',
    hairStyle: 'short',
    headwear: 'scarf',
  };
}

export function createDefaultSettings(): GameSettings {
  return {
    graphicsPreset: 'high',
    sfxEnabled: true,
    sfxVolume: 0.65,
    touchMode: 'auto',
    cameraSensitivity: 1.0,
    ttsRateNormal: 1.0,
    ttsRateSlow: 0.65,
    preferredVoiceUri: '',
  };
}

export function buildLast7DaysActivity(existing: DailyActivity[] = [], now = new Date()): DailyActivity[] {
  const map = new Map<string, DailyActivity>();
  for (const item of existing) {
    map.set(item.date, item);
  }
  const result: DailyActivity[] = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(now);
    dt.setDate(now.getDate() - i);
    const key = todayIsoDate(dt);
    result.push(
      map.get(key) ?? {
        date: key,
        xp: 0,
        minutes: 0,
        encountersCleared: 0,
      }
    );
  }
  return result;
}

export function createInitialSave(activeZoneId = 'zone_01_village'): SaveDataV1 {
  const today = todayIsoDate();
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    activeZoneId,
    playerPosition: { x: 0, y: 0, z: 17.5 },
    avatar: createDefaultAvatar(),
    settings: createDefaultSettings(),
    stats: {
      xp: 0,
      stars: 0,
      streakDays: 1,
      lastActiveDate: today,
      totalAttempts: 0,
      correctAttempts: 0,
      totalPlaySeconds: 0,
      speedChallengeBestScore: 0,
      speedChallengeRuns: 0,
      weeklyActivity: buildLast7DaysActivity([]),
    },
    zones: {
      zone_01_village: {
        zoneId: 'zone_01_village',
        completedEncounterIds: [],
        inspectedObjectIds: [],
        talkedNpcIds: [],
        bestStars: 0,
        completionRatio: 0,
        unlocked: true,
      },
    },
    notebook: {},
    spacedReview: {},
  };
}

export function updateStreakOnActivity(save: SaveDataV1, now = new Date()): SaveDataV1 {
  const today = todayIsoDate(now);
  if (save.stats.lastActiveDate === today) {
    return save;
  }
  const prev = new Date(`${save.stats.lastActiveDate}T12:00:00`);
  const diffDays = Math.round((now.getTime() - prev.getTime()) / (24 * 60 * 60 * 1000));
  const nextStreak = diffDays === 1 ? save.stats.streakDays + 1 : 1;
  return {
    ...save,
    stats: {
      ...save.stats,
      streakDays: nextStreak,
      lastActiveDate: today,
      weeklyActivity: buildLast7DaysActivity(save.stats.weeklyActivity, now),
    },
  };
}

export function computeZoneCompletion(zone: ZoneDefinition, progress?: ZoneProgress): number {
  const encTotal = zone.encounters.length;
  const objTotal = zone.objects.length;
  if (encTotal + objTotal === 0) return 0;

  const doneEnc = progress
    ? zone.encounters.filter((e) => progress.completedEncounterIds.includes(e.id)).length
    : 0;
  const doneObj = progress
    ? zone.objects.filter((o) => progress.inspectedObjectIds.includes(o.id)).length
    : 0;

  // Weight Sentence Builder encounters 80% and scene exploration 20%
  const encRatio = encTotal > 0 ? doneEnc / encTotal : 1;
  const objRatio = objTotal > 0 ? doneObj / objTotal : 1;
  return Math.min(1, encRatio * 0.8 + objRatio * 0.2);
}

export function computeZoneStars(completionRatio: number, accuracyRatio: number): number {
  if (completionRatio >= 0.95 && accuracyRatio >= 0.8) return 3;
  if (completionRatio >= ZONE_UNLOCK_THRESHOLD) return 2;
  if (completionRatio >= 0.35) return 1;
  return 0;
}

export function recordDailyXp(
  activity: DailyActivity[],
  xpDelta: number,
  encountersDelta: number,
  minutesDelta = 0,
  now = new Date()
): DailyActivity[] {
  const key = todayIsoDate(now);
  const week = buildLast7DaysActivity(activity, now);
  return week.map((d) =>
    d.date === key
      ? {
          ...d,
          xp: d.xp + xpDelta,
          encountersCleared: d.encountersCleared + encountersDelta,
          minutes: Number((d.minutes + minutesDelta).toFixed(2)),
        }
      : d
  );
}

export function toggleNotebookWord(save: SaveDataV1, entry: Omit<NotebookEntry, 'addedAt' | 'timesReviewed' | 'mastery'>): SaveDataV1 {
  const existing = save.notebook[entry.wordId];
  const nextNotebook = { ...save.notebook };
  if (existing) {
    delete nextNotebook[entry.wordId];
  } else {
    nextNotebook[entry.wordId] = {
      ...entry,
      addedAt: new Date().toISOString(),
      timesReviewed: 1,
      mastery: 25,
    };
  }
  return { ...save, notebook: nextNotebook };
}

export function loadSaveFromStorage(): SaveDataV1 {
  if (typeof window === 'undefined') return createInitialSave();
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw);
    const check = validateSaveData(parsed);
    if (!check.ok || !check.data) {
      return createInitialSave();
    }
    return updateStreakOnActivity({
      ...check.data,
      stats: {
        ...check.data.stats,
        weeklyActivity: buildLast7DaysActivity(check.data.stats.weeklyActivity),
      },
    });
  } catch {
    return createInitialSave();
  }
}

export function persistSaveToStorage(save: SaveDataV1): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const payload: SaveDataV1 = {
      ...save,
      schemaVersion: SAVE_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function serializeSaveForExport(save: SaveDataV1): string {
  return JSON.stringify(
    {
      ...save,
      schemaVersion: SAVE_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
    },
    null,
    2
  );
}

export function parseAndValidateSaveImport(jsonText: string): { ok: boolean; save?: SaveDataV1; errors: string[] } {
  try {
    const parsed = JSON.parse(jsonText);
    const check = validateSaveData(parsed);
    if (!check.ok || !check.data) {
      return { ok: false, errors: check.errors };
    }
    return {
      ok: true,
      save: {
        ...check.data,
        stats: {
          ...check.data.stats,
          weeklyActivity: buildLast7DaysActivity(check.data.stats.weeklyActivity),
        },
      },
      errors: [],
    };
  } catch {
    return { ok: false, errors: ['تعذّر قراءة ملف JSON. تأكّد من سلامة تنسيق الملف.'] };
  }
}
