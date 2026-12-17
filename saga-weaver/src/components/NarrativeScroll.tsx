import { useMemo, useState } from 'react';
import { TAG_RULES } from '../data/tagRules';
import type { WordTag } from '../types/game';

export type TileLocation =
  | { kind: 'slot'; slotKey: string; entityId: string; tag: WordTag }
  | { kind: 'margin'; index: number; tag: WordTag }
  | { kind: 'inkwell'; tag: WordTag };

export interface NarrativeScrollProps {
  sentenceTemplate: string;
  slotValues: Record<string, WordTag>;
  slotEntityMap: Record<string, string>;
  marginWords: WordTag[];
  hint: string;
  inkAvailable: boolean;
  isSandbox?: boolean;
  sandboxTags?: WordTag[];
  bossScrambleRemaining?: number | null;
  onSwapTiles: (from: TileLocation, to: TileLocation) => void;
}

type SentencePart =
  | { type: 'text'; value: string }
  | { type: 'slot'; slotKey: string };

function parseTemplate(template: string): SentencePart[] {
  const parts: SentencePart[] = [];
  const regex = /\{([a-zA-Z0-9_]+)\}/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = regex.exec(template);

  while (match !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', value: template.slice(lastIndex, match.index) });
    }
    parts.push({ type: 'slot', slotKey: match[1] });
    lastIndex = regex.lastIndex;
    match = regex.exec(template);
  }

  if (lastIndex < template.length) {
    parts.push({ type: 'text', value: template.slice(lastIndex) });
  }
  return parts;
}

function isSameLocation(a: TileLocation | null, b: TileLocation): boolean {
  if (!a || a.kind !== b.kind) return false;
  if (a.kind === 'slot' && b.kind === 'slot') return a.slotKey === b.slotKey;
  if (a.kind === 'margin' && b.kind === 'margin') return a.index === b.index;
  if (a.kind === 'inkwell' && b.kind === 'inkwell') return a.tag === b.tag;
  return false;
}

