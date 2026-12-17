import type { InkState } from '../types/game';

export interface HudBarProps {
  levelName: string;
  swapsUsed: number;
  parSwaps: number;
  hearts: number;
  maxHearts: number;
  ink: InkState;
  score: number;
  chainReactionCount: number;
  comboBanner?: string | null;
  debugEnabled: boolean;
  muted: boolean;
  isSandbox?: boolean;
  onReset: () => void;
  onToggleDebug: () => void;
  onToggleMute: () => void;
  onExitToTitle: () => void;
  onTriggerSteam?: () => void;
}

export function HudBar({
  levelName,
  swapsUsed,
  parSwaps,
  hearts,
  maxHearts,
  ink,
  score,
  chainReactionCount,
  comboBanner,
  debugEnabled,
  muted,
  isSandbox = false,
  onReset,
  onToggleDebug,
  onToggleMute,
  onExitToTitle,
  onTriggerSteam,
}: HudBarProps) {
  const regenPct = ink.infinite
    ? 100
    : ink.current >= ink.max
      ? 100
      : Math.min(100, Math.round((ink.regenProgress / ink.regenSeconds) * 100));

  return (
    <div className="w-full max-w-[800px] rounded-lg border border-[#473b61] bg-[#161124]/95 px-3 py-2 text-slate-100 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Chapter & Hearts */}
        <div className="flex items-center gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#f59e0b]">
              {levelName}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span>
                Swaps: <strong className="text-white">{swapsUsed}</strong>
                {!isSandbox && <> / Par {parSwaps}</>}
              </span>
              <span className="text-slate-600">|</span>
              <span className="flex items-center gap-0.5" aria-label={`Hearts: ${hearts} of ${maxHearts}`}>
                {Array.from({ length: maxHearts }).map((_, idx) => (
                  <span
                    key={idx}
                    className={idx < hearts ? 'text-red-500' : 'text-slate-600'}
                  >
                    ♥
                  </span>
                ))}
              </span>
            </div>
          </div>
        </div>

        {/* Ink Resource */}
        <div className="flex items-center gap-2 rounded border border-[#473b61] bg-[#0e0b16] px-2.5 py-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
            Ink
          </span>
          {ink.infinite ? (
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-xs font-bold text-amber-300">
              ∞ INFINITE
            </span>
          ) : (
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-1">
                {Array.from({ length: ink.max }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-3 w-3 rounded-full border ${
                      i < ink.current
                        ? 'border-amber-300 bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.7)]'
                        : 'border-slate-600 bg-slate-800'
                    }`}
                  />
                ))}
              </div>
              {ink.current < ink.max && (
                <div className="h-1.5 w-12 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-amber-400 transition-all duration-75"
                    style={{ width: `${regenPct}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Score & Combo Badges */}
        <div className="flex items-center gap-2">
          <div className="rounded border border-[#473b61] bg-[#0e0b16] px-2.5 py-1 text-xs">
            <span className="text-slate-400">Score </span>
            <strong className="font-mono text-amber-400">{score}</strong>
          </div>
          {chainReactionCount > 0 && (
            <div className="rounded border border-amber-500/50 bg-amber-500/15 px-2 py-1 font-mono text-xs font-bold text-amber-300">
              ✦ {chainReactionCount}x Alchemy
            </div>
          )}
          {comboBanner && (
            <div className="animate-pulse rounded border border-yellow-400 bg-yellow-500/20 px-2 py-1 font-mono text-xs font-bold text-yellow-300">
              {comboBanner}
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {isSandbox && onTriggerSteam && (
            <button
              type="button"
              onClick={onTriggerSteam}
              className="rounded border border-cyan-500/60 bg-cyan-500/20 px-2 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
            >
              Trigger Steam Reaction
            </button>
          )}
          <button
            type="button"
            onClick={onReset}
            title="Reset Room (R)"
            className="rounded border border-[#473b61] bg-[#251f33] px-2 py-1 text-xs font-semibold text-slate-200 hover:bg-[#352c49]"
          >
            Reset (R)
          </button>
          <button
            type="button"
            onClick={onToggleDebug}
            title="Toggle Physics Debug Overlay (P)"
            className={`rounded border px-2 py-1 text-xs font-semibold ${
              debugEnabled
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                : 'border-[#473b61] bg-[#251f33] text-slate-200 hover:bg-[#352c49]'
            }`}
          >
            Debug (P)
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            title="Toggle Mute (M)"
            className="rounded border border-[#473b61] bg-[#251f33] px-2 py-1 text-xs font-semibold text-slate-200 hover:bg-[#352c49]"
          >
            {muted ? 'Muted (M)' : 'SFX (M)'}
          </button>
          <button
            type="button"
            onClick={onExitToTitle}
            title="Title / Pause (Esc)"
            className="rounded border border-[#473b61] bg-[#251f33] px-2 py-1 text-xs font-semibold text-slate-200 hover:bg-[#352c49]"
          >
            Menu
          </button>
        </div>
      </div>
    </div>
  );
}
