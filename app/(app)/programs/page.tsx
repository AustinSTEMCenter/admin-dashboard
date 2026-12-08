import { Ticket } from "lucide-react";

import { EmptyState, PageHeading, Section } from "@/components/dashboard-ui";
import { ProgramRow } from "@/components/program-row";
import { formatProgramDates, formatProgramTime, formatShortDate } from "@/lib/format";
import { getPrograms, type Program, type ProgramGroup, type Signup, type TicketType } from "@/lib/givebutter";

const CLUB_LIST = new Intl.ListFormat("en-US", { type: "conjunction" });

const ACTION_CLASS =
  "inline-flex min-h-11 items-center border border-foreground/40 px-3.5 text-xs font-semibold uppercase tracking-widest whitespace-nowrap transition-colors hover:bg-foreground hover:text-background";

function Summary({ label, value, note, alert = false }: { label: string; value: React.ReactNode; note: string; alert?: boolean }) {
  return (
    <div className="bg-card px-5 py-4">
      <span className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className={alert ? "block text-3xl font-semibold leading-tight text-destructive" : "block text-3xl font-semibold leading-tight"}>
        {value}
      </span>
      <span className="block text-[13px] text-muted-foreground">{note}</span>
    </div>
  );
}

function TicketTypes({ ticketTypes }: { ticketTypes: TicketType[] }) {
  return (
    <ul className="mt-3 grid gap-x-6 border-b border-border sm:grid-cols-2">
      {ticketTypes.map((type) => (
        <li key={type.id} className="flex items-baseline justify-between gap-3 border-t border-border py-2 text-[13px]">
          <span className="min-w-0">{type.option}</span>
          <span className="shrink-0 font-mono text-xs">
            {type.sold}
            {type.capacity !== null ? ` / ${type.capacity}` : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

function SignupTable({ signups }: { signups: Signup[] }) {
  return (
    <div className="mt-4 overflow-x-auto border border-border">
      <table className="w-full min-w-[640px] border-collapse text-[13px]">
        <thead>
          <tr className="text-left font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            {["Student", "Age", "Grown-up", "Ticket", "Signed up", "Notes from form"].map((heading) => (
              <th key={heading} scope="col" className="whitespace-nowrap px-3.5 py-2.5 font-medium">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {signups.map((signup) => (
            <tr key={signup.id} className="border-t border-border align-top">
              <th scope="row" className="whitespace-nowrap px-3.5 py-3 text-left font-semibold">
                {signup.student}
              </th>
              <td className="px-3.5 py-3">{signup.age}</td>
              <td className="px-3.5 py-3">
                <span className="block whitespace-nowrap">{signup.adult}</span>
                <span className="block text-xs text-muted-foreground">{signup.email}</span>
              </td>
              <td className="min-w-32 px-3.5 py-3">{signup.option}</td>
              <td className="whitespace-nowrap px-3.5 py-3 font-mono text-xs">{formatShortDate(signup.signedUpAt)}</td>
              <td className={signup.notes ? "min-w-44 px-3.5 py-3" : "px-3.5 py-3 text-muted-foreground"}>
                {signup.notes || "None"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One club's roster, or the whole roster when the program isn't split into clubs. */
function RosterGroup({ group }: { group: ProgramGroup }) {
  const count = group.signups.length;

  if (!group.name) {
    return (
      <>
        {group.ticketTypes.length > 1 ? <TicketTypes ticketTypes={group.ticketTypes} /> : null}
        {count === 0 ? (
          <EmptyState icon={Ticket} title="No signups yet" message="Tickets sold for this program will appear here." />
        ) : (
          <SignupTable signups={group.signups} />
        )}
      </>
    );
  }

  return (
    <section className="mt-7 border-t-2 border-foreground pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-base font-semibold">{group.name}</h3>
        <span className={count === 0 ? "font-mono text-xs text-muted-foreground" : "font-mono text-xs font-semibold"}>
          {count} {count === 1 ? "student" : "students"}
        </span>
      </div>
      {group.ticketTypes.length > 0 ? <TicketTypes ticketTypes={group.ticketTypes} /> : null}
      {count === 0 ? (
        <p className="mt-4 border border-dashed border-border px-4 py-5 text-center text-sm text-muted-foreground">
          No one has signed up for {group.name} yet.
        </p>
      ) : (
        <SignupTable signups={group.signups} />
      )}
    </section>
  );
}

function Roster({ program }: { program: Program }) {
  const time = formatProgramTime(program.startAt, program.endAt);
  const detail = [formatProgramDates(program.startAt, program.endAt), time].filter(Boolean).join(" · ");

  return (
    <section id="roster" className="min-w-0 flex-[999_1_560px] scroll-mt-4 border border-border border-t-2 border-t-foreground bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold uppercase tracking-widest">{program.title}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
          {program.groups.length > 1 ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {program.groups.length} separate rosters: {CLUB_LIST.format(program.groups.map((group) => group.name ?? ""))}.
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/programs/${program.id}/export`} className={ACTION_CLASS}>
            Export CSV
          </a>
          <a href={program.url} target="_blank" rel="noreferrer" className={ACTION_CLASS}>
            Open in Givebutter
          </a>
        </div>
      </div>

      {program.groups.map((group) => (
        <RosterGroup key={group.name ?? "all"} group={group} />
      ))}
      <p className="mt-3.5 text-xs text-muted-foreground">Read-only: refunds and edits happen in Givebutter.</p>
    </section>
  );
}

export default async function ProgramsPage({
  searchParams,
}: {
  searchParams: Promise<{ program?: string }>;
}) {
  const [{ program: selectedId }, result] = await Promise.all([searchParams, getPrograms()]);

  if (result.status !== "connected") {
    return (
      <>
        <PageHeading title="Programs" detail="Signups from Givebutter." />
        <Section title="Open programs" detail="Seats filled and rosters for each program.">
          <EmptyState
            icon={Ticket}
            title={result.status === "unavailable" ? "Givebutter could not be reached" : "Givebutter isn't connected yet"}
            message={
              result.status === "unavailable"
                ? "Please try again in a moment."
                : "Program signups will appear here once Givebutter is connected."
            }
          />
        </Section>
      </>
    );
  }

  const current = result.programs.filter((program) => !program.isPast);
  const past = result.programs.filter((program) => program.isPast).reverse();
  const selected =
    result.programs.find((program) => String(program.id) === selectedId) ?? current[0] ?? past[0];
  // Programs without a seat limit are left out so the totals stay comparable.
  const capped = current.filter((program) => program.capacity !== null);
  const sold = capped.reduce((total, program) => total + program.sold, 0);
  const capacity = capped.reduce((total, program) => total + (program.capacity ?? 0), 0);
  const full = current.filter((program) => program.capacity !== null && program.sold >= program.capacity);

  return (
    <>
      <PageHeading title="Programs" detail="Signups from Givebutter. Refreshes every five minutes." />

      <section aria-label="Summary" className="grid grid-cols-2 gap-px border border-border bg-border lg:grid-cols-4">
        <Summary label="Open programs" value={current.length} note={`${past.length} finished`} />
        <Summary
          label="Seats filled"
          value={
            <>
              {sold} {capacity > 0 ? <span className="text-lg text-muted-foreground">/ {capacity}</span> : null}
            </>
          }
          note={capacity > 0 ? `${Math.max(0, capacity - sold)} still open` : "No seat limits set"}
        />
        <Summary
          label="Signups this week"
          value={current.reduce((total, program) => total + program.newThisWeek, 0)}
          note="in the last 7 days"
        />
        <Summary
          label="Full"
          value={full.length}
          note={full.map((program) => program.title).join(", ") || "Every program has seats"}
          alert={full.length > 0}
        />
      </section>

      <div className="flex flex-wrap items-start gap-6">
        <section className="min-w-0 flex-[1_1_340px] border border-border border-t-2 border-t-foreground bg-card p-5 sm:p-6">
          <h2 className="text-sm font-semibold uppercase tracking-widest">Open programs</h2>
          <p className="mt-1 text-xs text-muted-foreground">Pick a program to see its roster.</p>
          {current.length > 0 ? (
            <div className="mt-5 border border-border">
              {current.map((program) => (
                <ProgramRow key={program.id} program={program} selected={program.id === selected?.id} />
              ))}
            </div>
          ) : (
            <p className="mt-5 text-sm text-muted-foreground">No programs are open right now.</p>
          )}
          {past.length > 0 ? (
            <details className="mt-4" open={selected?.isPast}>
              <summary className="min-h-11 cursor-pointer py-3 text-[13px] underline">
                Finished programs ({past.length})
              </summary>
              <div className="border border-border">
                {past.map((program) => (
                  <ProgramRow key={program.id} program={program} selected={program.id === selected?.id} />
                ))}
              </div>
            </details>
          ) : null}
        </section>

        {selected ? <Roster program={selected} /> : null}
      </div>
    </>
  );
}
