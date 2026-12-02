/**
 * Managing a library: its name, Approve changes, and people's roles. One set of rules for both doors: the dashboard's own mutations
 * (workspaces.renameLibrary, changes.setApprovals, team.setRole), which a
 * person runs, and the MCP's `manage_library` (mcp.ts manage), which their
 * agent runs as them, in the library it signed in to. Each change is an
 * Admin's: the role is read here, from the library, never taken from a
 * call's arguments.
 *
 * Inviting stays an Admin's, in the dashboard (Settings › Team): an agent
 * never reads the share link (docs/cloud.md), so `invite` says where.
 *
 * The rules a change follows and the sentence that previews it are pure,
 * for the unit tests (tests/manage.test.ts).
 */

import { ConvexError } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { pausedIn, type Role, roleIn } from "./membership";
import { peopleOf } from "./people";

/** What one manage_library call asks for. Roles as people say them. */
export type ManageRequest =
  | { action: "rename"; name: string }
  | { action: "set_approvals"; on: boolean }
  | { action: "set_role"; person: string; role: Role };

/** Each action, as the sentence that refuses it says it. */
const VERBS: Record<ManageRequest["action"], string> = {
  rename: "rename it",
  set_approvals: "turn Approve changes on or off",
  set_role: "change someone's role",
};

/**
 * Why someone who isn't an Admin can't do this, and whom to ask: the Admins
 * by the names they gave (never an email: a non-Admin's agent reads none).
 * Pure.
 */
export function onlyAdmin(action: ManageRequest["action"], admins: string[]): string {
  const who =
    admins.length === 0
      ? "one of its admins"
      : admins.length === 1
        ? admins[0]
        : `${admins.slice(0, -1).join(", ")} or ${admins[admins.length - 1]}`;
  return `Only an admin of this library can ${VERBS[action]}. Ask ${who}.`;
}

/** A library name, tidied, or why it can't be one. Pure. */
export function cleanName(name: string): string {
  const n = name.replace(/\s+/g, " ").trim();
  if (!n) throw new ConvexError("give the library a name");
  if (n.length > 60) throw new ConvexError("a library name is at most 60 characters");
  return n;
}

/** A role as people read it. Pure. */
const roleWord = (role: Role) =>
  role === "admin" ? "an Admin" : role === "reader" ? "a Reader" : "an Editor";

/** What a role lets someone do, in a few words. Pure. */
const roleDoes = (role: Role) =>
  role === "admin"
    ? "they run it: its team, billing, and settings"
    : role === "reader"
      ? "they and their agents only read it"
      : "they and their agents read it and add to it";

/** One person in the library, as a set_role call finds them. */
export type Member = {
  userId: string;
  name: string | null;
  email: string | null;
  role: Role;
  owner: boolean;
};

/**
 * The member a set_role call names, by email or by the name they gave, or
 * why none is. Pure.
 */
export function findMember(members: Member[], person: string): Member {
  const p = person.trim().toLowerCase();
  const byEmail = members.find((m) => m.email?.toLowerCase() === p);
  if (byEmail) return byEmail;
  const byName = members.filter((m) => m.name?.trim().toLowerCase() === p);
  if (byName.length === 1) return byName[0] as Member;
  if (byName.length > 1) {
    throw new ConvexError(
      `more than one person here is called "${person.trim()}": use their email`,
    );
  }
  throw new ConvexError(`no one called "${person.trim()}" is in this library: see \`status\``);
}

/** Why an Admin can't give this member this role, or null when they can. Pure. */
export function setRoleRefusal(target: Member, me: string): string | null {
  if (target.owner) return "the library's owner is always an admin";
  if (target.userId === me) return "another admin changes your role";
  return null;
}

const quoted = (s: string) => `"${s}"`;

/**
 * Exactly what a confirmed call will do, in plain words, for the agent to
 * show the person before it confirms. Pure.
 */
