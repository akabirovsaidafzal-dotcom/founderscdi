import { loadFont as loadManrope } from "@remotion/google-fonts/Manrope";
import { loadFont as loadOnest } from "@remotion/google-fonts/Onest";

export const { fontFamily: DISPLAY } = loadManrope("normal", { weights: ["700", "800"], subsets: ["latin"] });
export const { fontFamily: BODY } = loadOnest("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] });

/* Founders brand: red, black, white (+ the platform's answer colours inside the demo card). */
export const C = {
  red: "#ed1515",
  redDeep: "#c70f0f",
  void: "#0b0b0c",
  ink: "#1f2023",
  ink2: "#3a3b40",
  paper: "#f7f6f4",
  paper2: "#eeecea",
  line: "#e2dfdb",
  ok: "#15803d",
  okBg: "#dcfce7",
  okLine: "#86efac",
  white: "#ffffff",
};

export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
export const GOAL = 1_000_000;
