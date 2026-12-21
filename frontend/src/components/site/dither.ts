import { useEffect, useRef } from 'react';

/** Brightness (0 to 1) of every cell, written into `out` row by row. */
export type Shade = (out: Float32Array, cols: number, rows: number, seconds: number, mouse: { x: number; y: number } | null) => void;

// The 8 × 8 Bayer pattern: decides which cells of a grey area are ink, so shades appear from one colour only.
const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21].map((v) => (v + 0.5) / 64);

/**
 * Draws a moving picture in one ink. It only works while it can be seen, at a calm 14 pictures a second, and it stands
 * still for people who asked their computer for less motion.
 */
export function useDither(shade: Shade, cell: number) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cols = 0, rows = 0, light = new Float32Array(0), image: ImageData, frame = 0, last = 0, visible = false;
    let mouse: { x: number; y: number } | null = null;
    const begin = performance.now();

    const paint = (now: number) => {
      shade(light, cols, rows, still ? 8 : (now - begin) / 1000 + 8, mouse);
      const ink = document.documentElement.dataset.theme === 'light' ? 10 : 250;
      const px = image.data;
      for (let y = 0, i = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++, i++) {
          const on = light[i]! > BAYER[(y & 7) * 8 + (x & 7)]!;
          const p = i * 4;
          px[p] = px[p + 1] = px[p + 2] = ink;
          px[p + 3] = on ? 255 : 0;
        }
      }
      ctx.putImageData(image, 0, 0);
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 70) return;
      last = now;
      paint(now);
    };
    const run = () => {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden && !still) frame = requestAnimationFrame(tick);
    };
    const size = new ResizeObserver(([entry]) => {
      cols = Math.max(1, Math.ceil(entry!.contentRect.width / cell));
      rows = Math.max(1, Math.ceil(entry!.contentRect.height / cell));
      canvas.width = cols;
      canvas.height = rows;
      light = new Float32Array(cols * rows);
      image = ctx.createImageData(cols, rows);
      paint(performance.now());
    });
    const seen = new IntersectionObserver(([entry]) => { visible = entry!.isIntersecting; run(); });
    // When the theme changes, the still picture needs the other ink too.
    const theme = new MutationObserver(() => image && paint(performance.now()));
    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse = { x: (e.clientX - r.left) / cell, y: (e.clientY - r.top) / cell };
    };
    const leave = () => { mouse = null; };
    size.observe(canvas);
    seen.observe(canvas);
    theme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    document.addEventListener('visibilitychange', run);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      seen.disconnect();
      theme.disconnect();
      document.removeEventListener('visibilitychange', run);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerleave', leave);
    };
  }, [shade, cell]);
  return ref;
}

/** The same number for the same input, between 0 and 1. */
export function hash(a: number, b = 0): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function noise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(xi, yi) * (1 - a) + hash(xi + 1, yi) * a) * (1 - b) + (hash(xi, yi + 1) * (1 - a) + hash(xi + 1, yi + 1) * a) * b;
}

/** Soft, cloud-like noise. */
export function clouds(x: number, y: number): number {
  return noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 5) * 0.15;
}
