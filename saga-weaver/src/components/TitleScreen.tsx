import { CAMPAIGN_LEVELS } from '../data/levels';

export interface TitleScreenProps {
  onStartCampaign: (startLevelId?: number) => void;
  onStartSandbox: () => void;
}

export function TitleScreen({
  onStartCampaign,
  onStartSandbox,
}: TitleScreenProps) {
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-[#0e0b16] px-4 py-8 text-slate-100">
      <div className="w-full max-w-2xl rounded-xl border-4 border-[#8b5a2b] bg-[#f5e6c4] p-6 sm:p-8 text-[#1f140a] shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
        <div className="text-center">
          <div className="inline-block rounded border border-[#8b5a2b]/50 bg-[#e8d3a7] px-3 py-0.5 font-mono text-xs font-bold uppercase tracking-widest text-[#8b5a2b]">
            v2.0 Championship Edition
          </div>
          <h1 className="mt-3 font-serif text-4xl sm:text-5xl font-black tracking-tight text-[#1f140a]">
            SAGA WEAVER
          </h1>
          <p className="mt-2 font-serif text-base sm:text-lg italic text-[#5c3d1e]">
            &ldquo;Rewrite the story. Break the physics. Survive the saga.&rdquo;
          </p>
        </div>

        {/* Primary Action Buttons */}
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onStartCampaign(1)}
            className="w-full sm:w-auto rounded-lg border-2 border-[#1f140a] bg-[#f59e0b] px-6 py-3 font-serif text-lg font-bold text-[#1f140a] shadow-md transition-transform hover:scale-105 hover:bg-[#fbbf24] cursor-pointer"
          >
            Start Campaign
          </button>
          <button
            type="button"
            onClick={onStartSandbox}
            className="w-full sm:w-auto rounded-lg border-2 border-[#473b61] bg-[#251f33] px-6 py-3 font-serif text-lg font-bold text-[#f5e6c4] shadow-md transition-transform hover:scale-105 hover:bg-[#352c49] cursor-pointer"
          >
            Judge Sandbox
          </button>
        </div>

        {/* Chapter Quick-Select */}
        <div className="mt-6 border-t border-[#8b5a2b]/30 pt-4">
          <div className="text-center font-mono text-xs font-bold uppercase tracking-wider text-[#8b5a2b]">
            Jump to Chapter
          </div>
          <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2">
            {CAMPAIGN_LEVELS.map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => onStartCampaign(lvl.id)}
                className="rounded border border-[#8b5a2b]/50 bg-[#e8d3a7]/70 px-2.5 py-1.5 text-left text-xs font-semibold text-[#1f140a] hover:bg-[#e8d3a7] cursor-pointer"
              >
                {lvl.name}
              </button>
            ))}
          </div>
        </div>

        {/* Controls & Systemic Rules Summary */}
        <div className="mt-6 rounded-lg border border-[#8b5a2b]/40 bg-[#ead7b0] p-3.5 text-xs text-[#3d2812]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <strong>Move:</strong> WASD / Arrow Keys / Touch D-Pad
            </div>
            <div>
              <strong>Bounce Jump:</strong> Spacebar (when BOUNCY)
            </div>
            <div>
              <strong>Rewrite Story:</strong> Drag-and-Drop or Click-to-Swap Word Tiles
            </div>
            <div>
              <strong>Hotkeys:</strong> <code className="font-mono font-bold">R</code> Reset ·{' '}
              <code className="font-mono font-bold">P</code> Physics Debug ·{' '}
              <code className="font-mono font-bold">M</code> Mute
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
