import React from 'react';
import { X } from 'lucide-react';
import { AvatarCustomization, HairStyle, HeadwearStyle } from '../types/game';

interface CustomizeModalProps {
  avatar: AvatarCustomization;
  onChange: (next: AvatarCustomization) => void;
  onClose: () => void;
}

const SKIN_TONES = ['#e2b997', '#c9966f', '#b27d57', '#8f5f3f', '#6b432a'];
const HAIR_COLORS = ['#231b15', '#4b3322', '#7a5434', '#9e7f5a', '#c9c4ba'];
const TUNIC_COLORS = ['#2f657a', '#3f6a4b', '#6d445f', '#9c5238', '#3c4966', '#6b6040'];
const CLOAK_COLORS = ['#b8683c', '#2c4c5c', '#8c3b3b', '#4d6143', '#6b5336', '#463d5c'];

const HAIR_STYLES: Array<{ id: HairStyle; labelAr: string }> = [
  { id: 'short', labelAr: 'قصير' },
  { id: 'wavy', labelAr: 'مموج' },
  { id: 'tied', labelAr: 'مربوط' },
];

const HEADWEAR_OPTIONS: Array<{ id: HeadwearStyle; labelAr: string }> = [
  { id: 'none', labelAr: 'بدون' },
  { id: 'scarf', labelAr: 'وشاح' },
  { id: 'fez', labelAr: 'طربوش' },
  { id: 'hood', labelAr: 'قلنسوة' },
];

function SwatchRow({
  label,
  colors,
  selected,
  onSelect,
}: {
  label: string;
  colors: string[];
  selected: string;
  onSelect: (hex: string) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-[#5a4530]">{label}</p>
      <div className="flex flex-wrap gap-2">
        {colors.map((hex) => (
          <button
            key={hex}
            type="button"
            onClick={() => onSelect(hex)}
            className={`h-9 w-9 rounded-lg border-2 transition-transform active:scale-95 ${
              selected.toLowerCase() === hex.toLowerCase()
                ? 'scale-105 border-[#1e2d34] ring-2 ring-amber-600/60'
                : 'border-black/20 hover:scale-105'
            }`}
            style={{ backgroundColor: hex }}
            aria-label={`${label} ${hex}`}
          />
        ))}
      </div>
    </div>
  );
}

export const CustomizeModal: React.FC<CustomizeModalProps> = ({
  avatar,
  onChange,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 p-3 sm:items-center sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تخصيص الشخصية"
        className="modal-scroll hud-surface-warm max-h-[82vh] w-full max-w-md overflow-y-auto rounded-2xl p-5"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#8e6f48]/25 pb-3">
          <div>
            <p className="text-xs text-[#6f5539]">تُطبَّق التغييرات فورًا على مجسّم شخصيتك ثلاثي الأبعاد</p>
            <h3 className="text-lg font-bold text-[#1d2528]">تخصيص الشخصية</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#5c4832] hover:bg-black/10"
            aria-label="إغلاق نافذة التخصيص"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <SwatchRow
            label="لون البشرة"
            colors={SKIN_TONES}
            selected={avatar.skinTone}
            onSelect={(skinTone) => onChange({ ...avatar, skinTone })}
          />
          <SwatchRow
            label="لون السترة"
            colors={TUNIC_COLORS}
            selected={avatar.tunicColor}
            onSelect={(tunicColor) => onChange({ ...avatar, tunicColor })}
          />
          <SwatchRow
            label="لون العباءة والوشاح"
            colors={CLOAK_COLORS}
            selected={avatar.cloakColor}
            onSelect={(cloakColor) => onChange({ ...avatar, cloakColor })}
          />
          <SwatchRow
            label="لون الشعر"
            colors={HAIR_COLORS}
            selected={avatar.hairColor}
            onSelect={(hairColor) => onChange({ ...avatar, hairColor })}
          />

          <div>
            <p className="mb-2 text-xs font-semibold text-[#5a4530]">تسريحة الشعر</p>
            <div className="grid grid-cols-3 gap-2">
              {HAIR_STYLES.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ ...avatar, hairStyle: opt.id })}
                  className={`min-h-[38px] rounded-lg border text-xs font-semibold transition-colors ${
                    avatar.hairStyle === opt.id
                      ? 'border-[#244a5c] bg-[#244a5c] text-[#f7f2e8]'
                      : 'border-[#8e6f48]/35 bg-white text-[#35281c] hover:bg-[#f2e8d7]'
                  }`}
                >
                  {opt.labelAr}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-[#5a4530]">غطاء الرأس</p>
            <div className="grid grid-cols-4 gap-2">
              {HEADWEAR_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ ...avatar, headwear: opt.id })}
                  className={`min-h-[38px] rounded-lg border text-xs font-semibold transition-colors ${
                    avatar.headwear === opt.id
                      ? 'border-[#244a5c] bg-[#244a5c] text-[#f7f2e8]'
                      : 'border-[#8e6f48]/35 bg-white text-[#35281c] hover:bg-[#f2e8d7]'
                  }`}
                >
                  {opt.labelAr}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] w-full rounded-xl bg-[#c47a32] py-2 text-sm font-bold text-[#1a120a] hover:bg-[#d58a40]"
          >
            اعتماد المظهر والعودة
          </button>
        </div>
      </div>
    </div>
  );
};
