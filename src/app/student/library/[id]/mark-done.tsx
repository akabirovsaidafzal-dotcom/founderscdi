"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui";
import { markLibraryDone } from "./actions";

export function MarkDone({ itemId, done }: { itemId: string; done: boolean }) {
  const [isDone, setDone] = useState(done);
  const [pending, start] = useTransition();
  return (
    <Button
      variant={isDone ? "soft" : "dark"}
      disabled={isDone || pending}
      onClick={() =>
        start(async () => {
          await markLibraryDone(itemId);
          setDone(true);
        })
      }
    >
      <Check size={16} /> {isDone ? "Completed" : "Mark as completed"}
    </Button>
  );
}
