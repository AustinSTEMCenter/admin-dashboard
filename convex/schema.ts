import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

import { AREAS, STATUSES } from "./constants";

export const statusValidator = v.union(...STATUSES.map((status) => v.literal(status.id)));
export const areaValidator = v.union(...AREAS.map((area) => v.literal(area)));

export default defineSchema({
  users: defineTable({
    /** Convex's stable identity key for the Clerk user; unset until their first sign-in. */
    tokenIdentifier: v.optional(v.string()),
    name: v.string(),
    email: v.string(),
    imageUrl: v.optional(v.string()),
  }).index("by_tokenIdentifier", ["tokenIdentifier"])
    .index("by_email", ["email"]),

  tasks: defineTable({
    title: v.string(),
    notes: v.optional(v.string()),
    status: statusValidator,
    area: v.optional(areaValidator),
    assigneeId: v.optional(v.id("users")),
    /** Chicago calendar day, "YYYY-MM-DD". */
    dueDate: v.optional(v.string()),
    checklist: v.array(v.object({ text: v.string(), done: v.boolean() })),
    commentCount: v.number(),
    createdBy: v.id("users"),
    completedAt: v.optional(v.number()),
  }).index("by_status_and_completedAt", ["status", "completedAt"]),

  comments: defineTable({
    taskId: v.id("tasks"),
    authorId: v.id("users"),
    body: v.string(),
  }).index("by_taskId", ["taskId"]),
});
