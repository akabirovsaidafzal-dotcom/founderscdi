"use client";

import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AtSign,
  BellRing,
  CalendarDays,
  Check,
  Clock,
  Loader2,
  MapPin,
  Phone,
  Send,
  Users,
} from "lucide-react";
import { Badge, Button, Card, cx, inputClass } from "@/components/ui";
import { SeatMap2D } from "@/components/seat-picker-3d/SeatMap2D";
import { seatSpot } from "@/components/seat-picker-3d/seatLayout";
import {
  LANGS,
  LOCALE,
  STR,
  type Lang,
} from "@/components/seat-picker-3d/strings";
import type { SeatStatus } from "@/components/seat-picker-3d/SeatPicker3D";

// three.js is split into its own chunk and only fetched by this page
const SeatPicker3D = dynamic(
  () => import("@/components/seat-picker-3d/SeatPicker3D"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[340px] animate-pulse rounded-2xl bg-[#111114] sm:h-[440px]" />
    ),
  },
);

type Session = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  capacity: number;
  seatsTaken: number;
  seatsLeft: number;
  waitlist: number;
  open: boolean;
  status: string;
  taken: number[];
  canChangeSeat: boolean;
  canChooseSeat: boolean;
  canCancel: boolean;
  mine: { id: string; status: string; seatNo: number | null } | null;
};
type Msg = { tone: "green" | "red" | "amber"; text: string } | null;

