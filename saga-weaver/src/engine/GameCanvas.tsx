import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import type { ChainReactionEvent, InputState } from '../types/game';
import {
  createParticleSystem,
  renderParticleSystem,
  spawnBurst,
  spawnFloatingBanner,
  spawnInkArc,
  updateParticleSystem,
} from './particles';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  runFixedTimestep,
  stepPhysics,
  type PhysicsStepResult,
  type PhysicsWorldState,
} from './physics';
import { renderPhysicsDebugOverlay, renderWorld } from './spriteRenderer';

export interface GameCanvasHandle {
  triggerSwapEffect: (
    fromEntityId: string | null,
    toEntityId: string | null,
    fromColor: string,
    toColor: string,
  ) => void;
  triggerHitStop: (seconds?: number, shakeX?: number, shakeY?: number) => void;
  triggerBanner: (x: number, y: number, text: string, color?: string) => void;
  toggleDebug: () => void;
}

export interface GameCanvasProps {
  worldRef: React.MutableRefObject<PhysicsWorldState>;
  paused?: boolean;
  touchInput?: Partial<InputState>;
  debugOverlay?: boolean;
  onDebugToggle?: (enabled: boolean) => void;
  onChainReaction?: (event: ChainReactionEvent) => void;
  onHeroDamaged?: (heartsRemaining: number) => void;
  onWallSmashed?: () => void;
  onBounce?: () => void;
  onLevelCleared?: () => void;
  onGameOver?: () => void;
}

const HIT_STOP_SECONDS = 0.045;

