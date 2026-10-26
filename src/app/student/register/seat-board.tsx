"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AtSign, Armchair, BellRing, CalendarDays, Check, Clock, Loader2, MapPin, Phone, Send, Users } from "lucide-react";
import { Badge, Button, Card, cx, inputClass } from "@/components/ui";

type Session = {
  id: string;
  date: string;
  startTime: string;
  location: string;
  capacity: number;
  seatsTaken: number;
  seatsLeft: number;
  waitlist: number;
  open: boolean;
  status: string;
  mine: { id: string; status: string; seatNo: number | null } | null;
};

const fmt = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export function SeatBoard({
  initial,
  phone: initialPhone,
  telegram: initialTelegram,
  linked: initialLinked,
  botReady,
}: {
  initial: Session[];
  phone: string;
  telegram: string;
  linked: boolean;
  botReady: boolean;
}) {
  const [telegram, setTelegram] = useState(initialTelegram);
  const [consent, setConsent] = useState(false);
  const [linked, setLinked] = useState(initialLinked);
  const [tgLink, setTgLink] = useState<string | null>(null);
  const [sessions, setSessions] = useState(initial);
  const [selected, setSelected] = useState(initial.find((s) => s.open)?.id ?? initial[0]?.id);
  const [phone, setPhone] = useState(initialPhone);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "green" | "red" | "amber"; text: string } | null>(null);
  const [offerWait, setOfferWait] = useState(false);

  const refresh = async () => {
    const r = await fetch("/api/mock-sessions", { cache: "no-store" });
    if (r.ok) setSessions((await r.json()).sessions);
  };
  useEffect(() => {
    const t = setInterval(refresh, 8000);
    const onVis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const s = sessions.find((x) => x.id === selected);

  const act = async (body: Record<string, unknown>) => {
    setBusy(true);
    setMsg(null);
    const r = await fetch("/api/mock-sessions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) {
      setMsg({ tone: "red", text: d.error ?? "Something went wrong." });
      if (d.full) setOfferWait(true);
    } else {
      setOfferWait(false);
      if (body.action === "register") {
        setLinked(!!d.linked);
        setTgLink(d.link ?? null);
      }
      setMsg(
        body.action === "cancel"
          ? { tone: "amber", text: "Your registration was cancelled." }
          : d.status === "registered"
            ? { tone: "green", text: `Seat ${d.seat} is confirmed! The Founders team has your registration.` }
            : { tone: "amber", text: "You’re on the waiting list — we’ll notify you if a seat frees up." },
      );
    }
    await refresh();
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="space-y-2">
        {sessions.map((x) => (
          <button
            key={x.id}
            onClick={() => {
              setSelected(x.id);
              setMsg(null);
              setOfferWait(false);
            }}
            aria-pressed={selected === x.id}
            className={cx("relative w-full rounded-2xl border-[1.5px] p-4 text-left transition-[background-color,border-color,box-shadow] duration-200", selected === x.id ? "border-red bg-red-50 shadow-[0_0_0_3px_rgb(237_21_21/0.12)]" : "border-line bg-card/60 hover:border-line-2")}
          >
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-bold">{fmt(x.date)}</span>
              {x.mine ? <Badge tone={x.mine.status === "registered" ? "green" : "amber"}>{x.mine.status === "registered" ? "Registered" : "Waiting"}</Badge> : null}
            </div>
            <div className="mt-1 flex items-center justify-between text-[12.5px] text-muted">
              <span>{x.startTime}</span>
              <span className={cx("font-semibold", x.seatsLeft <= 3 ? "text-red-600" : "text-ink")}>{x.open ? (x.seatsLeft ? `${x.seatsLeft} seats left` : "Full") : "Closed"}</span>
            </div>
          </button>
        ))}
      </div>

      {s ? (
        <Card className="overflow-hidden">
          <div className="relative overflow-hidden bg-[#1f2023] px-6 py-6 text-[#fff] sm:px-8">
            <div className="pointer-events-none absolute -right-14 -top-20 h-60 w-60 rounded-full bg-[radial-gradient(circle,rgb(237_21_21/0.5),transparent_65%)]" />
            <div className="relative flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-widest text-[#fff]/60">
                  <CalendarDays size={14} /> Sunday offline mock
                </div>
                <div className="mt-1 font-display text-[24px] font-extrabold">{fmt(s.date)}</div>
                <div className="mt-2 flex flex-wrap gap-4 text-[13px] text-[#fff]/70">
                  <span className="flex items-center gap-1.5">
                    <Clock size={14} /> {s.startTime}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <MapPin size={14} /> {s.location}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <motion.div key={s.seatsLeft} initial={{ scale: 1.25, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} className="font-display tabular text-[48px] font-extrabold leading-none">
                  {s.seatsLeft}
                </motion.div>
                <div className="text-[12px] text-white/60">of {s.capacity} seats left</div>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <div className="mb-6 grid grid-cols-5 gap-2 sm:grid-cols-10">
              {Array.from({ length: s.capacity }, (_, i) => {
                const taken = i < s.seatsTaken;
                const mine = s.mine?.status === "registered" && s.mine.seatNo === i + 1;
                return (
                  <motion.div
                    key={i}
                    initial={false}
                    animate={{ scale: taken ? 1 : 0.96 }}
                    className={cx(
                      "grid aspect-square place-items-center rounded-xl border-2 transition-colors",
                      mine ? "border-red bg-red text-white" : taken ? "border-ink bg-ink text-white" : "border-dashed border-line-2 text-muted",
                    )}
                    title={mine ? "Your seat" : taken ? "Taken" : "Free"}
                  >
                    <Armchair size={18} />
                  </motion.div>
                );
              })}
            </div>

            <AnimatePresence>
              {msg ? (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={cx("mb-4 rounded-xl px-4 py-3 text-[14px] font-medium", msg.tone === "green" ? "bg-green-50 text-green" : msg.tone === "red" ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber")}
                >
                  {msg.text}
                </motion.div>
              ) : null}
            </AnimatePresence>

            {s.mine && botReady && !linked ? <TelegramConnect link={tgLink} onLinked={setLinked} onLink={setTgLink} /> : null}
            {s.mine && linked ? (
              <div className="mb-4 flex items-center gap-2 rounded-xl bg-[#eeecea] px-4 py-2.5 text-[13px] font-medium text-[#3a3b40]">
                <BellRing size={15} /> Telegram reminders are on — 2 days, 1 day, 12, 6 and 1 hour before.
              </div>
            ) : null}

            {s.mine ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line p-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-green-50 text-green">
                    <Check size={18} />
                  </span>
                  <div>
                    <div className="text-[14px] font-bold">{s.mine.status === "registered" ? `You have seat ${s.mine.seatNo}` : "You’re on the waiting list"}</div>
                    <div className="text-[12.5px] text-muted">Can’t come? Cancel so another student can take your seat.</div>
                  </div>
                </div>
                <Button variant="danger" size="sm" disabled={busy || !s.open} onClick={() => act({ action: "cancel", registrationId: s.mine!.id })}>
                  Cancel registration
                </Button>
              </div>
            ) : s.open ? (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-[12.5px] font-semibold">Phone</span>
                    <span className="relative block">
                      <Phone size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+998 90 123 45 67" className={cx(inputClass, "pl-10")} />
                    </span>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[12.5px] font-semibold">Telegram username — for reminders</span>
                    <span className="relative block">
                      <AtSign size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                      <input
                        value={telegram}
                        onChange={(e) => setTelegram(e.target.value)}
                        placeholder="your_username"
                        autoCapitalize="none"
                        spellCheck={false}
                        className={cx(inputClass, "pl-10")}
                      />
                    </span>
                  </label>
                </div>
                <label className="flex cursor-pointer items-start gap-2.5 text-[13px] text-muted">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#ed1515]" />
                  <span>
                    I agree that Founders uses my name, phone and Telegram to confirm my seat and send reminders, as described in the{" "}
                    <Link href="/privacy" target="_blank" className="font-semibold text-ink underline underline-offset-2">
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </label>
                {offerWait || !s.seatsLeft ? (
                  <Button className="w-full" size="lg" variant="dark" disabled={busy || !consent || !telegram.trim()} onClick={() => act({ action: "register", sessionId: s.id, phone, telegram, consent, waitlist: true })}>
                    <Users size={16} /> Join waiting list {s.waitlist ? `(${s.waitlist})` : ""}
                  </Button>
                ) : (
                  <Button className="w-full" size="lg" disabled={busy || !consent || !telegram.trim()} onClick={() => act({ action: "register", sessionId: s.id, phone, telegram, consent })}>
                    {busy ? "Booking…" : "Register for this Sunday"}
                  </Button>
                )}
                {!busy && (!telegram.trim() || !consent) ? (
                  <p className="text-center text-[12.5px] font-medium text-muted">
                    {!telegram.trim() ? "Add your Telegram username" : "Tick the agreement above"} to register.
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="rounded-xl bg-paper px-4 py-3 text-[14px] text-muted">Registration for this date is closed.</div>
            )}
            <p className="mt-4 text-[12.5px] text-muted">Questions? +998 71 205 03 33</p>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

/** Telegram can only message people who pressed Start in the bot — this walks the student through it. */
function TelegramConnect({ link, onLinked, onLink }: { link: string | null; onLinked: (v: boolean) => void; onLink: (l: string | null) => void }) {
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState("");
  const check = async (quiet = false) => {
    setChecking(true);
    const r = await fetch("/api/mock-sessions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "tg-check" }) });
    const d = await r.json().catch(() => ({}));
    setChecking(false);
    if (d.linked) onLinked(true);
    else {
      onLink(d.link ?? null);
      if (!quiet) setNote("Not connected yet — open the bot and press Start, then try again.");
    }
  };
  useEffect(() => {
    if (link) return;
    fetch("/api/mock-sessions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "tg-check" }) })
      .then((r) => r.json())
      .then((d) => (d.linked ? onLinked(true) : onLink(d.link ?? null)))
      .catch(() => {});
  }, [link, onLinked, onLink]);
  return (
    <div className="mb-4 rounded-2xl border border-[#e2dfdb] bg-[#eeecea] p-4">
      <div className="flex items-start gap-3">
        <span className="on-color grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#3a3b40] text-white">
          <Send size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-bold">Turn on Telegram reminders</div>
          <p className="mt-0.5 text-[12.5px] text-muted">
            Telegram only lets us message you after you press <b>Start</b> in our bot. It takes 5 seconds.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={link ?? "#"}
              target="_blank"
              rel="noreferrer"
              aria-disabled={!link}
              className={cx("on-color inline-flex h-9 items-center gap-2 rounded-xl bg-[#3a3b40] px-4 text-[13px] font-semibold text-white transition hover:brightness-110", !link && "pointer-events-none opacity-50")}
            >
              <Send size={14} /> 1. Open bot &amp; press Start
            </a>
            <Button size="sm" variant="outline" disabled={checking} onClick={() => check()}>
              {checking ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} 2. I pressed Start
            </Button>
          </div>
          {note ? <p className="mt-2 text-[12px] text-amber">{note}</p> : null}
        </div>
      </div>
    </div>
  );
}
