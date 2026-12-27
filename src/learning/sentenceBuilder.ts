import { SentenceBuilderEncounter, TokenItem } from '../types/curriculum';

export interface SentenceCheckResult {
  isCorrect: boolean;
  builtSentence: string;
  matchedSequenceIndex: number;
  errorKind: 'none' | 'empty' | 'distractor' | 'ordering' | 'incomplete' | 'mismatch';
  offendingTokenIds: string[];
  explanationAr: string;
  tipAr?: string;
}

/**
 * Pure deterministic evaluator for Sentence Builder encounters.
 * No fake NLP parsing: matches against explicit validSequences, then inspects
 * distractorExplanationsAr and orderingMistakesAr in priority order.
 */
export function evaluateSentenceBuild(
  encounter: SentenceBuilderEncounter,
  selectedTokenIds: string[]
): SentenceCheckResult {
  const tokenMap = new Map<string, TokenItem>();
  for (const t of encounter.tokens) {
    tokenMap.set(t.id, t);
  }

  const builtSentence = selectedTokenIds
    .map((id) => tokenMap.get(id)?.text ?? '')
    .filter(Boolean)
    .join(' ');

  if (selectedTokenIds.length === 0) {
    return {
      isCorrect: false,
      builtSentence: '',
      matchedSequenceIndex: -1,
      errorKind: 'empty',
      offendingTokenIds: [],
      explanationAr: 'اختر الوحدات من البنك لبناء جملتك أوّلًا قبل التحقّق.',
      tipAr: encounter.hintAr,
    };
  }

  // 1) Exact match against any accepted natural word-order variation
  for (let i = 0; i < encounter.validSequences.length; i++) {
    const seq = encounter.validSequences[i];
    if (
      seq.length === selectedTokenIds.length &&
      seq.every((id, idx) => id === selectedTokenIds[idx])
    ) {
      return {
        isCorrect: true,
        builtSentence,
        matchedSequenceIndex: i,
        errorKind: 'none',
        offendingTokenIds: [],
        explanationAr: encounter.successReplyAr,
      };
    }
  }

  // 2) Check for explicit distractors with targeted Arabic explanations
  const distractorHits: string[] = [];
  for (const id of selectedTokenIds) {
    if (encounter.distractorExplanationsAr[id]) {
      distractorHits.push(id);
    }
  }
  if (distractorHits.length > 0) {
    const first = distractorHits[0];
    return {
      isCorrect: false,
      builtSentence,
      matchedSequenceIndex: -1,
      errorKind: 'distractor',
      offendingTokenIds: distractorHits,
      explanationAr: encounter.distractorExplanationsAr[first],
      tipAr: encounter.hintAr,
    };
  }

  // 3) Check deterministic ordering / structural mistake rules
  for (const rule of encounter.orderingMistakesAr) {
    if (rule.patternType === 'exact_sequence') {
      if (
        rule.tokenIds.length === selectedTokenIds.length &&
        rule.tokenIds.every((id, idx) => id === selectedTokenIds[idx])
      ) {
        return {
          isCorrect: false,
          builtSentence,
          matchedSequenceIndex: -1,
          errorKind: 'ordering',
          offendingTokenIds: rule.tokenIds,
          explanationAr: rule.explanationAr,
          tipAr: rule.tipAr,
        };
      }
    } else if (rule.patternType === 'before_pair' && rule.tokenIds.length === 2) {
      const idxA = selectedTokenIds.indexOf(rule.tokenIds[0]);
      const idxB = selectedTokenIds.indexOf(rule.tokenIds[1]);
      if (idxA !== -1 && idxB !== -1 && idxA < idxB) {
        return {
          isCorrect: false,
          builtSentence,
          matchedSequenceIndex: -1,
          errorKind: 'ordering',
          offendingTokenIds: rule.tokenIds,
          explanationAr: rule.explanationAr,
          tipAr: rule.tipAr,
        };
      }
    } else if (rule.patternType === 'missing_token') {
      const missing = rule.tokenIds.filter((id) => !selectedTokenIds.includes(id));
      if (missing.length > 0) {
        return {
          isCorrect: false,
          builtSentence,
          matchedSequenceIndex: -1,
          errorKind: 'incomplete',
          offendingTokenIds: missing,
          explanationAr: rule.explanationAr,
          tipAr: rule.tipAr,
        };
      }
    } else if (rule.patternType === 'starts_with' && rule.tokenIds.includes(selectedTokenIds[0])) {
      return {
        isCorrect: false,
        builtSentence,
        matchedSequenceIndex: -1,
        errorKind: 'ordering',
        offendingTokenIds: [selectedTokenIds[0]],
        explanationAr: rule.explanationAr,
        tipAr: rule.tipAr,
      };
    } else if (
      rule.patternType === 'ends_with' &&
      rule.tokenIds.includes(selectedTokenIds[selectedTokenIds.length - 1])
    ) {
      return {
        isCorrect: false,
        builtSentence,
        matchedSequenceIndex: -1,
        errorKind: 'ordering',
        offendingTokenIds: [selectedTokenIds[selectedTokenIds.length - 1]],
        explanationAr: rule.explanationAr,
        tipAr: rule.tipAr,
      };
    }
  }

  // 4) Check if missing required tokens compared to primary valid sequence
  const primary = encounter.validSequences[0];
  if (selectedTokenIds.length < primary.length) {
    return {
      isCorrect: false,
      builtSentence,
      matchedSequenceIndex: -1,
      errorKind: 'incomplete',
      offendingTokenIds: [],
      explanationAr: `الجملة ما زالت غير مكتملة. ${encounter.fallbackExplanationAr}`,
      tipAr: encounter.hintAr,
    };
  }

  // 5) Fallback ordering / structure feedback
  return {
    isCorrect: false,
    builtSentence,
    matchedSequenceIndex: -1,
    errorKind: 'mismatch',
    offendingTokenIds: [],
    explanationAr: encounter.fallbackExplanationAr,
    tipAr: encounter.hintAr,
  };
}

/**
 * Deterministic seeded shuffle so token banks are varied without relying on
 * unstable re-render shuffles.
 */
export function shuffleTokens(tokens: TokenItem[], seed: number): TokenItem[] {
  const arr = [...tokens];
  let s = Math.abs(Math.floor(seed)) || 1;
  const nextRand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}
