import React, { useEffect, useMemo, useState } from 'react';
import { Timer, Trophy, X, Play } from 'lucide-react';
import { SentenceBuilderEncounter, ZoneDefinition } from '../types/curriculum';
import { SpacedReviewItem } from '../types/game';
import { SentenceCheckResult } from '../learning/sentenceBuilder';
import { buildSpeedChallengeQueue } from '../learning/spacedReview';
import { SelectedWordInfo } from './InteractiveText';
import { SentenceBuilderPanel } from './SentenceBuilderPanel';

interface SpeedChallengeModalProps {
  zone: ZoneDefinition;
  spacedReview: Record<string, SpacedReviewItem>;
  bestScore: number;
  onTokenSound: (add: boolean) => void;
  onSpeak: (text: string, slow: boolean) => void;
  onSelectWord: (word: SelectedWordInfo) => void;
  onAttempt: (encounter: SentenceBuilderEncounter, result: SentenceCheckResult) => void;
  onFinishRun: (score: number, cleared: number) => void;
  onClose: () => void;
}

const CHALLENGE_SECONDS = 60;

export const SpeedChallengeModal: React.FC<SpeedChallengeModalProps> = ({
  zone,
  spacedReview,
  bestScore,
  onTokenSound,
  onSpeak,
  onSelectWord,
  onAttempt,
  onFinishRun,
  onClose,
}) => {
  const queue = useMemo(
    () => buildSpeedChallengeQueue(zone.encounters, spacedReview),
    [zone.encounters, spacedReview]
  );

  const [phase, setPhase] = useState<'ready' | 'running' | 'done'>('ready');
  const [secondsLeft, setSecondsLeft] = useState(CHALLENGE_SECONDS);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [cleared, setCleared] = useState(0);
  const [roundSeed, setRoundSeed] = useState(1);

  useEffect(() => {
    if (phase !== 'running') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setPhase('done');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase === 'done') {
      onFinishRun(score, cleared);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const current = queue[idx % queue.length];

  const startRun = () => {
    setScore(0);
    setCleared(0);
    setIdx(0);
    setSecondsLeft(CHALLENGE_SECONDS);
    setRoundSeed((s) => s + 1);
    setPhase('running');
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3 sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تحدّي السرعة (60 ثانية)"
        className="modal-scroll hud-surface-warm max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#8e6f48]/25 pb-3">
          <div>
            <p className="text-xs text-[#705334]">مراجعة سريعة ذكية للتراكيب التي تحتاج إلى تقوية</p>
            <h3 className="text-xl font-bold text-[#1d2528]">تحدّي السرعة — 60 ثانية</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#5c4832] hover:bg-black/10"
            aria-label="إغلاق تحدّي السرعة"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {phase === 'ready' && (
          <div className="mt-5 space-y-4 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-700/15 text-amber-900">
              <Timer className="h-8 w-8" />
            </div>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-[#3a2d20]">
              ابنِ أكبر عدد ممكن من الجمل السليمة خلال 60 ثانية. يختار التحدّي تلقائيًا التراكيب والكلمات التي أخطأت فيها سابقًا لتثبيتها دون إشعار مزعج.
            </p>
            <p className="tabular-nums text-xs text-[#695238]">
              أفضل نتيجة مسجّلة: {bestScore} نقطة
            </p>
            <button
              type="button"
              onClick={startRun}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#c47a32] px-7 py-2.5 text-sm font-bold text-[#1c130a] hover:bg-[#d58a40]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>ابدأ التحدّي الآن</span>
            </button>
          </div>
        )}

        {phase === 'running' && current && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#244a5c] px-4 py-2.5 text-[#f7f2e8]">
              <div className="flex items-center gap-2 tabular-nums">
                <Timer className="h-4 w-4 text-amber-300" />
                <span className="text-lg font-bold">{secondsLeft} ث</span>
              </div>
              <div className="tabular-nums text-sm">
                النقاط: <strong>{score}</strong> · المنجَز: <strong>{cleared}</strong>
              </div>
            </div>

            <SentenceBuilderPanel
              key={`${current.id}_${idx}_${roundSeed}`}
              encounter={current}
              lexicon={zone.lexicon}
              alreadyCompleted={false}
              seedOffset={roundSeed + idx}
              onTokenSound={onTokenSound}
              onSpeak={onSpeak}
              onSelectWord={onSelectWord}
              onResult={(result) => {
                onAttempt(current, result);
                if (result.isCorrect) {
                  setScore((s) => s + 20 + Math.min(10, Math.floor(secondsLeft / 6)));
                  setCleared((c) => c + 1);
                }
              }}
              onContinueAfterSuccess={() => setIdx((i) => i + 1)}
            />
          </div>
        )}

        {phase === 'done' && (
          <div className="mt-5 space-y-4 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-700/15 text-emerald-800">
              <Trophy className="h-8 w-8" />
            </div>
            <h4 className="text-lg font-bold text-[#1d2528]">انتهى الوقت! عمل رائع</h4>
            <div className="mx-auto grid max-w-sm grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[#ece1cc] p-3">
                <p className="text-[11px] text-[#6a533a]">النقاط</p>
                <p className="tabular-nums text-xl font-bold text-[#1c282e]">{score}</p>
              </div>
              <div className="rounded-xl bg-[#ece1cc] p-3">
                <p className="text-[11px] text-[#6a533a]">جمل صحيحة</p>
                <p className="tabular-nums text-xl font-bold text-[#1c282e]">{cleared}</p>
              </div>
              <div className="rounded-xl bg-[#ece1cc] p-3">
                <p className="text-[11px] text-[#6a533a]">الأفضل</p>
                <p className="tabular-nums text-xl font-bold text-[#1c282e]">{Math.max(bestScore, score)}</p>
              </div>
            </div>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={startRun}
                className="min-h-[42px] rounded-xl bg-[#c47a32] px-6 py-2 text-sm font-bold text-[#1b1209] hover:bg-[#d58a40]"
              >
                إعادة المحاولة
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] rounded-xl border border-[#7c5d37]/40 bg-white px-5 py-2 text-sm font-semibold text-[#33271b]"
              >
                العودة للقرية
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
