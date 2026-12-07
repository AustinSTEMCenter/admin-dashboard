import Link from "next/link";
import {
  FileSpreadsheet,
  FileText,
  FolderOpen,
  MapPin,
  Ticket,
} from "lucide-react";

import { EmptyState, PageHeading, Section, Stat } from "@/components/dashboard-ui";
import { ProgramRow } from "@/components/program-row";
import { MyTasks, TaskStats } from "@/components/tasks/home-tasks";
import { getPrograms, type ProgramsResult } from "@/lib/givebutter";
import {
  getGoogleWorkspaceData,
  type GoogleCalendarEvent,
  type GoogleDataResult,
  type GoogleDriveFile,
} from "@/lib/google-workspace";
import { chicagoDayKey, getWeekDays, TIME_ZONE, type WeekDay } from "@/lib/week";
import { cn } from "@/lib/utils";

const CALENDAR_URL = "https://calendar.google.com";
const DRIVE_URL = "https://drive.google.com";

function GoogleConnectionNotice({
  service,
  status,
}: {
  service: string;
  status: Exclude<GoogleDataResult<unknown>["status"], "connected">;
}) {
  const title =
    status === "needs_reconnect"
      ? `${service} needs to be reconnected`
      : `${service} is not connected`;

  const message =
    status === "needs_reconnect"
      ? "Your Google connection expired and could not be refreshed. Reconnect your account to resume loading data."
      : status === "needs_permission"
        ? "Google did not grant the required read-only permission. Confirm the Calendar and Drive APIs are enabled, then reconnect your account."
        : status === "unavailable"
          ? "Google could not be reached right now. Please try again in a moment."
          : "Connect your Google account to securely show your own data in this dashboard.";

  return (
    <EmptyState title={title} message={message}>
      {status !== "unavailable" ? (
        <Link
          href="/account"
          className="mt-4 bg-primary px-4 py-2 text-xs font-semibold uppercase tracking-widest text-primary-foreground transition-opacity hover:opacity-90"
        >
          {status === "needs_reconnect" ? "Reconnect Google" : "Connect Google data"}
        </Link>
      ) : null}
    </EmptyState>
  );
}

function groupEventsByDay(events: GoogleCalendarEvent[], days: WeekDay[]) {
  const grouped = new Map<string, GoogleCalendarEvent[]>(days.map((day) => [day.key, []]));
  const sundayKey = days[0].key;

  for (const event of events) {
    let key = event.start.date ?? (event.start.dateTime ? chicagoDayKey(new Date(event.start.dateTime)) : sundayKey);

    // Ongoing events that started before this week still belong on Sunday.
    if (key < sundayKey) {
      key = sundayKey;
    }

    grouped.get(key)?.push(event);
  }

  return grouped;
}

function formatEventTime(event: GoogleCalendarEvent) {
  if (event.start.date || !event.start.dateTime) {
    return "All day";
  }

  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  }).format(new Date(event.start.dateTime));
}

/** Whether an event is happening at any point on the given Chicago day. */
function isOnDay(event: GoogleCalendarEvent, dayKey: string) {
  const startKey =
    event.start.date ?? (event.start.dateTime ? chicagoDayKey(new Date(event.start.dateTime)) : dayKey);

  if (startKey > dayKey) {
    return false;
  }

  // All-day end dates are exclusive.
  if (event.end.date) {
    return event.end.date > dayKey;
  }

  return event.end.dateTime ? chicagoDayKey(new Date(event.end.dateTime)) >= dayKey : startKey === dayKey;
}

function eventsTodayStat(calendar: GoogleDataResult<GoogleCalendarEvent[]>, today: GoogleCalendarEvent[]) {
  if (calendar.status !== "connected") {
    return { value: "—", note: "Calendar not connected" };
  }

  const now = Date.now();
  const next = today.find(
    (event) => event.start.dateTime && new Date(event.start.dateTime).getTime() > now,
  );

  return {
    value: String(today.length),
    note: next
      ? `Next: ${formatEventTime(next)} · ${next.title || "Untitled event"}`
      : today.length > 0
        ? "Nothing else scheduled today"
        : "Nothing on your calendar",
  };
}

