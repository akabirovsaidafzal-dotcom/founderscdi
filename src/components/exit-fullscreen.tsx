"use client";

import { useEffect } from "react";

/** Leaves full screen once the exam is over (e.g. after auto-submit or a resumed session). */
export function ExitFullscreen() {
  useEffect(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);
  return null;
}
