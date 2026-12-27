import React from 'react';
import { Bookmark, BookmarkCheck, Volume2, X, AlertTriangle } from 'lucide-react';
import { SelectedWordInfo } from './InteractiveText';
import { TtsAvailability } from '../learning/tts';

interface WordInspectorProps {
  word: SelectedWordInfo | null;
  saved: boolean;
  ttsAvailability: TtsAvailability;
  ttsError: string | null;
  onSpeak: (text: string, slow: boolean) => void;
  onToggleSave: (word: SelectedWordInfo) => void;
  onClose: () => void;
}

export const WordInspector: React.FC<WordInspectorProps> = ({
  word,
  saved,
  ttsAvailability,
  ttsError,
  onSpeak,
  onToggleSave,
  onClose,
}) => {
  if (!word) return null;

  return (
    <div
      role="dialog"
      aria-label={`معلومات الكلمة ${word.display}`}
      className="fixed bottom-4 left-1/2 z-[60] w-[min(440px,94vw)] -translate-x-1/2 rounded-xl border border-amber-700/45 bg-[#f7efe0] p-4 text-[#231b13] shadow-2xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-baseline gap-2" dir="ltr">
            <h4 className="font-en-display text-xl font-bold text-[#1e2e36]">{word.display}</h4>
            <span className="font-mono-num text-xs text-amber-900/80">{word.ipa}</span>
          </div>
          <p className="mt-0.5 text-xs text-[#6a553e]">{word.partOfSpeechAr}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-[#5c4935] transition-colors hover:bg-black/10"
          aria-label="إغلاق بطاقة الكلمة"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-2.5 text-base font-semibold text-[#1f1913]">{word.translationAr}</p>

      <div className="mt-2 rounded-lg bg-[#ece1cb] px-3 py-2 text-xs text-[#4b3b2a]">
        <p className="font-en-ui" dir="ltr">{word.contextEn}</p>
        <p className="mt-1">{word.contextAr}</p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onSpeak(word.display, false)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#244a5c] px-3 py-1.5 text-xs font-semibold text-[#f8f3ea] transition-colors hover:bg-[#1c3a48]"
        >
          <Volume2 className="h-4 w-4" />
          <span>نطق عادي</span>
        </button>
        <button
          type="button"
          onClick={() => onSpeak(word.display, true)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#244a5c]/35 bg-white/75 px-3 py-1.5 text-xs font-semibold text-[#1f3b49] transition-colors hover:bg-white"
        >
          <Volume2 className="h-4 w-4" />
          <span>نطق بطيء</span>
        </button>
        <button
          type="button"
          onClick={() => onToggleSave(word)}
          className={`ms-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            saved
              ? 'bg-[#366447] text-[#f5f0e6] hover:bg-[#2b5239]'
              : 'border border-amber-800/35 bg-amber-100/80 text-amber-950 hover:bg-amber-200/80'
          }`}
        >
          {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
          <span>{saved ? 'محفوظة بالدفتر' : 'حفظ بالدفتر'}</span>
        </button>
      </div>

      {(!ttsAvailability.hasEnglishVoice || ttsError) && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-700/40 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>{ttsError ?? ttsAvailability.noticeAr}</span>
        </div>
      )}
    </div>
  );
};
