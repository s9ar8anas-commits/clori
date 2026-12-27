import React from 'react';
import { Play, Map, SlidersHorizontal } from 'lucide-react';

interface TitleScreenProps {
  hasProgress: boolean;
  xp: number;
  completionPercent: number;
  onStart: () => void;
  onOpenRoadmap: () => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasProgress,
  xp,
  completionPercent,
  onStart,
  onOpenRoadmap,
  onOpenSettings,
}) => {
  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between px-6 py-10">
      {/* Upper calm-space bespoke inline SVG Emblem */}
      <div className="mt-2 flex flex-col items-center text-center">
        <div className="rounded-2xl bg-[#181c19]/75 px-8 py-5 shadow-2xl border border-[#d9a05b]/40">
          <svg
            viewBox="0 0 360 92"
            className="h-20 w-[min(330px,78vw)]"
            role="img"
            aria-label="أصداء بابل Echoes of Babel"
          >
            {/* Geometric stepped Babel arch emblem */}
            <path
              d="M158 14 L202 14 L210 26 L150 26 Z"
              fill="#d9a05b"
              opacity="0.9"
            />
            <path
              d="M168 4 L192 4 L198 13 L162 13 Z"
              fill="#f1dfb8"
            />
            <line x1="60" y1="22" x2="138" y2="22" stroke="#d9a05b" strokeWidth="1.2" opacity="0.7" />
            <line x1="222" y1="22" x2="300" y2="22" stroke="#d9a05b" strokeWidth="1.2" opacity="0.7" />
            <text
              x="180"
              y="58"
              textAnchor="middle"
              fill="#f8f2e6"
              fontFamily="Segoe UI, Tahoma, sans-serif"
              fontSize="31"
              fontWeight="700"
            >
              أصداء بابل
            </text>
            <text
              x="180"
              y="81"
              textAnchor="middle"
              fill="#e2be86"
              fontFamily="Georgia, Palatino Linotype, serif"
              fontSize="14"
              letterSpacing="4"
            >
              ECHOES OF BABEL
            </text>
          </svg>
          <p className="mt-1 text-sm text-[#e8dfd0]">
            مغامرة ثلاثية الأبعاد لتعلّم الإنجليزية · CEFR A2 – B2
          </p>
        </div>
      </div>

      {/* Bottom CTA cluster + flat control hint */}
      <div className="pointer-events-auto mb-2 flex flex-col items-center gap-4">
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="inline-flex min-h-[50px] items-center gap-2.5 rounded-xl border border-[#f2d29b] bg-[#c87d35] px-8 py-3 text-base font-bold text-[#1a130b] shadow-xl transition-transform hover:bg-[#d88d42] active:scale-95"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>{hasProgress ? 'متابعة الرحلة' : 'ابدأ الرحلة'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenRoadmap}
            className="inline-flex min-h-[50px] items-center gap-2 rounded-xl border border-[#d9a05b]/45 bg-[#1b201d]/88 px-5 py-3 text-sm font-semibold text-[#f3ece0] shadow-lg transition-colors hover:bg-[#252c28]"
          >
            <Map className="h-4 w-4 text-[#e0b26d]" />
            <span>خريطة المناطق</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex min-h-[50px] items-center gap-2 rounded-xl border border-[#d9a05b]/45 bg-[#1b201d]/88 px-5 py-3 text-sm font-semibold text-[#f3ece0] shadow-lg transition-colors hover:bg-[#252c28]"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#e0b26d]" />
            <span>الإعدادات والحفظ</span>
          </button>
        </div>

        {hasProgress && (
          <p className="tabular-nums text-xs font-medium text-[#f8f2e6] drop-shadow">
            التقدّم الحالي في قرية الفناء المشمس: {Math.round(completionPercent)}% · {xp} XP
          </p>
        )}

        <p className="text-center text-xs text-[#f6efe2]/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
          WASD حركة · Shift جري · Space قفز · سحب الكاميرا للدوران · E تفاعل · Esc إيقاف مؤقّت
        </p>
      </div>
    </div>
  );
};
