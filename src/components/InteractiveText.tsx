import React from 'react';
import { LexiconEntry } from '../types/curriculum';

export interface SelectedWordInfo {
  key: string;
  display: string;
  ipa: string;
  translationAr: string;
  partOfSpeechAr: string;
  contextEn: string;
  contextAr: string;
}

interface InteractiveTextProps {
  textEn: string;
  contextAr: string;
  lexicon: Record<string, LexiconEntry>;
  onSelectWord: (word: SelectedWordInfo) => void;
  onSelectSentence?: () => void;
  className?: string;
}

function normalizeWord(token: string): string {
  return token.toLowerCase().replace(/[^a-z']/g, '');
}

/**
 * Renders an English sentence where every word is a real accessible button.
 * Tapping/clicking any word opens its Arabic translation, IPA, and TTS audio.
 */
export const InteractiveText: React.FC<InteractiveTextProps> = ({
  textEn,
  contextAr,
  lexicon,
  onSelectWord,
  onSelectSentence,
  className = '',
}) => {
  const parts = textEn.split(/(\s+)/);

  return (
    <span className={`ltr-inline inline-flex flex-wrap items-baseline gap-x-1 gap-y-0.5 leading-relaxed ${className}`} dir="ltr">
      {parts.map((part, idx) => {
        if (/^\s+$/.test(part) || !part) return null;
        const clean = normalizeWord(part);
        const entry = lexicon[clean];
        return (
          <button
            key={`${clean}_${idx}`}
            type="button"
            onClick={() => {
              if (entry) {
                onSelectWord({
                  key: entry.id,
                  display: entry.display,
                  ipa: entry.ipa,
                  translationAr: entry.translationAr,
                  partOfSpeechAr: entry.partOfSpeechAr,
                  contextEn: textEn,
                  contextAr,
                });
              } else {
                onSelectWord({
                  key: clean || part.toLowerCase(),
                  display: part.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '') || part,
                  ipa: '—',
                  translationAr: 'استخدم سياق الجملة أو زر استماع الجملة لفهم المعنى الكامل.',
                  partOfSpeechAr: 'مفردة سياقية',
                  contextEn: textEn,
                  contextAr,
                });
              }
            }}
            className={`cursor-pointer rounded px-1 py-0.5 text-left transition-colors hover:bg-amber-700/20 focus-visible:bg-amber-700/25 ${
              entry ? 'underline decoration-amber-700/50 decoration-dotted underline-offset-4' : ''
            }`}
            aria-label={`اضغط لعرض ترجمة ونطق كلمة ${part}`}
          >
            {part}
          </button>
        );
      })}
      {onSelectSentence && (
        <button
          type="button"
          onClick={onSelectSentence}
          className="ml-1.5 inline-flex items-center rounded border border-amber-800/30 bg-amber-900/10 px-2 py-0.5 text-xs font-medium text-amber-950 transition-colors hover:bg-amber-900/20"
          aria-label={`استمع إلى الجملة كاملة: ${textEn}`}
        >
          استماع
        </button>
      )}
    </span>
  );
};
