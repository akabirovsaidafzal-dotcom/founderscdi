"use client";

import { ErrorScreen } from "@/components/recover";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>
        <ErrorScreen error={error} onRetry={() => window.location.reload()} />
      </body>
    </html>
  );
}
