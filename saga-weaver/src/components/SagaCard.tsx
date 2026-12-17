import { useEffect, useState } from 'react';
import type { ScoreBreakdown, SwapLogEntry } from '../types/game';
import { generateBallad } from '../utils/bardGenerator';

export interface SagaCardProps {
  scoreBreakdown: ScoreBreakdown;
  clearTimeSeconds: number;
  swapLog: SwapLogEntry[];
  chainReactionsTriggered: number;
  onPlayAgain: () => void;
  onReturnToTitle: () => void;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): number {
  const words = text.split(' ');
  let line = '';
  let currentY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function exportSagaPng(params: {
  scoreBreakdown: ScoreBreakdown;
  clearTimeSeconds: number;
  totalSwaps: number;
  chainReactionsTriggered: number;
  balladLines: string[];
}): void {
  const width = 1200;
  const height = 760;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Dark outer frame
  ctx.fillStyle = '#0e0b16';
  ctx.fillRect(0, 0, width, height);

  // Parchment body
  ctx.fillStyle = '#f5e6c4';
  ctx.fillRect(36, 36, width - 72, height - 72);

  // Ornate border
  ctx.strokeStyle = '#8b5a2b';
  ctx.lineWidth = 10;
  ctx.strokeRect(36, 36, width - 72, height - 72);
  ctx.strokeStyle = '#c49a5c';
  ctx.lineWidth = 2;
  ctx.strokeRect(52, 52, width - 104, height - 104);

  // Header
  ctx.fillStyle = '#8b5a2b';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CHRONICLE OF THE ARCHIVE', width / 2, 102);

  ctx.fillStyle = '#1f140a';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('SAGA WEAVER', width / 2, 162);

  // Rank Seal
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(width / 2, 245, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f140a';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#1f140a';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText(params.scoreBreakdown.rank, width / 2, 260);

  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText(params.scoreBreakdown.rankTitle, width / 2, 325);

  // Stats Row
  const stats = [
    { label: 'TOTAL SCORE', value: `${params.scoreBreakdown.totalScore}` },
    { label: 'CLEAR TIME', value: `${Math.round(params.clearTimeSeconds)}s` },
    { label: 'WORD SWAPS', value: `${params.totalSwaps}` },
    { label: 'ALCHEMY', value: `${params.chainReactionsTriggered}` },
  ];
  const colW = (width - 160) / stats.length;
  stats.forEach((st, idx) => {
    const cx = 80 + colW * idx + colW / 2;
    ctx.fillStyle = '#ead7b0';
    ctx.fillRect(cx - 110, 355, 220, 82);
    ctx.strokeStyle = '#8b5a2b';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 110, 355, 220, 82);

    ctx.fillStyle = '#8b5a2b';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(st.label, cx, 384);
    ctx.fillStyle = '#1f140a';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(st.value, cx, 422);
  });

  // Ballad Box
  ctx.fillStyle = '#ead7b0';
  ctx.fillRect(90, 468, width - 180, 200);
  ctx.strokeStyle = '#8b5a2b';
  ctx.lineWidth = 2;
  ctx.strokeRect(90, 468, width - 180, 200);

  ctx.fillStyle = '#1f140a';
  ctx.font = 'italic 22px Georgia, serif';
  let y = 510;
  for (const line of params.balladLines) {
    y = wrapCanvasText(ctx, line, width / 2, y, width - 240, 32);
    y += 4;
  }

  ctx.fillStyle = '#8b5a2b';
  ctx.font = '14px monospace';
  ctx.fillText('SAGA WEAVER v2.0 — Rewrite the story. Break the physics.', width / 2, 702);

  const link = document.createElement('a');
  link.download = 'saga-weaver-chronicle.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function SagaCard({
  scoreBreakdown,
  clearTimeSeconds,
  swapLog,
  chainReactionsTriggered,
  onPlayAgain,
  onReturnToTitle,
}: SagaCardProps) {
  const [balladLines, setBalladLines] = useState<string[] | null>(null);
  const [balladSource, setBalladSource] = useState<'gemini' | 'procedural'>('procedural');

  useEffect(() => {
    let active = true;
    void generateBallad(swapLog, scoreBreakdown, clearTimeSeconds).then((res) => {
      if (!active) return;
      setBalladLines(res.lines);
      setBalladSource(res.source);
    });
    return () => {
      active = false;
    };
  }, [swapLog, scoreBreakdown, clearTimeSeconds]);

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-[#0e0b16] px-4 py-8">
      <div className="w-full max-w-2xl rounded-xl border-4 border-[#8b5a2b] bg-[#f5e6c4] p-6 sm:p-8 text-[#1f140a] shadow-2xl">
        <div className="text-center">
          <div className="font-mono text-xs font-bold uppercase tracking-widest text-[#8b5a2b]">
            Victory Chronicle
          </div>
          <h2 className="mt-1 font-serif text-3xl sm:text-4xl font-black">
            SAGA COMPLETE
          </h2>

          <div className="mt-4 inline-flex flex-col items-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-[#1f140a] bg-[#f59e0b] font-serif text-3xl font-black shadow-md">
              {scoreBreakdown.rank}
            </div>
            <div className="mt-1 font-serif text-lg font-bold">
              {scoreBreakdown.rankTitle}
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
          <div className="rounded border border-[#8b5a2b]/50 bg-[#ead7b0] p-2.5">
            <div className="font-mono text-[10px] font-bold uppercase text-[#8b5a2b]">
              Total Score
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold">
              {scoreBreakdown.totalScore}
            </div>
          </div>
          <div className="rounded border border-[#8b5a2b]/50 bg-[#ead7b0] p-2.5">
            <div className="font-mono text-[10px] font-bold uppercase text-[#8b5a2b]">
              Clear Time
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold">
              {Math.round(clearTimeSeconds)}s
            </div>
          </div>
          <div className="rounded border border-[#8b5a2b]/50 bg-[#ead7b0] p-2.5">
            <div className="font-mono text-[10px] font-bold uppercase text-[#8b5a2b]">
              Word Swaps
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold">
              {swapLog.length}
            </div>
          </div>
          <div className="rounded border border-[#8b5a2b]/50 bg-[#ead7b0] p-2.5">
            <div className="font-mono text-[10px] font-bold uppercase text-[#8b5a2b]">
              Alchemy
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold">
              {chainReactionsTriggered}
            </div>
          </div>
        </div>

        {/* Personalized Medieval Ballad */}
        <div className="mt-5 rounded-lg border-2 border-[#8b5a2b]/60 bg-[#ead7b0] p-4 text-center">
          <div className="mb-2 flex items-center justify-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#8b5a2b]">
            <span>Royal Bard&rsquo;s Ballad</span>
            <span className="rounded bg-[#8b5a2b]/15 px-1.5 py-0.5">
              {balladSource === 'gemini' ? 'AI Bard' : 'Chronicle Engine'}
            </span>
          </div>
          {balladLines ? (
            <div className="space-y-1 font-serif text-sm sm:text-base italic leading-relaxed">
              {balladLines.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
          ) : (
            <p className="font-serif text-sm italic text-[#5c3d1e]">
              Composing your chronicle...
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={!balladLines}
            onClick={() => {
              if (!balladLines) return;
              exportSagaPng({
                scoreBreakdown,
                clearTimeSeconds,
                totalSwaps: swapLog.length,
                chainReactionsTriggered,
                balladLines,
              });
            }}
            className="rounded-lg border-2 border-[#1f140a] bg-[#f59e0b] px-5 py-2.5 font-serif text-sm font-bold text-[#1f140a] shadow hover:bg-[#fbbf24] disabled:opacity-50 cursor-pointer"
          >
            Download Saga Scroll (PNG)
          </button>
          <button
            type="button"
            onClick={onPlayAgain}
            className="rounded-lg border-2 border-[#473b61] bg-[#251f33] px-5 py-2.5 font-serif text-sm font-bold text-[#f5e6c4] hover:bg-[#352c49] cursor-pointer"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onReturnToTitle}
            className="rounded-lg border border-[#8b5a2b] bg-[#e8d3a7] px-4 py-2.5 font-serif text-sm font-bold text-[#1f140a] hover:bg-[#dec48e] cursor-pointer"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}
