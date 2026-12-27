/**
 * Shared TypeScript contracts for Echoes of Babel game state, rendering,
 * input, character customization, persistence, and learning telemetry.
 * Schema version is strictly checked on import/load.
 */

export const SAVE_SCHEMA_VERSION = 1;
export const ZONE_UNLOCK_THRESHOLD = 0.8; // 80% mastery/completion unlocks the next zone

export type GameScreenState = 'title' | 'playing' | 'paused';

export type ActiveModal =
  | 'none'
  | 'dialogue'
  | 'notebook'
  | 'roadmap'
  | 'challenge'
  | 'customize'
  | 'settings'
  | 'pause';

export type GraphicsPreset = 'high' | 'low';

export type TouchMode = 'auto' | 'on' | 'off';

export type HeadwearStyle = 'none' | 'scarf' | 'fez' | 'hood';

export type HairStyle = 'short' | 'wavy' | 'tied';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface AvatarCustomization {
  skinTone: string;
  hairColor: string;
  tunicColor: string;
  cloakColor: string;
  bootColor: string;
  hairStyle: HairStyle;
  headwear: HeadwearStyle;
}

export interface GameSettings {
  graphicsPreset: GraphicsPreset;
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
  touchMode: TouchMode;
  cameraSensitivity: number; // 0.3..2.0
  ttsRateNormal: number; // e.g., 1.0
  ttsRateSlow: number; // e.g., 0.65
  preferredVoiceUri: string; // empty string = auto-pick English voice
}

export interface NotebookEntry {
  wordId: string;
  text: string;
  ipa: string;
  translationAr: string;
  contextEn: string;
  contextAr: string;
  zoneId: string;
  addedAt: string; // ISO date
  timesReviewed: number;
  mastery: number; // 0..100
}

export interface SpacedReviewItem {
  itemId: string; // encounterId or wordId
  kind: 'word' | 'structure';
  zoneId: string;
  labelEn: string;
  labelAr: string;
  ipa?: string;
  errorCount: number;
  correctCount: number;
  streak: number;
  lastSeenAt: number; // unix ms
  nextDueAt: number; // unix ms
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  xp: number;
  minutes: number;
  encountersCleared: number;
}

export interface ZoneProgress {
  zoneId: string;
  completedEncounterIds: string[];
  inspectedObjectIds: string[];
  talkedNpcIds: string[];
  bestStars: number; // 0..3
  completionRatio: number; // 0..1
  unlocked: boolean;
}

export interface PlayerStats {
  xp: number;
  stars: number;
  streakDays: number;
  lastActiveDate: string; // YYYY-MM-DD
  totalAttempts: number;
  correctAttempts: number;
  totalPlaySeconds: number;
  speedChallengeBestScore: number;
  speedChallengeRuns: number;
  weeklyActivity: DailyActivity[]; // Rolling last 7+ days
}

export interface SaveDataV1 {
  schemaVersion: typeof SAVE_SCHEMA_VERSION;
  savedAt: string; // ISO timestamp
  activeZoneId: string;
  playerPosition: Vec3Tuple;
  avatar: AvatarCustomization;
  settings: GameSettings;
  stats: PlayerStats;
  zones: Record<string, ZoneProgress>;
  notebook: Record<string, NotebookEntry>;
  spacedReview: Record<string, SpacedReviewItem>;
}

export interface ColliderBox {
  id: string;
  kind: 'box' | 'cylinder';
  x: number;
  z: number;
  halfW: number; // used for box
  halfD: number; // used for box
  radius: number; // used for cylinder
  height: number;
}

export interface NearbyInteractable {
  id: string;
  kind: 'npc' | 'object';
  nameAr: string;
  nameEn: string;
  subtitleAr: string;
  distance: number;
  completed: boolean;
}

export interface InputMoveVector {
  x: number; // -1..1
  z: number; // -1..1
  sprint: boolean;
}

export interface EngineHudSnapshot {
  nearby: NearbyInteractable | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  isGrounded: boolean;
  isSprinting: boolean;
  isSoftwareGl: boolean;
  fpsEstimate: number;
  activeZoneId: string;
}

export interface ZoneMetaSummary {
  id: string;
  titleEn: string;
  titleAr: string;
  cefr: 'A2' | 'A2+' | 'B1' | 'B1+' | 'B2';
  unlockThreshold: number;
}
