import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { isOnTaskTeam, TASK_TEAM } from "./constants";

/** Every task function is limited to the task team: a verified email on the allowlist. */
export async function requireIdentity(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();

  if (!identity) {
    throw new Error("Not signed in");
  }

  // The Clerk token must carry the email claim; a token without one is refused.
  if (identity.emailVerified !== true || !isOnTaskTeam(identity.email)) {
    throw new Error("Not on the task team");
  }

  return identity;
}

export async function requireUser(ctx: QueryCtx | MutationCtx) {
  const identity = await requireIdentity(ctx);
  const user = await ctx.db
    .query("users")
    .withIndex("by_tokenIdentifier", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
    .unique();

  if (!user) {
    throw new Error("User profile not created yet");
  }

  return user;
}

/**
 * Runs when a team member loads the dashboard. Links their sign-in to their
 * profile and makes sure every teammate has one, so tasks can be assigned to
 * people who haven't signed in yet.
 */
export const ensure = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await requireIdentity(ctx);
    // Everything comes from the verified token, never from the browser.
    const email = identity.email!.toLowerCase();

    for (const member of TASK_TEAM) {
      const existing = await ctx.db
        .query("users")
        .withIndex("by_email", (q) => q.eq("email", member.email))
        .first();
      const isMe = member.email === email;
      const mine = {
        tokenIdentifier: identity.tokenIdentifier,
        name: identity.name ?? member.name,
        imageUrl: identity.pictureUrl,
      };

      if (!existing) {
        await ctx.db.insert("users", { email: member.email, name: member.name, ...(isMe && mine) });
      } else if (
        isMe &&
        (existing.tokenIdentifier !== mine.tokenIdentifier ||
          existing.name !== mine.name ||
          existing.imageUrl !== mine.imageUrl)
      ) {
        await ctx.db.patch("users", existing._id, mine);
      } else if (!existing.tokenIdentifier && existing.name !== member.name) {
        // Not signed in yet: keep the placeholder name in step with the list.
        await ctx.db.patch("users", existing._id, { name: member.name });
      }
    }

    return null;
  },
});

/** Lets the app show a friendly message instead of an error to people off the list. */
export const canUseTasks = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();

    return Boolean(identity?.emailVerified === true && isOnTaskTeam(identity.email));
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const identity = await requireIdentity(ctx);

    return await ctx.db
      .query("users")
      .withIndex("by_tokenIdentifier", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
  },
});

export const list = query({
  args: {},
  handler: async (ctx) => {
    await requireIdentity(ctx);
    // The team is about ten people; the cap just keeps the read bounded.
    const users = await ctx.db.query("users").take(200);

    // Only current team members can be assigned tasks.
    return users.filter((user) => isOnTaskTeam(user.email)).sort((a, b) => a.name.localeCompare(b.name));
  },
});