function EventChip({ event }: { event: GoogleCalendarEvent }) {
  return (
    <a
      href={event.htmlLink ?? CALENDAR_URL}
      target="_blank"
      rel="noreferrer"
      className="block bg-secondary px-2 py-1.5 transition-colors hover:bg-accent"
    >
      <span className="block text-xs font-semibold">{event.title || "Untitled event"}</span>
      <span className="mt-0.5 block font-mono text-[10px] uppercase text-muted-foreground">
        {formatEventTime(event)}
      </span>
      {event.location ? (
        <span className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-muted-foreground">
          <MapPin className="size-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{event.location}</span>
        </span>
      ) : null}
    </a>
  );
}

function CalendarWeekView({
  days,
  grouped,
}: {
  days: WeekDay[];
  grouped: Map<string, GoogleCalendarEvent[]>;
}) {
  return (
    <>
      {/* Week grid on tablet and up */}
      <div className="mt-5 hidden overflow-hidden border border-border md:grid md:grid-cols-7 md:divide-x md:divide-border">
        {days.map((day) => (
          <div
            key={day.key}
            className={cn(
              "flex min-h-44 min-w-0 flex-col p-2",
              day.isToday && "bg-secondary/40",
              day.isPast && "opacity-60",
            )}
          >
            <p className="px-1 pb-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              <span className={cn(day.isToday && "font-semibold text-destructive")}>
                {day.weekday} {day.dayLabel}
                {day.isToday ? " · Today" : null}
              </span>
            </p>
            <div className="flex flex-col gap-1.5">
              {(grouped.get(day.key) ?? []).map((event) => (
                <EventChip key={event.id} event={event} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Stacked days on phones */}
      <div className="mt-5 divide-y divide-border border border-border md:hidden">
        {days.map((day) => {
          const events = grouped.get(day.key) ?? [];

          return (
            <div
              key={day.key}
              className={cn(
                "flex gap-3 px-4 py-3",
                day.isToday && "bg-secondary/40",
                day.isPast && "opacity-60",
              )}
            >
              <p className="w-16 shrink-0 pt-1 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                <span className={cn("block", day.isToday && "font-semibold text-destructive")}>
                  {day.isToday ? "Today" : day.weekday}
                </span>
                {day.dayLabel}
              </p>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                {events.length > 0 ? (
                  events.map((event) => <EventChip key={event.id} event={event} />)
                ) : (
                  <p className="pt-1.5 text-xs text-muted-foreground">No events</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function formatModifiedTime(modifiedTime?: string) {
  if (!modifiedTime) {
    return "Recently";
  }

  const differenceInHours = Math.max(
    0,
    Math.round((Date.now() - new Date(modifiedTime).getTime()) / (60 * 60 * 1000)),
  );

  if (differenceInHours < 1) {
    return "This hour";
  }

  if (differenceInHours < 24) {
    return `${differenceInHours}h ago`;
  }

  return `${Math.round(differenceInHours / 24)}d ago`;
}

function DriveFileIcon({ mimeType }: { mimeType: string }) {
  if (mimeType === "application/vnd.google-apps.folder") {
    return <FolderOpen className="size-4 shrink-0 text-chart-3" aria-hidden="true" />;
  }

  if (mimeType === "application/vnd.google-apps.spreadsheet") {
    return <FileSpreadsheet className="size-4 shrink-0 text-chart-4" aria-hidden="true" />;
  }

  return <FileText className="size-4 shrink-0 text-chart-1" aria-hidden="true" />;
}

function DriveContent({ drive }: { drive: GoogleDataResult<GoogleDriveFile[]> }) {
  if (drive.status !== "connected") {
    return <GoogleConnectionNotice service="Google Drive" status={drive.status} />;
  }

  if (drive.data.length === 0) {
    return (
      <EmptyState
        icon={FolderOpen}
        title="No Drive files found"
        message="Files that you can access in Google Drive will appear here."
      />
    );
  }

  return (
    <div className="mt-5 grid gap-x-6 border-b border-border md:grid-cols-2">
      {drive.data.map((file) => (
        <a
          key={file.id}
          href={file.webViewLink ?? `https://drive.google.com/open?id=${file.id}`}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-11 min-w-0 items-center gap-3 border-t border-border py-2.5 transition-colors hover:bg-secondary"
        >
          <DriveFileIcon mimeType={file.mimeType} />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">
            {file.name || "Untitled file"}
          </span>
          <span className="shrink-0 font-mono text-[11px] uppercase text-muted-foreground">
            {formatModifiedTime(file.modifiedTime)}
          </span>
        </a>
      ))}
    </div>
  );
}

function SignupsContent({ programs }: { programs: ProgramsResult }) {
  if (programs.status !== "connected") {
    return (
      <EmptyState
        icon={Ticket}
        title={programs.status === "unavailable" ? "Givebutter could not be reached" : "Givebutter isn't connected yet"}
        message={
          programs.status === "unavailable"
            ? "Please try again in a moment."
            : "Seats filled for each program will appear here once Givebutter is connected."
        }
      />
    );
  }

  const open = programs.programs.filter((program) => !program.isPast);

  if (open.length === 0) {
    return (
      <EmptyState icon={Ticket} title="No open programs" message="Active Givebutter events will appear here." />
    );
  }

  return (
    <div className="mt-5 border border-border">
      {open.slice(0, 5).map((program) => (
        <ProgramRow key={program.id} program={program} />
      ))}
    </div>
  );
}

function signupsStat(programs: ProgramsResult) {
  if (programs.status !== "connected") {
    return { value: "—", note: programs.status === "unavailable" ? "Givebutter unavailable" : "Givebutter not connected yet" };
  }

  const open = programs.programs.filter((program) => !program.isPast);
  const withNew = open.filter((program) => program.newThisWeek > 0);

  return {
    value: String(open.reduce((total, program) => total + program.newThisWeek, 0)),
    note:
      withNew.length > 0
        ? `this week, across ${withNew.length} ${withNew.length === 1 ? "program" : "programs"}`
        : "none in the last 7 days",
  };
}

export default async function Dashboard() {
  const [workspace, programs] = await Promise.all([getGoogleWorkspaceData(), getPrograms()]);
  const signups = signupsStat(programs);
  const days = getWeekDays();
  const today = days.find((day) => day.isToday) ?? days[0];
  const grouped = groupEventsByDay(
    workspace.calendar.status === "connected" ? workspace.calendar.data : [],
    days,
  );
  const eventsToday = eventsTodayStat(
    workspace.calendar,
    workspace.calendar.status === "connected"
      ? workspace.calendar.data.filter((event) => isOnDay(event, today.key))
      : [],
  );
  const heading = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: TIME_ZONE,
  }).format(new Date());

  return (
    <>
      <PageHeading title={heading} detail="Here is what needs you today." />

      <section
        aria-label="Today"
        className="grid grid-cols-2 gap-px border border-border bg-border lg:grid-cols-4"
      >
        <TaskStats />
        <Stat label="Events today" value={eventsToday.value} note={eventsToday.note} href={CALENDAR_URL} />
        <Stat label="New signups" value={signups.value} note={signups.note} href="/programs" />
      </section>

      <Section
        index="01"
        title="This week"
        detail="Sunday through Saturday, from your Google Calendar."
        action={{ href: CALENDAR_URL, label: "Open Calendar" }}
      >
        {workspace.calendar.status === "connected" ? (
          <CalendarWeekView days={days} grouped={grouped} />
        ) : (
          <GoogleConnectionNotice service="Google Calendar" status={workspace.calendar.status} />
        )}
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section
          index="02"
          title="My tasks"
          detail="Open tasks assigned to you, soonest first."
          action={{ href: "/tasks", label: "Open board" }}
        >
          <MyTasks />
        </Section>

        <Section
          index="03"
          title="Program signups"
          detail="Open programs on Givebutter."
          action={{ href: "/programs", label: "All programs" }}
        >
          <SignupsContent programs={programs} />
        </Section>
      </div>

      <Section
        index="04"
        title="Recent Drive files"
        detail="Your eight most recently modified files."
        action={{ href: DRIVE_URL, label: "Open Drive" }}
      >
        <DriveContent drive={workspace.drive} />
      </Section>
    </>
  );
}
