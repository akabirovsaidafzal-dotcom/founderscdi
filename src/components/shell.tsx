"use client";

import { SessionGuard } from "./session-guard";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { lockThisTab } from "./tab-lock";
import { ThemeToggle } from "./theme-toggle";
import { GlassDefs } from "./ui/glass";
import {
  Armchair,
  Map as MapIcon,
  BarChart3,
  Bell,
  BookA,
  BookOpenCheck,
  CalendarCheck,
  CalendarClock,
  ClipboardList,
  FileCheck2,
  Gift,
  History,
  Keyboard,
  Layers,
  LayoutDashboard,
  Library,
  Newspaper,
  LogOut,
  Menu,
  PenLine,
  ScrollText,
  FileCog,
  Crown,
  Settings,
  Ticket,
  TrendingUp,
  UserRound,
  Users,
  X,
} from "lucide-react";

const Icons = {
  BookOpenCheck,
  Armchair,
  Map: MapIcon,
  BarChart3,
  BookA,
  CalendarCheck,
  CalendarClock,
  ClipboardList,
  FileCheck2,
  Gift,
  History,
  Keyboard,
  Layers,
  LayoutDashboard,
  Library,
  Newspaper,
  PenLine,
  ScrollText,
  FileCog,
  Crown,
  Settings,
  Ticket,
  TrendingUp,
  UserRound,
  Users,
};
import { cx } from "./ui";

export type ShellTheme = "student" | "teacher" | "admin" | "studio";

/* Each portal has its own identity; the student site keeps the warm Founders paper look. */
const THEMES: Record<ShellTheme, Record<string, string>> = {
  student: { "--sb": "var(--paper)", "--sb-fg": "var(--ink)", "--sb-muted": "var(--muted)", "--sb-hover": "var(--paper-2)", "--sb-active": "var(--card)", "--sb-line": "var(--line)", "--accent": "var(--red)", "--accent-soft": "var(--red-50)" },
  // tokens, not fixed hex: the teacher sidebar follows day / night like the page (admin and studio sidebars are dark in both)
  teacher: { "--sb": "var(--paper-2)", "--sb-fg": "var(--ink)", "--sb-muted": "var(--muted)", "--sb-hover": "var(--line)", "--sb-active": "var(--card)", "--sb-line": "var(--line)", "--accent": "var(--accent-ink)", "--accent-soft": "var(--red-50)", "--on-accent": "#ffffff", "--pill-bg": "var(--red-50)", "--pill-fg": "var(--accent-ink)" },
  admin: { "--sb": "#1f2023", "--sb-fg": "#f7f6f4", "--sb-muted": "rgb(255 255 255 / 0.55)", "--sb-hover": "rgb(255 255 255 / 0.06)", "--sb-active": "rgb(255 255 255 / 0.10)", "--sb-line": "rgb(255 255 255 / 0.08)", "--accent": "#ed1515", "--accent-soft": "rgb(237 21 21 / 0.16)", "--on-accent": "#ffffff", "--pill-bg": "#1f2023", "--pill-fg": "#ed1515" },
  studio: { "--sb": "#3a3b40", "--sb-fg": "#ffffff", "--sb-muted": "rgb(255 255 255 / 0.6)", "--sb-hover": "rgb(255 255 255 / 0.07)", "--sb-active": "rgb(255 255 255 / 0.12)", "--sb-line": "rgb(255 255 255 / 0.10)", "--accent": "#f6dcd6", "--accent-soft": "rgb(246 220 214 / 0.16)", "--on-accent": "#1f2023", "--pill-bg": "#3a3b40", "--pill-fg": "#f6dcd6" },
};

export type NavItem = { href: string; label: string; icon: keyof typeof Icons; badge?: string | number; section?: string };
type Notif = { id: string; title: string; body: string | null; link: string | null; readAt: string | null; createdAt: string };

