import { useState } from 'react';
import type { InputState } from '../types/game';

export interface MobileControlsProps {
  onInputChange: (key: keyof InputState, pressed: boolean) => void;
  showJump?: boolean;
}

export function MobileControls({
  onInputChange,
  showJump = true,
}: MobileControlsProps) {
  const [active, setActive] = useState<InputState>({
    up: false,
    down: false,
    left: false,
    right: false,
    jump: false,
  });

  const setKey = (key: keyof InputState, pressed: boolean) => {
    setActive((prev) => {
      if (prev[key] === pressed) return prev;
      return { ...prev, [key]: pressed };
    });
    onInputChange(key, pressed);
  };

  const renderBtn = (key: keyof InputState, label: string, extraClass = '') => {
    const isPressed = active[key];
    return (
      <button
        type="button"
        aria-label={label}
        onPointerDown={(e) => {
          e.preventDefault();
          setKey(key, true);
        }}
        onPointerUp={(e) => {
          e.preventDefault();
          setKey(key, false);
        }}
        onPointerLeave={() => setKey(key, false)}
        onPointerCancel={() => setKey(key, false)}
        className={`flex h-12 w-12 items-center justify-center rounded-lg border-2 font-mono text-base font-bold touch-none select-none transition-colors ${
          isPressed
            ? 'border-amber-400 bg-amber-500/30 text-amber-200'
            : 'border-[#473b61] bg-[#251f33]/90 text-slate-200 active:bg-amber-500/30'
        } ${extraClass}`}
      >
        {label}
      </button>
    );
  };

  return (
    <div className="flex w-full max-w-[800px] items-center justify-between px-2 py-1 md:hidden">
      {/* Cross D-Pad */}
      <div className="grid grid-cols-3 grid-rows-3 gap-1">
        <div />
        {renderBtn('up', '▲')}
        <div />
        {renderBtn('left', '◀')}
        <div className="h-12 w-12 rounded-lg border border-[#473b61]/40 bg-[#161124]/60" />
        {renderBtn('right', '▶')}
        <div />
        {renderBtn('down', '▼')}
        <div />
      </div>

      {/* Bounce / Action Button */}
      {showJump && (
        <div className="flex flex-col items-center gap-1">
          {renderBtn('jump', 'HOP', 'h-16 w-20 rounded-full text-sm')}
          <span className="text-[10px] uppercase tracking-wider text-slate-400">
            Bouncy Jump
          </span>
        </div>
      )}
    </div>
  );
}
