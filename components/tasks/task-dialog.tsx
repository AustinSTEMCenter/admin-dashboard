"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { useMutation, useQuery } from "convex/react";
import { Trash2, X } from "lucide-react";

import { api } from "@/convex/_generated/api";
import { AREAS, STATUSES, type TaskArea, type TaskStatus } from "@/convex/constants";
import type { Id } from "@/convex/_generated/dataModel";

import type { Task, TeamMember } from "./use-board";

// 16px on phones stops iOS zooming the page when a field is focused.
const INPUT = "min-h-11 w-full border border-input bg-background px-3 text-base text-foreground sm:text-sm";
const SAVE_ERROR = "Couldn't save that. Check your connection and try again.";
const LABEL = "mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted-foreground";
const PRIMARY =
  "inline-flex min-h-11 items-center justify-center bg-primary px-4 text-xs font-semibold uppercase tracking-widest text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50";
const WHEN = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

type Fields = {
  status: TaskStatus;
  area: TaskArea | "";
  assigneeId: Id<"users"> | "";
  dueDate: string;
};

function Shell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-20 bg-foreground/40" />
        <Dialog.Popup className="fixed inset-x-0 bottom-0 z-30 flex max-h-[92dvh] flex-col border-t-2 border-foreground bg-card sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(640px,calc(100vw-3rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:border sm:border-t-2 sm:border-border sm:border-t-foreground">
          <div className="flex items-center justify-between gap-3 border-b border-border py-1 pl-5 pr-1">
            <Dialog.Title className="text-sm font-semibold uppercase tracking-widest">{title}</Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className="flex size-11 items-center justify-center transition-colors hover:bg-secondary"
            >
              <X className="size-4" aria-hidden="true" />
            </Dialog.Close>
          </div>
          <div className="flex flex-col gap-4 overflow-y-auto p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Status, area, assignee and due date: shared by the new-task and detail views. */
