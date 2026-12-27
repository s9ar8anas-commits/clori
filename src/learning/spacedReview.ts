import { SentenceBuilderEncounter } from '../types/curriculum';
import { SpacedReviewItem } from '../types/game';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/**
 * Silent hidden spaced-review update.
 * Errors shorten the review interval and raise priority for NPC resurfacing
 * and the 60-second speed challenge.
 */
export function recordReviewOutcome(
  store: Record<string, SpacedReviewItem>,
  params: {
    itemId: string;
    kind: 'word' | 'structure';
    zoneId: string;
    labelEn: string;
    labelAr: string;
    ipa?: string;
    isCorrect: boolean;
    nowMs?: number;
  }
): Record<string, SpacedReviewItem> {
  const now = params.nowMs ?? Date.now();
  const prev = store[params.itemId];

  const errorCount = (prev?.errorCount ?? 0) + (params.isCorrect ? 0 : 1);
  const correctCount = (prev?.correctCount ?? 0) + (params.isCorrect ? 1 : 0);
  const streak = params.isCorrect ? (prev?.streak ?? 0) + 1 : 0;

  let nextIntervalMs: number;
  if (!params.isCorrect) {
    nextIntervalMs = 2 * MINUTE_MS;
  } else if (streak === 1) {
    nextIntervalMs = 20 * MINUTE_MS;
  } else if (streak === 2) {
    nextIntervalMs = 6 * HOUR_MS;
  } else if (streak === 3) {
    nextIntervalMs = 24 * HOUR_MS;
  } else {
    nextIntervalMs = Math.min(7 * 24 * HOUR_MS, streak * 24 * HOUR_MS);
  }

  return {
    ...store,
    [params.itemId]: {
      itemId: params.itemId,
      kind: params.kind,
      zoneId: params.zoneId,
      labelEn: params.labelEn,
      labelAr: params.labelAr,
      ipa: params.ipa ?? prev?.ipa,
      errorCount,
      correctCount,
      streak,
      lastSeenAt: now,
      nextDueAt: now + nextIntervalMs,
    },
  };
}

/**
 * Returns items sorted silently by weakness (high errorCount, low streak, overdue).
 */
export function getWeakItems(
  store: Record<string, SpacedReviewItem>,
  limit = 6,
  nowMs = Date.now()
): SpacedReviewItem[] {
  const items = Object.values(store);
  items.sort((a, b) => {
    const scoreA = a.errorCount * 10 + (a.nextDueAt <= nowMs ? 5 : 0) - a.streak * 2;
    const scoreB = b.errorCount * 10 + (b.nextDueAt <= nowMs ? 5 : 0) - b.streak * 2;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return a.nextDueAt - b.nextDueAt;
  });
  return items.slice(0, limit);
}

/**
 * Selects the best encounter queue for the 60-second speed challenge,
 * prioritizing weak structures and overdue items silently.
 */
export function buildSpeedChallengeQueue(
  encounters: SentenceBuilderEncounter[],
  store: Record<string, SpacedReviewItem>,
  nowMs = Date.now()
): SentenceBuilderEncounter[] {
  const scored = encounters.map((enc, idx) => {
    const struct = store[enc.id];
    const wordWeakness = enc.targetWordIds.reduce((sum, wid) => {
      const w = store[wid];
      return sum + (w ? w.errorCount * 3 + (w.nextDueAt <= nowMs ? 2 : 0) : 0);
    }, 0);
    const priority =
      (struct ? struct.errorCount * 8 + (struct.nextDueAt <= nowMs ? 5 : 0) - struct.streak * 2 : 1) +
      wordWeakness;
    return { enc, priority, idx };
  });

  scored.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return a.idx - b.idx;
  });

  return scored.map((item) => item.enc);
}

/**
 * Picks a weak item that overlaps with an NPC's encounter target words so
 * the dialogue can subtly resurface it without explicitly exposing SR internals.
 */
export function pickResurfacedWordForNpc(
  encounter: SentenceBuilderEncounter,
  store: Record<string, SpacedReviewItem>
): SpacedReviewItem | null {
  let best: SpacedReviewItem | null = null;
  for (const wid of encounter.targetWordIds) {
    const item = store[wid];
    if (!item || item.errorCount <= 0) continue;
    if (!best || item.errorCount > best.errorCount) {
      best = item;
    }
  }
  return best;
}