export function previewOf(
  req: ManageRequest,
  facts: {
    library: string;
    target?: Member;
  },
): string {
  const lib = quoted(facts.library);
  switch (req.action) {
    case "rename":
      return (
        `Rename the library ${lib} to ${quoted(req.name)}. Its address stays the same, so ` +
        "every agent's MCP URL keeps working."
      );
    case "set_approvals":
      return req.on
        ? `Turn Approve changes on for ${lib}: every agent's write to a concept, yours too, ` +
            "waits for an admin's approval on the dashboard, and isn't searchable until then."
        : `Turn Approve changes off for ${lib}: agents' writes go in at once, with no admin's ` +
            "approval. Change requests already waiting stay for an admin to decide.";
    case "set_role": {
      const t = facts.target as Member;
      const who = t.name && t.email ? `${t.name} (${t.email})` : (t.email ?? t.name ?? "them");
      return (
        `Make ${who} ${roleWord(req.role)} in ${lib}, instead of ${roleWord(t.role)}: ` +
        `${roleDoes(req.role)}.`
      );
    }
  }
}

// ---- the rules over the library ----------------------------------------------

/** The library's Admins, by the names they gave, for a refusal to say whom to ask. */
async function adminNames(ctx: QueryCtx, ws: Doc<"workspaces">): Promise<string[]> {
  const rows = await ctx.db
    .query("members")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", ws._id))
    .take(200);
  const admins = rows.filter(
    (m) => m.userId === ws.ownerId || (m.role === "admin" && !pausedIn(ws, m.userId)),
  );
  const people = await peopleOf(
    ctx,
    admins.map((m) => m.userId),
  );
  return admins.flatMap((m) => {
    const p = people.get(m.userId);
    const given = p?.name.trim();
    if (given && given !== p?.email) return [given];
    return m.userId === ws.ownerId ? ["its owner"] : [];
  });
}

/** Refuse anyone but an Admin of this library (its owner is one), saying whom to ask. */
export async function requireAdminIn(
  ctx: QueryCtx,
  ws: Doc<"workspaces">,
  userId: string,
  action: ManageRequest["action"],
): Promise<void> {
  if ((await roleIn(ctx, ws, userId)) === "admin") return;
  throw new ConvexError(onlyAdmin(action, await adminNames(ctx, ws)));
}

/** Rename a library, an Admin's change; the slug, and every agent's URL, stays. */
export async function renameIn(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  userId: string,
  name: string,
): Promise<string> {
  await requireAdminIn(ctx, ws, userId, "rename");
  const clean = cleanName(name);
  await ctx.db.patch(ws._id, { name: clean });
  return clean;
}

/** Turn Approve changes on or off, an Admin's change. */
export async function setApprovalsIn(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  userId: string,
  enabled: boolean,
): Promise<void> {
  await requireAdminIn(ctx, ws, userId, "set_approvals");
  await ctx.db.patch(ws._id, { approvals: enabled });
}

/** The library's people with their roles, as set_role finds them. */
export async function membersOf(ctx: QueryCtx, ws: Doc<"workspaces">): Promise<Member[]> {
  const rows = await ctx.db
    .query("members")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", ws._id))
    .take(200);
  const people = await peopleOf(
    ctx,
    rows.map((m) => m.userId),
  );
  return rows.map((m) => {
    const p = people.get(m.userId);
    const given = p?.name.trim();
    const owner = m.userId === ws.ownerId;
    return {
      userId: m.userId,
      name: given && given !== p?.email ? given : null,
      email: p?.email ?? null,
      role: owner || m.role === "admin" ? "admin" : m.role === "reader" ? "reader" : "editor",
      owner,
    };
  });
}

/** The role as the `members` table keeps it. */
const stored = (role: Role) => (role === "editor" ? "member" : role);

/**
 * Change someone's role, an Admin's change: never the owner's (always an
 * admin), nor your own (another admin changes it), so a library keeps one.
 */
