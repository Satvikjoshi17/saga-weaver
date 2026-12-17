import type { ScoreBreakdown, ScoreRank, SwapLogEntry } from '../types/game';

export function getRankInfo(totalScore: number, levelsCleared: number): {
  rank: ScoreRank;
  rankTitle: string;
} {
  const perLevel = levelsCleared > 0 ? totalScore / levelsCleared : totalScore;
  if (perLevel >= 880) return { rank: 'S', rankTitle: 'Grand Archivist' };
  if (perLevel >= 720) return { rank: 'A', rankTitle: 'Master Scribe' };
  if (perLevel >= 560) return { rank: 'B', rankTitle: 'Ink Weaver' };
  return { rank: 'C', rankTitle: 'Apprentice' };
}

export function calculateScoreBreakdown(params: {
  levelsCleared: number;
  unusedParSwaps: number;
  chainReactionsTriggered: number;
  totalClearTimeSeconds: number;
}): ScoreBreakdown {
  const baseLevelClear = params.levelsCleared * 500;
  const minimalSwapsBonus = Math.max(0, params.unusedParSwaps) * 150;
  const chainReactionBonus = params.chainReactionsTriggered * 250;
  const maxSpeedPool = params.levelsCleared * 300;
  const speedBonus = Math.max(
    0,
    Math.round(maxSpeedPool - params.totalClearTimeSeconds * 4),
  );

  const totalScore =
    baseLevelClear + minimalSwapsBonus + chainReactionBonus + speedBonus;
  const { rank, rankTitle } = getRankInfo(totalScore, params.levelsCleared);

  return {
    baseLevelClear,
    minimalSwapsBonus,
    chainReactionBonus,
    speedBonus,
    totalScore,
    rank,
    rankTitle,
  };
}

export function generateProceduralBallad(
  swapLog: SwapLogEntry[],
  scoreBreakdown: ScoreBreakdown,
  clearTimeSeconds: number,
): string[] {
  const firstSwap = swapLog[0];
  const lastSwap = swapLog[swapLog.length - 1];
  const reactionSwap = swapLog.find((s) => s.triggeredChainReaction);

  const line1 = firstSwap
    ? `With quill of gold, the scribe turned ${firstSwap.fromEntity} into ${firstSwap.toWord},`
    : 'With fearless stride, the Weaver crossed the dungeon stone and flame,';

  const line2 = reactionSwap
    ? `Unleashing alchemy when ${reactionSwap.toWord} met ${reactionSwap.toEntity} in the gloom,`
    : `In ${Math.max(1, Math.round(clearTimeSeconds))} fleeting seconds, rewriting every ancient name,`;

  const line3 = lastSwap
    ? `Till ${lastSwap.toEntity} bowed beneath the ink of ${lastSwap.fromWord} and ${lastSwap.toWord},`
    : 'As iron gates and monstrous foes obeyed the parchment’s command,';

  const line4 = `And ${scoreBreakdown.rankTitle} (${scoreBreakdown.rank}) claimed the Saga with ${scoreBreakdown.totalScore} renown!`;

  return [line1, line2, line3, line4];
}

export async function generateBallad(
  swapLog: SwapLogEntry[],
  scoreBreakdown: ScoreBreakdown,
  clearTimeSeconds: number,
): Promise<{ lines: string[]; source: 'gemini' | 'procedural' }> {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  if (!apiKey || apiKey.trim().length === 0) {
    return {
      lines: generateProceduralBallad(swapLog, scoreBreakdown, clearTimeSeconds),
      source: 'procedural',
    };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 3000);

  try {
    const compactLog = swapLog.slice(0, 14).map((s) => ({
      lvl: s.levelId,
      from: `${s.fromEntity}:${s.fromWord}`,
      to: `${s.toEntity}:${s.toWord}`,
      alchemy: s.triggeredChainReaction,
    }));

    const prompt = [
      'You are a medieval royal bard.',
      'Write a 4-line rhyming medieval ballad (exactly 4 lines, no title, no markdown, no bullets) celebrating the player who beat SAGA WEAVER.',
      `Rank: ${scoreBreakdown.rank} (${scoreBreakdown.rankTitle}), Score: ${scoreBreakdown.totalScore}, Time: ${Math.round(clearTimeSeconds)}s.`,
      `Player word swaps: ${JSON.stringify(compactLog)}`,
      'Reference at least two actual swapped entities or words from the log.',
    ].join('\n');

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.85,
            maxOutputTokens: 160,
          },
        }),
      },
    );

    if (!response.ok) {
      throw new Error(`Gemini HTTP ${response.status}`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText =
      data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.replace(/^[-*\d.)\s]+/, '').trim())
      .filter((l) => l.length > 0)
      .slice(0, 4);

    if (lines.length < 4) {
      throw new Error('Incomplete ballad from Gemini');
    }

    return { lines, source: 'gemini' };
  } catch {
    return {
      lines: generateProceduralBallad(swapLog, scoreBreakdown, clearTimeSeconds),
      source: 'procedural',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
