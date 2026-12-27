import React, { useMemo, useState } from 'react';
import { Volume2, X, ChevronLeft, BookOpen } from 'lucide-react';
import {
  SentenceBuilderEncounter,
  ZoneDefinition,
  ZoneInteractiveObject,
  ZoneNpc,
} from '../types/curriculum';
import { SpacedReviewItem } from '../types/game';
import { SentenceCheckResult } from '../learning/sentenceBuilder';
import { pickResurfacedWordForNpc } from '../learning/spacedReview';
import { InteractiveText, SelectedWordInfo } from './InteractiveText';
import { SentenceBuilderPanel } from './SentenceBuilderPanel';

interface DialogueModalProps {
  zone: ZoneDefinition;
  npc: ZoneNpc | null;
  objectItem: ZoneInteractiveObject | null;
  completedEncounterIds: string[];
  spacedReview: Record<string, SpacedReviewItem>;
  onTokenSound: (add: boolean) => void;
  onSpeak: (text: string, slow: boolean) => void;
  onSelectWord: (word: SelectedWordInfo) => void;
  onEncounterResult: (encounter: SentenceBuilderEncounter, result: SentenceCheckResult, usedHint: boolean) => void;
  onClose: () => void;
}

export const DialogueModal: React.FC<DialogueModalProps> = ({
  zone,
  npc,
  objectItem,
  completedEncounterIds,
  spacedReview,
  onTokenSound,
  onSpeak,
  onSelectWord,
  onEncounterResult,
  onClose,
}) => {
  const [stepIdx, setStepIdx] = useState(0);

  const activeEncounter: SentenceBuilderEncounter | null = useMemo(() => {
    if (npc) {
      const step = npc.dialogue[stepIdx];
      if (!step?.encounterId) return null;
      return zone.encounters.find((e) => e.id === step.encounterId) ?? null;
    }
    if (objectItem?.encounterId) {
      return zone.encounters.find((e) => e.id === objectItem.encounterId) ?? null;
    }
    return null;
  }, [npc, objectItem, stepIdx, zone.encounters]);

  const resurfacedWord = useMemo(() => {
    if (!activeEncounter) return null;
    return pickResurfacedWordForNpc(activeEncounter, spacedReview);
  }, [activeEncounter, spacedReview]);

  if (!npc && !objectItem) return null;

  const isNpc = Boolean(npc);
  const currentStep = npc ? npc.dialogue[stepIdx] : null;
  const hasNextStep = npc ? stepIdx < npc.dialogue.length - 1 : false;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3 sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isNpc ? npc!.nameAr : objectItem!.nameAr}
        className="modal-scroll hud-surface-warm max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-5 sm:p-6"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#8e6f48]/25 pb-3">
          <div>
            <p className="text-xs text-[#6f5539]">
              {isNpc ? `${npc!.roleAr} · ${npc!.nameEn}` : `عنصر تفاعلي · ${objectItem!.nameEn}`}
            </p>
            <h3 className="text-xl font-bold text-[#1d2528]">
              {isNpc ? npc!.nameAr : objectItem!.inspectTitleAr}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#5c4832] transition-colors hover:bg-black/10"
            aria-label="إغلاق الحوار"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Context dialogue / object inscription */}
        <div className="mt-4 space-y-3">
          {isNpc && currentStep ? (
            <div className="rounded-xl border border-[#8e6f48]/25 bg-[#fcf7ed] p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="font-en-display text-lg text-[#1b2b33]" dir="ltr">
                  <InteractiveText
                    textEn={currentStep.lineEn}
                    contextAr={currentStep.lineAr}
                    lexicon={zone.lexicon}
                    onSelectWord={onSelectWord}
                  />
                </p>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onSpeak(currentStep.lineEn, false)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#244a5c]/12 text-[#214455] hover:bg-[#244a5c]/22"
                    aria-label="استماع بالسرعة العادية"
                    title="استماع عادي"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSpeak(currentStep.lineEn, true)}
                    className="inline-flex h-8 items-center justify-center rounded-lg border border-[#244a5c]/25 px-2 text-[11px] font-semibold text-[#214455] hover:bg-[#244a5c]/10"
                    aria-label="استماع بطيء"
                  >
                    بطيء
                  </button>
                </div>
              </div>
              <p className="mt-2 text-sm text-[#4a3a29]">{currentStep.lineAr}</p>
              <p className="mt-2 text-[11px] text-[#7a6349]">
                اضغط على أي كلمة إنجليزية أعلاه لعرض الترجمة والنطق (IPA) وحفظها في دفترك.
              </p>
            </div>
          ) : (
            objectItem && (
              <div className="rounded-xl border border-[#8e6f48]/25 bg-[#fcf7ed] p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-en-display text-lg text-[#1b2b33]" dir="ltr">
                    <InteractiveText
                      textEn={objectItem.inspectTextEn}
                      contextAr={objectItem.inspectTextAr}
                      lexicon={zone.lexicon}
                      onSelectWord={onSelectWord}
                    />
                  </p>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onSpeak(objectItem.inspectTextEn, false)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#244a5c]/12 text-[#214455] hover:bg-[#244a5c]/22"
                      aria-label="استماع بالسرعة العادية"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSpeak(objectItem.inspectTextEn, true)}
                      className="inline-flex h-8 items-center justify-center rounded-lg border border-[#244a5c]/25 px-2 text-[11px] font-semibold text-[#214455] hover:bg-[#244a5c]/10"
                      aria-label="استماع بطيء"
                    >
                      بطيء
                    </button>
                  </div>
                </div>
                <p className="mt-2 text-sm text-[#4a3a29]">{objectItem.inspectTextAr}</p>
                <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#eee2cc] px-3 py-2 text-xs text-[#513d27]">
                  <BookOpen className="h-4 w-4 shrink-0 text-[#8a602e]" />
                  <span>{objectItem.contextClueAr}</span>
                </div>
              </div>
            )
          )}

          {/* Subtle silent spaced-review resurfacing note */}
          {resurfacedWord && (
            <p className="text-xs text-[#6d4f2b]">
              تذكير سياقي سريع: انتبه لاستخدام{' '}
              <button
                type="button"
                onClick={() =>
                  onSelectWord({
                    key: resurfacedWord.itemId,
                    display: resurfacedWord.labelEn,
                    ipa: resurfacedWord.ipa ?? '—',
                    translationAr: resurfacedWord.labelAr,
                    partOfSpeechAr: 'مفردة للمراجعة',
                    contextEn: activeEncounter?.promptEn ?? '',
                    contextAr: activeEncounter?.promptAr ?? '',
                  })
                }
                className="font-en-ui font-bold underline decoration-dotted"
              >
                {resurfacedWord.labelEn}
              </button>{' '}
              في مكانها الصحيح داخل الجملة.
            </p>
          )}

          {/* Embedded Sentence Builder */}
          {activeEncounter ? (
            <SentenceBuilderPanel
              key={activeEncounter.id}
              encounter={activeEncounter}
              lexicon={zone.lexicon}
              alreadyCompleted={completedEncounterIds.includes(activeEncounter.id)}
              onTokenSound={onTokenSound}
              onSpeak={onSpeak}
              onSelectWord={onSelectWord}
              onResult={(result, usedHint) => onEncounterResult(activeEncounter, result, usedHint)}
              onContinueAfterSuccess={
                hasNextStep ? () => setStepIdx((i) => i + 1) : onClose
              }
            />
          ) : (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-[#6a543d]">
                {npc ? `خطوة ${stepIdx + 1} من ${npc.dialogue.length}` : 'تم فحص العنصر وتسجيله'}
              </span>
              {hasNextStep ? (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => i + 1)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#244a5c] px-5 py-2 text-sm font-bold text-[#f7f2e8] hover:bg-[#1a3947]"
                >
                  <span>متابعة الحوار</span>
                  <ChevronLeft className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] rounded-lg bg-[#244a5c] px-5 py-2 text-sm font-bold text-[#f7f2e8] hover:bg-[#1a3947]"
                >
                  إغلاق
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
