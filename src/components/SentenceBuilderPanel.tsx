import React, { useMemo, useState } from 'react';
import { CheckCircle2, HelpCircle, RotateCcw, Volume2, AlertCircle } from 'lucide-react';
import { LexiconEntry, SentenceBuilderEncounter, TokenItem } from '../types/curriculum';
import { evaluateSentenceBuild, SentenceCheckResult, shuffleTokens } from '../learning/sentenceBuilder';
import { SelectedWordInfo } from './InteractiveText';

interface SentenceBuilderPanelProps {
  encounter: SentenceBuilderEncounter;
  lexicon: Record<string, LexiconEntry>;
  alreadyCompleted: boolean;
  seedOffset?: number;
  onTokenSound: (add: boolean) => void;
  onSpeak: (text: string, slow: boolean) => void;
  onSelectWord: (word: SelectedWordInfo) => void;
  onResult: (result: SentenceCheckResult, usedHint: boolean) => void;
  onContinueAfterSuccess?: () => void;
}

export const SentenceBuilderPanel: React.FC<SentenceBuilderPanelProps> = ({
  encounter,
  alreadyCompleted,
  seedOffset = 1,
  onTokenSound,
  onSpeak,
  onSelectWord,
  onResult,
  onContinueAfterSuccess,
}) => {
  const shuffledBank = useMemo(() => {
    let hash = seedOffset * 97;
    for (let i = 0; i < encounter.id.length; i++) {
      hash = (hash * 31 + encounter.id.charCodeAt(i)) >>> 0;
    }
    return shuffleTokens(encounter.tokens, hash);
  }, [encounter, seedOffset]);

  const tokenMap = useMemo(() => {
    const m = new Map<string, TokenItem>();
    for (const t of encounter.tokens) m.set(t.id, t);
    return m;
  }, [encounter.tokens]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<SentenceCheckResult | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [solvedNow, setSolvedNow] = useState(false);

  const handleAddToken = (id: string) => {
    if (solvedNow) return;
    if (selectedIds.includes(id)) return;
    onTokenSound(true);
    setSelectedIds((prev) => [...prev, id]);
    setFeedback(null);
  };

  const handleRemoveToken = (id: string) => {
    if (solvedNow) return;
    onTokenSound(false);
    setSelectedIds((prev) => prev.filter((item) => item !== id));
    setFeedback(null);
  };

  const handleClear = () => {
    if (solvedNow) return;
    onTokenSound(false);
    setSelectedIds([]);
    setFeedback(null);
  };

  const handleCheck = () => {
    const res = evaluateSentenceBuild(encounter, selectedIds);
    setFeedback(res);
    if (res.isCorrect) {
      setSolvedNow(true);
    }
    onResult(res, showHint);
  };

  const builtText = selectedIds
    .map((id) => tokenMap.get(id)?.text ?? '')
    .filter(Boolean)
    .join(' ');

  return (
    <div className="space-y-3 rounded-xl border border-[#8e6f48]/30 bg-[#efe5d2] p-4 text-[#221a12]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[#705334]">
            {encounter.cefr} · {encounter.grammarFocusAr}
            {alreadyCompleted && ' · مكتمل سابقًا'}
          </p>
          <h4 className="mt-0.5 text-base font-bold text-[#1e2629]">{encounter.titleAr}</h4>
        </div>
        <button
          type="button"
          onClick={() => setShowHint((v) => !v)}
          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-amber-800/30 bg-white/70 px-2.5 py-1 text-xs font-medium text-[#4e3820] transition-colors hover:bg-white"
        >
          <HelpCircle className="h-3.5 w-3.5" />
          <span>{showHint ? 'إخفاء التلميح' : 'تلميح'}</span>
        </button>
      </div>

      <p className="text-sm leading-relaxed text-[#3a2d20]">{encounter.promptAr}</p>

      {showHint && (
        <div className="rounded-lg border border-amber-700/35 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          {encounter.hintAr}
        </div>
      )}

      {/* Sentence construction slot */}
      <div className="min-h-[68px] rounded-xl border-2 border-dashed border-[#8d704a]/45 bg-[#fcf7ed] p-3" dir="ltr">
        {selectedIds.length === 0 ? (
          <p className="py-2 text-center text-xs text-[#7d6952]" dir="rtl">
            اضغط على الوحدات الإنجليزية أدناه لتركيب جملتك بالترتيب الصحيح
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.map((id) => {
              const t = tokenMap.get(id);
              if (!t) return null;
              const isOffending = feedback && !feedback.isCorrect && feedback.offendingTokenIds.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleRemoveToken(id)}
                  className={`font-en-ui min-h-[38px] rounded-lg px-3 py-1.5 text-sm font-semibold transition-transform active:scale-95 ${
                    isOffending
                      ? 'border border-red-700 bg-red-100 text-red-900'
                      : solvedNow
                      ? 'border border-emerald-700 bg-emerald-100 text-emerald-950'
                      : 'border border-[#264b5c] bg-[#244a5c] text-[#f9f4eb] hover:bg-[#1e3e4d]'
                  }`}
                  aria-label={`إزالة الوحدة ${t.text}`}
                >
                  {t.text}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Token bank */}
      <div>
        <p className="mb-1.5 text-xs text-[#695238]">
          بنك الوحدات (انتبه إلى الوحدات الخاطئة المقصودة للتدريب):
        </p>
        <div className="flex flex-wrap gap-2" dir="ltr">
          {shuffledBank.map((token) => {
            const used = selectedIds.includes(token.id);
            return (
              <div key={token.id} className="inline-flex items-stretch">
                <button
                  type="button"
                  disabled={used || solvedNow}
                  onClick={() => handleAddToken(token.id)}
                  className={`font-en-ui min-h-[40px] rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors ${
                    used
                      ? 'cursor-default border-[#b9aa92] bg-[#e2d8c5] text-[#8f806b]'
                      : 'border-[#7c5d37]/40 bg-white text-[#231b13] hover:border-[#244a5c] hover:bg-[#f2e8d7]'
                  }`}
                >
                  {token.text}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSelectWord({
                      key: token.id,
                      display: token.text,
                      ipa: token.ipa,
                      translationAr: token.translationAr,
                      partOfSpeechAr: 'وحدة في الجملة',
                      contextEn: encounter.promptEn,
                      contextAr: encounter.promptAr,
                    })
                  }
                  className="ms-0.5 rounded-md px-1.5 text-[11px] text-[#6d563c] hover:bg-black/10"
                  aria-label={`نطق وترجمة ${token.text}`}
                  title="نطق وترجمة"
                >
                  ؟
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {!solvedNow ? (
          <>
            <button
              type="button"
              onClick={handleCheck}
              className="min-h-[42px] rounded-lg bg-[#244a5c] px-5 py-2 text-sm font-bold text-[#f8f3e8] transition-colors hover:bg-[#1a3947]"
            >
              تحقّق من الجملة
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={selectedIds.length === 0}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#7c5d37]/35 bg-white/80 px-3.5 py-2 text-xs font-semibold text-[#3f3123] transition-colors hover:bg-white disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>مسح</span>
            </button>
          </>
        ) : (
          onContinueAfterSuccess && (
            <button
              type="button"
              onClick={onContinueAfterSuccess}
              className="min-h-[42px] rounded-lg bg-[#2e6645] px-5 py-2 text-sm font-bold text-[#f7f4ee] transition-colors hover:bg-[#235136]"
            >
              متابعة
            </button>
          )
        )}

        {builtText && (
          <div className="ms-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSpeak(builtText, false)}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#244a5c]/30 bg-white/75 px-2.5 py-1 text-xs font-semibold text-[#214252] hover:bg-white"
              aria-label="الاستماع للجملة المكوّنة بالسرعة العادية"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>استماع</span>
            </button>
            <button
              type="button"
              onClick={() => onSpeak(builtText, true)}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#244a5c]/30 bg-white/75 px-2.5 py-1 text-xs font-semibold text-[#214252] hover:bg-white"
              aria-label="الاستماع للجملة المكوّنة ببطء"
            >
              <span>بطيء</span>
            </button>
          </div>
        )}
      </div>

      {/* Deterministic Grammar Feedback */}
      {feedback && (
        <div
          role="status"
          className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm ${
            feedback.isCorrect
              ? 'border-emerald-700/40 bg-emerald-50 text-emerald-950'
              : 'border-red-700/35 bg-red-50 text-red-950'
          }`}
        >
          {feedback.isCorrect ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          ) : (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
          )}
          <div className="space-y-1">
            <p className="font-bold">
              {feedback.isCorrect ? 'إجابة صحيحة!' : 'راجع البناء اللغوي'}
            </p>
            <p className="leading-relaxed">{feedback.explanationAr}</p>
            {feedback.isCorrect && (
              <p className="font-en-ui text-xs text-emerald-900" dir="ltr">
                {encounter.successReplyEn}
              </p>
            )}
            {feedback.isCorrect && (
              <p className="text-xs text-emerald-900">
                {encounter.successReplyAr}
                {!alreadyCompleted && (
                  <span className="font-bold"> (+{encounter.xpReward} XP)</span>
                )}
              </p>
            )}
            {!feedback.isCorrect && feedback.tipAr && (
              <p className="text-xs text-red-900/85">توجيه: {feedback.tipAr}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
