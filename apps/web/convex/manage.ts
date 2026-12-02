/**
 * Managing a library: its name, Approve changes (and whether Editors
 * approve too), inviting people, and their roles. One set of rules for both doors: the dashboard's own mutations
 * (workspaces.renameLibrary, changes.setApprovals, team.setRole,
 * team.revokeEmailInvite), which a
 * person runs, and the MCP's `manage_library` (mcp.ts manage), which their
 * agent runs as them, in the library it signed in to. Each change is an
 * Admin's: the role is read here, from the library, never taken from a
 * call's arguments.
 *
 * Inviting by email is the agent's door only: an agent never reads the
 * dashboard's share link (docs/cloud.md), so it names the person instead,
 * and librocat emails them a link that only their address can use, for
 * INVITE_DAYS days (team.accept checks both). Settings › Team lists the
 * invites waiting, and an Admin revokes one there or through the agent.
 *
 * The rules a change follows and the sentence that previews it are pure,
 * for the unit tests (tests/manage.test.ts).
 */

import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { internalAction, internalMutation } from "./_generated/server";
import { sendEmail } from "./email";
import { limitInvites } from "./limits";
import { pausedIn, type Role, roleIn } from "./membership";
import { seatsOf } from "./model";
import { nameOf, peopleOf } from "./people";
import { teamHomeOf, teamPeople } from "./teamCover";

/** How long an emailed invite works. */
export const INVITE_DAYS = 7;
export const DAY_MS = 86_400_000;

/** What a library on one seat is told when someone would be invited. */
export const INVITES_NEED_TEAM = "invites need the Team plan: choose it on the Billing page";

/** What one manage_library call asks for. Roles as people say them. */
export type ManageRequest =
  | { action: "rename"; name: string }
  | { action: "set_approvals"; on: boolean }
  | { action: "set_editor_approvals"; on: boolean }
  | { action: "invite"; email: string; role: "editor" | "reader" }
  | { action: "revoke_invite"; email: string }
  | { action: "set_role"; person: string; role: Role };