function FieldGrid({
  values,
  users,
  onChange,
}: {
  values: Fields;
  users: TeamMember[];
  onChange: (changes: Partial<Fields>) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <label>
        <span className={LABEL}>Status</span>
        <select
          className={INPUT}
          value={values.status}
          onChange={(event) => onChange({ status: event.target.value as TaskStatus })}
        >
          {STATUSES.map((status) => (
            <option key={status.id} value={status.id}>
              {status.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className={LABEL}>Area</span>
        <select
          className={INPUT}
          value={values.area}
          onChange={(event) => onChange({ area: event.target.value as TaskArea | "" })}
        >
          <option value="">No area</option>
          {AREAS.map((area) => (
            <option key={area}>{area}</option>
          ))}
        </select>
      </label>
      <label>
        <span className={LABEL}>Assigned to</span>
        <select
          className={INPUT}
          value={values.assigneeId}
          onChange={(event) => onChange({ assigneeId: event.target.value as Id<"users"> | "" })}
        >
          <option value="">Unassigned</option>
          {users.map((user) => (
            <option key={user._id} value={user._id}>
              {user.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className={LABEL}>Due</span>
        <input
          type="date"
          className={INPUT}
          value={values.dueDate}
          onChange={(event) => onChange({ dueDate: event.target.value })}
        />
      </label>
    </div>
  );
}

export function NewTaskDialog({
  users,
  me,
  defaultArea,
  onClose,
}: {
  users: TeamMember[];
  me: TeamMember;
  defaultArea: TaskArea | "";
  onClose: () => void;
}) {
  const create = useMutation(api.tasks.create);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [values, setValues] = useState<Fields>({
    status: "todo",
    area: defaultArea,
    assigneeId: me._id,
    dueDate: "",
  });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFailed(false);

    try {
      await create({
        title,
        notes: notes || undefined,
        status: values.status,
        area: values.area || undefined,
        assigneeId: values.assigneeId || undefined,
        dueDate: values.dueDate || undefined,
      });
      onClose();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Shell title="New task" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label>
          <span className={LABEL}>Title</span>
          <input
            className={INPUT}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={200}
            required
            autoFocus
          />
        </label>
        <label>
          <span className={LABEL}>Description (optional)</span>
          <textarea
            className={`${INPUT} min-h-24 py-2.5`}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={5000}
          />
        </label>
        <FieldGrid values={values} users={users} onChange={(changes) => setValues({ ...values, ...changes })} />
        {failed ? (
          <p role="alert" className="text-sm text-destructive">
            {SAVE_ERROR}
          </p>
        ) : null}
        <button type="submit" className={PRIMARY} disabled={saving || !title.trim()}>
          Create task
        </button>
      </form>
    </Shell>
  );
}

function Comments({ task, users, onError }: { task: Task; users: TeamMember[]; onError: () => void }) {
  const comments = useQuery(api.tasks.comments, { taskId: task._id });
  const addComment = useMutation(api.tasks.addComment);
  const [body, setBody] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      await addComment({ taskId: task._id, body });
      setBody("");
    } catch {
      onError();
    }
  }

  return (
    <section>
      <h3 className={LABEL}>Comments</h3>
      {comments && comments.length > 0 ? (
        <ul className="mb-3 border border-border">
          {comments.map((comment) => (
            <li key={comment._id} className="border-t border-border px-3 py-2.5 first:border-t-0">
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                {users.find((user) => user._id === comment.authorId)?.name ?? "Former teammate"} ·{" "}
                {WHEN.format(new Date(comment._creationTime))}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm">{comment.body}</p>
            </li>
          ))}
        </ul>
      ) : null}
      <form onSubmit={submit} className="flex gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Add a comment</span>
          <input
            className={INPUT}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Add a comment"
            maxLength={5000}
          />
        </label>
        <button type="submit" className={PRIMARY} disabled={!body.trim()}>
          Post
        </button>
      </form>
    </section>
  );
}

/** Edits save as you go: text fields when you leave them, everything else immediately. */
export function TaskDetailDialog({
  task,
  users,
  onClose,
}: {
  task: Task;
  users: TeamMember[];
  onClose: () => void;
}) {
  const update = useMutation(api.tasks.update);
  const editChecklist = useMutation(api.tasks.editChecklist);
  const remove = useMutation(api.tasks.remove);
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes ?? "");
  const [newItem, setNewItem] = useState("");
  const [failed, setFailed] = useState(false);
  // What this dialog last loaded or saved. Only text the person actually
  // changed is sent, so closing never overwrites a teammate's newer edit.
  const saved = useRef({ title: task.title, notes: task.notes ?? "" });
  const draft = useRef({ title, notes });

  function save(promise: Promise<unknown>) {
    promise.catch(() => setFailed(true));
  }

  function saveText() {
    const cleanTitle = draft.current.title.trim();
    const cleanNotes = draft.current.notes.trim();
    const changes = {
      ...(cleanTitle && cleanTitle !== saved.current.title && { title: cleanTitle }),
      ...(cleanNotes !== saved.current.notes && { notes: cleanNotes }),
    };

    if (Object.keys(changes).length > 0) {
      saved.current = { ...saved.current, ...changes };
      save(update({ id: task._id, ...changes }));
    }
  }

  const saveTextRef = useRef(saveText);

  useEffect(() => {
    draft.current = { title, notes };
    saveTextRef.current = saveText;
  });

  // Also save when the dialog goes away without a blur, such as the phone's Back button.
  useEffect(() => () => saveTextRef.current(), []);

  function addItem(event: React.FormEvent) {
    event.preventDefault();

    if (newItem.trim()) {
      save(editChecklist({ id: task._id, change: { type: "add", text: newItem } }));
      setNewItem("");
    }
  }

  async function deleteTask() {
    if (window.confirm("Delete this task and its comments? This can't be undone.")) {
      // Mark the text as saved so closing doesn't write to the deleted task.
      saved.current = { title: draft.current.title.trim(), notes: draft.current.notes.trim() };
      onClose();
      await remove({ id: task._id });
    }
  }

  return (
    <Shell title="Task details" onClose={onClose}>
      {failed ? (
        <p role="alert" className="text-sm text-destructive">
          {SAVE_ERROR}
        </p>
      ) : null}
      <label>
        <span className={LABEL}>Title</span>
        <input
          className={`${INPUT} font-medium`}
          value={title}
          maxLength={200}
          onChange={(event) => setTitle(event.target.value)}
          onBlur={saveText}
        />
      </label>

      <FieldGrid
        values={{
          status: task.status,
          area: task.area ?? "",
          assigneeId: task.assigneeId ?? "",
          dueDate: task.dueDate ?? "",
        }}
        users={users}
        onChange={(changes) =>
          save(
            update({
            id: task._id,
            ...(changes.status !== undefined && { status: changes.status }),
            ...(changes.area !== undefined && { area: changes.area || null }),
            ...(changes.assigneeId !== undefined && { assigneeId: changes.assigneeId || null }),
            ...(changes.dueDate !== undefined && { dueDate: changes.dueDate || null }),
            }),
          )
        }
      />

      <label>
        <span className={LABEL}>Description</span>
        <textarea
          className={`${INPUT} min-h-24 py-2.5`}
          value={notes}
          maxLength={5000}
          onChange={(event) => setNotes(event.target.value)}
          onBlur={saveText}
        />
      </label>

      <section>
        <h3 className={LABEL}>Checklist</h3>
        {task.checklist.length > 0 ? (
          <ul className="mb-3 border border-border">
            {task.checklist.map((item, index) => (
              <li key={`${index}-${item.text}`} className="flex items-center border-t border-border first:border-t-0">
                <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 px-3 py-2">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-foreground"
                    checked={item.done}
                    onChange={() =>
                      save(editChecklist({ id: task._id, change: { type: "toggle", index, text: item.text } }))
                    }
                  />
                  <span className={item.done ? "text-sm text-muted-foreground line-through" : "text-sm"}>
                    {item.text}
                  </span>
                </label>
                <button
                  type="button"
                  aria-label={`Remove "${item.text}"`}
                  className="flex size-11 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  onClick={() =>
                    save(editChecklist({ id: task._id, change: { type: "remove", index, text: item.text } }))
                  }
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <form onSubmit={addItem} className="flex gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Add a checklist item</span>
            <input
              className={INPUT}
              value={newItem}
              onChange={(event) => setNewItem(event.target.value)}
              placeholder="Add a checklist item"
              maxLength={200}
            />
          </label>
          <button type="submit" className={PRIMARY} disabled={!newItem.trim()}>
            Add
          </button>
        </form>
      </section>

      <Comments task={task} users={users} onError={() => setFailed(true)} />

      <button
        type="button"
        onClick={deleteTask}
        className="inline-flex min-h-11 items-center gap-2 self-start text-[13px] text-destructive underline"
      >
        <Trash2 className="size-4" aria-hidden="true" />
        Delete task
      </button>
    </Shell>
  );
}
