import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

export type Theme = 'dark' | 'light';
type Point = { x: number; y: number };

const ThemeContext = createContext<{ theme: Theme; toggle: (from?: Element | null) => void; setTheme: (t: Theme, from?: Element | null) => void } | null>(null);

function readTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function centre(el: Element | null | undefined): Point {
  const r = el?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight };
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readTheme);

  /** The new theme opens as a circle from the button that was pressed; browsers without view transitions just switch. */
  const setTheme = useCallback((next: Theme, from?: Element | null) => {
    const root = document.documentElement;
    const apply = () => {
      root.dataset.theme = next;
      try {
        localStorage.setItem('bp-theme', next);
      } catch {
        /* storage may be blocked (private mode) - the theme still applies for this visit */
      }
      flushSync(() => setThemeState(next));
    };
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply();
    const { x, y } = centre(from);
    root.style.setProperty('--tx', `${x}px`);
    root.style.setProperty('--ty', `${y}px`);
    root.classList.add('theme-switch');
    document.startViewTransition(apply).finished.finally(() => root.classList.remove('theme-switch'));
  }, []);

  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0a0a0a' : '#ffffff');
  }, [theme]);

  const toggle = useCallback((from?: Element | null) => setTheme(theme === 'dark' ? 'light' : 'dark', from), [theme, setTheme]);
  return <ThemeContext.Provider value={{ theme, toggle, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
