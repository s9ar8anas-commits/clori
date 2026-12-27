import React, { useRef, useState } from 'react';
import { Download, Upload, RotateCcw, X, AlertTriangle, CheckCircle2, Volume2 } from 'lucide-react';
import { GameSettings, PlayerStats, TouchMode } from '../types/game';
import { TtsAvailability } from '../learning/tts';

interface SettingsModalProps {
  settings: GameSettings;
  stats: PlayerStats;
  ttsAvailability: TtsAvailability;
  onUpdateSettings: (next: GameSettings) => void;
  onExportJson: () => void;
  onImportJson: (text: string) => { ok: boolean; errors: string[] };
  onResetProgress: () => void;
  onTestSpeak: (text: string, slow: boolean) => void;
  onClose: () => void;
}

function formatPlayTime(seconds: number): string {
  const totalMins = Math.floor(seconds / 60);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs > 0) return `${hrs}س ${mins}د`;
  return `${mins} دقيقة`;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  stats,
  ttsAvailability,
  onUpdateSettings,
  onExportJson,
  onImportJson,
  onResetProgress,
  onTestSpeak,
  onClose,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const accuracy =
    stats.totalAttempts > 0
      ? Math.round((stats.correctAttempts / stats.totalAttempts) * 100)
      : 0;

  const maxDailyXp = Math.max(20, ...stats.weeklyActivity.map((d) => d.xp));

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const res = onImportJson(text);
      if (res.ok) {
        setImportStatus({ ok: true, msg: 'تم استيراد ملف الحفظ بنجاح والتحقّق من سلامته.' });
      } else {
        setImportStatus({ ok: false, msg: res.errors.join(' · ') });
      }
      if (fileRef.current) fileRef.current.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/58 p-3 sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="الإعدادات والإحصائيات وإدارة الحفظ"
        className="modal-scroll hud-surface-warm max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#8e6f48]/25 pb-3">
          <div>
            <p className="text-xs text-[#6f5539]">تُحفظ جميع بياناتك محليًا في متصفحك بدون خوادم خارجية</p>
            <h3 className="text-xl font-bold text-[#1d2528]">الإعدادات والتقدّم</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#5c4832] hover:bg-black/10"
            aria-label="إغلاق الإعدادات"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Real Progress Stats */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl bg-[#ece1cb] p-3">
            <p className="text-[11px] text-[#6d553a]">الخبرة (XP)</p>
            <p className="tabular-nums text-lg font-bold text-[#1d2b32]">{stats.xp}</p>
          </div>
          <div className="rounded-xl bg-[#ece1cb] p-3">
            <p className="text-[11px] text-[#6d553a]">الدقّة</p>
            <p className="tabular-nums text-lg font-bold text-[#1d2b32]">{accuracy}%</p>
          </div>
          <div className="rounded-xl bg-[#ece1cb] p-3">
            <p className="text-[11px] text-[#6d553a]">السلسلة اليومية</p>
            <p className="tabular-nums text-lg font-bold text-[#1d2b32]">{stats.streakDays} يوم</p>
          </div>
          <div className="rounded-xl bg-[#ece1cb] p-3">
            <p className="text-[11px] text-[#6d553a]">زمن اللعب</p>
            <p className="tabular-nums text-lg font-bold text-[#1d2b32]">{formatPlayTime(stats.totalPlaySeconds)}</p>
          </div>
        </div>

        {/* Weekly Activity SVG Chart */}
        <div className="mt-4 rounded-xl border border-[#8e6f48]/25 bg-[#fcf7ed] p-4">
          <div className="mb-3 flex items-center justify-between text-xs text-[#5d4730]">
            <span className="font-bold">نشاط آخر 7 أيام (XP)</span>
            <span className="tabular-nums">النجوم المكتسبة: {stats.stars}</span>
          </div>
          <svg
            viewBox="0 0 350 96"
            className="h-24 w-full"
            role="img"
            aria-label="مخطّط نقاط الخبرة للأيام السبعة الأخيرة"
          >
            {stats.weeklyActivity.map((day, idx) => {
              const barH = Math.max(4, Math.round((day.xp / maxDailyXp) * 58));
              const x = 14 + idx * 48;
              const y = 68 - barH;
              const shortDate = day.date.slice(5);
              return (
                <g key={day.date}>
                  <rect
                    x={x}
                    y={y}
                    width={28}
                    height={barH}
                    rx={4}
                    fill={day.xp > 0 ? '#244a5c' : '#d8cbb5'}
                  />
                  <text
                    x={x + 14}
                    y={Math.max(10, y - 4)}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#4c3a27"
                  >
                    {day.xp}
                  </text>
                  <text x={x + 14} y={84} textAnchor="middle" fontSize="9" fill="#6f5a43">
                    {shortDate}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Graphics & Controls */}
        <div className="mt-4 space-y-4 border-t border-[#8e6f48]/22 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-[#221a12]">جودة الرسومات ثلاثية الأبعاد</p>
              <p className="text-xs text-[#695238]">الوضع المنخفض يعطّل الظلال ويقلّل كثافة العناصر لثبات الأداء</p>
            </div>
            <div className="flex rounded-lg border border-[#8e6f48]/35 bg-[#ece1cb] p-0.5">
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, graphicsPreset: 'high' })}
                className={`rounded-md px-3.5 py-1.5 text-xs font-bold ${
                  settings.graphicsPreset === 'high' ? 'bg-[#244a5c] text-white' : 'text-[#433425]'
                }`}
              >
                عالية
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, graphicsPreset: 'low' })}
                className={`rounded-md px-3.5 py-1.5 text-xs font-bold ${
                  settings.graphicsPreset === 'low' ? 'bg-[#244a5c] text-white' : 'text-[#433425]'
                }`}
              >
                منخفضة
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-[#221a12]">أزرار اللمس على الشاشة</p>
              <p className="text-xs text-[#695238]">تظهر تلقائيًا على الهواتف أو يمكنك إجبارها</p>
            </div>
            <div className="flex rounded-lg border border-[#8e6f48]/35 bg-[#ece1cb] p-0.5">
              {(
                [
                  { id: 'auto', label: 'تلقائي' },
                  { id: 'on', label: 'مفعّل' },
                  { id: 'off', label: 'معطّل' },
                ] as Array<{ id: TouchMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, touchMode: m.id })}
                  className={`rounded-md px-3 py-1.5 text-xs font-bold ${
                    settings.touchMode === m.id ? 'bg-[#244a5c] text-white' : 'text-[#433425]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block rounded-xl bg-[#f1e7d5] p-3">
              <div className="flex items-center justify-between text-xs font-bold text-[#35281c]">
                <span>مؤثرات الصوت (SFX)</span>
                <input
                  type="checkbox"
                  checked={settings.sfxEnabled}
                  onChange={(e) => onUpdateSettings({ ...settings, sfxEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#244a5c]"
                />
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value) })
                }
                className="mt-2 w-full accent-[#244a5c]"
              />
            </label>

            <label className="block rounded-xl bg-[#f1e7d5] p-3">
              <div className="flex items-center justify-between text-xs font-bold text-[#35281c]">
                <span>حساسية الكاميرا</span>
                <span className="tabular-nums">{settings.cameraSensitivity.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={1.8}
                step={0.1}
                value={settings.cameraSensitivity}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, cameraSensitivity: Number(e.target.value) })
                }
                className="mt-2 w-full accent-[#244a5c]"
              />
            </label>
          </div>

          {/* TTS Voice Check */}
          <div className="rounded-xl bg-[#f1e7d5] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#35281c]">النطق الصوتي (Web Speech API)</p>
              <button
                type="button"
                onClick={() => onTestSpeak('Welcome to Echoes of Babel.', false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#244a5c] px-3 py-1 text-xs font-semibold text-white"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>اختبار الصوت</span>
              </button>
            </div>
            {ttsAvailability.hasEnglishVoice ? (
              <select
                value={settings.preferredVoiceUri}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, preferredVoiceUri: e.target.value })
                }
                className="mt-2 w-full rounded-lg border border-[#8e6f48]/35 bg-white px-2.5 py-2 text-xs text-[#241c14]"
                dir="ltr"
              >
                <option value="">Automatic English Voice</option>
                {ttsAvailability.englishVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            ) : (
              <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-700/35 bg-amber-50 p-2.5 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>{ttsAvailability.noticeAr}</span>
              </div>
            )}
          </div>
        </div>

        {/* Save Export / Import / Reset */}
        <div className="mt-4 space-y-3 border-t border-[#8e6f48]/22 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#244a5c] px-4 py-2 text-xs font-bold text-[#f7f2e8] hover:bg-[#1a3947]"
            >
              <Download className="h-4 w-4" />
              <span>تصدير التقدّم (JSON)</span>
            </button>

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#244a5c]/40 bg-white px-4 py-2 text-xs font-bold text-[#1e3d4c] hover:bg-[#f2e8d7]"
            >
              <Upload className="h-4 w-4" />
              <span>استيراد ملف حفظ</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="ms-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-700/35 px-3.5 py-2 text-xs font-semibold text-red-900 hover:bg-red-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>تصفير التقدّم</span>
              </button>
            ) : (
              <div className="ms-auto flex items-center gap-2">
                <span className="text-xs font-bold text-red-900">تأكيد المسح؟</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                    setImportStatus({ ok: true, msg: 'تم تصفير التقدّم وبدء رحلة جديدة.' });
                  }}
                  className="rounded-lg bg-red-800 px-3 py-1.5 text-xs font-bold text-white"
                >
                  نعم
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg border border-black/20 bg-white px-3 py-1.5 text-xs font-semibold"
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>

          {importStatus && (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${
                importStatus.ok
                  ? 'border-emerald-700/35 bg-emerald-50 text-emerald-950'
                  : 'border-red-700/35 bg-red-50 text-red-950'
              }`}
            >
              {importStatus.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              )}
              <span>{importStatus.msg}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
