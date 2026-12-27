import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Map,
  Timer,
  Shirt,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Pause,
  Play,
  RotateCcw,
  Home,
  Hand,
  Star,
  Flame,
  AlertTriangle,
} from 'lucide-react';
import villageRaw from './data/zones/zone_01_village.json';
import { GameEngine } from './engine/GameEngine';
import {
  computeZoneCompletion,
  computeZoneStars,
  createInitialSave,
  loadSaveFromStorage,
  parseAndValidateSaveImport,
  persistSaveToStorage,
  recordDailyXp,
  serializeSaveForExport,
  toggleNotebookWord,
} from './learning/persistence';
import { SentenceCheckResult } from './learning/sentenceBuilder';
import { recordReviewOutcome } from './learning/spacedReview';
import {
  getTtsAvailability,
  speakEnglish,
  stopSpeech,
  subscribeTtsVoices,
  TtsAvailability,
} from './learning/tts';
import { validateZoneDefinition } from './utils/validation';
import {
  SentenceBuilderEncounter,
  ZoneDefinition,
  ZoneInteractiveObject,
  ZoneNpc,
} from './types/curriculum';
import {
  ActiveModal,
  AvatarCustomization,
  EngineHudSnapshot,
  GameScreenState,
  GameSettings,
  NearbyInteractable,
  SaveDataV1,
  ZONE_UNLOCK_THRESHOLD,
} from './types/game';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { DialogueModal } from './components/DialogueModal';
import { SpeedChallengeModal } from './components/SpeedChallengeModal';
import { NotebookModal } from './components/NotebookModal';
import { RoadmapModal } from './components/RoadmapModal';
import { CustomizeModal } from './components/CustomizeModal';
import { SettingsModal } from './components/SettingsModal';
import { WordInspector } from './components/WordInspector';
import { SelectedWordInfo } from './components/InteractiveText';

const validatedVillage = validateZoneDefinition(villageRaw);
if (!validatedVillage.ok || !validatedVillage.data) {
  throw new Error(`Invalid zone_01_village.json: ${validatedVillage.errors.join(' | ')}`);
}
const VILLAGE_ZONE: ZoneDefinition = validatedVillage.data;

const ZONES_BY_ID: Record<string, ZoneDefinition> = {
  [VILLAGE_ZONE.id]: VILLAGE_ZONE,
};

