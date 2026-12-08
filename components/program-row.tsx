import Link from "next/link";

import { formatProgramDates } from "@/lib/format";
import type { Program } from "@/lib/givebutter";
import { cn } from "@/lib/utils";

/** One program with its seats-filled bar; links to its roster. */
export function ProgramRow({ program, selected = false }: { program: Program; selected?: boolean }) {
  const { capacity, sold } = program;
  const full = capacity !== null && sold >= capacity;
  const percent = capacity ? Math.min(100, Math.round((sold / capacity) * 100)) : 0;

  return (
    <Link
      href={`/programs?program=${program.id}#roster`}
      aria-current={selected ? "true" : undefined}
      className={cn(
        "block border-t border-border px-4 py-3.5 transition-colors first:border-t-0 hover:bg-secondary",
        selected && "bg-secondary",
      )}
    >
      <span className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-sm font-semibold">{program.title}</span>
        <span className="shrink-0 font-mono text-xs">
          {sold}
          {capacity !== null ? ` / ${capacity}` : null}
        </span>
      </span>
      <span className="my-2 block h-2 bg-muted" aria-hidden="true">
        <span
          className={cn("block h-2", full ? "bg-destructive" : "bg-chart-1")}
          style={{ width: `${percent}%` }}
        />
      </span>
      {program.groups.length > 1 ? (
        <span className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {program.groups.map((group) => (
            <span key={group.name} className={group.signups.length === 0 ? "text-muted-foreground" : undefined}>
              {group.name} <span className="font-mono font-semibold">{group.signups.length}</span>
            </span>
          ))}
        </span>
      ) : null}
      <span className="flex justify-between gap-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
        <span>{formatProgramDates(program.startAt, program.endAt)}</span>
        {full ? (
          <span className="font-semibold text-destructive">Full</span>
        ) : program.newThisWeek > 0 ? (
          <span>+{program.newThisWeek} this week</span>
        ) : null}
      </span>
    </Link>
  );
}
