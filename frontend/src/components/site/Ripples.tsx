import { useDither, type Shade } from './dither';

/** Still water. Every key pressed in the contact form is a drop in it, and sending a message is a stone. */
let drops: { born: number; strength: number }[] = [];
export function drop(strength = 0.5) {
  drops = [...drops.slice(-11), { born: performance.now(), strength }];
}

const water: Shade = (out, cols, rows, t, mouse) => {
  const wide = cols * 3 > 900; // next to the form on a wide screen, behind it on a narrow one
  const cx = cols * (wide ? 0.72 : 0.5), cy = rows * 0.56;
  const now = performance.now();
  drops = drops.filter((d) => now - d.born < 6000);
  const reach = Math.max(cols * 0.52, 90);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const dx = x - cx, dy = (y - cy) * 1.9; // seen at an angle, so circles are flat
      const d = Math.sqrt(dx * dx + dy * dy);
      const far = Math.max(0, 1 - d / reach);
      let v = (0.5 + 0.5 * Math.sin(d * 0.2 - t * 1.5)) ** 3 * far * 0.42;
      for (const { born, strength } of drops) {
        const age = (now - born) / 1000, off = (d - 44 - age * 62) / 7;
        if (off > -3 && off < 3) v += Math.exp(-off * off) * strength * Math.exp(-age * 0.6);
      }
      if (mouse) {
        const mx = x - mouse.x, my = (y - mouse.y) * 1.9, m = Math.sqrt(mx * mx + my * my);
        if (m < 42) v += (0.5 + 0.5 * Math.sin(m * 0.55 - t * 7)) * (1 - m / 42) * 0.5;
      }
      out[y * cols + x] = v;
    }
  }
};

export function Ripples() {
  return <canvas ref={useDither(water, 3)} className="scene" aria-hidden="true" />;
}
