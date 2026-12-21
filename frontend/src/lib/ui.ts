import { useSyncExternalStore } from 'react';

/** The two windows that can be opened from anywhere: the command bar and "Import a project". */
interface Open {
  command: boolean;
  /** null = closed; a dropped zip or a pasted link comes along */
  importing: { file?: File; url?: string } | null;
}

let open: Open = { command: false, importing: null };
const listeners = new Set<() => void>();
const set = (next: Partial<Open>) => {
  open = { ...open, ...next };
  listeners.forEach((l) => l());
};

export const ui = {
  openCommand: () => set({ command: true }),
  closeCommand: () => set({ command: false }),
  toggleCommand: () => set({ command: !open.command }),
  openImport: (from: { file?: File; url?: string } = {}) => set({ command: false, importing: from }),
  closeImport: () => set({ importing: null }),
};

export const useOpen = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => open);

// ---- a link pasted by a visitor waits here while they sign up (also through Google or GitHub) ----

export function keepImport(url: string) {
  try {
    sessionStorage.setItem('bp-import', url);
  } catch { /* then they paste it again */ }
}

export function takeImport(): string | null {
  try {
    const url = sessionStorage.getItem('bp-import');
    sessionStorage.removeItem('bp-import');
    return url;
  } catch {
    return null;
  }
}

// ---- where you were last, for "Continue" on the home page (kept in this browser only) ----

export interface LastPlace { href: string; title: string; project: string }

/** Kept per person, so two people on one computer do not see each other's last file. */
const placeKey = (userId: string) => `bp-last:${userId}`;

export function rememberPlace(userId: string, place: LastPlace) {
  try {
    localStorage.setItem(placeKey(userId), JSON.stringify(place));
  } catch { /* then there is simply no "Continue" */ }
}

export function lastPlace(userId: string): LastPlace | null {
  try {
    const place = JSON.parse(localStorage.getItem(placeKey(userId)) ?? 'null') as LastPlace | null;
    return place?.href.startsWith('/playground/') ? place : null;
  } catch {
    return null;
  }
}
