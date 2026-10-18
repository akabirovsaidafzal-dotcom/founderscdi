import { BookOpen, Briefcase, Building2, Cpu, Dumbbell, FlaskConical, Globe2, GraduationCap, HeartPulse, Hourglass, Landmark, Leaf, Megaphone, MessagesSquare, Palette, Plane, Scale, TrainFront, Users, Wheat, Zap } from "lucide-react";

const MAP = { BookOpen, Briefcase, Building2, Cpu, Dumbbell, FlaskConical, Globe2, GraduationCap, HeartPulse, Hourglass, Landmark, Leaf, Megaphone, MessagesSquare, Palette, Plane, Scale, TrainFront, Users, Wheat, Zap };

export function VocabIcon({ name, className }: { name: string; className?: string }) {
  const I = MAP[name as keyof typeof MAP] ?? BookOpen;
  return <I className={className} />;
}
