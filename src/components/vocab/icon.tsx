import {
  Baby, Bike, BookOpen, Briefcase, Building2, Camera, Car, Coins, Cpu, Dumbbell, Film, FlaskConical, Gamepad2, Globe2, GraduationCap,
  HeartPulse, Home, Hourglass, Landmark, Leaf, Megaphone, MessagesSquare, Music, Newspaper, Palette, Plane, Rocket, Scale, Shirt,
  ShoppingBag, Smartphone, TrainFront, TreePine, Trophy, Users, Utensils, Waves, Wheat, Zap,
} from "lucide-react";

/** Icons a vocabulary topic can use (also the main picture on its cover). */
export const VOCAB_ICONS = {
  BookOpen, Music, Film, Gamepad2, Palette, Camera, Trophy, Dumbbell, Bike, Plane, Car, TrainFront, Utensils, ShoppingBag, Shirt, Coins,
  Briefcase, GraduationCap, Cpu, Smartphone, Rocket, FlaskConical, HeartPulse, Baby, Users, Home, Building2, Landmark, Scale, Megaphone,
  Newspaper, MessagesSquare, Globe2, Leaf, TreePine, Waves, Wheat, Zap, Hourglass,
};
export type VocabIconName = keyof typeof VOCAB_ICONS;
export const VOCAB_ICON_NAMES = Object.keys(VOCAB_ICONS) as VocabIconName[];

export function VocabIcon({ name, className }: { name: string; className?: string }) {
  const I = VOCAB_ICONS[name as VocabIconName] ?? BookOpen;
  return <I className={className} />;
}
