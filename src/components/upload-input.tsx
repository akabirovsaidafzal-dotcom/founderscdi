"use client";

import { useState } from "react";
import { inputClass } from "./ui";
import { UploadButton } from "./upload-button";

/** A form input (for server-action forms) with an Upload button that fills in the file URL. */
export function UploadInput({ name, defaultValue, placeholder, accept, blob }: { name: string; defaultValue?: string; placeholder?: string; accept: string; blob: boolean }) {
  const [v, setV] = useState(defaultValue ?? "");
  return (
    <div className="flex items-start gap-2">
      <input name={name} value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} className={inputClass} />
      <UploadButton accept={accept} blob={blob} onUploaded={setV} />
    </div>
  );
}
