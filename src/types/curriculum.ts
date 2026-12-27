/**
 * Shared TypeScript contracts for curriculum zones, visual identity,
 * NPCs, interactive objects, contextual dialogues, and deterministic
 * Sentence Builder encounters.
 */

export type CefrLevel = 'A2' | 'A2+' | 'B1' | 'B1+' | 'B2';

export interface ZonePalette {
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  groundBase: string;
  groundAccent: string;
  pathColor: string;
  wallPrimary: string;
  wallSecondary: string;
  roofColor: string;
  trimColor: string;
  foliagePrimary: string;
  foliageSecondary: string;
  waterColor: string;
  sunColor: string;
  sunIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  exposure: number;
}

export interface ZonePropCluster {
  id: string;
  type: 'tree_olive' | 'tree_cypress' | 'rock' | 'bush' | 'flower' | 'lantern_post' | 'crate' | 'amphora' | 'bench' | 'arch_column';
  count: number;
  areaRadius: number;
  minRadiusFromCenter: number;
  seed: number;
  positions?: Array<{ x: number; z: number; scale?: number; rotY?: number }>;
}

export interface ZoneBuilding {
  id: string;
  kind: 'house_courtyard' | 'house_tower' | 'bakery_stall' | 'market_awning' | 'stone_arch' | 'clock_fountain' | 'well' | 'signpost' | 'fence_segment' | 'library_hall';
  x: number;
  z: number;
  rotationY: number;
  scale?: number;
  accentColor?: string;
  labelEn?: string;
  labelAr?: string;
}

export interface LexiconEntry {
  id: string;
  word: string; // canonical lowercase lookup key or display token
  display: string;
  ipa: string;
  translationAr: string;
  partOfSpeechAr: string;
  exampleEn: string;
  exampleAr: string;
  cefr: CefrLevel;
}

export interface TokenItem {
  id: string;
  text: string;
  translationAr: string;
  ipa: string;
  isDistractor?: boolean;
  roleTag?: string; // e.g., 'subject' | 'verb' | 'object' | 'polite' | 'prep' | 'time' | 'distractor'
}

export interface OrderingMistakeRule {
  id: string;
  /** Exact token ID order or pair [tokenIdA, tokenIdB] where A placed before B is an error */
  patternType: 'exact_sequence' | 'before_pair' | 'missing_token' | 'starts_with' | 'ends_with';
  tokenIds: string[];
  explanationAr: string;
  tipAr?: string;
}

export interface SentenceBuilderEncounter {
  id: string;
  titleAr: string;
  situationAr: string;
  promptEn: string;
  promptAr: string;
  grammarFocusId: string;
  grammarFocusAr: string;
  cefr: CefrLevel;
  xpReward: number;
  starReward: number;
  /** Target word IDs linked to this encounter for spaced review */
  targetWordIds: string[];
  /** All clickable tokens in the bank (correct tokens + intentional distractors) */
  tokens: TokenItem[];
  /** One or more valid accepted sequences of token IDs (natural word-order variations) */
  validSequences: string[][];
  /** Explanations mapped directly from a specific distractor token ID */
  distractorExplanationsAr: Record<string, string>;
  /** Deterministic rules for ordering or structural mistakes */
  orderingMistakesAr: OrderingMistakeRule[];
  /** Fallback explanation if answer does not match any valid sequence */
  fallbackExplanationAr: string;
  /** Optional hint shown after the player clicks Hint (never spoils immediately) */
  hintAr: string;
  /** Reaction lines displayed on success / retry */
  successReplyEn: string;
  successReplyAr: string;
  retryReplyEn: string;
  retryReplyAr: string;
}

export interface DialogueStep {
  id: string;
  speaker: 'npc' | 'object';
  lineEn: string;
  lineAr: string;
  gesture?: 'greet' | 'point' | 'think' | 'celebrate';
  /** Optional encounter embedded directly in this dialogue */
  encounterId?: string;
}

export interface ZoneNpc {
  id: string;
  nameEn: string;
  nameAr: string;
  roleAr: string;
  x: number;
  z: number;
  rotationY: number;
  robeColor: string;
  accentColor: string;
  skinTone: string;
  hairColor: string;
  headwear: 'none' | 'scarf' | 'fez' | 'hood';
  greetingEn: string;
  greetingAr: string;
  dialogue: DialogueStep[];
  encounterIds: string[];
}

export interface ZoneInteractiveObject {
  id: string;
  nameEn: string;
  nameAr: string;
  kind: 'notice_board' | 'fountain_plaque' | 'bread_basket' | 'lantern_stand' | 'spice_jars' | 'compass_sundial' | 'village_gate';
  x: number;
  z: number;
  rotationY: number;
  inspectTitleAr: string;
  inspectTextEn: string;
  inspectTextAr: string;
  contextClueAr: string;
  encounterId?: string;
  vocabularyWordIds: string[];
}

export interface ZoneDefinition {
  schemaVersion: 1;
  id: string;
  order: number;
  slug: string;
  titleEn: string;
  titleAr: string;
  subtitleAr: string;
  cefr: CefrLevel;
  communicativeFocusAr: string;
  learningObjectiveAr: string;
  unlockThreshold: number; // 0.8 (80%)
  playableRadius: number;
  terrainExtent: number;
  spawn: {
    x: number;
    y: number;
    z: number;
    facingYaw: number;
  };
  palette: ZonePalette;
  buildings: ZoneBuilding[];
  propClusters: ZonePropCluster[];
  npcs: ZoneNpc[];
  objects: ZoneInteractiveObject[];
  encounters: SentenceBuilderEncounter[];
  lexicon: Record<string, LexiconEntry>;
}

export interface RoadmapZoneSummary {
  id: string;
  order: number;
  slug: string;
  titleEn: string;
  titleAr: string;
  cefr: CefrLevel;
  communicativeFocusAr: string;
  learningObjectiveAr: string;
  palettePreview: [string, string, string];
  unlockThreshold: number;
  phase: 1 | 2;
  implemented: boolean;
}
