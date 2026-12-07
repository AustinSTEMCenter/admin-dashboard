"use client";

import { useConvexAuth, useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import { DONE_VISIBLE_DAYS } from "@/convex/constants";
import type { Doc } from "@/convex/_generated/dataModel";

export const TASKS_CONFIGURED = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

export type Task = Doc<"tasks">;
export type TeamMember = Doc<"users">;

export type Board =
  | { state: "loading" | "signed_out" | "not_allowed" }
  | { state: "ready"; tasks: Task[]; users: TeamMember[]; me: TeamMember };

const DAY_MS = 24 * 60 * 60 * 1000;

/** Rounded to the day so the query argument stays stable between renders. */
function doneSince() {
  return Math.floor(Date.now() / DAY_MS) * DAY_MS - DONE_VISIBLE_DAYS * DAY_MS;
}

/** Live board data. Only call inside ConvexClientProvider (check TASKS_CONFIGURED first). */
export function useBoard(): Board {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const allowed = useQuery(api.users.canUseTasks, isAuthenticated ? {} : "skip");
  const args = allowed ? {} : "skip";
  const me = useQuery(api.users.me, args);
  const tasks = useQuery(api.tasks.board, allowed ? { doneSince: doneSince() } : "skip");
  const users = useQuery(api.users.list, args);

  if (isLoading) {
    return { state: "loading" };
  }

  if (!isAuthenticated) {
    return { state: "signed_out" };
  }

  if (allowed === false) {
    return { state: "not_allowed" };
  }

  return me && tasks && users ? { state: "ready", tasks, users, me } : { state: "loading" };
}

const DUE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

export function formatDue(dueDate: string | undefined, todayKey: string, done: boolean) {
  if (!dueDate) {
    return { label: "No due date", overdue: false, today: false };
  }

  const [year, month, day] = dueDate.split("-").map(Number);
  const overdue = !done && dueDate < todayKey;
  const today = dueDate === todayKey;

  return {
    label: today ? "Due today" : `Due ${DUE.format(new Date(year, month - 1, day))}${overdue ? " · overdue" : ""}`,
    overdue,
    today,
  };
}

/** Soonest due first; tasks without a due date go last. */
export function byDueDate(a: Task, b: Task) {
  return (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || a._creationTime - b._creationTime;
}

export const BOARD_MESSAGES = {
  not_configured: {
    title: "The task board isn't set up yet",
    message: "Tasks will appear here once the board's database is connected.",
  },
  not_allowed: {
    title: "The task board is limited to the core team for now",
    message: "Ask Joseph to add you if you need access.",
  },
  signed_out: {
    title: "The task board couldn't confirm your sign-in",
    message: "Reload the page. If it keeps happening, let Joseph know.",
  },
};
