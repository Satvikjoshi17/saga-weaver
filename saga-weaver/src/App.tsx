import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HudBar } from './components/HudBar';
import { MobileControls } from './components/MobileControls';
import { NarrativeScroll, type TileLocation } from './components/NarrativeScroll';
import { SagaCard } from './components/SagaCard';
import { TitleScreen } from './components/TitleScreen';
import { CAMPAIGN_LEVELS, JUDGE_SANDBOX_CONFIG, getLevelById } from './data/levels';
import { TAG_RULES } from './data/tagRules';
import { GameCanvas, type GameCanvasHandle } from './engine/GameCanvas';
import { spawnSteamCloud } from './engine/chainReactions';
import {
  createPhysicsWorld,
  syncEntityTags,
  type PhysicsWorldState,
} from './engine/physics';
import { soundEngine } from './engine/soundEngine';
import type {
  ChainReactionEvent,
  GameScreen,
  InkState,
  InputState,
  LevelConfig,
  SwapLogEntry,
  WordTag,
} from './types/game';
import { calculateScoreBreakdown } from './utils/bardGenerator';

function extractSlotsFromLevel(level: LevelConfig): {
  slotValues: Record<string, WordTag>;
  slotEntityMap: Record<string, string>;
} {
  const slotValues: Record<string, WordTag> = {};
  const slotEntityMap: Record<string, string> = {};

  if (level.hero_slot) {
    slotValues[level.hero_slot] = level.hero_initial_tag ?? 'NORMAL';
    slotEntityMap[level.hero_slot] = 'hero';
  }

  for (const ent of level.entities) {
    for (const [slotKey, tag] of Object.entries(ent.slots)) {
      slotValues[slotKey] = tag;
      slotEntityMap[slotKey] = ent.id;
    }
  }

  return { slotValues, slotEntityMap };
}