export function Shell({
  nav,
  user,
  roleLabel,
  theme = "student",
  points,
  notifications,
  signOut,
  children,
}: {
  nav: NavItem[];
  user: { name: string; publicId: string };
  roleLabel: string;
  theme?: ShellTheme;
  points?: number | null;
  notifications: Notif[];
  signOut: () => Promise<void>;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // student top bar: liquid glass that slims down once the page scrolls; the rim highlight follows the scroll
  const bar = useRef<HTMLElement>(null);
  const [slim, setSlim] = useState(false);
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        setSlim(window.scrollY > 24);
        bar.current?.style.setProperty("--gx", `${30 + Math.min(40, window.scrollY / 20)}%`);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  const path = usePathname();
  const [openedAt, setOpenedAt] = useState(path);
  if (openedAt !== path) {
    // close the mobile drawer after navigating
    setOpenedAt(path);
    setOpen(false);
  }

  const sidebar = (
    <div className="flex h-full flex-col text-[var(--sb-fg)]">
      <Link href={nav[0]?.href ?? "/"} className="group flex items-center gap-2.5 px-5 pb-5 pt-6">
        <Image src="/brand/mark-red.png" alt="" width={26} height={28} className="transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" />
        <div className="leading-none">
          <div className="font-display text-[15px] font-extrabold tracking-wide">FOUNDERS</div>
          <div className="mt-1 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">{roleLabel}</div>
        </div>
      </Link>
      <nav className="thin-scroll flex-1 overflow-y-auto px-3 pb-4">
        {nav.map((item, i) => {
          const Icon = Icons[item.icon];
          const exactRoot = ["/student", "/teacher", "/admin"].includes(item.href);
          const isActive = exactRoot ? path === item.href : path === item.href || path.startsWith(item.href + "/");
          return (
            <div key={item.href}>
              {item.section && item.section !== nav[i - 1]?.section ? (
                <div className="mb-1.5 mt-5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--sb-muted)] opacity-80">{item.section}</div>
              ) : null}
              <Link
                href={item.href}
                className={cx(
                  "group relative mb-0.5 flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition-colors",
                  isActive ? "text-[var(--sb-fg)]" : "text-[var(--sb-muted)] hover:bg-[var(--sb-hover)] hover:text-[var(--sb-fg)]",
                )}
              >
                {isActive ? (
                  <motion.span layoutId="nav-active" className="absolute inset-0 rounded-xl border border-[var(--sb-line)] bg-[var(--sb-active)] shadow-soft" transition={{ type: "spring", stiffness: 520, damping: 38 }}>
                    <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[var(--accent)]" />
                  </motion.span>
                ) : null}
                <Icon size={18} className={cx("relative transition-transform duration-200 group-hover:scale-110", isActive ? "text-[var(--accent)]" : "")} />
                <span className="relative flex-1 truncate">{item.label}</span>
                {item.badge ? <span className="relative rounded-full bg-red px-1.5 text-[11px] font-bold text-white">{item.badge}</span> : null}
              </Link>
            </div>
          );
        })}
      </nav>
      <div className="border-t border-[var(--sb-line)] p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--accent)] font-display text-[13px] font-bold text-[var(--on-accent,#fff)]">
            {user.name
              .split(" ")
              .slice(0, 2)
              .map((p) => p[0])
              .join("")}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13.5px] font-semibold">{user.name}</div>
            <div className="tabular text-[11.5px] text-[var(--sb-muted)]">ID {user.publicId}</div>
          </div>
          <form action={signOut} onSubmit={lockThisTab}>
            <button className="hit-44 grid h-8 w-8 place-items-center rounded-lg text-[var(--sb-muted)] hover:bg-[var(--sb-hover)] hover:text-[var(--accent)]" title="Sign out" aria-label="Sign out">
              <LogOut size={16} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className={`min-h-svh bg-paper text-ink lg:grid lg:grid-cols-[256px_minmax(0,1fr)]`} style={THEMES[theme] as React.CSSProperties} data-portal={theme}>
      <aside className="sticky top-0 hidden h-svh border-r border-[var(--sb-line)] bg-[var(--sb)] lg:block">{sidebar}</aside>
      <AnimatePresence>
        {open ? (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
              className="fixed inset-y-0 left-0 z-50 w-[272px] bg-[var(--sb)] shadow-pop lg:hidden"
            >
              <button className="absolute right-3 top-5 grid h-9 w-9 place-items-center rounded-lg text-[var(--sb-fg)] hover:bg-[var(--sb-hover)]" onClick={() => setOpen(false)} aria-label="Close menu">
                <X size={18} />
              </button>
              {sidebar}
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>

      <div className="min-w-0">
        <header
          ref={bar}
          className={cx(
            "sticky top-0 z-30 flex items-center gap-3 px-4 transition-[height,box-shadow] duration-300 ease-[cubic-bezier(.22,1,.36,1)] sm:px-6 lg:px-8",
            theme === "student" ? cx("glass glass-bar rounded-none border-x-0 border-t-0", slim ? "h-12" : "h-16") : "h-16 border-b border-line/70 bg-paper lg:bg-paper/85 lg:backdrop-blur-md",
          )}
        >
          <button className="hit-44 grid h-10 w-10 place-items-center rounded-xl hover:bg-paper-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <Link href={nav[0]?.href ?? "/"} className="flex items-center gap-2 lg:hidden">
            <Image src="/brand/mark-red.png" alt="" width={22} height={24} />
            <span className="font-display text-[14px] font-extrabold">FOUNDERS</span>
          </Link>
          {theme !== "student" ? (
            <span className="hidden items-center gap-2 rounded-full bg-[var(--pill-bg)] px-3 py-1 text-[12px] font-bold uppercase tracking-[0.12em] text-[var(--pill-fg)] sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--pill-fg)]" /> {roleLabel}
            </span>
          ) : null}
          <div className="flex-1" />
          {points !== undefined && points !== null ? (
            <Link
              href="/student/rewards"
              className="group flex h-9 items-center gap-2 rounded-full border border-line bg-card pl-1.5 pr-3.5 text-[13px] font-semibold shadow-soft transition hover:border-red/40"
            >
              <span className="grid h-6 w-6 place-items-center rounded-full bg-red text-[11px] font-extrabold text-white transition group-hover:rotate-12">P</span>
              <span className="tabular">{points.toLocaleString()}</span>
              <span className="hidden text-muted sm:inline">IELTSPoints</span>
            </Link>
          ) : null}
          <ThemeToggle />
          <Notifications items={notifications} />
        </header>
        {theme === "student" ? <GlassDefs /> : null}
        <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        <SessionGuard />
      </div>
    </div>
  );
}

function Notifications({ items }: { items: Notif[] }) {
  const [open, setOpen] = useState(false);
  const [readAll, setReadAll] = useState(false);
  const list = readAll ? items.map((n) => ({ ...n, readAt: n.readAt ?? "read" })) : items;
  const unread = list.filter((n) => !n.readAt).length;
  const markRead = async () => {
    if (!unread) return;
    setReadAll(true);
    await fetch("/api/notifications/read", { method: "POST" }).catch(() => {});
  };
  return (
    <div className="relative">
      <button
        onClick={() => {
          setOpen((o) => !o);
          if (!open) markRead();
        }}
        className="hit-44 relative grid h-10 w-10 place-items-center rounded-xl text-ink-2 hover:bg-paper-2"
        aria-label="Notifications"
      >
        <Bell size={19} />
        {unread ? <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full border-2 border-paper bg-red" /> : null}
      </button>
      <AnimatePresence>
        {open ? (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="absolute right-0 top-12 z-50 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-line bg-card shadow-pop"
            >
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <span className="text-[14px] font-bold">Notifications</span>
                <span className="text-[12px] text-muted">{list.length ? `${list.length} recent` : ""}</span>
              </div>
              <div className="thin-scroll max-h-[420px] overflow-y-auto">
                {list.length ? (
                  list.map((n) => (
                    <Link
                      key={n.id}
                      href={n.link ?? "#"}
                      onClick={() => setOpen(false)}
                      className="flex gap-3 border-b border-line/60 px-4 py-3 last:border-0 hover:bg-paper/70"
                    >
                      <span className={cx("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.readAt ? "bg-line-2" : "bg-red")} />
                      <span className="min-w-0">
                        <span className="block text-[13.5px] font-semibold leading-snug">{n.title}</span>
                        {n.body ? <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{n.body}</span> : null}
                        <span className="mt-1 block text-[11px] text-muted">{new Date(n.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                      </span>
                    </Link>
                  ))
                ) : (
                  <div className="px-4 py-10 text-center text-[13px] text-muted">You’re all caught up.</div>
                )}
              </div>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
