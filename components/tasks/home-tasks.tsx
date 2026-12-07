"use client";

import Link from "next/link";
import { ListChecks } from "lucide-react";

import { EmptyState, Stat } from "@/components/dashboard-ui";
import { STATUSES } from "@/convex/constants";
import { cn } from "@/lib/utils";
import { chicagoDayKey } from "@/lib/week";

import { BOARD_MESSAGES, byDueDate, formatDue, TASKS_CONFIGURED, useBoard, type Task } from "./use-board";

function useMyOpenTasks() {
  const board = useBoard();

  if (board.state !== "ready") {
    return { state: board.state, tasks: [] as Task[] };
  }

  return {
    state: board.state,
    tasks: board.tasks
      .filter((task) => task.assigneeId === board.me._id && task.status !== "done")
      .sort(byDueDate),
  };
}

function PendingStats({ note }: { note: string }) {
  return (
    <>
      <Stat label="Overdue" value="—" note={note} href="/tasks" />
      <Stat label="Due today" value="—" note={note} href="/tasks" />
    </>
  );
}

function LiveStats() {
  const { state, tasks } = useMyOpenTasks();

  if (state !== "ready") {
    return <PendingStats note={state === "loading" ? "Loading…" : "Task board unavailable"} />;
  }

  const today = chicagoDayKey(new Date());
  const overdue = tasks.filter((task) => task.dueDate && task.dueDate < today);
  const dueToday = tasks.filter((task) => task.dueDate === today);

  return (
    <>
      <Stat
        label="Overdue"
        value={String(overdue.length)}
        note={overdue[0]?.title ?? "Nothing overdue"}
        href="/tasks"
        alert={overdue.length > 0}
      />
      <Stat
        label="Due today"
        value={String(dueToday.length)}
        note={`of your ${tasks.length} open ${tasks.length === 1 ? "task" : "tasks"}`}
        href="/tasks"
      />
    </>
  );
}

/** The "Overdue" and "Due today" cells of Home's today strip. */
export function TaskStats() {
  return TASKS_CONFIGURED ? <LiveStats /> : <PendingStats note="Task board not set up yet" />;
}

function LiveList() {
  const { state, tasks } = useMyOpenTasks();
  const today = chicagoDayKey(new Date());

  if (state === "loading") {
    return <p className="mt-5 text-sm text-muted-foreground">Loading your tasks…</p>;
  }

  if (state === "signed_out" || state === "not_allowed") {
    return <EmptyState icon={ListChecks} {...BOARD_MESSAGES[state]} />;
  }

  if (tasks.length === 0) {
    return (
      <EmptyState
        icon={ListChecks}
        title="No open tasks assigned to you"
        message="Tasks assigned to you on the board will appear here."
      />
    );
  }

  return (
    <div className="mt-5 border border-border">
      {tasks.slice(0, 6).map((task) => {
        const due = formatDue(task.dueDate, today, false);

        return (
          <Link
            key={task._id}
            href={`/tasks?task=${task._id}`}
            className="flex min-h-11 items-center gap-3 border-t border-border px-4 py-3 transition-colors first:border-t-0 hover:bg-secondary"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{task.title}</span>
              <span className="mt-0.5 block font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                {task.area ? `${task.area} · ` : null}
                <span className={cn(due.overdue && "font-semibold text-destructive")}>{due.label}</span>
              </span>
            </span>
            <span className="shrink-0 border border-foreground/30 px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-wider">
              {STATUSES.find((status) => status.id === task.status)?.label}
            </span>
          </Link>
        );
      })}
      {tasks.length > 6 ? (
        <Link href="/tasks" className="block border-t border-border px-4 py-3 text-[13px] underline">
          {tasks.length - 6} more on the board
        </Link>
      ) : null}
    </div>
  );
}

/** Home's "My tasks" card body. */
export function MyTasks() {
  return TASKS_CONFIGURED ? (
    <LiveList />
  ) : (
    <EmptyState icon={ListChecks} {...BOARD_MESSAGES.not_configured} />
  );
}
