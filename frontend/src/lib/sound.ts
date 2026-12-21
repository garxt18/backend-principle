import { useSyncExternalStore } from 'react';

/** Focus sound: steady rain, made in the browser (no file, no download). Off until somebody turns it on. */
let context: AudioContext | null = null;
let volume: GainNode | null = null;
let on = false;
const listeners = new Set<() => void>();

function start() {
  context = new AudioContext();
  const seconds = 6;
  const buffer = context.createBuffer(2, context.sampleRate * seconds, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; // brown noise: the low rush
      const drop = Math.random() > 0.9994 ? (Math.random() - 0.5) * 0.5 : 0; // single drops
      data[i] = last * 3 + (Math.random() * 2 - 1) * 0.035 + drop;
    }
    // Fade the end into the beginning, so the loop has no click.
    const seam = Math.floor(context.sampleRate * 0.2);
    for (let i = 0; i < seam; i++) data[data.length - seam + i] = data[data.length - seam + i]! * (1 - i / seam) + data[i]! * (i / seam);
  }
  const rain = new AudioBufferSourceNode(context, { buffer, loop: true });
  const soft = new BiquadFilterNode(context, { type: 'lowpass', frequency: 2600 });
  volume = new GainNode(context, { gain: 0 });
  rain.connect(soft).connect(volume).connect(context.destination);
  rain.start();
}

export function toggleSound() {
  if (!context) start();
  on = !on;
  if (on) void context!.resume();
  volume!.gain.setTargetAtTime(on ? 0.22 : 0, context!.currentTime, 0.35);
  if (!on) window.setTimeout(() => { if (!on) void context!.suspend(); }, 1800);
  listeners.forEach((l) => l());
}

export function useSound() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => on);
}
