import Link from "next/link";
import type { StudentRow } from "@/lib/staff";
import { FLAG_LABEL } from "@/lib/staff";
import { relTime } from "@/lib/dates";
import { Avatar, Badge, BandPill, Table, Td, cx } from "./ui";

export function StudentsTable({ rows, showTeacher }: { rows: StudentRow[]; showTeacher?: boolean }) {
  const arrow = (v: number | null) => (v === null ? null : v >= 0.5 ? <span className="text-[11px] font-bold text-green">▲</span> : v <= -0.5 ? <span className="text-[11px] font-bold text-red-600">▼</span> : null);
  return (
    <Table head={["Student", ...(showTeacher ? ["Teacher"] : []), "Listening", "Reading", "Writing", "Target", "Plan", "Last active", "Flags"]}>
      {rows.map((s) => (
        <tr key={s.id} className={cx(s.status === "suspended" && "opacity-50")}>
          <Td>
            <Link href={`/teacher/students/${s.id}`} className="flex items-center gap-3">
              <Avatar name={s.fullName} size={34} />
              <span>
                <span className="block font-semibold hover:text-red">{s.fullName}</span>
                <span className="block text-[12px] text-muted">
                  {s.publicId}
                  {s.groupName ? ` · ${s.groupName}` : ""}
                  {!s.isFounders ? " · external" : ""}
                </span>
              </span>
            </Link>
          </Td>
          {showTeacher ? <Td className="text-muted">{s.teacherName ?? "—"}</Td> : null}
          {(["listening", "reading", "writing"] as const).map((k) => (
            <Td key={k}>
              <span className="flex items-center gap-1">
                <BandPill band={s.bands[k]} size="sm" />
                {arrow(s.trend[k])}
              </span>
            </Td>
          ))}
          <Td className="tabular">{s.targetBand?.toFixed(1) ?? "—"}</Td>
          <Td className="tabular text-muted">{s.planDue ? `${Math.round((s.planDone / s.planDue) * 100)}%` : "—"}</Td>
          <Td className="whitespace-nowrap text-muted">{s.lastActiveAt ? relTime(s.lastActiveAt) : "never"}</Td>
          <Td>
            <div className="flex flex-wrap gap-1">
              {s.pendingWriting ? <Badge tone="blue">{s.pendingWriting} writing</Badge> : null}
              {s.flags.map((f) => (
                <Badge key={f} tone={FLAG_LABEL[f]?.tone ?? "neutral"}>
                  {FLAG_LABEL[f]?.label ?? f}
                </Badge>
              ))}
            </div>
          </Td>
        </tr>
      ))}
    </Table>
  );
}
