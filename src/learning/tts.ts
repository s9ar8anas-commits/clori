/**
 * Web Speech API offline wrapper with normal/slow playback and explicit
 * Arabic diagnostics when no English TTS voice is installed on the device.
 */

export interface TtsAvailability {
  supported: boolean;
  englishVoices: SpeechSynthesisVoice[];
  hasEnglishVoice: boolean;
  noticeAr: string | null;
}

export function getTtsAvailability(): TtsAvailability {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return {
      supported: false,
      englishVoices: [],
      hasEnglishVoice: false,
      noticeAr: 'متصفحك الحالي لا يدعم خدمة النطق الصوتي (Web Speech API). يمكنك الاعتماد على الدليل الصوتي IPA.',
    };
  }

  const voices = window.speechSynthesis.getVoices?.() ?? [];
  const englishVoices = voices.filter((v) => v.lang?.toLowerCase().startsWith('en'));
  const hasEnglishVoice = englishVoices.length > 0;

  return {
    supported: true,
    englishVoices,
    hasEnglishVoice,
    noticeAr: hasEnglishVoice
      ? null
      : 'لا يوجد صوت إنجليزي مثبّت محليًا في هذا المتصفح أو النظام. سيعمل الدليل الصوتي (IPA)، ويمكنك تثبيت حزمة صوت English من إعدادات النظام لتفعيل النطق الكامل بدون إنترنت.',
  };
}

export function subscribeTtsVoices(onChange: () => void): () => void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return () => {};
  }
  const synth = window.speechSynthesis;
  const handler = () => onChange();
  synth.addEventListener?.('voiceschanged', handler);
  return () => {
    synth.removeEventListener?.('voiceschanged', handler);
  };
}

export interface SpeakOptions {
  rate?: number;
  preferredVoiceUri?: string;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (messageAr: string) => void;
}

export function speakEnglish(text: string, opts: SpeakOptions = {}): boolean {
  const availability = getTtsAvailability();
  if (!availability.supported || !text.trim()) {
    opts.onError?.(availability.noticeAr ?? 'النطق الصوتي غير متاح.');
    return false;
  }

  const synth = window.speechSynthesis;
  try {
    synth.cancel();
  } catch {
    // Ignore cancel errors on restricted browsers
  }

  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'en-US';
  utter.rate = Math.max(0.4, Math.min(1.5, opts.rate ?? 1.0));
  utter.pitch = 1.0;

  let chosen: SpeechSynthesisVoice | undefined;
  if (opts.preferredVoiceUri) {
    chosen = availability.englishVoices.find((v) => v.voiceURI === opts.preferredVoiceUri);
  }
  if (!chosen) {
    chosen =
      availability.englishVoices.find((v) => v.lang.toLowerCase() === 'en-us') ??
      availability.englishVoices.find((v) => v.lang.toLowerCase() === 'en-gb') ??
      availability.englishVoices[0];
  }
  if (chosen) {
    utter.voice = chosen;
  }

  utter.onstart = () => opts.onStart?.();
  utter.onend = () => opts.onEnd?.();
  utter.onerror = () => {
    opts.onError?.(
      availability.hasEnglishVoice
        ? 'تعذّر تشغيل النطق الصوتي على هذا الجهاز. حاول مجددًا.'
        : (availability.noticeAr ?? 'لا يوجد صوت إنجليزي متاح.')
    );
  };

  try {
    synth.speak(utter);
    return true;
  } catch {
    opts.onError?.('تعذّر بدء تشغيل النطق الصوتي في المتصفح.');
    return false;
  }
}

export function stopSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
