import {
  FileSpreadsheet,
  FileText,
  FolderOpen,
  MapPin,
  Ticket,
} from "lucide-react";

import { ConnectGoogleButton } from "@/components/connect-google-button";
import { EmptyState, PageHeading, Section } from "@/components/dashboard-ui";
import { ProgramRow } from "@/components/program-row";
import { getPrograms, type ProgramsResult } from "@/lib/givebutter";
import type { GoogleService } from "@/lib/google-scopes";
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

const GOOGLE_SERVICES: Record<GoogleService, { name: string; optIn: string }> = {
  calendar: {
    name: "Google Calendar",
    optIn: "Optional. Connect your calendar to see your week here. The dashboard can only read your events.",
  },
  drive: {
    name: "Google Drive",
    optIn:
      "Optional. Connect Drive to list your recently modified files here. The dashboard can only see file names and dates, never what is inside a file.",
  },
};

function GoogleConnectionNotice({
  service: serviceKey,
  status,
}: {
  service: GoogleService;
  status: Exclude<GoogleDataResult<unknown>["status"], "connected">;
}) {
  const { name: service, optIn } = GOOGLE_SERVICES[serviceKey];
  const title =
    status === "needs_reconnect"
      ? `${service} needs to be reconnected`
      : `${service} is not connected`;

  const message =
    status === "needs_reconnect"
      ? "Your Google connection expired and could not be refreshed. Reconnect to resume loading data."
      : status === "needs_permission"
        ? "Google did not grant the read-only permission. Reconnect to try again."
        : status === "unavailable"
          ? "Google could not be reached right now. Please try again in a moment."
          : optIn;

  return (
    <EmptyState title={title} message={message}>
      {status !== "unavailable" ? (
        <ConnectGoogleButton
          service={serviceKey}
          label={status === "needs_connection" ? `Connect ${service}` : `Reconnect ${service}`}
        />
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

/** One line under the date: today's events and this week's signups. */
function todaySummary(
  calendar: GoogleDataResult<GoogleCalendarEvent[]>,
  today: GoogleCalendarEvent[],
  programs: ProgramsResult,
) {
  const parts: string[] = [];

  if (calendar.status === "connected") {
    const now = Date.now();
    const next = today.find(
      (event) => event.start.dateTime && new Date(event.start.dateTime).getTime() > now,
    );

    parts.push(
      today.length === 0
        ? "Nothing on your calendar today"
        : `${today.length} ${today.length === 1 ? "event" : "events"} today${next ? `, next at ${formatEventTime(next)}` : ""}`,
    );
  }

  if (programs.status === "connected") {
    const signups = programs.programs
      .filter((program) => !program.isPast)
      .reduce((total, program) => total + program.newThisWeek, 0);

    if (signups > 0) {
      parts.push(`${signups} new ${signups === 1 ? "signup" : "signups"} this week`);
    }
  }

  return parts.join(" · ") || undefined;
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
      <div className="mt-5 hidden border-t border-border md:grid md:grid-cols-7 md:divide-x md:divide-border">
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
      <div className="mt-5 divide-y divide-border border-t border-border md:hidden">
        {days.map((day) => {
          const events = grouped.get(day.key) ?? [];

          return (
            <div
              key={day.key}
              className={cn(
                "flex gap-3 px-2 py-3",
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
    return <GoogleConnectionNotice service="drive" status={drive.status} />;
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
    <div className="mt-5 border-b border-border">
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

export default async function Dashboard() {
  const [workspace, programs] = await Promise.all([getGoogleWorkspaceData(), getPrograms()]);
  const days = getWeekDays();
  const today = days.find((day) => day.isToday) ?? days[0];
  const grouped = groupEventsByDay(
    workspace.calendar.status === "connected" ? workspace.calendar.data : [],
    days,
  );
  const summary = todaySummary(
    workspace.calendar,
    workspace.calendar.status === "connected"
      ? workspace.calendar.data.filter((event) => isOnDay(event, today.key))
      : [],
    programs,
  );
  const heading = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: TIME_ZONE,
  }).format(new Date());

  return (
    <>
      <PageHeading title={heading} detail={summary} />

      <Section title="This week" action={{ href: CALENDAR_URL, label: "Open Calendar" }}>
        {workspace.calendar.status === "connected" ? (
          <CalendarWeekView days={days} grouped={grouped} />
        ) : (
          <GoogleConnectionNotice service="calendar" status={workspace.calendar.status} />
        )}
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Program signups" action={{ href: "/programs", label: "All programs" }}>
          <SignupsContent programs={programs} />
        </Section>

        <Section title="Recent Drive files" action={{ href: DRIVE_URL, label: "Open Drive" }}>
          <DriveContent drive={workspace.drive} />
        </Section>
      </div>
    </>
  );
}
