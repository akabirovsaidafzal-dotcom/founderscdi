import { readFlash } from "@/lib/flash";
import { Notice } from "./ui";

export async function FlashNotice() {
  const f = await readFlash();
  if (!f) return null;
  return (
    <Notice tone={f.tone ?? "green"} title={f.title} className="mb-4">
      {f.body} {f.secret ? <b className="select-all rounded bg-white/70 px-1.5 py-0.5 font-mono">{f.secret}</b> : null}
    </Notice>
  );
}
