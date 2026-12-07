"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMutation } from "convex/react";
import { ListChecks, MessageSquare } from "lucide-react";

import { EmptyState, PageHeading } from "@/components/dashboard-ui";
import { api } from "@/convex/_generated/api";
import { AREAS, DONE_VISIBLE_DAYS, STATUSES, type TaskArea, type TaskStatus } from "@/convex/constants";
import { cn } from "@/lib/utils";
import { chicagoDayKey } from "@/lib/week";

import { NewTaskDialog, TaskDetailDialog } from "./task-dialog";
import {
  BOARD_MESSAGES,
  byDueDate,
  formatDue,
  TASKS_CONFIGURED,
  useBoard,
  type Board,
  type Task,
  type TeamMember,
} from "./use-board";

const FILTER =
  "inline-flex min-h-9 items-center border border-foreground/40 px-3 text-xs font-semibold uppercase tracking-widest whitespace-nowrap transition-colors aria-pressed:bg-foreground aria-pressed:text-background";
const AVATAR_COLORS = ["bg-chart-1", "bg-chart-5", "bg-[#1a7f5a]", "bg-[#8a6a14]", "bg-[#a33a17]"];

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts.at(-1)![0] : "")).toUpperCase() || "?";
}

function TaskCard({
  task,
  assignee,
  assigneeIndex,
  todayKey,
  onOpen,
}: {
  task: Task;
  assignee: TeamMember | undefined;
  assigneeIndex: number;
  todayKey: string;
  onOpen: () => void;
}) {
  const done = task.status === "done";
  const due = formatDue(task.dueDate, todayKey, done);
  const checked = task.checklist.filter((item) => item.done).length;

  return (
    <button
      type="button"
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", task._id);
        event.dataTransfer.effectAllowed = "move";
      }}
      onClick={onOpen}
      className="flex w-full cursor-pointer flex-col gap-2.5 border border-border bg-card p-3 text-left transition-colors hover:border-foreground/60"
    >
      <span className={cn("text-sm font-medium", done && "text-muted-foreground line-through")}>{task.title}</span>
      {task.area || task.checklist.length > 0 || task.commentCount > 0 ? (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
          {task.area ? (
            <span className="border border-foreground/30 px-1.5 py-0.5 text-[10px] text-foreground">{task.area}</span>
          ) : null}
          {task.checklist.length > 0 ? (
            <span>
              {checked}/{task.checklist.length} done
            </span>
          ) : null}
          {task.commentCount > 0 ? (
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="size-3" aria-hidden="true" />
              {task.commentCount}
              <span className="sr-only">comments</span>
            </span>
          ) : null}
        </span>
      ) : null}
      <span className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "font-mono text-[11px] uppercase tracking-wider text-muted-foreground",
            due.overdue && "font-semibold text-destructive",
          )}
        >
          {done ? "Done" : due.label}
        </span>
        <span
          title={assignee?.name ?? "Unassigned"}
          className={cn(
            "flex size-6 shrink-0 items-center justify-center text-[10px] font-semibold text-card",
            assignee ? AVATAR_COLORS[assigneeIndex % AVATAR_COLORS.length] : "bg-muted-foreground",
          )}
        >
          <span aria-hidden="true">{assignee ? initials(assignee.name) : "?"}</span>
          <span className="sr-only">{assignee ? `Assigned to ${assignee.name}` : "Unassigned"}</span>
        </span>
      </span>
    </button>
  );
}

function QuickAdd({ area, me }: { area: TaskArea | ""; me: TeamMember }) {
  const create = useMutation(api.tasks.create);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();

        if (title.trim() && !saving) {
          setSaving(true);
          // Keep the text if saving fails so nothing typed is lost.
          create({ title, area: area || undefined, assigneeId: me._id })
            .then(
              () => setTitle(""),
              (error: unknown) => console.error("Could not add the task", error),
            )
            .finally(() => setSaving(false));
        }
      }}
    >
      <label>
        <span className="sr-only">Quick add a task for yourself</span>
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Add a task and press Enter"
          maxLength={200}
          enterKeyHint="done"
          className="min-h-11 w-full border border-dashed border-foreground/40 bg-transparent px-3 text-base sm:text-sm"
        />
      </label>
    </form>
  );
}

