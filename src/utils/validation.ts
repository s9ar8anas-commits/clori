import { ZoneDefinition } from '../types/curriculum';
import { SAVE_SCHEMA_VERSION, SaveDataV1 } from '../types/game';

export interface ValidationResult<T> {
  ok: boolean;
  data?: T;
  errors: string[];
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isNonEmptyStr(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

const VALID_CEFR = new Set(['A2', 'A2+', 'B1', 'B1+', 'B2']);

export function validateZoneDefinition(raw: unknown): ValidationResult<ZoneDefinition> {
  const errors: string[] = [];
  if (!isObject(raw)) {
    return { ok: false, errors: ['ملف المنطقة ليس كائن JSON صالحًا.'] };
  }

  if (raw.schemaVersion !== 1) errors.push('إصدار مخطط المنطقة (schemaVersion) يجب أن يكون 1.');
  if (!isNonEmptyStr(raw.id) || !/^zone_\d{2}_[a-z0-9_]+$/.test(raw.id)) {
    errors.push('معرّف المنطقة غير مطابق للنمط المطلوب (مثال: zone_01_village).');
  }
  if (!isFiniteNum(raw.order) || raw.order < 1 || raw.order > 12) {
    errors.push('ترتيب المنطقة يجب أن يكون بين 1 و12.');
  }
  if (!isNonEmptyStr(raw.titleEn) || !isNonEmptyStr(raw.titleAr)) {
    errors.push('عنوان المنطقة بالعربية والإنجليزية مطلوب.');
  }
  if (!isNonEmptyStr(raw.cefr) || !VALID_CEFR.has(raw.cefr)) {
    errors.push('مستوى CEFR غير صالح.');
  }
  if (!isFiniteNum(raw.unlockThreshold) || raw.unlockThreshold < 0.5 || raw.unlockThreshold > 1) {
    errors.push('عتبة فتح المنطقة التالية يجب أن تكون بين 0.5 و1.0.');
  }
  if (!isFiniteNum(raw.playableRadius) || raw.playableRadius < 18) {
    errors.push('playableRadius يجب أن يكون رقمًا أكبر من أو يساوي 18.');
  }

  if (!isObject(raw.spawn) || !isFiniteNum(raw.spawn.x) || !isFiniteNum(raw.spawn.z)) {
    errors.push('إحداثيات نقطة البداية (spawn) غير صالحة.');
  }
  if (!isObject(raw.palette) || !isNonEmptyStr(raw.palette.skyTop) || !isNonEmptyStr(raw.palette.fogColor)) {
    errors.push('لوحة ألوان المنطقة (palette) غير مكتملة.');
  }
  if (!Array.isArray(raw.npcs) || raw.npcs.length === 0) {
    errors.push('يجب أن تحتوي المنطقة على شخصية NPC واحدة على الأقل.');
  }
  if (!Array.isArray(raw.objects) || raw.objects.length === 0) {
    errors.push('يجب أن تحتوي المنطقة على عنصر تفاعلي واحد على الأقل.');
  }
  if (!Array.isArray(raw.encounters) || raw.encounters.length === 0) {
    errors.push('يجب أن تحتوي المنطقة على مواجهة Sentence Builder واحدة على الأقل.');
  } else {
    const encIds = new Set<string>();
    for (let i = 0; i < raw.encounters.length; i++) {
      const enc = raw.encounters[i];
      if (!isObject(enc)) {
        errors.push(`المواجهة رقم ${i + 1} ليست كائنًا صالحًا.`);
        continue;
      }
      if (!isNonEmptyStr(enc.id)) errors.push(`المواجهة رقم ${i + 1} بدون id.`);
      else if (encIds.has(enc.id)) errors.push(`تعارض في معرّف المواجهة: ${enc.id}`);
      else encIds.add(enc.id);

      if (!Array.isArray(enc.tokens) || enc.tokens.length < 3) {
        errors.push(`المواجهة ${String(enc.id)} يجب أن تتضمن 3 وحدات على الأقل.`);
      }
      if (!Array.isArray(enc.validSequences) || enc.validSequences.length === 0) {
        errors.push(`المواجهة ${String(enc.id)} يجب أن تتضمن تسلسلًا صحيحًا واحدًا على الأقل.`);
      }
      if (!isObject(enc.distractorExplanationsAr)) {
        errors.push(`المواجهة ${String(enc.id)} تفتقد إلى خريطة distractorExplanationsAr.`);
      }
      if (Array.isArray(enc.tokens) && Array.isArray(enc.validSequences)) {
        const tokenSet = new Set(
          enc.tokens.filter(isObject).map((t) => String(t.id))
        );
        for (const seq of enc.validSequences) {
          if (!Array.isArray(seq) || seq.length === 0) {
            errors.push(`تسلسل صحيح فارغ في المواجهة ${String(enc.id)}.`);
            continue;
          }
          for (const tid of seq) {
            if (!tokenSet.has(String(tid))) {
              errors.push(`التسلسل الصحيح في ${String(enc.id)} يشير إلى token غير موجود: ${String(tid)}`);
            }
          }
        }
      }
    }
  }

  if (!isObject(raw.lexicon)) {
    errors.push('قاموس المنطقة (lexicon) مفقود.');
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, data: raw as unknown as ZoneDefinition, errors: [] };
}

export function validateSaveData(raw: unknown): ValidationResult<SaveDataV1> {
  const errors: string[] = [];
  if (!isObject(raw)) {
    return { ok: false, errors: ['ملف الحفظ غير صالح أو لا يحتوي على كائن JSON.'] };
  }

  if (raw.schemaVersion !== SAVE_SCHEMA_VERSION) {
    errors.push(`إصدار ملف الحفظ غير مدعوم (${String(raw.schemaVersion)}). المتوقّع: ${SAVE_SCHEMA_VERSION}.`);
  }
  if (!isNonEmptyStr(raw.activeZoneId)) {
    errors.push('حقل activeZoneId مفقود.');
  }
  if (!isObject(raw.playerPosition) || !isFiniteNum(raw.playerPosition.x) || !isFiniteNum(raw.playerPosition.z)) {
    errors.push('إحداثيات اللاعب غير صالحة.');
  }
  if (!isObject(raw.avatar) || !isNonEmptyStr(raw.avatar.tunicColor) || !isNonEmptyStr(raw.avatar.skinTone)) {
    errors.push('بيانات تخصيص الشخصية غير مكتملة.');
  }
  if (!isObject(raw.settings) || (raw.settings.graphicsPreset !== 'high' && raw.settings.graphicsPreset !== 'low')) {
    errors.push('إعدادات الرسومات غير صالحة.');
  }
  if (!isObject(raw.stats) || !isFiniteNum(raw.stats.xp) || !isFiniteNum(raw.stats.stars)) {
    errors.push('بيانات الإحصائيات (XP/النجوم) غير صالحة.');
  }
  if (!isObject(raw.zones)) {
    errors.push('سجل تقدّم المناطق غير موجود.');
  }
  if (!isObject(raw.notebook)) {
    errors.push('دفتر المفردات غير موجود.');
  }
  if (!isObject(raw.spacedReview)) {
    errors.push('سجل المراجعة المتباعدة غير موجود.');
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, data: raw as unknown as SaveDataV1, errors: [] };
}
