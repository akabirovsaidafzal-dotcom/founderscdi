"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Armchair, CalendarDays, Check, Clock, MapPin, Phone, Users } from "lucide-react";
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

export function SeatBoard({ initial, phone: initialPhone }: { initial: Session[]; phone: string }) {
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
      setMsg(
        body.action === "cancel"
          ? { tone: "amber", text: "Your registration was cancelled." }
          : d.status === "registered"
            ? { tone: "green", text: `You’re in! Seat ${d.seat}. The Founders team has been notified.` }
            : { tone: "amber", text: "You’re on the waiting list — we’ll notify you if a seat frees up." },
      );
    }
    await refresh();
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
      <div className="space-y-2">
        {sessions.map((x) => (
          <button
            key={x.id}
            onClick={() => {
              setSelected(x.id);
              setMsg(null);
              setOfferWait(false);
            }}
            className={cx("w-full rounded-2xl border p-4 text-left transition", selected === x.id ? "border-ink bg-card shadow-card" : "border-line bg-card/60 hover:border-line-2")}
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
          <div className="relative overflow-hidden bg-ink px-6 py-6 text-white sm:px-8">
            <div className="pointer-events-none absolute -right-14 -top-20 h-60 w-60 rounded-full bg-[radial-gradient(circle,rgba(237,21,21,0.5),transparent_65%)]" />
            <div className="relative flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-widest text-white/60">
                  <CalendarDays size={14} /> Sunday offline mock
                </div>
                <div className="mt-1 font-display text-[24px] font-extrabold">{fmt(s.date)}</div>
                <div className="mt-2 flex flex-wrap gap-4 text-[13px] text-white/70">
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
              <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                <label className="relative">
                  <Phone size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone for confirmation" className={cx(inputClass, "pl-10")} />
                </label>
                {offerWait || !s.seatsLeft ? (
                  <Button size="lg" variant="dark" disabled={busy} onClick={() => act({ action: "register", sessionId: s.id, phone, waitlist: true })}>
                    <Users size={16} /> Join waiting list {s.waitlist ? `(${s.waitlist})` : ""}
                  </Button>
                ) : (
                  <Button size="lg" disabled={busy} onClick={() => act({ action: "register", sessionId: s.id, phone })}>
                    {busy ? "Booking…" : "Register for this Sunday"}
                  </Button>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-paper px-4 py-3 text-[14px] text-muted">Registration for this date is closed.</div>
            )}
            <p className="mt-4 text-[12.5px] text-muted">Seats update automatically every few seconds. Questions? +998 71 205 03 33</p>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