function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [save, setSave] = useState<SaveDataV1>(() => loadSaveFromStorage());
  const [screen, setScreen] = useState<GameScreenState>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      return 'playing';
    }
    return 'title';
  });
  const [modal, setModal] = useState<ActiveModal>('none');
  const [activeNpc, setActiveNpc] = useState<ZoneNpc | null>(null);
  const [activeObject, setActiveObject] = useState<ZoneInteractiveObject | null>(null);
  const [selectedWord, setSelectedWord] = useState<SelectedWordInfo | null>(null);
  const [ttsAvailability, setTtsAvailability] = useState<TtsAvailability>(() => getTtsAvailability());
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [hud, setHud] = useState<EngineHudSnapshot>({
    nearby: null,
    playerX: 0,
    playerZ: 17.5,
    playerYaw: Math.PI,
    isGrounded: true,
    isSprinting: false,
    isSoftwareGl: false,
    fpsEstimate: 60,
    activeZoneId: VILLAGE_ZONE.id,
  });

  const activeZone = ZONES_BY_ID[save.activeZoneId] ?? VILLAGE_ZONE;
  const zoneProgress = save.zones[activeZone.id] ?? {
    zoneId: activeZone.id,
    completedEncounterIds: [],
    inspectedObjectIds: [],
    talkedNpcIds: [],
    bestStars: 0,
    completionRatio: 0,
    unlocked: true,
  };

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2800);
  }, []);

  // Keep refs updated for stable Three.js engine callbacks
  const activeZoneRef = useRef(activeZone);
  activeZoneRef.current = activeZone;

  const openInteractable = useCallback((target: NearbyInteractable) => {
    const z = activeZoneRef.current;
    if (target.kind === 'npc') {
      const npc = z.npcs.find((n) => n.id === target.id);
      if (npc) {
        setActiveNpc(npc);
        setActiveObject(null);
        setModal('dialogue');
        setSave((prev) => {
          const zp = prev.zones[z.id];
          if (!zp || zp.talkedNpcIds.includes(npc.id)) return prev;
          return {
            ...prev,
            zones: {
              ...prev.zones,
              [z.id]: { ...zp, talkedNpcIds: [...zp.talkedNpcIds, npc.id] },
            },
          };
        });
      }
    } else {
      const obj = z.objects.find((o) => o.id === target.id);
      if (obj) {
        setActiveObject(obj);
        setActiveNpc(null);
        setModal('dialogue');
        setSave((prev) => {
          const zp = prev.zones[z.id];
          if (!zp) return prev;
          const nextInspected = zp.inspectedObjectIds.includes(obj.id)
            ? zp.inspectedObjectIds
            : [...zp.inspectedObjectIds, obj.id];
          const updatedZone = { ...zp, inspectedObjectIds: nextInspected };
          const ratio = computeZoneCompletion(z, updatedZone);
          updatedZone.completionRatio = ratio;
          const acc = prev.stats.totalAttempts > 0 ? prev.stats.correctAttempts / prev.stats.totalAttempts : 1;
          updatedZone.bestStars = Math.max(updatedZone.bestStars, computeZoneStars(ratio, acc));
          return {
            ...prev,
            zones: {
              ...prev.zones,
              [z.id]: updatedZone,
            },
          };
        });
      }
    }
  }, []);

  const openInteractableRef = useRef(openInteractable);
  openInteractableRef.current = openInteractable;

  // Persist save state to localStorage on changes
  useEffect(() => {
    persistSaveToStorage(save);
  }, [save]);

  // Mirror screen state on document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  // Subscribe to Web Speech voice list changes
  useEffect(() => {
    return subscribeTtsVoices(() => {
      setTtsAvailability(getTtsAvailability());
    });
  }, []);

  // Track active play time (low-frequency 5s interval)
  useEffect(() => {
    if (screen !== 'playing' || modal === 'pause') return;
    const id = window.setInterval(() => {
      setSave((prev) => ({
        ...prev,
        stats: {
          ...prev.stats,
          totalPlaySeconds: prev.stats.totalPlaySeconds + 5,
        },
      }));
    }, 5000);
    return () => window.clearInterval(id);
  }, [screen, modal]);

  // Mount Three.js WebGL GameEngine ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialSave = loadSaveFromStorage();
    const initialZone = ZONES_BY_ID[initialSave.activeZoneId] ?? VILLAGE_ZONE;

    const engine = new GameEngine(
      container,
      initialZone,
      initialSave.avatar,
      initialSave.playerPosition,
      initialSave.settings.graphicsPreset,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onInteractRequest: (target) => openInteractableRef.current(target),
        onContextLost: (lost) => setContextLost(lost),
        onPositionCheckpoint: (pos) => {
          setSave((prev) => ({ ...prev, playerPosition: pos }));
        },
      }
    );

    engine.setAudioConfig(initialSave.settings.sfxEnabled, initialSave.settings.sfxVolume);
    engine.setCameraSensitivity(initialSave.settings.cameraSensitivity);
    const zProg = initialSave.zones[initialZone.id];
    if (zProg) {
      engine.setCompletionState(zProg.completedEncounterIds, zProg.inspectedObjectIds);
    }
    engine.setMode(
      typeof window !== 'undefined' && window.location.search.includes('autostart=1')
        ? 'playing'
        : 'title'
    );

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync engine mode & modal input blocking
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setMode(screen);
    engine.setModalBlocking(modal !== 'none');
  }, [screen, modal]);

  // Sync completion markers on NPCs/Objects
  useEffect(() => {
    engineRef.current?.setCompletionState(
      zoneProgress.completedEncounterIds,
      zoneProgress.inspectedObjectIds
    );
  }, [zoneProgress.completedEncounterIds, zoneProgress.inspectedObjectIds]);

  // Global keyboard shortcuts (Title start, Pause Esc/P)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (screen === 'title' && modal === 'none' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        setScreen('playing');
      } else if (e.code === 'Escape') {
        if (selectedWord) {
          setSelectedWord(null);
        } else if (modal !== 'none' && modal !== 'pause') {
          setModal('none');
          setActiveNpc(null);
          setActiveObject(null);
        } else if (screen === 'playing') {
          setScreen('paused');
          setModal('pause');
        } else if (screen === 'paused') {
          setScreen('playing');
          setModal('none');
        }
      } else if (e.code === 'KeyP' && modal === 'none' && screen === 'playing') {
        setScreen('paused');
        setModal('pause');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, modal, selectedWord]);

  const handleSpeak = useCallback(
    (text: string, slow: boolean) => {
      setTtsError(null);
      const rate = slow ? save.settings.ttsRateSlow : save.settings.ttsRateNormal;
      speakEnglish(text, {
        rate,
        preferredVoiceUri: save.settings.preferredVoiceUri,
        onError: (msg) => setTtsError(msg),
      });
    },
    [save.settings.ttsRateNormal, save.settings.ttsRateSlow, save.settings.preferredVoiceUri]
  );

  const handleTokenSound = useCallback((add: boolean) => {
    engineRef.current?.audio.playToken(add);
  }, []);

  const handleEncounterResult = useCallback(
    (encounter: SentenceBuilderEncounter, result: SentenceCheckResult, _usedHint: boolean) => {
      if (result.isCorrect) {
        engineRef.current?.audio.playCorrect();
      } else {
        engineRef.current?.audio.playError();
      }

      setSave((prev) => {
        const z = activeZoneRef.current;
        const zp = prev.zones[z.id] ?? {
          zoneId: z.id,
          completedEncounterIds: [],
          inspectedObjectIds: [],
          talkedNpcIds: [],
          bestStars: 0,
          completionRatio: 0,
          unlocked: true,
        };

        const alreadyDone = zp.completedEncounterIds.includes(encounter.id);
        const nextCompleted =
          result.isCorrect && !alreadyDone
            ? [...zp.completedEncounterIds, encounter.id]
            : zp.completedEncounterIds;

        const xpGain = result.isCorrect ? (alreadyDone ? 10 : encounter.xpReward) : 0;
        const starGain = result.isCorrect && !alreadyDone ? encounter.starReward : 0;
        const nextAttempts = prev.stats.totalAttempts + 1;
        const nextCorrect = prev.stats.correctAttempts + (result.isCorrect ? 1 : 0);
        const nextAcc = nextAttempts > 0 ? nextCorrect / nextAttempts : 1;

        const nextZoneProg = {
          ...zp,
          completedEncounterIds: nextCompleted,
        };
        nextZoneProg.completionRatio = computeZoneCompletion(z, nextZoneProg);
        nextZoneProg.bestStars = Math.max(
          nextZoneProg.bestStars,
          computeZoneStars(nextZoneProg.completionRatio, nextAcc)
        );

        // Silent hidden spaced review update for structure + linked target words
        let nextReview = recordReviewOutcome(prev.spacedReview, {
          itemId: encounter.id,
          kind: 'structure',
          zoneId: z.id,
          labelEn: encounter.promptEn,
          labelAr: encounter.titleAr,
          isCorrect: result.isCorrect,
        });
        for (const wid of encounter.targetWordIds) {
          const lex = z.lexicon[wid];
          if (!lex) continue;
          nextReview = recordReviewOutcome(nextReview, {
            itemId: wid,
            kind: 'word',
            zoneId: z.id,
            labelEn: lex.display,
            labelAr: lex.translationAr,
            ipa: lex.ipa,
            isCorrect: result.isCorrect,
          });
        }

        if (result.isCorrect && !alreadyDone && nextZoneProg.completionRatio >= ZONE_UNLOCK_THRESHOLD && zp.completionRatio < ZONE_UNLOCK_THRESHOLD) {
          showToast('أحسنت! وصلت إلى 80% إتقان وأصبحت مستعدًا للمنطقة التالية.');
        }

        return {
          ...prev,
          stats: {
            ...prev.stats,
            xp: prev.stats.xp + xpGain,
            stars: prev.stats.stars + starGain,
            totalAttempts: nextAttempts,
            correctAttempts: nextCorrect,
            weeklyActivity: recordDailyXp(
              prev.stats.weeklyActivity,
              xpGain,
              result.isCorrect && !alreadyDone ? 1 : 0
            ),
          },
          zones: {
            ...prev.zones,
            [z.id]: nextZoneProg,
          },
          spacedReview: nextReview,
        };
      });
    },
    [showToast]
  );

  const handleSpeedChallengeAttempt = useCallback(
    (encounter: SentenceBuilderEncounter, result: SentenceCheckResult) => {
      handleEncounterResult(encounter, result, false);
    },
    [handleEncounterResult]
  );

  const handleSpeedChallengeFinish = useCallback((score: number, cleared: number) => {
    setSave((prev) => ({
      ...prev,
      stats: {
        ...prev.stats,
        xp: prev.stats.xp + cleared * 10,
        speedChallengeRuns: prev.stats.speedChallengeRuns + 1,
        speedChallengeBestScore: Math.max(prev.stats.speedChallengeBestScore, score),
        weeklyActivity: recordDailyXp(prev.stats.weeklyActivity, cleared * 10, 0),
      },
    }));
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSave((prev) => ({ ...prev, settings: next }));
    const engine = engineRef.current;
    if (engine) {
      engine.setGraphicsPreset(next.graphicsPreset);
      engine.setAudioConfig(next.sfxEnabled, next.sfxVolume);
      engine.setCameraSensitivity(next.cameraSensitivity);
    }
  }, []);

  const handleUpdateAvatar = useCallback((next: AvatarCustomization) => {
    setSave((prev) => ({ ...prev, avatar: next }));
    engineRef.current?.setAvatar(next);
  }, []);

  const handleExportJson = useCallback(() => {
    const json = serializeSaveForExport(save);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `echoes-of-babel-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('تم تصدير ملف الحفظ بصيغة JSON.');
  }, [save, showToast]);

  const handleImportJson = useCallback(
    (text: string): { ok: boolean; errors: string[] } => {
      const res = parseAndValidateSaveImport(text);
      if (!res.ok || !res.save) return { ok: false, errors: res.errors };
      setSave(res.save);
      const engine = engineRef.current;
      if (engine) {
        engine.setAvatar(res.save.avatar);
        engine.setGraphicsPreset(res.save.settings.graphicsPreset);
        engine.setAudioConfig(res.save.settings.sfxEnabled, res.save.settings.sfxVolume);
        engine.setCameraSensitivity(res.save.settings.cameraSensitivity);
      }
      showToast('تم استعادة التقدّم بنجاح.');
      return { ok: true, errors: [] };
    },
    [showToast]
  );

  const handleResetProgress = useCallback(() => {
    const fresh = createInitialSave(VILLAGE_ZONE.id);
    setSave(fresh);
    const engine = engineRef.current;
    if (engine) {
      engine.setAvatar(fresh.avatar);
      engine.setGraphicsPreset(fresh.settings.graphicsPreset);
      engine.setAudioConfig(fresh.settings.sfxEnabled, fresh.settings.sfxVolume);
      engine.resetPlayerToSpawn();
    }
  }, []);

  const showTouchControls = useMemo(() => {
    if (screen !== 'playing' || modal !== 'none') return false;
    if (save.settings.touchMode === 'on') return true;
    if (save.settings.touchMode === 'off') return false;
    return isTouchDevice();
  }, [screen, modal, save.settings.touchMode]);

  const completionPct = Math.round((zoneProgress.completionRatio ?? 0) * 100);
  const hasProgress =
    save.stats.xp > 0 ||
    zoneProgress.completedEncounterIds.length > 0 ||
    zoneProgress.inspectedObjectIds.length > 0;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#1c201e]">
      {/* Isolated WebGL Canvas Mount */}
      <div
        ref={mountRef}
        data-testid="game-canvas-mount"
        className="absolute inset-0 h-full w-full touch-none"
      />

      {/* WebGL Context Lost Banner */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-amber-500/50 bg-[#1f2421] p-6 text-[#f5efe4]">
            <AlertTriangle className="mx-auto h-10 w-10 text-amber-400" />
            <h2 className="mt-3 text-lg font-bold">توقّف عرض الرسومات مؤقّتًا</h2>
            <p className="mt-2 text-xs text-[#d6cbb9]">
              فُقد سياق WebGL. يمكنك إعادة تحميل الصفحة أو التبديل إلى الوضع المنخفض من الإعدادات.
            </p>
          </div>
        </div>
      )}

      {/* Title Screen over live 3D Village flyover */}
      {screen === 'title' && modal === 'none' && (
        <TitleScreen
          hasProgress={hasProgress}
          xp={save.stats.xp}
          completionPercent={completionPct}
          onStart={() => setScreen('playing')}
          onOpenRoadmap={() => setModal('roadmap')}
          onOpenSettings={() => setModal('settings')}
        />
      )}

      {/* Active Gameplay Minimal Corner HUD */}
      {screen === 'playing' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
          <div className="flex items-start justify-between gap-2">
            {/* Top-Right (RTL Start): Zone mastery & key numbers */}
            <div className="hud-surface pointer-events-auto rounded-xl px-3.5 py-2.5 text-[#f6f0e4]">
              <div className="flex items-center gap-2 text-xs text-[#e2be86]">
                <span className="font-bold">{activeZone.titleAr}</span>
                <span aria-hidden="true">·</span>
                <span>{activeZone.cefr}</span>
              </div>
              <div className="mt-1 flex items-center gap-3 tabular-nums text-xs">
                <span className="font-bold text-[#f8f3ea]">{save.stats.xp} XP</span>
                <span className="inline-flex items-center gap-1 text-[#f2cb7d]">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {save.stats.stars}
                </span>
                <span className="inline-flex items-center gap-1 text-[#e8a378]">
                  <Flame className="h-3.5 w-3.5" />
                  {save.stats.streakDays}ي
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-1.5 w-28 overflow-hidden rounded-full bg-white/15">
                  <div
                    className={`h-full transition-all ${
                      completionPct >= 80 ? 'bg-emerald-400' : 'bg-[#d9a05b]'
                    }`}
                    style={{ width: `${Math.min(100, completionPct)}%` }}
                  />
                </div>
                <span className="tabular-nums text-[11px] text-[#e8dfd0]">
                  {completionPct}%
                </span>
              </div>
            </div>

            {/* Top-Left (RTL End): Compact Utility Action Icons */}
            <div className="hud-surface pointer-events-auto flex items-center gap-1 rounded-xl p-1.5">
              <button
                type="button"
                onClick={() => setModal('notebook')}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#f3ecdf] transition-colors hover:bg-white/12"
                aria-label="دفتر المفردات"
                title="دفتر المفردات"
              >
                <BookOpen className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setModal('challenge')}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#f3ecdf] transition-colors hover:bg-white/12"
                aria-label="تحدّي السرعة (60 ثانية)"
                title="تحدّي 60 ثانية"
              >
                <Timer className="h-4 w-4 text-[#e8b66c]" />
              </button>
              <button
                type="button"
                onClick={() => setModal('roadmap')}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#f3ecdf] transition-colors hover:bg-white/12"
                aria-label="خريطة المناطق"
                title="خريطة المناطق"
              >
                <Map className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setModal('customize')}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#f3ecdf] transition-colors hover:bg-white/12"
                aria-label="تخصيص الشخصية"
                title="تخصيص الشخصية"
              >
                <Shirt className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setModal('settings')}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#f3ecdf] transition-colors hover:bg-white/12"
                aria-label="الإعدادات والحفظ"
                title="الإعدادات"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  handleUpdateSettings({ ...save.settings, sfxEnabled: !save.settings.sfxEnabled })
                }
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#f3ecdf] transition-colors hover:bg-white/12"
                aria-label={save.settings.sfxEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
                title={save.settings.sfxEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
              >
                {save.settings.sfxEnabled ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4 text-red-300" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setScreen('paused');
                  setModal('pause');
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#f3ecdf] transition-colors hover:bg-white/12"
                aria-label="إيقاف مؤقّت"
                title="إيقاف مؤقّت (Esc)"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Bottom-Center Contextual Interact Prompt */}
          {hud.nearby && modal === 'none' && (
            <div className="pointer-events-auto mb-2 flex justify-center">
              <button
                type="button"
                onClick={() => engineRef.current?.triggerInteract()}
                className="hud-surface inline-flex min-h-[46px] items-center gap-3 rounded-xl border-[#e5b24d]/70 px-5 py-2.5 text-sm font-bold text-[#faf4e8] transition-transform hover:bg-[#232925] active:scale-95"
              >
                <Hand className="h-4 w-4 text-[#e5b24d]" />
                <span>
                  [E] {hud.nearby.kind === 'npc' ? 'تحدّث مع' : 'افحص'} {hud.nearby.nameAr}
                </span>
                <span className="text-xs font-normal text-[#d8cbb6]">
                  {hud.nearby.completed ? 'مكتمل' : 'متاح'}
                </span>
              </button>
            </div>
          )}

          {/* Subtle Desktop Control Hint when no interactable nearby */}
          {!hud.nearby && !showTouchControls && modal === 'none' && (
            <p className="text-center text-[11px] text-[#f5efe4]/80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
              WASD حركة · Shift جري · Space قفز · سحب الشاشة للكاميرا · E تفاعل
            </p>
          )}
        </div>
      )}

      {/* Mobile Touch Controls */}
      <TouchControls
        visible={showTouchControls}
        hasNearby={Boolean(hud.nearby)}
        onMoveChange={(x, z, sprint) => engineRef.current?.setTouchMove(x, z, sprint)}
        onJump={() => engineRef.current?.triggerJump()}
        onInteract={() => engineRef.current?.triggerInteract()}
      />

      {/* Toast Feedback */}
      {toastMsg && (
        <div
          role="status"
          className="fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-amber-400/50 bg-[#1e2622] px-4 py-2 text-xs font-bold text-[#f8f2e6] shadow-xl"
        >
          {toastMsg}
        </div>
      )}

      {/* Modals */}
      {modal === 'dialogue' && (activeNpc || activeObject) && (
        <DialogueModal
          zone={activeZone}
          npc={activeNpc}
          objectItem={activeObject}
          completedEncounterIds={zoneProgress.completedEncounterIds}
          spacedReview={save.spacedReview}
          onTokenSound={handleTokenSound}
          onSpeak={handleSpeak}
          onSelectWord={(w) => {
            setTtsError(null);
            setSelectedWord(w);
          }}
          onEncounterResult={handleEncounterResult}
          onClose={() => {
            stopSpeech();
            setModal('none');
            setActiveNpc(null);
            setActiveObject(null);
          }}
        />
      )}

      {modal === 'challenge' && (
        <SpeedChallengeModal
          zone={activeZone}
          spacedReview={save.spacedReview}
          bestScore={save.stats.speedChallengeBestScore}
          onTokenSound={handleTokenSound}
          onSpeak={handleSpeak}
          onSelectWord={(w) => {
            setTtsError(null);
            setSelectedWord(w);
          }}
          onAttempt={handleSpeedChallengeAttempt}
          onFinishRun={handleSpeedChallengeFinish}
          onClose={() => {
            stopSpeech();
            setModal('none');
          }}
        />
      )}

      {modal === 'notebook' && (
        <NotebookModal
          entries={save.notebook}
          onSpeak={handleSpeak}
          onDelete={(wordId) =>
            setSave((prev) => {
              const next = { ...prev.notebook };
              delete next[wordId];
              return { ...prev, notebook: next };
            })
          }
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'roadmap' && (
        <RoadmapModal
          activeZoneId={activeZone.id}
          zonesProgress={save.zones}
          onSelectZone={(zid) => {
            if (ZONES_BY_ID[zid]) {
              setModal('none');
              setScreen('playing');
            }
          }}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'customize' && (
        <CustomizeModal
          avatar={save.avatar}
          onChange={handleUpdateAvatar}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'settings' && (
        <SettingsModal
          settings={save.settings}
          stats={save.stats}
          ttsAvailability={ttsAvailability}
          onUpdateSettings={handleUpdateSettings}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          onResetProgress={handleResetProgress}
          onTestSpeak={handleSpeak}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'pause' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="إيقاف مؤقّت"
            className="hud-surface-warm w-full max-w-sm rounded-2xl p-6 text-center"
          >
            <h3 className="text-xl font-bold text-[#1d2528]">إيقاف مؤقّت</h3>
            <p className="mt-1 tabular-nums text-xs text-[#695238]">
              {activeZone.titleAr} · {completionPct}% إتقان · {save.stats.xp} XP
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setModal('none');
                  setScreen('playing');
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#244a5c] px-4 py-2 text-sm font-bold text-[#f7f2e8] hover:bg-[#1a3947]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>استئناف اللعب</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.resetPlayerToSpawn();
                  setModal('none');
                  setScreen('playing');
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#8e6f48]/40 bg-white px-4 py-2 text-sm font-semibold text-[#2d2318]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>العودة لنقطة البداية</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  persistSaveToStorage(save);
                  setModal('none');
                  setScreen('title');
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#8e6f48]/40 bg-[#ede2ce] px-4 py-2 text-sm font-semibold text-[#2d2318]"
              >
                <Home className="h-4 w-4" />
                <span>الشاشة الرئيسية</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Word Inspector Popover (opens over any modal or dialogue) */}
      <WordInspector
        word={selectedWord}
        saved={Boolean(selectedWord && save.notebook[selectedWord.key])}
        ttsAvailability={ttsAvailability}
        ttsError={ttsError}
        onSpeak={handleSpeak}
        onToggleSave={(word) => {
          setSave((prev) =>
            toggleNotebookWord(prev, {
              wordId: word.key,
              text: word.display,
              ipa: word.ipa,
              translationAr: word.translationAr,
              contextEn: word.contextEn,
              contextAr: word.contextAr,
              zoneId: activeZone.id,
            })
          );
        }}
        onClose={() => {
          stopSpeech();
          setSelectedWord(null);
          setTtsError(null);
        }}
      />
    </div>
  );
}
