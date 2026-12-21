import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

const canPlay = () => matchMedia('(pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The dot that follows the mouse and grows over everything that can be pressed. The normal arrow stays. */
export function Cursor() {
  const ref = useRef<HTMLDivElement>(null);
  const [on] = useState(canPlay);
  useEffect(() => {
    const dot = ref.current;
    if (!dot) return;
    let x = 0, y = 0, tx = 0, ty = 0, size = 0, goal = 0, frame = 0;
    const step = () => {
      x += (tx - x) * 0.2;
      y += (ty - y) * 0.2;
      size += (goal - size) * 0.18;
      dot.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${size})`;
      frame = Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(goal - size) * 100 > 0.3 ? requestAnimationFrame(step) : 0;
    };
    const wake = () => { frame ||= requestAnimationFrame(step); };
    const move = (e: PointerEvent) => {
      if (goal === 0 && size < 0.05) { x = e.clientX; y = e.clientY; }
      tx = e.clientX;
      ty = e.clientY;
      const under = e.target as Element;
      // Never in the way of reading or writing code.
      goal = under.closest?.('input, textarea, select, .code, .study-editor, .diff, iframe') ? 0
        : under.closest?.('.dock-key') ? 0 : under.closest?.('a, button, summary, label, [role="button"]') ? 1 : 0.27;
      wake();
    };
    const out = () => { goal = 0; wake(); };
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', out);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', out);
    };
  }, []);
  return on ? <div ref={ref} className="cursor-dot" aria-hidden="true" /> : null;
}

// ------------------------------------------------------------------------------------ the cat

// Drawn cell by cell: # is the outline, o the fur.
const SIT = [
  '..#....#......', '.#o#..#o#.....', '.#oo##oo#.....', '.#oooooo#.....', '.#o#oo#o#.....', '.#oooooo#.....', '..#o##o#......',
  '..#oooo#...##.', '.#oooooo#.#oo#', '.#oooooo#..#o#', '.#oooooo###oo#', '.#o#oo#oooo##.', '.##.##.####...',
];
const WASH = [...SIT.slice(0, 5), '.#ooooo##.....', '..#o##oo#.....', '..#ooooo#..##.', ...SIT.slice(8)];
const RUN_A = [
  '............#..#..', '...........#o##o#.', '.#.........#oooo#.', '#o#........#o#o#o#', '.#o#########ooooo#', '..#ooooooooooooo#.',
  '..#ooooooooooo##..', '..#oooooooooo#....', '.#oo###...##oo#...', '#oo#........#oo#..', '.##..........##...',
];
const RUN_B = [
  '............#..#..', '...........#o##o#.', '...........#oooo#.', '.##........#o#o#o#', '#oo#########ooooo#', '.##oooooooooooooo.',
  '..#ooooooooooo##..', '..#oooooooooo#....', '...#oo#..#oo#.....', '....#oo##oo#......', '.....##..##.......',
];
const SLEEP = ['.....####..#..#...', '...##oooo##o##o#..', '..#oooooooooooo#..', '.#oooooooo##o##o#.', '.#oooooooooooooo#.', '..#############...'];

function Sprite({ rows }: { rows: string[] }) {
  const path = (mark: string) => rows.flatMap((row, y) => [...row].map((c, x) => (c === mark ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  const width = Math.max(...rows.map((r) => r.length));
  return (
    <svg width={width * 2} height={rows.length * 2} viewBox={`0 0 ${width} ${rows.length}`} shapeRendering="crispEdges">
      <path d={path('o')} fill="#fff" /><path d={path('#')} fill="#0a0a0a" />
    </svg>
  );
}

// The cat only comes when somebody calls it (Ctrl K, "cat").
let petHome = false;
try { petHome = localStorage.getItem('bp-pet') === 'on'; } catch { /* storage blocked: no cat */ }
const petListeners = new Set<() => void>();

export const usePet = () => useSyncExternalStore((l) => { petListeners.add(l); return () => petListeners.delete(l); }, () => petHome);

export function togglePet() {
  petHome = !petHome;
  try { localStorage.setItem('bp-pet', petHome ? 'on' : 'off'); } catch { /* only for this visit then */ }
  petListeners.forEach((l) => l());
}

type Pose = 'sit' | 'wash' | 'run-a' | 'run-b' | 'sleep';
const POSES: Record<Pose, string[]> = { sit: SIT, wash: WASH, 'run-a': RUN_A, 'run-b': RUN_B, sleep: SLEEP };

/** A small cat that runs after the mouse, washes itself when it gets there and falls asleep when nothing happens. */
export function Pet() {
  const ref = useRef<HTMLDivElement>(null);
  const [on] = useState(canPlay);
  const [pose, setPose] = useState<Pose>('sit');
  useEffect(() => {
    const cat = ref.current;
    if (!cat) return;
    let x = window.innerWidth * 0.2, y = window.innerHeight - 60, tx = x, ty = y, rested = 0, left = false, step = 0;
    const move = (e: PointerEvent) => { tx = e.clientX; ty = e.clientY; };
    const place = () => { cat.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%) scaleX(${left ? -1 : 1})`; };
    place();
    // Small jumps ten times a second look like an old game; smooth movement would not.
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const dx = tx - 24 - x, dy = ty + 34 - y, distance = Math.hypot(dx, dy);
      // It sits near the arrow, not under it, and only gets up again when the arrow is really gone.
      if (distance > (rested ? 90 : 22)) {
        rested = 0;
        const go = Math.min(distance, 15);
        x += (dx / distance) * go;
        y = Math.min(window.innerHeight - 4, y + (dy / distance) * go);
        if (Math.abs(dx) > 4) left = dx < 0;
        step ^= 1;
        setPose(step ? 'run-a' : 'run-b');
        place();
      } else {
        rested++;
        setPose(rested > 90 ? 'sleep' : rested > 25 && rested % 40 < 14 && rested % 4 < 2 ? 'wash' : 'sit');
      }
    }, 100);
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pointermove', move);
    };
  }, []);
  return on ? <div ref={ref} className="pet" data-pose={pose} aria-hidden="true"><Sprite rows={POSES[pose]} />{pose === 'sleep' && <i>z</i>}</div> : null;
}
