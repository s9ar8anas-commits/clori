import React, { useMemo, useState } from 'react';
import { BookOpen, Search, Trash2, Volume2, X } from 'lucide-react';
import { NotebookEntry } from '../types/game';

interface NotebookModalProps {
  entries: Record<string, NotebookEntry>;
  onSpeak: (text: string, slow: boolean) => void;
  onDelete: (wordId: string) => void;
  onClose: () => void;
}

export const NotebookModal: React.FC<NotebookModalProps> = ({
  entries,
  onSpeak,
  onDelete,
  onClose,
}) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(entries)
      .filter((e) => {
        if (!q) return true;
        return (
          e.text.toLowerCase().includes(q) ||
          e.translationAr.toLowerCase().includes(q) ||
          e.contextEn.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  }, [entries, query]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3 sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="دفتر المفردات"
        className="modal-scroll hud-surface-warm max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#8e6f48]/25 pb-3">
          <div>
            <p className="tabular-nums text-xs text-[#6f5539]">
              عدد الكلمات المحفوظة: {Object.keys(entries).length}
            </p>
            <h3 className="text-xl font-bold text-[#1d2528]">دفتر المفردات</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#5c4832] hover:bg-black/10"
            aria-label="إغلاق دفتر المفردات"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative mt-4">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7e674d]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالإنجليزية أو بالعربية..."
            className="w-full rounded-xl border border-[#8d704a]/35 bg-[#fcf7ed] py-2.5 pl-3 pr-10 text-sm text-[#241c14] placeholder:text-[#8b755c]"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="mt-8 flex flex-col items-center gap-2 py-8 text-center text-[#6c5740]">
            <BookOpen className="h-8 w-8 opacity-60" />
            <p className="text-sm font-semibold">
              {Object.keys(entries).length === 0
                ? 'دفترك فارغ حاليًا'
                : 'لا توجد نتائج مطابقة للبحث'}
            </p>
            <p className="max-w-xs text-xs">
              اضغط على أي كلمة إنجليزية أثناء الحوار أو فحص المعالم لحفظها هنا مع النطق والسياق.
            </p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-[#8e6f48]/20">
            {filtered.map((item) => (
              <li key={item.wordId} className="flex flex-wrap items-start justify-between gap-3 py-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-2" dir="ltr">
                    <span className="font-en-display text-lg font-bold text-[#1f313a]">
                      {item.text}
                    </span>
                    <span className="font-mono-num text-xs text-[#7d5c35]">{item.ipa}</span>
                  </div>
                  <p className="mt-0.5 text-sm font-semibold text-[#241c14]">{item.translationAr}</p>
                  <p className="font-en-ui mt-1 text-xs text-[#5d4b37]" dir="ltr">
                    {item.contextEn}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSpeak(item.text, false)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#244a5c]/12 text-[#214455] hover:bg-[#244a5c]/22"
                    aria-label={`نطق كلمة ${item.text}`}
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSpeak(item.text, true)}
                    className="inline-flex h-9 items-center rounded-lg border border-[#244a5c]/25 px-2.5 text-xs font-semibold text-[#214455] hover:bg-[#244a5c]/10"
                    aria-label={`نطق بطيء لكلمة ${item.text}`}
                  >
                    بطيء
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.wordId)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-red-800/80 hover:bg-red-100"
                    aria-label={`حذف كلمة ${item.text}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