export async function setRoleIn(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  me: string,
  userId: string,
  role: Role,
): Promise<void> {
  await requireAdminIn(ctx, ws, me, "set_role");
  const row = (
    await ctx.db
      .query("members")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", ws._id))
      .take(200)
  ).find((m) => m.userId === userId);
  if (!row) throw new ConvexError("they're not in this library");
  const refusal = setRoleRefusal(
    { userId, name: null, email: null, role: "editor", owner: userId === ws.ownerId },
    me,
  );
  if (refusal) throw new ConvexError(refusal);
  await ctx.db.patch(row._id, { role: stored(role) });
}

// ---- manage_library (mcp.ts manage) -------------------------------------------

const SITE = () => (process.env.SITE_URL ?? "https://librocat.com").replace(/\/$/, "");

/** Where invites are made, and what an agent asking to invite is told. */
export const INVITES_IN_DASHBOARD = () =>
  `Invites are made by an Admin in the dashboard: Settings › Team (${SITE()}/dashboard/settings/team).`;

/** What an unconfirmed call returns: the preview, and how to go on. */
const previewed = (preview: string) => ({
  preview,
  confirm:
    "Nothing changed yet. Show the person this preview, and only after they say yes, call " +
    "again with the same arguments and confirm: true.",
});

/**
 * What an agent asking to turn Approve changes off is told: approvals are
 * the check on agents' own writes, so an agent never takes its own guard
 * off, and the server can't know a person saw a preview.
 */
export const APPROVALS_OFF_IN_DASHBOARD =
  "Turning approvals off is done by an Admin in the dashboard: Settings › Library.";

/** The request a call's arguments make, or what it lacks. Pure. */
export function requestOf(a: {
  action: ManageRequest["action"] | "invite";
  name?: string;
  on?: boolean;
  person?: string;
  role?: "admin" | "editor" | "reader";
}): ManageRequest {
  const need = (field: string) => new ConvexError(`\`${a.action}\` needs \`${field}\``);
  switch (a.action) {
    case "rename":
      if (a.name === undefined) throw need("name");
      return { action: "rename", name: a.name };
    case "set_approvals":
      if (a.on === undefined) throw need("on");
      if (!a.on) throw new ConvexError(APPROVALS_OFF_IN_DASHBOARD);
      return { action: "set_approvals", on: a.on };
    case "invite":
      throw new ConvexError(INVITES_IN_DASHBOARD());
    case "set_role":
      if (a.person === undefined) throw need("person");
      if (a.role === undefined) throw need("role");
      return { action: "set_role", person: a.person, role: a.role };
  }
}

/**
 * One manage_library call, in the library the agent reached, as its person:
 * refused for anyone but an Admin; without `confirm`, the preview and no
 * change.
 */
export async function manageIn(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  userId: string,
  req: ManageRequest,
  confirm: boolean,
) {
  // An Admin's change, whatever the call says: the role is the library's.
  await requireAdminIn(ctx, ws, userId, req.action);
  const library = ws.name;
  switch (req.action) {
    case "rename": {
      const name = cleanName(req.name);
      if (name === ws.name) return { unchanged: true, note: `It's already called "${name}".` };
      if (!confirm) return previewed(previewOf({ ...req, name }, { library }));
      await renameIn(ctx, ws, userId, name);
      return { done: true, library: { name, slug: ws.slug ?? null } };
    }
    case "set_approvals": {
      if ((ws.approvals === true) === req.on) {
        return { unchanged: true, note: `Approve changes is already ${req.on ? "on" : "off"}.` };
      }
      if (!confirm) return previewed(previewOf(req, { library }));
      await setApprovalsIn(ctx, ws, userId, req.on);
      return { done: true, approvals: req.on };
    }
    case "set_role": {
      const target = findMember(await membersOf(ctx, ws), req.person);
      const refusal = setRoleRefusal(target, userId);
      if (refusal) throw new ConvexError(refusal);
      const who = target.name ?? target.email ?? req.person;
      if (target.role === req.role) {
        return { unchanged: true, note: `${who} is already ${roleWord(req.role)}.` };
      }
      if (!confirm) return previewed(previewOf(req, { library, target }));
      await setRoleIn(ctx, ws, userId, target.userId, req.role);
      return { done: true, person: who, role: req.role };
    }
  }
}
