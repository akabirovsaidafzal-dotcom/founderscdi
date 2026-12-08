"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

/** Day / night look for the student area. Saved in this browser only. */
export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);
  const flip = () => {
    const next = !dark;
    setDark(next);
    const apply = () => {
      if (next) document.documentElement.dataset.theme = "dark";
      else delete document.documentElement.dataset.theme;
    };
    // The whole page crossfades between two finished pictures, so no colour is ever caught half-way
    // (fading each colour token on its own left text and fills out of step). No support: instant switch.
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (doc.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) doc.startViewTransition(apply);
    else apply();
    try {
      localStorage.setItem("fcdi_theme", next ? "dark" : "light");
    } catch {}
  };
  return (
    <button
      onClick={flip}
      aria-label={dark ? "Switch to day mode" : "Switch to night mode"}
      title={dark ? "Day mode" : "Night mode"}
      className="hit-44 relative grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-line bg-card text-ink-2 shadow-soft transition hover:text-ink"
    >
      <Sun size={17} className={`absolute transition-[transform,opacity] duration-500 ${dark ? "-translate-y-6 rotate-90 opacity-0" : "translate-y-0 rotate-0 opacity-100"}`} />
      <Moon size={16} className={`absolute transition-[transform,opacity] duration-500 ${dark ? "translate-y-0 rotate-0 opacity-100" : "translate-y-6 -rotate-90 opacity-0"}`} />
    </button>
  );
}
