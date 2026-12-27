import React, { useRef, useState } from 'react';
import { ArrowUp, Hand, Zap } from 'lucide-react';

interface TouchControlsProps {
  visible: boolean;
  hasNearby: boolean;
  onMoveChange: (x: number, z: number, sprint: boolean) => void;
  onJump: () => void;
  onInteract: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  hasNearby,
  onMoveChange,
  onJump,
  onInteract,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprint, setSprint] = useState(false);

  if (!visible) return null;

  const updateStick = (clientX: number, clientY: number, currentSprint = sprint) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMoveChange(dx / maxR, dy / maxR, currentSprint);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onMoveChange(0, 0, sprint);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between p-4 pb-5" dir="ltr">
      {/* Virtual Thumbstick (left) */}
      <div
        ref={padRef}
        onPointerDown={(e) => {
          e.stopPropagation();
          pointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          resetStick();
        }}
        onPointerCancel={resetStick}
        className="pointer-events-auto relative flex h-28 w-28 touch-none items-center justify-center rounded-full border border-amber-300/45 bg-[#181d1a]/60 shadow-lg"
        aria-label="عصا التحكّم بالحركة"
      >
        <div
          className="h-12 w-12 rounded-full border border-amber-200/70 bg-amber-600/80 shadow"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Action Buttons (right) */}
      <div className="pointer-events-auto flex items-end gap-2.5">
        <button
          type="button"
          onClick={onInteract}
          disabled={!hasNearby}
          className={`flex h-14 w-14 flex-col items-center justify-center rounded-full border text-[10px] font-bold shadow-lg transition-colors ${
            hasNearby
              ? 'border-amber-200 bg-amber-600 text-white'
              : 'border-white/20 bg-[#181d1a]/55 text-white/40'
          }`}
          aria-label="تفاعل"
        >
          <Hand className="h-5 w-5" />
          <span>تفاعل</span>
        </button>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !sprint;
              setSprint(next);
              onMoveChange(knob.x / 40, knob.y / 40, next);
            }}
            className={`flex h-11 w-11 items-center justify-center rounded-full border text-[10px] font-bold shadow-lg ${
              sprint
                ? 'border-amber-200 bg-amber-700 text-white'
                : 'border-white/25 bg-[#181d1a]/65 text-amber-100'
            }`}
            aria-label="تبديل الجري"
          >
            <Zap className="h-4 w-4" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJump();
            }}
            className="flex h-14 w-14 flex-col items-center justify-center rounded-full border border-amber-200/55 bg-[#244a5c]/85 text-[10px] font-bold text-white shadow-lg active:scale-95"
            aria-label="قفز"
          >
            <ArrowUp className="h-5 w-5" />
            <span>قفز</span>
          </button>
        </div>
      </div>
    </div>
  );
};
