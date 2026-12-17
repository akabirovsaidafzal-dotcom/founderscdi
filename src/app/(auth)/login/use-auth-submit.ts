"use client";

import { useCallback, useRef, useState } from "react";
import type { AuthState } from "../actions";

export type SubmitState = (NonNullable<AuthState> & { network?: boolean }) | undefined;

const TIMEOUT_MS = 20000;
export const OFFLINE_MSG = "You seem to be offline. Check your internet and press Try again — what you typed is kept.";
export const NETWORK_MSG = "We couldn't reach Founders CDI. Press Try again — what you typed is kept.";
export const SLOW_MSG = "This is taking too long. Press Try again — what you typed is kept.";

/*
 * Calls a sign-in/register server action from an onSubmit handler instead of <form action>.
 * React 19 resets every field of a form after a <form action={fn}> submission finishes —
 * failed ones too — which wiped what students had typed (the "it deletes what I typed" bug).
 * Called this way nothing is reset, a second click is ignored while one is in flight,
 * and a network failure or timeout becomes a message with a Retry instead of an error screen.
 */
export function useAuthSubmit(action: (prev: AuthState, form: FormData) => Promise<AuthState>) {
  const [state, setState] = useState<SubmitState>(undefined);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);

  const run = useCallback(
    async (fd: FormData) => {
      if (busy.current) return undefined;
      busy.current = true;
      setPending(true);
      let result: SubmitState;
      try {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const slow = new Promise<"slow">((r) => (timer = setTimeout(() => r("slow"), TIMEOUT_MS)));
        const r = await Promise.race([action(undefined, fd), slow]);
        clearTimeout(timer);
        result = r === "slow" ? { error: SLOW_MSG, network: true } : (r ?? undefined);
      } catch {
        result = { error: typeof navigator !== "undefined" && navigator.onLine === false ? OFFLINE_MSG : NETWORK_MSG, network: true };
      }
      setState(result);
      // stay "busy" while the browser is leaving for the app after a successful sign-in
      if (!result?.ok) {
        busy.current = false;
        setPending(false);
      }
      return result;
    },
    [action],
  );

  return { state, setState, pending: pending || !!state?.ok, run };
}