export function NarrativeScroll({
  sentenceTemplate,
  slotValues,
  slotEntityMap,
  marginWords,
  hint,
  inkAvailable,
  isSandbox = false,
  sandboxTags = [],
  bossScrambleRemaining = null,
  onSwapTiles,
}: NarrativeScrollProps) {
  const [selected, setSelected] = useState<TileLocation | null>(null);
  const [dragSource, setDragSource] = useState<TileLocation | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const [inkwellOpen, setInkwellOpen] = useState(true);
  const [hoveredTag, setHoveredTag] = useState<WordTag | null>(null);

  const parts = useMemo(() => parseTemplate(sentenceTemplate), [sentenceTemplate]);

  const handleTileClick = (loc: TileLocation) => {
    if (!inkAvailable && !selected) return;

    if (!selected) {
      setSelected(loc);
      return;
    }

    if (isSameLocation(selected, loc)) {
      setSelected(null);
      return;
    }

    if (selected.kind === 'inkwell' && loc.kind === 'inkwell') {
      setSelected(loc);
      return;
    }

    if (inkAvailable) {
      onSwapTiles(selected, loc);
    }
    setSelected(null);
  };

  const handleDropOn = (target: TileLocation, e: React.DragEvent) => {
    e.preventDefault();
    setDragOverKey(null);
    if (!inkAvailable) return;

    let source = dragSource;
    if (!source) {
      const raw = e.dataTransfer.getData('application/json');
      if (raw) {
        try {
          source = JSON.parse(raw) as TileLocation;
        } catch {
          source = null;
        }
      }
    }

    if (source && !isSameLocation(source, target)) {
      if (!(source.kind === 'inkwell' && target.kind === 'inkwell')) {
        onSwapTiles(source, target);
      }
    }
    setDragSource(null);
    setSelected(null);
  };

  const renderTile = (loc: TileLocation, key: string, compact = false) => {
    const rule = TAG_RULES[loc.tag];
    const isSelected = isSameLocation(selected, loc);
    const isDragOver = dragOverKey === key;

    return (
      <button
        key={key}
        type="button"
        draggable={inkAvailable}
        onClick={() => handleTileClick(loc)}
        onMouseEnter={() => setHoveredTag(loc.tag)}
        onMouseLeave={() => setHoveredTag(null)}
        onDragStart={(e) => {
          setDragSource(loc);
          e.dataTransfer.setData('application/json', JSON.stringify(loc));
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={() => {
          setDragSource(null);
          setDragOverKey(null);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (dragOverKey !== key) setDragOverKey(key);
        }}
        onDragLeave={() => {
          if (dragOverKey === key) setDragOverKey(null);
        }}
        onDrop={(e) => handleDropOn(loc, e)}
        title={`${rule.tag}: ${rule.world_effect} | Hero: ${rule.hero_effect}`}
        style={{
          backgroundColor: `${rule.color}22`,
          borderColor: isSelected || isDragOver ? '#1f140a' : rule.color,
          color: '#1f140a',
        }}
        className={`inline-flex items-center gap-1 rounded border-2 font-mono font-bold tracking-wide transition-transform select-none cursor-grab active:cursor-grabbing ${
          compact ? 'px-2 py-0.5 text-xs' : 'mx-1 px-2.5 py-0.5 text-sm sm:text-base'
        } ${isSelected ? 'scale-105 ring-2 ring-[#f59e0b] shadow-md' : 'hover:scale-105'} ${
          isDragOver ? 'scale-105 ring-2 ring-[#1f140a]' : ''
        } ${!inkAvailable && !isSelected ? 'opacity-65 cursor-not-allowed' : ''}`}
      >
        <span
          className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: rule.color }}
        />
        <span>{loc.tag}</span>
      </button>
    );
  };

  const activeRule = hoveredTag
    ? TAG_RULES[hoveredTag]
    : selected
      ? TAG_RULES[selected.tag]
      : null;

  return (
    <div className="w-full max-w-[800px] rounded-lg border-4 border-[#8b5a2b] bg-[#f5e6c4] px-4 py-3 text-[#1f140a] shadow-xl">
      {/* Main Story Sentence */}
      <div className="flex flex-wrap items-center justify-center gap-y-1.5 text-center font-serif text-base sm:text-lg leading-relaxed">
        {parts.map((part, idx) => {
          if (part.type === 'text') {
            return (
              <span key={`txt_${idx}`} className="whitespace-pre-wrap">
                {part.value}
              </span>
            );
          }
          const tag = slotValues[part.slotKey] ?? 'NORMAL';
          const entityId = slotEntityMap[part.slotKey] ?? part.slotKey;
          return renderTile(
            { kind: 'slot', slotKey: part.slotKey, entityId, tag },
            `slot_${part.slotKey}`,
          );
        })}
      </div>

      {/* Margin Words (when not in sandbox, or if margin words exist) */}
      {!isSandbox && marginWords.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 border-t border-[#8b5a2b]/30 pt-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#8b5a2b]">
            Margin Ink:
          </span>
          {marginWords.map((tag, index) =>
            renderTile({ kind: 'margin', index, tag }, `margin_${index}`, true),
          )}
        </div>
      )}

      {/* Judge Sandbox Expandable Inkwell Tray */}
      {isSandbox && sandboxTags.length > 0 && (
        <div className="mt-2.5 border-t border-[#8b5a2b]/30 pt-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#8b5a2b]">
              Judge Inkwell (All 12 Word Tags)
            </span>
            <button
              type="button"
              onClick={() => setInkwellOpen((prev) => !prev)}
              className="rounded border border-[#8b5a2b]/50 bg-[#e8d3a7] px-2 py-0.5 text-xs font-semibold text-[#1f140a] hover:bg-[#dec48e]"
            >
              {inkwellOpen ? 'Hide Tray' : 'Expand Tray'}
            </button>
          </div>
          {inkwellOpen && (
            <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
              {sandboxTags.map((tag) =>
                renderTile({ kind: 'inkwell', tag }, `inkwell_${tag}`, true),
              )}
            </div>
          )}
        </div>
      )}

      {/* Hint / Active Tag Tooltip / Boss Scramble Timer */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#8b5a2b]/25 pt-1.5 text-xs text-[#5c3d1e]">
        <span className="italic">
          {activeRule ? (
            <>
              <strong className="font-mono not-italic">{activeRule.tag}:</strong>{' '}
              {activeRule.world_effect} (<em>Hero:</em> {activeRule.hero_effect})
            </>
          ) : (
            hint
          )}
        </span>
        {bossScrambleRemaining !== null && (
          <span className="rounded bg-[#ef4444]/15 px-2 py-0.5 font-mono font-bold text-[#991b1b]">
            Scramble in {Math.max(0, Math.ceil(bossScrambleRemaining))}s
          </span>
        )}
      </div>
    </div>
  );
}