const fmt = (iso: string, lang: Lang, long = true) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(
    LOCALE[lang],
    long
      ? { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }
      : { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" },
  );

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
  const [lang, setLang] = useState<Lang>("en");
  const t = STR[lang];
  const [telegram, setTelegram] = useState(initialTelegram);
  const [consent, setConsent] = useState(false);
  const [linked, setLinked] = useState(initialLinked);
  const [tgLink, setTgLink] = useState<string | null>(null);
  const [sessions, setSessions] = useState(initial);
  const [selected, setSelected] = useState(
    initial.find((s) => s.open)?.id ?? initial[0]?.id,
  );
  const [phone, setPhone] = useState(initialPhone);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [offerWait, setOfferWait] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  const [changing, setChanging] = useState(false);
  const [noGL, setNoGL] = useState(false);
  const [done, setDone] = useState<{ seat: number; date: string } | null>(null);

  // language: saved choice, else the browser's, else English (after mount, so the server HTML matches)
  useEffect(() => {
    let l: string | null = null;
    try {
      l = localStorage.getItem("fcdi_lang");
    } catch {}
    l ??= navigator.language.slice(0, 2).toLowerCase();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (LANGS.includes(l as Lang)) setLang(l as Lang);
  }, []);
  const chooseLang = (l: Lang) => {
    setLang(l);
    try {
      localStorage.setItem("fcdi_lang", l);
    } catch {}
  };

  const s = sessions.find((x) => x.id === selected);
  const mineSeated = s?.mine?.status === "registered" ? s.mine : null;
  const needsChoice =
    !!mineSeated && mineSeated.seatNo == null && !!s?.canChooseSeat;
  const booking = !!s && !s.mine && s.open && s.seatsLeft > 0 && !offerWait;
  const picking = booking || needsChoice || (changing && !!s?.canChangeSeat);

  const seats = useMemo(() => {
    if (!s) return [];
    return Array.from({ length: s.capacity }, (_, i) => {
      const id = i + 1;
      const status: SeatStatus =
        mineSeated?.seatNo === id
          ? "held"
          : s.taken.includes(id)
            ? "taken"
            : "free";
      return { id, status };
    });
  }, [s, mineSeated]);

  // a seat someone else just took can't stay selected
  const pickRef = useRef(pick);
  useEffect(() => {
    pickRef.current = pick;
  }, [pick]);
  const refresh = useCallback(async () => {
    const r = await fetch("/api/mock-sessions", { cache: "no-store" }).catch(
      () => null,
    );
    if (!r?.ok) return;
    const next: Session[] = (await r.json()).sessions;
    setSessions(next);
    const cur = next.find((x) => x.id === selected);
    const p = pickRef.current;
    if (cur && p != null && cur.taken.includes(p) && cur.mine?.seatNo !== p) {
      setPick(null);
      setMsg({ tone: "amber", text: STR[lang].takenNow(p) });
    }
  }, [selected, lang]);
  useEffect(() => {
    const id = setInterval(
      () => document.visibilityState === "visible" && refresh(),
      10_000,
    );
    const onVis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [refresh]);

  const choose = (id: number) => {
    if (!picking || seats.find((x) => x.id === id)?.status !== "free") return;
    setPick(id);
    setMsg(null);
  };

  const post = async (body: Record<string, unknown>) => {
    setBusy(true);
    setMsg(null);
    const r = await fetch("/api/mock-sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    const d = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    return { ok: !!r?.ok, d };
  };
  const failed = (
    d: { code?: string; error?: string; full?: boolean },
    seat: number | null,
  ) => {
    if (d.code === "SEAT_TAKEN" && seat != null) {
      setPick(null);
      setMsg({ tone: "amber", text: t.takenNow(seat) });
    } else if (d.code === "FULL" || d.full) {
      setOfferWait(true);
      setPick(null);
      setMsg({ tone: "amber", text: t.allTaken });
    } else setMsg({ tone: "red", text: d.error ?? t.error });
  };

  const register = async (waitlist: boolean) => {
    if (!s) return;
    const seat = waitlist ? null : pick;
    const { ok, d } = await post({
      action: "register",
      sessionId: s.id,
      seat,
      phone,
      telegram,
      consent,
      waitlist,
    });
    if (!ok) failed(d, seat);
    else {
      setOfferWait(false);
      setLinked(!!d.linked);
      setTgLink(d.link ?? null);
      setPick(null);
      if (d.status === "registered") setDone({ seat: d.seat, date: s.date });
      else setMsg({ tone: "amber", text: t.waitlisted });
    }
    await refresh();
  };
  const moveSeat = async () => {
    if (!s?.mine || pick == null) return;
    const seat = pick;
    const { ok, d } = await post({
      action: "seat",
      registrationId: s.mine.id,
      seat,
    });
    if (!ok) failed(d, seat);
    else {
      setPick(null);
      setChanging(false);
      setMsg({ tone: "green", text: t.moved(seat) });
    }
    await refresh();
  };
  const cancelReg = async () => {
    if (!s?.mine) return;
    const { ok, d } = await post({
      action: "cancel",
      registrationId: s.mine.id,
    });
    if (!ok)
      setMsg({
        tone: "red",
        text: d.code === "CLOSED" ? t.cancelClosed : (d.error ?? t.error),
      });
    else {
      setChanging(false);
      setPick(null);
      setMsg({ tone: "amber", text: t.cancelled });
    }
    await refresh();
  };

  const selectSession = (id: string) => {
    setSelected(id);
    setMsg(null);
    setOfferWait(false);
    setPick(null);
    setChanging(false);
    setDone(null);
  };

  const listRef = useRef<HTMLDivElement>(null);
  const onListKey = (e: React.KeyboardEvent) => {
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(e.key))
      return;
    const bs = [
      ...(listRef.current?.querySelectorAll<HTMLButtonElement>(
        "button:not(:disabled)",
      ) ?? []),
    ];
    const i = bs.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
    bs[(i + step + bs.length) % bs.length].focus();
    e.preventDefault();
  };

  const spot = pick != null ? seatSpot(pick) : undefined;
  const summary =
    pick != null
      ? t.chosen(pick, spot ? (spot.side < 0 ? t.left : t.right) : "")
      : mineSeated?.seatNo
        ? t.youHave(mineSeated.seatNo)
        : t.none;

  return (
    <div className="grid gap-5 xl:grid-cols-[280px_minmax(0,1fr)]">
      <div className="min-w-0">
        <div className="mb-1 flex items-center justify-end">
          <div
            role="group"
            aria-label={t.language}
            className="flex rounded-[10px] bg-paper p-0.5"
          >
            {LANGS.map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={lang === l}
                onClick={() => chooseLang(l)}
                className={cx(
                  "rounded-lg px-2.5 py-1 text-[11.5px] font-bold uppercase transition",
                  lang === l
                    ? "bg-card text-ink shadow-sm"
                    : "text-muted hover:text-ink",
                )}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        {/* dates: a swipeable row on phones and tablets, a column next to the room on wide screens */}
        <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 xl:mx-0 xl:block xl:space-y-2 xl:overflow-visible xl:px-0">
          {sessions.map((x) => (
            <button
              key={x.id}
              onClick={() => selectSession(x.id)}
              aria-pressed={selected === x.id}
              className={cx(
                "relative w-[210px] shrink-0 snap-start rounded-2xl border-[1.5px] p-4 text-left xl:w-full transition-[background-color,border-color,box-shadow] duration-200",
                selected === x.id
                  ? "border-red bg-red-50 shadow-[0_0_0_3px_rgb(237_21_21/0.12)]"
                  : "border-line bg-card/60 hover:border-line-2",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-bold">
                  {fmt(x.date, lang)}
                </span>
                {x.mine ? (
                  <Badge
                    tone={x.mine.status === "registered" ? "green" : "amber"}
                  >
                    {x.mine.status === "registered"
                      ? `${t.registered}${x.mine.seatNo ? ` · ${x.mine.seatNo}` : ""}`
                      : t.waiting}
                  </Badge>
                ) : null}
              </div>
              <div className="mt-1 flex items-center justify-between text-[12.5px] text-muted">
                <span className="tabular">
                  {x.startTime}–{x.endTime}
                </span>
                <span
                  className={cx(
                    "font-semibold",
                    x.seatsLeft <= 3 ? "text-red-600" : "text-ink",
                  )}
                >
                  {x.open
                    ? x.seatsLeft
                      ? t.seatsLeftShort(x.seatsLeft)
                      : t.full
                    : t.closed}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {s ? (
        <Card className="overflow-hidden">
          <div className="relative overflow-hidden bg-[#1f2023] px-6 py-6 text-[#fff] sm:px-8">
            <div className="pointer-events-none absolute -right-14 -top-20 h-60 w-60 rounded-full bg-[radial-gradient(circle,rgb(237_21_21/0.5),transparent_65%)]" />
            <div className="relative flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-widest text-[#fff]/60">
                  <CalendarDays size={14} /> {t.eyebrow}
                </div>
                <div className="mt-1 font-display text-[24px] font-extrabold">
                  {fmt(s.date, lang)}
                </div>
                <div className="mt-2 flex flex-wrap gap-4 text-[13px] text-[#fff]/70">
                  <span className="flex items-center gap-1.5">
                    <Clock size={14} /> {s.startTime}–{s.endTime}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <MapPin size={14} /> {s.location}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <motion.div
                  key={s.seatsLeft}
                  initial={{ scale: 1.25, opacity: 0.4 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="font-display tabular text-[48px] font-extrabold leading-none"
                >
                  {s.seatsLeft}
                </motion.div>
                <div className="text-[12px] text-[#fff]/60">
                  {t.seatsLeft(s.seatsLeft, s.capacity)}
                </div>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-8">
            <AnimatePresence mode="wait">
              {done ? (
                <motion.div
                  key="done"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="py-6 text-center"
                >
                  <div className="font-display text-[64px] font-extrabold leading-none text-red">
                    {done.seat}
                  </div>
                  <div className="mt-2 text-[20px] font-extrabold">
                    {t.okTitle}
                  </div>
                  <p className="mt-1 text-[14px] text-muted">
                    {t.okSeat(done.seat, fmt(done.date, lang))} · {s.startTime}–
                    {s.endTime}
                  </p>
                  <p className="mt-1 text-[13px] text-muted">{t.cancelNote}</p>
                  <Button
                    className="mt-5"
                    variant="dark"
                    onClick={() => setDone(null)}
                  >
                    OK
                  </Button>
                </motion.div>
              ) : (
                <motion.div
                  key="flow"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <p className="mb-4 text-[12.5px] text-muted">{t.deadlines}</p>

                  {/* the room: 3D when available, else the 2D map */}
                  {noGL ? (
                    <SeatMap2D
                      seats={seats}
                      selectedId={pick}
                      onSelect={choose}
                      lang={lang}
                      disabled={!picking || busy}
                    />
                  ) : (
                    <SeatPicker3D
                      seats={seats}
                      selectedId={pick}
                      onSelect={choose}
                      lang={lang}
                      disabled={!picking || busy}
                      onUnsupported={() => setNoGL(true)}
                    />
                  )}

                  {/* the seat list: the primary, accessible control */}
                  <div className="mt-4">
                    <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                      <div className="text-[13px] font-bold">
                        {picking ? t.pick : t.seat}
                      </div>
                      {picking ? (
                        <div className="text-[12px] text-muted">
                          {t.pickHint}
                        </div>
                      ) : null}
                    </div>
                    <div
                      ref={listRef}
                      role="group"
                      aria-label={t.pick}
                      onKeyDown={onListKey}
                      className="grid grid-cols-5 gap-2"
                    >
                      {seats.map((x) => {
                        const isPick = pick === x.id;
                        const can = picking && x.status === "free" && !busy;
                        const label = t.seatLabel(
                          x.id,
                          isPick
                            ? t.selected
                            : x.status === "held"
                              ? t.yours
                              : x.status === "taken"
                                ? t.taken
                                : t.free,
                        );
                        return (
                          <button
                            key={x.id}
                            type="button"
                            onClick={() => choose(x.id)}
                            disabled={!can && !isPick}
                            aria-pressed={isPick}
                            aria-label={label}
                            title={label}
                            className={cx(
                              "grid h-12 place-items-center rounded-xl border-2 text-[16px] font-extrabold tabular transition-[background-color,border-color,color,transform] duration-150 active:scale-95",
                              isPick || x.status === "held"
                                ? "border-red bg-red text-white"
                                : x.status === "taken"
                                  ? "border-line bg-paper text-muted line-through"
                                  : can
                                    ? "border-red bg-card text-red hover:bg-red-50"
                                    : "border-line bg-card text-muted",
                            )}
                          >
                            {x.id}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-muted">
                      <span className="flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-[3px] border-2 border-red" />{" "}
                        {t.free}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-[3px] bg-red" />{" "}
                        {t.selected}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-[3px] bg-line-2" />{" "}
                        {t.taken}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11.5px] text-muted">
                      {t.rowHint}
                    </p>
                    <div
                      aria-live="polite"
                      className="mt-3 rounded-xl border border-red/20 bg-red-50 px-4 py-2.5 text-[13.5px] font-semibold"
                    >
                      {summary}
                    </div>
                  </div>

                  <AnimatePresence>
                    {msg ? (
                      <motion.div
                        role="status"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className={cx(
                          "mt-4 rounded-xl px-4 py-3 text-[14px] font-medium",
                          msg.tone === "green"
                            ? "bg-green-50 text-green"
                            : msg.tone === "red"
                              ? "bg-red-50 text-red-600"
                              : "bg-amber-50 text-amber",
                        )}
                      >
                        {msg.text}
                      </motion.div>
                    ) : null}
                  </AnimatePresence>

                  <div className="mt-4">
                    {s.mine && botReady && !linked ? (
                      <TelegramConnect
                        link={tgLink}
                        onLinked={setLinked}
                        onLink={setTgLink}
                      />
                    ) : null}
                    {s.mine && linked ? (
                      <div className="mb-4 flex items-center gap-2 rounded-xl bg-paper px-4 py-2.5 text-[13px] font-medium text-ink-2">
                        <BellRing size={15} /> {t.remindersOn}
                      </div>
                    ) : null}

                    {s.mine ? (
                      <div className="rounded-2xl border border-line p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span className="grid h-10 w-10 place-items-center rounded-xl bg-green-50 text-green">
                              <Check size={18} />
                            </span>
                            <div>
                              <div className="text-[14px] font-bold">
                                {mineSeated
                                  ? mineSeated.seatNo
                                    ? t.youHave(mineSeated.seatNo)
                                    : t.registered
                                  : t.onWaitlist}
                              </div>
                              <div className="text-[12.5px] text-muted">
                                {needsChoice
                                  ? t.chooseNow
                                  : mineSeated
                                    ? t.cancelNote
                                    : t.waitNote}
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {mineSeated?.seatNo && !changing ? (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy || !s.canChangeSeat}
                                title={
                                  s.canChangeSeat ? undefined : t.changeClosed
                                }
                                onClick={() => setChanging(true)}
                              >
                                {t.changeSeat}
                              </Button>
                            ) : null}
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={busy || !s.canCancel}
                              title={s.canCancel ? undefined : t.cancelClosed}
                              onClick={cancelReg}
                            >
                              {t.cancel}
                            </Button>
                          </div>
                        </div>
                        {mineSeated?.seatNo && !s.canChangeSeat ? (
                          <p className="mt-2 text-[12px] text-muted">
                            {t.changeClosed}
                          </p>
                        ) : null}
                        {needsChoice || changing ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button
                              disabled={busy || pick == null}
                              onClick={moveSeat}
                            >
                              {busy ? (
                                <Loader2 size={15} className="animate-spin" />
                              ) : null}
                              {pick == null
                                ? t.pick
                                : needsChoice
                                  ? t.confirmSeat(pick)
                                  : t.moveTo(pick)}
                            </Button>
                            {changing ? (
                              <Button
                                variant="outline"
                                disabled={busy}
                                onClick={() => {
                                  setChanging(false);
                                  setPick(null);
                                }}
                              >
                                {t.keep}
                              </Button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    ) : s.open ? (
                      <div className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="block">
                            <span className="mb-1 block text-[12.5px] font-semibold">
                              {t.phone}
                            </span>
                            <span className="relative block">
                              <Phone
                                size={16}
                                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                              />
                              <input
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="+998 90 123 45 67"
                                inputMode="tel"
                                autoComplete="tel"
                                className={cx(inputClass, "pl-10")}
                              />
                            </span>
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-[12.5px] font-semibold">
                              {t.telegram}
                            </span>
                            <span className="relative block">
                              <AtSign
                                size={16}
                                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                              />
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
                          <input
                            type="checkbox"
                            checked={consent}
                            onChange={(e) => setConsent(e.target.checked)}
                            className="mt-0.5 h-4 w-4 accent-[#ed1515]"
                          />
                          <span>
                            {t.consent}{" "}
                            <Link
                              href="/privacy"
                              target="_blank"
                              className="font-semibold text-ink underline underline-offset-2"
                            >
                              {t.privacy}
                            </Link>
                            .
                          </span>
                        </label>
                        {offerWait || !s.seatsLeft ? (
                          <Button
                            className="w-full"
                            size="lg"
                            variant="dark"
                            disabled={busy || !consent || !telegram.trim()}
                            onClick={() => register(true)}
                          >
                            <Users size={16} /> {t.joinWaitlist}{" "}
                            {s.waitlist ? `(${s.waitlist})` : ""}
                          </Button>
                        ) : (
                          <Button
                            className="w-full"
                            size="lg"
                            disabled={
                              busy ||
                              !consent ||
                              !telegram.trim() ||
                              pick == null
                            }
                            onClick={() => register(false)}
                          >
                            {busy
                              ? t.booking
                              : pick == null
                                ? t.chooseFirst
                                : t.registerSeat(pick)}
                          </Button>
                        )}
                        {!busy && (!telegram.trim() || !consent) ? (
                          <p className="text-center text-[12.5px] font-medium text-muted">
                            {!telegram.trim() ? t.needTelegram : t.needConsent}
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <div className="rounded-xl bg-paper px-4 py-3 text-[14px] text-muted">
                        {t.regClosed}
                      </div>
                    )}
                  </div>
                  <p className="mt-4 text-[12.5px] text-muted">{t.questions}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

/** Telegram can only message people who pressed Start in the bot — this walks the student through it. */
function TelegramConnect({
  link,
  onLinked,
  onLink,
}: {
  link: string | null;
  onLinked: (v: boolean) => void;
  onLink: (l: string | null) => void;
}) {
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState("");
  const check = async (quiet = false) => {
    setChecking(true);
    const r = await fetch("/api/mock-sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "tg-check" }),
    });
    const d = await r.json().catch(() => ({}));
    setChecking(false);
    if (d.linked) onLinked(true);
    else {
      onLink(d.link ?? null);
      if (!quiet)
        setNote(
          "Not connected yet — open the bot and press Start, then try again.",
        );
    }
  };
  useEffect(() => {
    if (link) return;
    fetch("/api/mock-sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "tg-check" }),
    })
      .then((r) => r.json())
      .then((d) => (d.linked ? onLinked(true) : onLink(d.link ?? null)))
      .catch(() => {});
  }, [link, onLinked, onLink]);
  return (
    <div className="mb-4 rounded-2xl border border-line bg-paper p-4">
      <div className="flex items-start gap-3">
        <span className="on-color grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#3a3b40] text-white">
          <Send size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-bold">
            Turn on Telegram reminders
          </div>
          <p className="mt-0.5 text-[12.5px] text-muted">
            Telegram only lets us message you after you press <b>Start</b> in
            our bot. It takes 5 seconds.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={link ?? "#"}
              target="_blank"
              rel="noreferrer"
              aria-disabled={!link}
              className={cx(
                "on-color inline-flex h-9 items-center gap-2 rounded-xl bg-[#3a3b40] px-4 text-[13px] font-semibold text-white transition hover:brightness-110",
                !link && "pointer-events-none opacity-50",
              )}
            >
              <Send size={14} /> 1. Open bot &amp; press Start
            </a>
            <Button
              size="sm"
              variant="outline"
              disabled={checking}
              onClick={() => check()}
            >
              {checking ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Check size={14} />
              )}{" "}
              2. I pressed Start
            </Button>
          </div>
          {note ? <p className="mt-2 text-[12px] text-amber">{note}</p> : null}
        </div>
      </div>
    </div>
  );
}
