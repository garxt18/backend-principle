import type { Insights } from './types';

const W = 1240;
const PAD = 48;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

/** SVG has no line breaks of its own. The width of a letter is estimated, a little too wide to be safe. */
function wrap(text: string, width: number, size: number, maxLines: number): string[] {
  const max = Math.floor(width / (size * 0.54));
  const lines: string[] = [''];
  for (const word of text.split(/\s+/)) {
    const line = lines[lines.length - 1]!;
    if (line && line.length + word.length + 1 > max) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  if (lines.length <= maxLines) return lines.map((l) => l.slice(0, max));
  return [...lines.slice(0, maxLines - 1), `${lines[maxLines - 1]!.slice(0, max - 1)}…`].map((l) => l.slice(0, max));
}

/** The architecture as one picture: every layer with its job, its technology and its most important files. */
export function architectureSvg(name: string, data: Insights): string {
  const { story } = data;
  const out: string[] = [];
  const text = (x: number, y: number, s: string, size: number, fill: string, more = '') => out.push(`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${more}>${esc(s)}</text>`);
  text(PAD, 74, name, 36, '#ffffff', 'font-weight="800"');
  text(PAD, 104, `${data.stackLabel} · how a request travels, from top to bottom`, 16, '#a1a1a1');
  let y = 140;
  const box = 118;
  story.stages.forEach((s, i) => {
    out.push(`<rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${box}" rx="20" fill="#111111" stroke="#363636"/>`, `<rect x="${PAD}" y="${y}" width="10" height="${box}" rx="5" fill="#ffffff"/>`);
    text(PAD + 32, y + 38, `${i + 1}  ${s.nickname}`, 22, '#ffffff', 'font-weight="700"');
    wrap(s.technology, 290, 14, 2).forEach((l, n) => text(PAD + 32, y + 64 + n * 19, l, 14, '#ffffff', 'font-weight="600"'));
    wrap(s.thinking, 470, 14, 4).forEach((l, n) => text(PAD + 350, y + 34 + n * 21, l, 14, '#d4d4d4'));
    s.parts.slice(0, 4).forEach((p, n) => text(PAD + 858, y + 34 + n * 21, p.name.length > 32 ? `${p.name.slice(0, 31)}…` : p.name, 13, '#a1a1a1', 'font-family="Consolas, Menlo, monospace"'));
    if (s.parts.length > 4) text(W - PAD - 20, y + box - 12, `+${s.fileCount - 4} more`, 12, '#858585', 'text-anchor="end"');
    y += box;
    if (i < story.stages.length - 1) {
      out.push(`<path d="M${W / 2} ${y + 4} v18 m-6 -7 l6 8 l6 -8" stroke="#8a8a8a" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
      y += 32;
    }
  });
  y += 46;
  const tools = story.technologies.map((t) => t.name).join('  ·  ');
  if (tools) {
    text(PAD, y, 'Built with', 18, '#ffffff', 'font-weight="700"');
    wrap(tools, W - PAD * 2, 15, 4).forEach((l) => { y += 26; text(PAD, y, l, 15, '#ffffff'); });
    y += 40;
  }
  text(W - PAD, y, 'Made with Backend Playground', 12, '#858585', 'text-anchor="end"');
  const h = y + 30;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" font-family="'Segoe UI', system-ui, -apple-system, Roboto, Arial, sans-serif"><rect width="${W}" height="${h}" fill="#0a0a0a"/>${out.join('')}</svg>`;
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const fileName = (name: string) => `${name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'project'}-architecture`;

export function saveSvg(name: string, svg: string) {
  save(new Blob([svg], { type: 'image/svg+xml' }), `${fileName(name)}.svg`);
}

/** Draws the SVG on a canvas at twice its size, so the picture stays sharp in a presentation. */
export async function savePng(name: string, svg: string) {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth * 2;
  canvas.height = image.naturalHeight * 2;
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('This browser could not create the picture. Try the SVG instead.');
  save(blob, `${fileName(name)}.png`);
}
