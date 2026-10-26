import {
  Apple, Atom, Baby, Bike, BookOpen, Brain, Briefcase, Building2, Bus, Camera, Car, Cloud, Coins, Compass, Cpu, Dumbbell, Factory, Film, Fish,
  FlaskConical, Gavel, Globe, GraduationCap, Guitar, Headphones, HeartPulse, Home, Landmark, Languages, Leaf, Lightbulb, Map, Megaphone, Microscope,
  Moon, Mountain, Music, Newspaper, Palette, PawPrint, PiggyBank, Plane, Recycle, Rocket, Salad, Scale, School, Shield, ShoppingBag, Shirt,
  Smartphone, Stethoscope, Sun, Telescope, Train, TreePine, TrendingUp, Trophy, Tv, Users, Utensils, Vote, Waves, Wifi, Wind, Zap,
  type LucideIcon,
} from "lucide-react";

import { VOCAB_ICONS, type VocabIconName } from "./icon";

/*
 * Vector covers for vocabulary topics, matched from the topic's title. Each theme is three icons on a
 * layered background in the brand palette (charcoal, warm greys, red), so every new topic gets a
 * fitting picture with no image files to manage.
 */
type Theme = { re: RegExp; icons: [LucideIcon, LucideIcon, LucideIcon]; tone: "ink" | "red" | "paper" };

const THEMES: Theme[] = [
  { re: /music|song|sound|concert|art.?s? and music/i, icons: [Music, Guitar, Headphones], tone: "red" },
  { re: /environment|climate|pollution|green|ecolog|recycl|waste/i, icons: [Leaf, Recycle, Wind], tone: "ink" },
  { re: /nature|forest|wild|animal|biodivers/i, icons: [TreePine, PawPrint, Mountain], tone: "ink" },
  { re: /ocean|sea|water|river|marine/i, icons: [Waves, Fish, Cloud], tone: "ink" },
  { re: /weather|season/i, icons: [Sun, Cloud, Wind], tone: "paper" },
  { re: /energy|power|electric|renewable/i, icons: [Zap, Sun, Wind], tone: "red" },
  { re: /tech|digital|computer|internet|ai\b|artificial|robot|innovation/i, icons: [Cpu, Smartphone, Wifi], tone: "ink" },
  { re: /space|astronom|planet|universe/i, icons: [Rocket, Telescope, Moon], tone: "ink" },
  { re: /science|research|experiment|discover/i, icons: [FlaskConical, Microscope, Atom], tone: "paper" },
  { re: /educat|school|university|learn|study|student/i, icons: [GraduationCap, School, BookOpen], tone: "red" },
  { re: /language|communicat|linguist/i, icons: [Languages, Megaphone, BookOpen], tone: "paper" },
  { re: /health|medic|disease|hospital|fitness|wellbeing/i, icons: [HeartPulse, Stethoscope, Dumbbell], tone: "red" },
  { re: /food|diet|nutrition|cook|eat/i, icons: [Utensils, Salad, Apple], tone: "paper" },
  { re: /sport|game|olympic|exercise|competition/i, icons: [Trophy, Bike, Dumbbell], tone: "red" },
  { re: /work|job|career|employ|business|office/i, icons: [Briefcase, TrendingUp, Users], tone: "ink" },
  { re: /money|econom|finance|bank|tax|wealth/i, icons: [Coins, PiggyBank, TrendingUp], tone: "paper" },
  { re: /shop|consum|advertis|fashion|cloth/i, icons: [ShoppingBag, Shirt, Megaphone], tone: "red" },
  { re: /travel|tourism|holiday|trip/i, icons: [Plane, Map, Compass], tone: "ink" },
  { re: /transport|traffic|car|vehicle/i, icons: [Car, Train, Bus], tone: "paper" },
  { re: /city|urban|town|housing|architect|build/i, icons: [Building2, Home, Bus], tone: "ink" },
  { re: /industr|manufactur|factory/i, icons: [Factory, Zap, TrendingUp], tone: "paper" },
  { re: /media|news|journal|press|television|tv/i, icons: [Newspaper, Tv, Camera], tone: "ink" },
  { re: /film|cinema|movie|photo/i, icons: [Film, Camera, Tv], tone: "red" },
  { re: /\bart|paint|design|creativ|culture/i, icons: [Palette, Camera, Lightbulb], tone: "red" },
  { re: /crime|law|justice|police|legal/i, icons: [Gavel, Scale, Shield], tone: "ink" },
  { re: /government|politic|society|citizen|vote/i, icons: [Landmark, Vote, Users], tone: "paper" },
  { re: /family|child|parent|generation|ageing|aging/i, icons: [Users, Baby, Home], tone: "red" },
  { re: /globali|world|international|countr/i, icons: [Globe, Plane, Languages], tone: "ink" },
  { re: /mind|psycholog|brain|memory|emotion/i, icons: [Brain, Lightbulb, HeartPulse], tone: "paper" },
  { re: /history|heritage|tradition|ancient/i, icons: [Landmark, BookOpen, Compass], tone: "paper" },
];
const FALLBACK: [LucideIcon, LucideIcon, LucideIcon][] = [
  [BookOpen, Lightbulb, Languages],
  [Brain, BookOpen, Megaphone],
  [Lightbulb, Globe, BookOpen],
];