export function App() {
  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [currentLevel, setCurrentLevel] = useState<LevelConfig>(CAMPAIGN_LEVELS[0]);
  const [runKey, setRunKey] = useState(1);

  const worldRef = useRef<PhysicsWorldState>(createPhysicsWorld(CAMPAIGN_LEVELS[0]));
  const canvasRef = useRef<GameCanvasHandle | null>(null);

  const initialSlots = useMemo(
    () => extractSlotsFromLevel(CAMPAIGN_LEVELS[0]),
    [],
  );
  const [slotValues, setSlotValues] = useState<Record<string, WordTag>>(
    initialSlots.slotValues,
  );
  const [slotEntityMap, setSlotEntityMap] = useState<Record<string, string>>(
    initialSlots.slotEntityMap,
  );
  const [marginWords, setMarginWords] = useState<WordTag[]>(
    CAMPAIGN_LEVELS[0].margin_words,
  );

  const [ink, setInk] = useState<InkState>({
    current: 3,
    max: 3,
    regenSeconds: 2.2,
    regenProgress: 0,
    infinite: false,
  });

  const [swapsUsed, setSwapsUsed] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [gameOver, setGameOver] = useState(false);
  const [debugEnabled, setDebugEnabled] = useState(false);
  const [muted, setMuted] = useState(false);

  const [touchInput, setTouchInput] = useState<InputState>({
    up: false,
    down: false,
    left: false,
    right: false,
    jump: false,
  });

  // Campaign progression & scoring
  const [score, setScore] = useState(0);
  const [levelsCleared, setLevelsCleared] = useState(0);
  const [unusedParSwaps, setUnusedParSwaps] = useState(0);
  const [chainReactionCount, setChainReactionCount] = useState(0);
  const [comboBanner, setComboBanner] = useState<string | null>(null);
  const [swapLog, setSwapLog] = useState<SwapLogEntry[]>([]);
  const [totalClearTime, setTotalClearTime] = useState(0);
  const [bossScrambleRemaining, setBossScrambleRemaining] = useState<number | null>(
    null,
  );

  const applySlotsToWorld = useCallback(
    (nextSlots: Record<string, WordTag>) => {
      const world = worldRef.current;
      if (world.hero.heroSlot && nextSlots[world.hero.heroSlot]) {
        world.hero.slots[world.hero.heroSlot] = nextSlots[world.hero.heroSlot];
      }
      for (const ent of world.entities) {
        for (const slotKey of Object.keys(ent.slots)) {
          if (nextSlots[slotKey]) {
            ent.slots[slotKey] = nextSlots[slotKey];
          }
        }
      }
      syncEntityTags(world);
    },
    [],
  );

  const loadLevel = useCallback((level: LevelConfig) => {
    const world = createPhysicsWorld(level);
    worldRef.current = world;
    const extracted = extractSlotsFromLevel(level);
    setCurrentLevel(level);
    setSlotValues(extracted.slotValues);
    setSlotEntityMap(extracted.slotEntityMap);
    setMarginWords([...level.margin_words]);
    setSwapsUsed(0);
    setHearts(world.hero.hearts);
    setGameOver(false);
    setComboBanner(null);
    setInk({
      current: 3,
      max: 3,
      regenSeconds: 2.2,
      regenProgress: 0,
      infinite: Boolean(level.is_sandbox),
    });
    setBossScrambleRemaining(level.boss_scramble_interval_seconds ?? null);
    setRunKey((k) => k + 1);
  }, []);

  const handleStartCampaign = useCallback(
    (startLevelId = 1) => {
      const level = getLevelById(startLevelId) ?? CAMPAIGN_LEVELS[0];
      setScore(0);
      setLevelsCleared(0);
      setUnusedParSwaps(0);
      setChainReactionCount(0);
      setSwapLog([]);
      setTotalClearTime(0);
      loadLevel(level);
      setScreen('PLAYING');
    },
    [loadLevel],
  );

  const handleStartSandbox = useCallback(() => {
    setScore(0);
    setLevelsCleared(0);
    setUnusedParSwaps(0);
    setChainReactionCount(0);
    setSwapLog([]);
    setTotalClearTime(0);
    loadLevel(JUDGE_SANDBOX_CONFIG.level);
    setScreen('PLAYING');
  }, [loadLevel]);

  // Global hotkeys: R (reset), M (mute), Escape (title)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'PLAYING' && screen !== 'LEVEL_CLEAR') return;
      if (e.code === 'KeyR') {
        loadLevel(currentLevel);
        setScreen('PLAYING');
      } else if (e.code === 'KeyM') {
        setMuted(soundEngine.toggleMute());
      } else if (e.code === 'Escape') {
        setScreen('TITLE');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, currentLevel, loadLevel]);

  // Ink regen & Chapter VI Boss scramble ticker
  useEffect(() => {
    if (screen !== 'PLAYING' || gameOver) return;

    const timer = window.setInterval(() => {
      setInk((prev) => {
        if (prev.infinite || prev.current >= prev.max) return prev;
        const nextProgress = prev.regenProgress + 0.1;
        if (nextProgress >= prev.regenSeconds) {
          return {
            ...prev,
            current: Math.min(prev.max, prev.current + 1),
            regenProgress: 0,
          };
        }
        return { ...prev, regenProgress: nextProgress };
      });

      if (currentLevel.boss_scramble_interval_seconds) {
        setBossScrambleRemaining((prev) => {
          if (prev === null) return null;
          const next = prev - 0.1;
          if (next <= 0) {
            // Scramble two distinct slots
            setSlotValues((currSlots) => {
              const keys = Object.keys(currSlots);
              if (keys.length < 2) return currSlots;
              const idxA = Math.floor(Math.random() * keys.length);
              let idxB = Math.floor(Math.random() * keys.length);
              if (idxB === idxA) idxB = (idxA + 1) % keys.length;
              const keyA = keys[idxA];
              const keyB = keys[idxB];
              const updated: Record<string, WordTag> = {
                ...currSlots,
                [keyA]: currSlots[keyB],
                [keyB]: currSlots[keyA],
              };
              applySlotsToWorld(updated);
              soundEngine.playBossScramble();
              canvasRef.current?.triggerHitStop(0.045, 180, -120);
              canvasRef.current?.triggerBanner(
                400,
                110,
                'INK-EATER SCRAMBLE!',
                '#ef4444',
              );
              return updated;
            });
            return currentLevel.boss_scramble_interval_seconds ?? 8;
          }
          return next;
        });
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [screen, gameOver, currentLevel, applySlotsToWorld]);

  const handleSwapTiles = useCallback(
    (from: TileLocation, to: TileLocation) => {
      if (!ink.infinite && ink.current < 1) return;

      const nextSlots = { ...slotValues };
      const nextMargins = [...marginWords];

      if (from.kind === 'slot' && to.kind === 'slot') {
        nextSlots[from.slotKey] = to.tag;
        nextSlots[to.slotKey] = from.tag;
      } else if (from.kind === 'slot' && to.kind === 'margin') {
        nextSlots[from.slotKey] = to.tag;
        nextMargins[to.index] = from.tag;
      } else if (from.kind === 'margin' && to.kind === 'slot') {
        nextSlots[to.slotKey] = from.tag;
        nextMargins[from.index] = to.tag;
      } else if (from.kind === 'margin' && to.kind === 'margin') {
        nextMargins[from.index] = to.tag;
        nextMargins[to.index] = from.tag;
      } else if (from.kind === 'inkwell' && to.kind === 'slot') {
        nextSlots[to.slotKey] = from.tag;
      } else if (from.kind === 'slot' && to.kind === 'inkwell') {
        nextSlots[from.slotKey] = to.tag;
      }

      setSlotValues(nextSlots);
      setMarginWords(nextMargins);
      applySlotsToWorld(nextSlots);

      if (!ink.infinite) {
        setInk((prev) => ({
          ...prev,
          current: Math.max(0, prev.current - 1),
        }));
      }
      setSwapsUsed((s) => s + 1);

      soundEngine.playQuillScratch();
      soundEngine.playInkSplash();
      if (from.tag === 'ICE' || to.tag === 'ICE') {
        soundEngine.playIceFreeze();
      }

      const fromEntity = from.kind === 'slot' ? from.entityId : 'margin';
      const toEntity = to.kind === 'slot' ? to.entityId : 'margin';
      canvasRef.current?.triggerSwapEffect(
        from.kind === 'slot' ? from.entityId : null,
        to.kind === 'slot' ? to.entityId : null,
        TAG_RULES[from.tag].color,
        TAG_RULES[to.tag].color,
      );

      setSwapLog((prev) => [
        ...prev,
        {
          levelId: currentLevel.id,
          timestampMs: Date.now(),
          fromWord: from.tag,
          fromEntity,
          toWord: to.tag,
          toEntity,
          triggeredChainReaction: false,
        },
      ]);
    },
    [ink, slotValues, marginWords, applySlotsToWorld, currentLevel.id],
  );

  const handleChainReaction = useCallback((ev: ChainReactionEvent) => {
    if (ev.type === 'STEAM_CLOUD') {
      soundEngine.playSteamHiss();
    } else if (ev.type === 'PINBALL_RICOCHET' || ev.type === 'GIANT_STOMP_TINY') {
      soundEngine.playBounceBoing();
    }

    setChainReactionCount((c) => c + 1);
    setScore((s) => s + 250);
    setComboBanner(`${ev.label} +250`);
    window.setTimeout(() => setComboBanner(null), 1600);

    setSwapLog((prev) => {
      if (prev.length === 0) return prev;
      const copy = [...prev];
      copy[copy.length - 1] = {
        ...copy[copy.length - 1],
        triggeredChainReaction: true,
      };
      return copy;
    });
  }, []);

  const handleLevelCleared = useCallback(() => {
    soundEngine.playVictoryFanfare();
    const levelTime = worldRef.current.elapsedSeconds;
    const unused = Math.max(0, currentLevel.par_swaps - swapsUsed);
    const speedBonus = Math.max(0, Math.round(300 - levelTime * 4));
    const levelPoints = 500 + unused * 150 + speedBonus;

    setScore((s) => s + levelPoints);
    setLevelsCleared((c) => c + 1);
    setUnusedParSwaps((u) => u + unused);
    setTotalClearTime((t) => t + levelTime);
    setScreen('LEVEL_CLEAR');
  }, [currentLevel.par_swaps, swapsUsed]);

  const handleNextChapter = useCallback(() => {
    if (currentLevel.is_sandbox) {
      loadLevel(JUDGE_SANDBOX_CONFIG.level);
      setScreen('PLAYING');
      return;
    }
    const next = getLevelById(currentLevel.id + 1);
    if (next) {
      loadLevel(next);
      setScreen('PLAYING');
    } else {
      setScreen('VICTORY');
    }
  }, [currentLevel, loadLevel]);

  const handleTriggerSandboxSteam = useCallback(() => {
    const { cloud, event } = spawnSteamCloud(400, 220, 'sandbox_fire', 'sandbox_ice');
    worldRef.current.steamClouds.push(cloud);
    soundEngine.playSteamHiss();
    canvasRef.current?.triggerBanner(400, 195, 'STEAM REACTION! +250 STYLE', '#f59e0b');
    handleChainReaction(event);
  }, [handleChainReaction]);

  const handleTouchInput = useCallback((key: keyof InputState, pressed: boolean) => {
    setTouchInput((prev) =>
      prev[key] === pressed ? prev : { ...prev, [key]: pressed },
    );
  }, []);

  const scoreBreakdown = useMemo(
    () =>
      calculateScoreBreakdown({
        levelsCleared: Math.max(1, levelsCleared),
        unusedParSwaps,
        chainReactionsTriggered: chainReactionCount,
        totalClearTimeSeconds: totalClearTime,
      }),
    [levelsCleared, unusedParSwaps, chainReactionCount, totalClearTime],
  );

  if (screen === 'TITLE') {
    return (
      <TitleScreen
        onStartCampaign={handleStartCampaign}
        onStartSandbox={handleStartSandbox}
      />
    );
  }

  if (screen === 'VICTORY') {
    return (
      <SagaCard
        scoreBreakdown={scoreBreakdown}
        clearTimeSeconds={totalClearTime}
        swapLog={swapLog}
        chainReactionsTriggered={chainReactionCount}
        onPlayAgain={() => handleStartCampaign(1)}
        onReturnToTitle={() => setScreen('TITLE')}
      />
    );
  }

  const isLastCampaignChapter =
    !currentLevel.is_sandbox && currentLevel.id >= CAMPAIGN_LEVELS.length;

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center gap-2.5 bg-[#0e0b16] px-2 py-3 text-slate-100">
      <HudBar
        levelName={currentLevel.name}
        swapsUsed={swapsUsed}
        parSwaps={currentLevel.par_swaps}
        hearts={hearts}
        maxHearts={3}
        ink={ink}
        score={score}
        chainReactionCount={chainReactionCount}
        comboBanner={comboBanner}
        debugEnabled={debugEnabled}
        muted={muted}
        isSandbox={Boolean(currentLevel.is_sandbox)}
        onReset={() => {
          loadLevel(currentLevel);
          setScreen('PLAYING');
        }}
        onToggleDebug={() => canvasRef.current?.toggleDebug()}
        onToggleMute={() => setMuted(soundEngine.toggleMute())}
        onExitToTitle={() => setScreen('TITLE')}
        onTriggerSteam={
          currentLevel.is_sandbox ? handleTriggerSandboxSteam : undefined
        }
      />

      <NarrativeScroll
        sentenceTemplate={currentLevel.sentence_template}
        slotValues={slotValues}
        slotEntityMap={slotEntityMap}
        marginWords={marginWords}
        hint={currentLevel.hint}
        inkAvailable={ink.infinite || ink.current >= 1}
        isSandbox={Boolean(currentLevel.is_sandbox)}
        sandboxTags={JUDGE_SANDBOX_CONFIG.available_tags}
        bossScrambleRemaining={bossScrambleRemaining}
        onSwapTiles={handleSwapTiles}
      />

      <div className="relative flex w-full max-w-[800px] items-center justify-center">
        <GameCanvas
          key={runKey}
          ref={canvasRef}
          worldRef={worldRef}
          paused={screen !== 'PLAYING' || gameOver}
          touchInput={touchInput}
          debugOverlay={debugEnabled}
          onDebugToggle={setDebugEnabled}
          onChainReaction={handleChainReaction}
          onHeroDamaged={(remaining) => {
            setHearts(remaining);
            soundEngine.playDamage();
          }}
          onWallSmashed={() => soundEngine.playWallSmash()}
          onBounce={() => soundEngine.playBounceBoing()}
          onLevelCleared={handleLevelCleared}
          onGameOver={() => setGameOver(true)}
        />

        {screen === 'LEVEL_CLEAR' && (
          <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-[#0e0b16]/80 backdrop-blur-xs">
            <div className="rounded-xl border-4 border-[#8b5a2b] bg-[#f5e6c4] px-8 py-6 text-center text-[#1f140a] shadow-2xl">
              <h2 className="font-serif text-3xl font-black">
                {currentLevel.is_sandbox ? 'Gate Reached!' : 'Chapter Cleared!'}
              </h2>
              <p className="mt-1 font-mono text-sm text-[#5c3d1e]">
                Swaps: {swapsUsed} | Score: {score}
              </p>
              <div className="mt-4 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={handleNextChapter}
                  className="rounded-lg border-2 border-[#1f140a] bg-[#f59e0b] px-5 py-2 font-serif font-bold text-[#1f140a] hover:bg-[#fbbf24] cursor-pointer"
                >
                  {currentLevel.is_sandbox
                    ? 'Reset Sandbox'
                    : isLastCampaignChapter
                      ? 'View Saga Card'
                      : 'Next Chapter'}
                </button>
              </div>
            </div>
          </div>
        )}

        {gameOver && screen === 'PLAYING' && (
          <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-[#0e0b16]/80 backdrop-blur-xs">
            <div className="rounded-xl border-4 border-red-800 bg-[#f5e6c4] px-8 py-6 text-center text-[#1f140a] shadow-2xl">
              <h2 className="font-serif text-3xl font-black text-red-900">
                The Hero Fell!
              </h2>
              <p className="mt-1 text-sm text-[#5c3d1e]">
                Press <kbd className="font-mono font-bold">R</kbd> or click Retry to rewrite fate.
              </p>
              <button
                type="button"
                onClick={() => loadLevel(currentLevel)}
                className="mt-4 rounded-lg border-2 border-[#1f140a] bg-[#f59e0b] px-5 py-2 font-serif font-bold text-[#1f140a] hover:bg-[#fbbf24] cursor-pointer"
              >
                Retry Chapter (R)
              </button>
            </div>
          </div>
        )}
      </div>

      <MobileControls onInputChange={handleTouchInput} />
    </div>
  );
}

export default App;
