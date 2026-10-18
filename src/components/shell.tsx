"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import {
  Armchair,
  BarChart3,
  Bell,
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
  LogOut,
  Menu,
  PenLine,
  ScrollText,
  Settings,
  Ticket,
  TrendingUp,
  UserRound,
  Users,
  X,
} from "lucide-react";

const Icons = {
  Armchair,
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
  PenLine,
  ScrollText,
  Settings,
  Ticket,
  TrendingUp,
  UserRound,
  Users,
};
import { cx } from "./ui";

export type NavItem = { href: string; label: string; icon: keyof typeof Icons; badge?: string | number; section?: string };
type Notif = { id: string; title: string; body: string | null; link: string | null; readAt: string | null; createdAt: string };

export function Shell({
  nav,
  user,
  roleLabel,
  points,
  notifications,
  signOut,
  children,
}: {
  nav: NavItem[];
  user: { name: string; publicId: string };
  roleLabel: string;
  points?: number | null;
  notifications: Notif[];
  signOut: () => Promise<void>;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const [openedAt, setOpenedAt] = useState(path);
  if (openedAt !== path) {
    // close the mobile drawer after navigating
    setOpenedAt(path);
    setOpen(false);
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link href="/" className="flex items-center gap-2.5 px-5 pb-5 pt-6">
        <Image src="/brand/mark-red.png" alt="" width={26} height={28} />
        <div className="leading-none">
          <div className="font-display text-[15px] font-extrabold tracking-wide">FOUNDERS</div>
          <div className="mt-1 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-muted">{roleLabel}</div>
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
                <div className="mb-1.5 mt-5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted/80">{item.section}</div>
              ) : null}
              <Link
                href={item.href}
                className={cx(
                  "group relative mb-0.5 flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition-colors",
                  isActive ? "text-ink" : "text-muted hover:bg-paper-2 hover:text-ink",
                )}
              >
                {isActive ? (
                  <motion.span layoutId="nav-active" className="absolute inset-0 rounded-xl border border-line bg-card shadow-soft" transition={{ type: "spring", stiffness: 500, damping: 40 }} />
                ) : null}
                <Icon size={18} className={cx("relative", isActive ? "text-red" : "")} />
                <span className="relative flex-1 truncate">{item.label}</span>
                {item.badge ? <span className="relative rounded-full bg-red px-1.5 text-[11px] font-bold text-white">{item.badge}</span> : null}
              </Link>
            </div>
          );
        })}
      </nav>
      <div className="border-t border-line p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink font-display text-[13px] font-bold text-white">
            {user.name
              .split(" ")
              .slice(0, 2)
              .map((p) => p[0])
              .join("")}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13.5px] font-semibold">{user.name}</div>
            <div className="tabular text-[11.5px] text-muted">ID {user.publicId}</div>
          </div>
          <form action={signOut}>
            <button className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-paper-2 hover:text-red" title="Sign out" aria-label="Sign out">
              <LogOut size={16} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="sticky top-0 hidden h-dvh border-r border-line bg-paper lg:block">{sidebar}</aside>
      <AnimatePresence>
        {open ? (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 bg-ink/30 backdrop-blur-[2px] lg:hidden" onClick={() => setOpen(false)} />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
              className="fixed inset-y-0 left-0 z-50 w-[272px] bg-paper shadow-pop lg:hidden"
            >
              <button className="absolute right-3 top-5 grid h-9 w-9 place-items-center rounded-lg hover:bg-paper-2" onClick={() => setOpen(false)} aria-label="Close menu">
                <X size={18} />
              </button>
              {sidebar}
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line/70 bg-paper/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <button className="grid h-10 w-10 place-items-center rounded-xl hover:bg-paper-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <Link href="/" className="flex items-center gap-2 lg:hidden">
            <Image src="/brand/mark-red.png" alt="" width={22} height={24} />
            <span className="font-display text-[14px] font-extrabold">FOUNDERS</span>
          </Link>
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
          <Notifications items={notifications} />
        </header>
        <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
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
        className="relative grid h-10 w-10 place-items-center rounded-xl text-ink-2 hover:bg-paper-2"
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
              transition={{ duration: 0.16 }}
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
                        <span className="mt-1 block text-[11px] text-muted/80">{new Date(n.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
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