function ReadyBoard({ board }: { board: Extract<Board, { state: "ready" }> }) {
  const { tasks, users, me } = board;
  const router = useRouter();
  const pathname = usePathname();
  const openId = useSearchParams().get("task");
  const update = useMutation(api.tasks.update);
  const [area, setArea] = useState<TaskArea | "">("");
  const [mineOnly, setMineOnly] = useState(false);
  const [creating, setCreating] = useState(false);
  const [dropTarget, setDropTarget] = useState<TaskStatus | null>(null);
  const todayKey = chicagoDayKey(new Date());
  const openTask = tasks.find((task) => task._id === openId);
  const open = tasks.filter((task) => task.status !== "done");
  const overdue = open.filter((task) => task.dueDate && task.dueDate < todayKey).length;
  const visible = tasks.filter(
    (task) => (!area || task.area === area) && (!mineOnly || task.assigneeId === me._id),
  );

  function openTaskDialog(id: string | null) {
    // Opening adds a history entry so the phone's Back button closes the card.
    if (id) {
      router.push(`${pathname}?task=${id}`, { scroll: false });
    } else {
      router.replace(pathname, { scroll: false });
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeading
          title="Tasks"
          detail={`One board for the whole team. ${open.length} open${overdue > 0 ? `, ${overdue} overdue` : ""}.`}
        />
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex min-h-11 items-center bg-primary px-4 text-xs font-semibold uppercase tracking-widest text-primary-foreground transition-opacity hover:opacity-90"
        >
          + New task
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Area</span>
          {(["", ...AREAS] as const).map((option) => (
            <button
              key={option || "all"}
              type="button"
              aria-pressed={area === option}
              onClick={() => setArea(option)}
              className={FILTER}
            >
              {option || "All"}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="mr-1 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Show</span>
          <button type="button" aria-pressed={!mineOnly} onClick={() => setMineOnly(false)} className={FILTER}>
            Everyone
          </button>
          <button type="button" aria-pressed={mineOnly} onClick={() => setMineOnly(true)} className={FILTER}>
            Mine
          </button>
        </div>
      </div>

      <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {STATUSES.map((status) => {
          const column = visible
            .filter((task) => task.status === status.id)
            .sort(
              status.id === "done" ? (a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0) : byDueDate,
            );

          return (
            <section
              key={status.id}
              aria-label={status.label}
              onDragOver={(event) => {
                event.preventDefault();
                setDropTarget(status.id);
              }}
              onDragLeave={() => setDropTarget((current) => (current === status.id ? null : current))}
              onDrop={(event) => {
                event.preventDefault();
                setDropTarget(null);
                const task = tasks.find((item) => item._id === event.dataTransfer.getData("text/plain"));

                if (task && task.status !== status.id) {
                  void update({ id: task._id, status: status.id });
                }
              }}
              className={cn(
                "flex min-w-0 flex-col gap-2.5 border-t-2 border-foreground bg-muted p-3",
                dropTarget === status.id && "outline-2 outline-ring",
              )}
            >
              <div className="flex items-baseline justify-between">
                <h2 className="text-[13px] font-semibold uppercase tracking-widest">{status.label}</h2>
                <span className="font-mono text-[11px] text-muted-foreground">{column.length}</span>
              </div>
              {column.map((task) => {
                const index = users.findIndex((user) => user._id === task.assigneeId);

                return (
                  <TaskCard
                    key={task._id}
                    task={task}
                    assignee={users[index]}
                    assigneeIndex={index}
                    todayKey={todayKey}
                    onOpen={() => openTaskDialog(task._id)}
                  />
                );
              })}
              {column.length === 0 ? (
                <p className="px-1 py-2 text-[13px] text-muted-foreground">Nothing here.</p>
              ) : null}
              {status.id === "todo" ? <QuickAdd area={area} me={me} /> : null}
            </section>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        Open a card to change its status, or drag it between columns on a computer. Done cards leave the
        board after {DONE_VISIBLE_DAYS} days.
      </p>

      {creating ? (
        <NewTaskDialog users={users} me={me} defaultArea={area} onClose={() => setCreating(false)} />
      ) : null}
      {openTask ? (
        <TaskDetailDialog task={openTask} users={users} onClose={() => openTaskDialog(null)} />
      ) : null}
    </>
  );
}

function LiveBoard() {
  const board = useBoard();

  if (board.state === "ready") {
    return <ReadyBoard board={board} />;
  }

  return (
    <>
      <PageHeading title="Tasks" detail="One board for the whole team." />
      {board.state === "loading" ? (
        <p className="text-sm text-muted-foreground">Loading the board…</p>
      ) : (
        <EmptyState icon={ListChecks} {...BOARD_MESSAGES[board.state]} />
      )}
    </>
  );
}

export function TaskBoard() {
  if (!TASKS_CONFIGURED) {
    return (
      <>
        <PageHeading title="Tasks" detail="One board for the whole team." />
        <EmptyState icon={ListChecks} {...BOARD_MESSAGES.not_configured} />
      </>
    );
  }

  return <LiveBoard />;
}
