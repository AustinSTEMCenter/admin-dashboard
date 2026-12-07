import { v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { areaValidator, statusValidator } from "./schema";
import { requireIdentity, requireUser } from "./users";

const MAX_TITLE = 200;
const MAX_TEXT = 5000;
const COLUMN_LIMIT = 300;

function cleanTitle(title: string) {
  const trimmed = title.trim();

  if (!trimmed || trimmed.length > MAX_TITLE) {
    throw new Error(`A task needs a title of up to ${MAX_TITLE} characters`);
  }

  return trimmed;
}

function cleanDueDate(dueDate: string | null | undefined) {
  if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    throw new Error("Due date must be YYYY-MM-DD");
  }

  return dueDate || undefined;
}

/**
 * Open tasks plus anything finished since `doneSince`. The client passes the
 * cutoff because queries can't read the clock without going stale.
 */
export const board = query({
  args: { doneSince: v.number() },
  handler: async (ctx, { doneSince }) => {
    await requireIdentity(ctx);
    const [todo, inProgress, waiting, done] = await Promise.all([
      ctx.db.query("tasks").withIndex("by_status_and_completedAt", (q) => q.eq("status", "todo")).take(COLUMN_LIMIT),
      ctx.db.query("tasks").withIndex("by_status_and_completedAt", (q) => q.eq("status", "in_progress")).take(COLUMN_LIMIT),
      ctx.db.query("tasks").withIndex("by_status_and_completedAt", (q) => q.eq("status", "waiting")).take(COLUMN_LIMIT),
      ctx.db
        .query("tasks")
        .withIndex("by_status_and_completedAt", (q) => q.eq("status", "done").gt("completedAt", doneSince))
        .take(COLUMN_LIMIT),
    ]);

    return [...todo, ...inProgress, ...waiting, ...done];
  },
});

export const create = mutation({
  args: {
    title: v.string(),
    notes: v.optional(v.string()),
    area: v.optional(areaValidator),
    status: v.optional(statusValidator),
    assigneeId: v.optional(v.id("users")),
    dueDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const status = args.status ?? "todo";

    if (args.notes && args.notes.length > MAX_TEXT) {
      throw new Error("Description is too long");
    }

    return await ctx.db.insert("tasks", {
      title: cleanTitle(args.title),
      notes: args.notes?.trim() || undefined,
      area: args.area,
      status,
      assigneeId: args.assigneeId,
      dueDate: cleanDueDate(args.dueDate),
      checklist: [],
      commentCount: 0,
      createdBy: user._id,
      completedAt: status === "done" ? Date.now() : undefined,
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("tasks"),
    title: v.optional(v.string()),
    notes: v.optional(v.string()),
    status: v.optional(statusValidator),
    // null clears the field.
    area: v.optional(v.union(areaValidator, v.null())),
    assigneeId: v.optional(v.union(v.id("users"), v.null())),
    dueDate: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, { id, ...changes }) => {
    await requireUser(ctx);
    const task = await ctx.db.get("tasks", id);

    if (!task) {
      throw new Error("Task not found");
    }

    if (changes.notes !== undefined && changes.notes.length > MAX_TEXT) {
      throw new Error("Description is too long");
    }

    await ctx.db.patch("tasks", id, {
      ...(changes.title !== undefined && { title: cleanTitle(changes.title) }),
      ...(changes.notes !== undefined && { notes: changes.notes.trim() || undefined }),
      ...(changes.area !== undefined && { area: changes.area ?? undefined }),
      ...(changes.assigneeId !== undefined && { assigneeId: changes.assigneeId ?? undefined }),
      ...(changes.dueDate !== undefined && { dueDate: cleanDueDate(changes.dueDate) }),
      ...(changes.status !== undefined &&
        changes.status !== task.status && {
          status: changes.status,
          completedAt: changes.status === "done" ? Date.now() : undefined,
        }),
    });
  },
});

/**
 * Checklist edits change one item at a time, read inside the mutation, so two
 * quick edits (or two people) can't overwrite each other's changes.
 */
export const editChecklist = mutation({
  args: {
    id: v.id("tasks"),
    change: v.union(
      v.object({ type: v.literal("add"), text: v.string() }),
      v.object({ type: v.literal("toggle"), index: v.number(), text: v.string() }),
      v.object({ type: v.literal("remove"), index: v.number(), text: v.string() }),
    ),
  },
  handler: async (ctx, { id, change }) => {
    await requireUser(ctx);
    const task = await ctx.db.get("tasks", id);

    if (!task) {
      throw new Error("Task not found");
    }

    if (change.type === "add") {
      await ctx.db.patch("tasks", id, { checklist: [...task.checklist, { text: cleanTitle(change.text), done: false }] });
      return;
    }

    // The text guards against the list having shifted since the click.
    if (task.checklist[change.index]?.text !== change.text) {
      return;
    }

    await ctx.db.patch("tasks", id, {
      checklist:
        change.type === "remove"
          ? task.checklist.filter((_, index) => index !== change.index)
          : task.checklist.map((item, index) => (index === change.index ? { ...item, done: !item.done } : item)),
    });
  },
});

export const remove = mutation({
  args: { id: v.id("tasks") },
  handler: async (ctx, { id }) => {
    await requireUser(ctx);
    for await (const comment of ctx.db.query("comments").withIndex("by_taskId", (q) => q.eq("taskId", id))) {
      await ctx.db.delete("comments", comment._id);
    }

    await ctx.db.delete("tasks", id);
  },
});

export const comments = query({
  args: { taskId: v.id("tasks") },
  handler: async (ctx, { taskId }) => {
    await requireIdentity(ctx);

    return await ctx.db
      .query("comments")
      .withIndex("by_taskId", (q) => q.eq("taskId", taskId))
      .take(500);
  },
});

export const addComment = mutation({
  args: { taskId: v.id("tasks"), body: v.string() },
  handler: async (ctx, { taskId, body }) => {
    const user = await requireUser(ctx);
    const task = await ctx.db.get("tasks", taskId);
    const trimmed = body.trim();

    if (!task) {
      throw new Error("Task not found");
    }

    if (!trimmed || trimmed.length > MAX_TEXT) {
      throw new Error("A comment needs some text");
    }

    await ctx.db.insert("comments", { taskId, authorId: user._id, body: trimmed });
    await ctx.db.patch("tasks", taskId, { commentCount: task.commentCount + 1 });
  },
});
