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
    if (next) document.documentElement.dataset.theme = "dark";
    else delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem("fcdi_theme", next ? "dark" : "light");
    } catch {}
  };
  return (
    <button
      onClick={flip}
      aria-label={dark ? "Switch to day mode" : "Switch to night mode"}
      title={dark ? "Day mode" : "Night mode"}
      className="relative grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-line bg-card text-ink-2 shadow-soft transition hover:text-ink"
    >
      <Sun size={17} className={`absolute transition-[transform,opacity] duration-500 ${dark ? "-translate-y-6 rotate-90 opacity-0" : "translate-y-0 rotate-0 opacity-100"}`} />
      <Moon size={16} className={`absolute transition-[transform,opacity] duration-500 ${dark ? "translate-y-0 rotate-0 opacity-100" : "translate-y-6 -rotate-90 opacity-0"}`} />
    </button>
  );
}
