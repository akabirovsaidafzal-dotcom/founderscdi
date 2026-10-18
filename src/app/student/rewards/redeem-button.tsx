"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { redeemReward } from "./actions";

export function RedeemButton({ rewardId, disabled, cost }: { rewardId: string; disabled: boolean; cost: number }) {
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (msg) return <p className="text-[12.5px] font-semibold text-green">{msg}</p>;
  if (confirm)
    return (
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await redeemReward(rewardId);
              setMsg(r.error ?? "Requested! Founders will confirm soon.");
            })
          }
        >
          Spend {cost}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
          Cancel
        </Button>
      </div>
    );
  return (
    <Button size="sm" variant={disabled ? "soft" : "dark"} disabled={disabled} onClick={() => setConfirm(true)} className="w-full">
      {disabled ? "Not enough points yet" : "Redeem"}
    </Button>
  );
}
