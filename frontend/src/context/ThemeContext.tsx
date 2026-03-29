import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type Theme = "light" | "dark";

type ThemeCtx = {
  theme: Theme;
  toggle: () => void;
  setTheme: (t: Theme) => void;
};

const ThemeContextObj = createContext<ThemeCtx | null>(null);

const STORAGE = "sms_theme";

export function ThemeProvider({ children }: { children: ReactNode }): React.ReactElement {
  const [theme, setThemeState] = useState<Theme>(() => {
    if (typeof window === "undefined") {
      return "light";
    }
    const stored = localStorage.getItem(STORAGE) as Theme | null;
    if (stored === "light" || stored === "dark") {
      return stored;
    }
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem(STORAGE, theme);
  }, [theme]);

  const setTheme = (t: Theme): void => {
    setThemeState(t);
  };

  const toggle = (): void => {
    setThemeState((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const value = useMemo(() => ({ theme, toggle, setTheme }), [theme]);

  return <ThemeContextObj.Provider value={value}>{children}</ThemeContextObj.Provider>;
}

export function useTheme(): ThemeCtx {
  const ctx = useContext(ThemeContextObj);
  if (!ctx) {
    throw new Error("useTheme outside ThemeProvider");
  }
  return ctx;
}
