import React from 'react';
import { Lock, CheckCircle2, X, MapPin } from 'lucide-react';
import { CURRICULUM_ROADMAP } from '../data/roadmap';
import { ZoneProgress } from '../types/game';

interface RoadmapModalProps {
  activeZoneId: string;
  zonesProgress: Record<string, ZoneProgress>;
  onSelectZone: (zoneId: string) => void;
  onClose: () => void;
}

export const RoadmapModal: React.FC<RoadmapModalProps> = ({
  activeZoneId,
  zonesProgress,
  onSelectZone,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/58 p-3 sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="خريطة المنهج والمناطق الاثنتي عشرة"
        className="modal-scroll hud-surface-warm max-h-[88vh] w-full max-w-4xl overflow-y-auto rounded-2xl p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#8e6f48]/25 pb-3">
          <div>
            <p className="text-xs text-[#6f5539]">
              منهج CEFR من A2 إلى B2 · عتبة فتح المنطقة التالية: 80% إتقان
            </p>
            <h3 className="text-xl font-bold text-[#1d2528]">
              خريطة أصداء بابل (12 منطقة)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#5c4832] hover:bg-black/10"
            aria-label="إغلاق الخريطة"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#5c4832]">
          تتضمّن المرحلة الأولى (النسخة الرأسية الحالية) منطقة واحدة قابلة للعب بالكامل: <strong>قرية الفناء المشمس</strong>. المناطق من 2 إلى 12 مخصّصة للمرحلة الثانية بعد اعتمادك لهذه النسخة.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CURRICULUM_ROADMAP.map((zone) => {
            const prog = zonesProgress[zone.id];
            const ratio = prog?.completionRatio ?? 0;
            const pct = Math.round(ratio * 100);
            const isCurrent = zone.id === activeZoneId;
            const unlockedForPlay = zone.implemented;

            return (
              <div
                key={zone.id}
                className={`flex flex-col rounded-xl border p-3.5 transition-colors ${
                  isCurrent
                    ? 'border-[#b9742c] bg-[#fffaf0]'
                    : unlockedForPlay
                    ? 'border-[#8e6f48]/35 bg-[#f4ebda]'
                    : 'border-[#8e6f48]/20 bg-[#ebe2d2]/80 opacity-85'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#6e5437]">
                  <span className="tabular-nums font-semibold">
                    {String(zone.order).padStart(2, '0')} · {zone.cefr}
                  </span>
                  <div className="flex items-center gap-1" aria-hidden="true">
                    {zone.palettePreview.map((hex, idx) => (
                      <span
                        key={idx}
                        className="h-3 w-3 rounded-sm border border-black/15"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>

                <h4 className="mt-1.5 text-base font-bold text-[#1d2528]">{zone.titleAr}</h4>
                <p className="font-en-ui text-xs text-[#6d5943]" dir="ltr">
                  {zone.titleEn}
                </p>

                <p className="mt-2 flex-1 text-xs leading-relaxed text-[#463728]">
                  {zone.communicativeFocusAr}
                </p>

                {unlockedForPlay ? (
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-[#5c4832]">
                      <span>الإتقان</span>
                      <span className="tabular-nums font-bold">{pct}% / 80%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#ddd0b8]">
                      <div
                        className={`h-full transition-all ${
                          ratio >= zone.unlockThreshold ? 'bg-emerald-700' : 'bg-[#c57d34]'
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectZone(zone.id)}
                      className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#244a5c] px-3 py-1.5 text-xs font-bold text-[#f7f2e8] hover:bg-[#1a3947]"
                    >
                      {ratio >= zone.unlockThreshold ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <MapPin className="h-3.5 w-3.5" />
                      )}
                      <span>{isCurrent ? 'المنطقة النشطة الآن' : 'الانتقال إلى المنطقة'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 flex items-center gap-1.5 border-t border-[#8e6f48]/18 pt-2.5 text-[11px] font-medium text-[#6f5b46]">
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    <span>مخطّطة للمرحلة الثانية (Phase 2)</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