/** Each action, as the sentence that refuses it says it. */
const VERBS: Record<ManageRequest["action"], string> = {
  rename: "rename it",
  set_approvals: "turn Approve changes on or off",
  set_editor_approvals: "let Editors approve changes, or stop them",
  invite: "invite people",
  revoke_invite: "revoke an invite",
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

/** An email address as invites keep it, or why it isn't one. Pure. */
export function cleanEmail(email: string): string {
  const e = email.trim().toLowerCase();
  if (e.length > 254 || !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(e)) {
    throw new ConvexError(`"${email.trim()}" isn't an email address`);
  }
  return e;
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

/** Seats as an invite sees them: the plan's, the people in, and the invites waiting. */
export type Seats = { total: number; used: number; waiting: number };

/** Why this invite can't go, or null when it can. Pure. */
export function inviteRefusal(seats: Seats, library: string): string | null {
  if (seats.total <= 1) return INVITES_NEED_TEAM;
  if (seats.used + seats.waiting >= seats.total) {
    const waiting =
      seats.waiting > 0
        ? ` (${seats.used} taken and ${seats.waiting} invite${seats.waiting === 1 ? "" : "s"} waiting)`
        : "";
    return (
      `${library} has no free seat for an invite: ${seats.total} on its plan${waiting}. ` +
      "An admin adds a seat on the Billing page."
    );
  }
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
    approvals?: boolean;
    seats?: Seats;
    target?: Member;
    replaces?: boolean;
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
            "waits for approval on the dashboard, and isn't searchable until then."
        : `Turn Approve changes off for ${lib}: agents' writes go in at once, with no admin's ` +
            "approval. Change requests already waiting stay for an admin to decide.";
    case "set_editor_approvals":
      return req.on
        ? `Let the Editors of ${lib} approve change requests too, as its admins do: never ` +
            "their own."
        : `Stop the Editors of ${lib} approving change requests: only its admins approve ` +
            "them. Requests already waiting stay for an admin to decide.";
    case "invite": {
      const s = facts.seats as Seats;
      const free = s.total - s.used - s.waiting;
      return (
        `Email an invite to ${req.email} to join ${lib} as ${roleWord(req.role)} ` +
        `(${roleDoes(req.role)}). librocat sends it from mail@librocat.com, naming you as ` +
        `the one who invited them; its link works only for that address, for ${INVITE_DAYS} ` +
        `days. It holds 1 of ${free} free seat${free === 1 ? "" : "s"} ` +
        `(${s.total} on the plan) until they join or it expires.` +
        (facts.replaces ? ` It replaces the invite already sent to ${req.email}.` : "")
      );
    }
    case "revoke_invite":
      return (
        `Revoke the invite emailed to ${req.email} for ${lib}: its link stops working, its ` +
        "seat is free again, and librocat deletes the address. They aren't told."
      );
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

/** The invite as an email to the person invited. Pure. */
export function inviteEmail(d: {
  library: string;
  inviter: string;
  role: "editor" | "reader";
  url: string;
  email: string;
}): { subject: string; text: string } {
  const as =
    d.role === "reader"
      ? "a Reader: your AI agents search and read it"
      : "an Editor: your AI agents read it and add to it";
  const text = [
    `${d.inviter} invited you to join "${d.library}" on librocat as ${as}.`,
    "",
    `Join: ${d.url}`,
    "",
    `The link works only for ${d.email}, for ${INVITE_DAYS} days. librocat is a shared ` +
      "knowledge base for AI agents. If you didn't expect this, ignore it: nothing happens " +
      "unless you join.",
  ].join("\n");
  return { subject: `${d.inviter} invited you to ${d.library} on librocat`, text };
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

/** Let Editors approve change requests too, or stop them: an Admin's change. */
export async function setEditorApprovalsIn(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  userId: string,
  enabled: boolean,
): Promise<void> {
  await requireAdminIn(ctx, ws, userId, "set_editor_approvals");
  await ctx.db.patch(ws._id, { editorApprovals: enabled });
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

/** Whether an invite is the share link (none is emailed) or one emailed to a person. */
export const isShareLink = (row: Doc<"invites">) => row.email === undefined;

/** Whether an emailed invite still works. */
export const inviteLive = (row: Doc<"invites">, now: number) =>
  row.expiresAt === undefined || row.expiresAt > now;

/** The library's emailed invites, waiting or expired, oldest first. */
export async function emailedInvites(
  ctx: QueryCtx,
  workspaceId: Id<"workspaces">,
): Promise<Doc<"invites">[]> {
  const rows = await ctx.db
    .query("invites")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
    .take(200);
  return rows.filter((r) => !isShareLink(r));
}

/** An invite's code: what its link carries. */
export const newCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(18)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

/** The seats an invite would take one of: the plan's, the people in, and the invites waiting. */
export async function seatsFor(
  ctx: QueryCtx,
  ws: Doc<"workspaces">,
  waiting: number,
): Promise<Seats> {
  // On a Team, a person takes one seat across all its libraries (teamCover.ts).
  const home = await teamHomeOf(ctx, ws);
  const used = home
    ? (await teamPeople(ctx, home)).size
    : (
        await ctx.db
          .query("members")
          .withIndex("by_workspace", (q) => q.eq("workspaceId", ws._id))
          .take(200)
      ).length;
  return { total: seatsOf(home ?? ws), used, waiting };
}

/** An emailed invite waiting, as Settings › Team lists it. */
export type InviteWaiting = {
  email: string;
  role: "editor" | "reader";
  expiresAt: number;
  invitedBy: string;
};

/**
 * The invites emailed to people that still work, oldest first, with who
 * sent each: an Admin's to see (Settings › Team; `status` lists them too).
 */
export async function invitesWaitingIn(
  ctx: QueryCtx,
  ws: Doc<"workspaces">,
  userId: string,
): Promise<InviteWaiting[]> {
  await requireAdminIn(ctx, ws, userId, "revoke_invite");
  const now = Date.now();
  const rows = (await emailedInvites(ctx, ws._id)).filter((r) => inviteLive(r, now));
  const people = await peopleOf(
    ctx,
    rows.map((r) => r.createdBy),
  );
  return rows.map((r) => ({
    email: r.email as string,
    role: r.role === "reader" ? "reader" : "editor",
    expiresAt: r.expiresAt ?? now,
    invitedBy: nameOf(people.get(r.createdBy)),
  }));
}

/**
 * Revoke the invite emailed to `email`, an Admin's change: its row, and the
 * address it holds, go at once (an expired one too). Returns the address.
 */
export async function revokeInviteIn(
  ctx: MutationCtx,
  ws: Doc<"workspaces">,
  userId: string,
  email: string,
): Promise<string> {
  await requireAdminIn(ctx, ws, userId, "revoke_invite");
  const clean = cleanEmail(email);
  const rows = (await emailedInvites(ctx, ws._id)).filter((r) => r.email === clean);
  if (rows.length === 0) throw new ConvexError(noInviteFor(clean));
  for (const r of rows) await ctx.db.delete(r._id);
  return clean;
}

const noInviteFor = (email: string) => `no invite is waiting for ${email}: see \`status\``;

// ---- manage_library (mcp.ts manage) -------------------------------------------

const SITE = () => (process.env.SITE_URL ?? "https://librocat.com").replace(/\/$/, "");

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

/**
 * What an agent asking to let Editors approve is told: more people
 * approving loosens the check on agents' writes, so an agent never turns
 * it on; turning it off, which tightens it, it may.
 */
export const EDITOR_APPROVALS_ON_IN_DASHBOARD =
  "Letting Editors approve changes is done by an Admin in the dashboard: Settings › Library.";

/** The request a call's arguments make, or what it lacks. Pure. */
export function requestOf(a: {
  action: ManageRequest["action"];
  name?: string;
  on?: boolean;
  email?: string;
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
    case "set_editor_approvals":
      if (a.on === undefined) throw need("on");
      if (a.on) throw new ConvexError(EDITOR_APPROVALS_ON_IN_DASHBOARD);
      return { action: "set_editor_approvals", on: a.on };
    case "invite":
      if (a.email === undefined) throw need("email");
      if (a.role === "admin") {
        throw new ConvexError(
          "invite people as an Editor or a Reader; make them an admin once they join",
        );
      }
      return { action: "invite", email: a.email, role: a.role ?? "editor" };
    case "revoke_invite":
      if (a.email === undefined) throw need("email");
      return { action: "revoke_invite", email: a.email };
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
    case "set_editor_approvals": {
      if ((ws.editorApprovals === true) === req.on) {
        return {
          unchanged: true,
          note: `Editors ${req.on ? "already" : "already don't"} approve changes here.`,
        };
      }
      if (!confirm) return previewed(previewOf(req, { library }));
      await setEditorApprovalsIn(ctx, ws, userId, req.on);
      return { done: true, editor_approvals: req.on };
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
    case "invite": {
      const email = cleanEmail(req.email);
      const members = await membersOf(ctx, ws);
      if (members.some((m) => m.email?.toLowerCase() === email)) {
        throw new ConvexError(`${email} is already in this library: see \`status\``);
      }
      const now = Date.now();
      const emailed = await emailedInvites(ctx, ws._id);
      const waiting = emailed.filter((r) => inviteLive(r, now));
      const earlier = emailed.filter((r) => r.email === email);
      const replaces = earlier.some((r) => inviteLive(r, now));
      const seats = await seatsFor(ctx, ws, waiting.length - (replaces ? 1 : 0));
      const refusal = inviteRefusal(seats, library);
      if (refusal) throw new ConvexError(refusal);
      const preview = previewOf({ ...req, email }, { library, seats, replaces });
      if (!confirm) return previewed(preview);
      await limitInvites(ctx, ws);
      // One invite a person: a new one replaces theirs, and expired ones go.
      for (const r of emailed) {
        if (r.email === email || !inviteLive(r, now)) await ctx.db.delete(r._id);
      }
      const code = newCode();
      const expiresAt = now + INVITE_DAYS * DAY_MS;
      const invite = await ctx.db.insert("invites", {
        workspaceId: ws._id,
        code,
        createdBy: userId,
        ...(req.role === "reader" ? { role: "reader" as const } : {}),
        email,
        expiresAt,
      });
      // The Admin by the name they gave, else their address: the email names them.
      const message = inviteEmail({
        library,
        inviter: nameOf((await peopleOf(ctx, [userId])).get(userId)),
        role: req.role,
        url: `${SITE()}/invite/${code}`,
        email,
      });
      // Sent once the invite is saved; Resend's answer can't undo it.
      await ctx.scheduler.runAfter(0, internal.manage.sendInvite, { to: email, ...message });
      // Its address is kept no longer than the invite works.
      await ctx.scheduler.runAt(expiresAt, internal.manage.expireInvite, { id: invite });
      return {
        done: true,
        invited: email,
        role: req.role,
        expires_at: new Date(expiresAt).toISOString().slice(0, 10),
        note:
          `librocat is emailing ${email} a link to join. They take a seat when they join; ` +
          "until then the invite waits in `status`.",
      };
    }
    case "revoke_invite": {
      const email = cleanEmail(req.email);
      const now = Date.now();
      const live = (await emailedInvites(ctx, ws._id)).some(
        (r) => r.email === email && inviteLive(r, now),
      );
      if (!live) throw new ConvexError(noInviteFor(email));
      if (!confirm) return previewed(previewOf({ ...req, email }, { library }));
      await revokeInviteIn(ctx, ws, userId, email);
      return { done: true, revoked: email };
    }
  }
}

/** An emailed invite's days are over: its row, and the address it holds, go. */
export const expireInvite = internalMutation({
  args: { id: v.id("invites") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const row = await ctx.db.get(id);
    if (row && !isShareLink(row) && !inviteLive(row, Date.now())) await ctx.db.delete(id);
    return null;
  },
});

/** Send one invite email (scheduled by manageIn, after its transaction commits). */
export const sendInvite = internalAction({
  args: { to: v.string(), subject: v.string(), text: v.string() },
  returns: v.null(),
  handler: async (_ctx, email) => {
    try {
      await sendEmail(email);
    } catch (exc) {
      const error = exc instanceof Error ? exc.message : String(exc);
      console.warn(JSON.stringify({ inviteEmail: { error } }));
    }
    return null;
  },
});