function themeFor(title: string): Theme {
  const hit = THEMES.find((t) => t.re.test(title));
  if (hit) return hit;
  const h = [...title].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return { re: /./, icons: FALLBACK[h % FALLBACK.length], tone: (["ink", "red", "paper"] as const)[h % 3] };
}

const TONES = {
  ink: { bg: "linear-gradient(135deg,#1f2023 0%,#3a3b40 100%)", blob: "rgb(255 255 255 / 0.07)", main: "#ffffff", mainBg: "#ed1515", side: "rgb(255 255 255 / 0.78)", sideBg: "rgb(255 255 255 / 0.1)" },
  red: { bg: "linear-gradient(135deg,#c70f0f 0%,#ed1515 100%)", blob: "rgb(255 255 255 / 0.12)", main: "#ed1515", mainBg: "#ffffff", side: "#ffffff", sideBg: "rgb(255 255 255 / 0.16)" },
  paper: { bg: "linear-gradient(135deg,#eeecea 0%,#f6dcd6 100%)", blob: "rgb(237 21 21 / 0.08)", main: "#ffffff", mainBg: "#1f2023", side: "#c70f0f", sideBg: "#ffffff" },
};

export function TopicCover({ title, icon, className }: { title: string; icon?: string; className?: string }) {
  const t = themeFor(title);
  const c = TONES[t.tone];
  const chosen = icon && icon !== "BookOpen" ? VOCAB_ICONS[icon as VocabIconName] : undefined;
  const [Main, A, B] = chosen ? [chosen, t.icons[1] === chosen ? t.icons[0] : t.icons[1], t.icons[2]] : t.icons;
  return (
    <div aria-hidden className={`relative overflow-hidden ${className ?? ""}`} style={{ background: c.bg }}>
      <span className="absolute -right-6 -top-10 h-32 w-32 rounded-full" style={{ background: c.blob }} />
      <span className="absolute -bottom-12 left-6 h-28 w-28 rounded-full" style={{ background: c.blob }} />
      <span className="absolute bottom-3 right-14 h-2 w-2 rounded-full" style={{ background: c.side, opacity: 0.5 }} />
      <span className="absolute left-1/2 top-4 h-1.5 w-1.5 rounded-full" style={{ background: c.side, opacity: 0.5 }} />
      <div className="absolute inset-0 flex items-center justify-center gap-3">
        <span className="grid h-11 w-11 -rotate-6 place-items-center rounded-2xl shadow-sm transition-transform duration-300 group-hover:-rotate-12" style={{ background: c.sideBg, color: c.side }}>
          <A size={20} strokeWidth={2} />
        </span>
        <span className="grid h-16 w-16 place-items-center rounded-[22px] shadow-md transition-transform duration-300 group-hover:scale-105" style={{ background: c.mainBg, color: c.main }}>
          <Main size={30} strokeWidth={2} />
        </span>
        <span className="grid h-11 w-11 rotate-6 place-items-center rounded-2xl shadow-sm transition-transform duration-300 group-hover:rotate-12" style={{ background: c.sideBg, color: c.side }}>
          <B size={20} strokeWidth={2} />
        </span>
      </div>
    </div>
  );
}