export const GameCanvas = forwardRef<GameCanvasHandle, GameCanvasProps>(
  function GameCanvas(
    {
      worldRef,
      paused = false,
      touchInput,
      debugOverlay,
      onDebugToggle,
      onChainReaction,
      onHeroDamaged,
      onWallSmashed,
      onBounce,
      onLevelCleared,
      onGameOver,
    },
    ref,
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const particlesRef = useRef(createParticleSystem());
    const keysRef = useRef<InputState>({
      up: false,
      down: false,
      left: false,
      right: false,
      jump: false,
    });
    const touchRef = useRef<Partial<InputState> | undefined>(touchInput);
    touchRef.current = touchInput;

    const [internalDebug, setInternalDebug] = useState(false);
    const isDebugEnabled = debugOverlay ?? internalDebug;
    const debugRef = useRef(isDebugEnabled);
    debugRef.current = isDebugEnabled;

    const hitStopRef = useRef(0);
    const shakeRef = useRef({ x: 0, y: 0, vx: 0, vy: 0 });
    const accumulatorRef = useRef(0);

    const callbacksRef = useRef({
      onDebugToggle,
      onChainReaction,
      onHeroDamaged,
      onWallSmashed,
      onBounce,
      onLevelCleared,
      onGameOver,
    });
    callbacksRef.current = {
      onDebugToggle,
      onChainReaction,
      onHeroDamaged,
      onWallSmashed,
      onBounce,
      onLevelCleared,
      onGameOver,
    };

    useImperativeHandle(
      ref,
      () => ({
        triggerSwapEffect(fromEntityId, toEntityId, fromColor, toColor) {
          const world = worldRef.current;
          const findPos = (id: string | null) => {
            if (!id || id === 'hero') return { x: world.hero.x, y: world.hero.y };
            const found = world.entities.find((e) => e.id === id);
            return found ? { x: found.x, y: found.y } : { x: ARENA_WIDTH / 2, y: 60 };
          };
          const a = findPos(fromEntityId);
          const b = findPos(toEntityId);
          spawnInkArc(particlesRef.current, a.x, a.y, b.x, b.y, fromColor, toColor);
          shakeRef.current.vx += (Math.random() - 0.5) * 140;
          shakeRef.current.vy += -110;
        },
        triggerHitStop(seconds = HIT_STOP_SECONDS, shakeX = 0, shakeY = 0) {
          hitStopRef.current = Math.max(hitStopRef.current, seconds);
          shakeRef.current.vx += shakeX;
          shakeRef.current.vy += shakeY;
        },
        triggerBanner(x, y, text, color = '#f59e0b') {
          spawnFloatingBanner(particlesRef.current, x, y, text, color);
        },
        toggleDebug() {
          const next = !debugRef.current;
          setInternalDebug(next);
          callbacksRef.current.onDebugToggle?.(next);
        },
      }),
      [worldRef],
    );

    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.code === 'KeyP') {
          const next = !debugRef.current;
          setInternalDebug(next);
          callbacksRef.current.onDebugToggle?.(next);
          return;
        }
        switch (e.code) {
          case 'KeyW':
          case 'ArrowUp':
            keysRef.current.up = true;
            break;
          case 'KeyS':
          case 'ArrowDown':
            keysRef.current.down = true;
            break;
          case 'KeyA':
          case 'ArrowLeft':
            keysRef.current.left = true;
            break;
          case 'KeyD':
          case 'ArrowRight':
            keysRef.current.right = true;
            break;
          case 'Space':
            keysRef.current.jump = true;
            break;
        }
      };

      const handleKeyUp = (e: KeyboardEvent) => {
        switch (e.code) {
          case 'KeyW':
          case 'ArrowUp':
            keysRef.current.up = false;
            break;
          case 'KeyS':
          case 'ArrowDown':
            keysRef.current.down = false;
            break;
          case 'KeyA':
          case 'ArrowLeft':
            keysRef.current.left = false;
            break;
          case 'KeyD':
          case 'ArrowRight':
            keysRef.current.right = false;
            break;
          case 'Space':
            keysRef.current.jump = false;
            break;
        }
      };

      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('keyup', handleKeyUp);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
      };
    }, []);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let rafId = 0;
      let lastTime = performance.now();
      let fps = 60;
      let clearedNotified = false;
      let gameOverNotified = false;

      const handleStepResult = (res: PhysicsStepResult) => {
        const world = worldRef.current;

        if (res.wallSmashed) {
          hitStopRef.current = HIT_STOP_SECONDS;
          shakeRef.current.vx += 240;
          shakeRef.current.vy += 120;
          spawnBurst(particlesRef.current, world.hero.x, world.hero.y, '#78716c', 18, 190, 5, 220);
          spawnFloatingBanner(particlesRef.current, world.hero.x, world.hero.y - 24, 'SMASH!', '#f59e0b');
          callbacksRef.current.onWallSmashed?.();
        }

        if (res.heroDamaged) {
          hitStopRef.current = HIT_STOP_SECONDS;
          shakeRef.current.vx += (Math.random() - 0.5) * 320;
          shakeRef.current.vy += (Math.random() - 0.5) * 320;
          spawnBurst(particlesRef.current, world.hero.x, world.hero.y, '#ef4444', 16, 160, 4, 200);
          callbacksRef.current.onHeroDamaged?.(world.hero.hearts);
        }

        if (res.bounced) {
          spawnBurst(particlesRef.current, world.hero.x, world.hero.y + 8, '#84cc16', 8, 90, 3, 140);
          callbacksRef.current.onBounce?.();
        }

        for (const ev of res.events) {
          spawnBurst(particlesRef.current, ev.x, ev.y, '#f59e0b', 14, 140, 4, 100);
          spawnFloatingBanner(
            particlesRef.current,
            ev.x,
            ev.y - 22,
            `${ev.label} +250 STYLE`,
            '#f59e0b',
          );
          callbacksRef.current.onChainReaction?.(ev);
        }

        if (res.levelCleared && !clearedNotified) {
          clearedNotified = true;
          callbacksRef.current.onLevelCleared?.();
        }
        if (res.gameOver && !gameOverNotified) {
          gameOverNotified = true;
          callbacksRef.current.onGameOver?.();
        }
      };

      const frame = (now: number) => {
        const frameDt = Math.max(0.0001, (now - lastTime) / 1000);
        lastTime = now;
        fps = fps * 0.9 + (1 / frameDt) * 0.1;

        // Resize backing store for crisp DPR rendering
        const dpr = window.devicePixelRatio || 1;
        const targetW = Math.round(ARENA_WIDTH * dpr);
        const targetH = Math.round(ARENA_HEIGHT * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        if (!paused) {
          if (hitStopRef.current > 0) {
            hitStopRef.current = Math.max(0, hitStopRef.current - frameDt);
          } else {
            const combinedInput: InputState = {
              up: keysRef.current.up || Boolean(touchRef.current?.up),
              down: keysRef.current.down || Boolean(touchRef.current?.down),
              left: keysRef.current.left || Boolean(touchRef.current?.left),
              right: keysRef.current.right || Boolean(touchRef.current?.right),
              jump: keysRef.current.jump || Boolean(touchRef.current?.jump),
            };

            const stepInfo = runFixedTimestep(accumulatorRef.current, frameDt, (fixedDt) => {
              const res = stepPhysics(worldRef.current, combinedInput, fixedDt);
              handleStepResult(res);
            });
            accumulatorRef.current = stepInfo.accumulator;
          }

          updateParticleSystem(particlesRef.current, Math.min(frameDt, 0.05));

          // Spring-damped screen shake
          const s = shakeRef.current;
          const stiffness = 260;
          const damping = 18;
          s.vx += (-stiffness * s.x - damping * s.vx) * Math.min(frameDt, 0.05);
          s.vy += (-stiffness * s.y - damping * s.vy) * Math.min(frameDt, 0.05);
          s.x += s.vx * Math.min(frameDt, 0.05);
          s.y += s.vy * Math.min(frameDt, 0.05);
        }

        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.translate(Math.round(shakeRef.current.x), Math.round(shakeRef.current.y));

        renderWorld(ctx, worldRef.current, now / 1000);
        renderParticleSystem(ctx, particlesRef.current);

        if (debugRef.current) {
          renderPhysicsDebugOverlay(ctx, worldRef.current, {
            fps,
            accumulator: accumulatorRef.current,
            particleCount: particlesRef.current.particles.length,
          });
        }

        ctx.restore();
        rafId = requestAnimationFrame(frame);
      };

      rafId = requestAnimationFrame(frame);
      return () => cancelAnimationFrame(rafId);
    }, [paused, worldRef]);

    return (
      <canvas
        ref={canvasRef}
        width={ARENA_WIDTH}
        height={ARENA_HEIGHT}
        className="w-full max-w-[800px] aspect-[5/3] rounded-lg border-2 border-[#8b5a2b] bg-[#0e0b16] shadow-2xl select-none"
        style={{ imageRendering: 'pixelated' }}
      />
    );
  },
);
