/**
 * What a person's browser agent may do on the dashboard, through UI SDK's
 * agent bridge (src/lib/agent-bridge.ts, docs/cloud.md "The dashboard's page
 * tools"). Every control is the agent's to drive (owner decision
 * 2026-12-01), but nothing changes without the person: each control the
 * bridge can reach carries one of the ids below (`agentMark`), in one of two
 * tiers:
 *
 * - `free`: reading and moving around (the explorer's tree, its rows and
 *   their menu, a column's order, search, pages, switching
 *   library, Connect, copying a prompt). Runs.
 * - `ask`: anything that changes something, deleting, access and billing
 *   included. The person is asked in the page, Allow or Don't allow, before
 *   anything happens; never remembered. A control with its own dialog
 *   (ConfirmButton) keeps it, and that dialog is the person's: the agent
 *   can't see or press it (`data-agent-hidden`). The server's role checks
 *   stay as they are.
 *
 * Anything else is refused: a control with no id, an id not listed here, a
 * mark this file didn't write. An unlabelled control is a bug, not a
 * permission: that is the default-deny.
 */

export type AgentTier = "free" | "ask";

type Control = {
  tier: AgentTier;
  /** For `ask`: what it does, in the person's words, for the snapshot and the question. */
  does?: string;
  /** For `ask`: a change the toast can put back ("Changed by your agent. Undo"). */
  undo?: boolean;
  /**
   * For `ask` on a box that holds other controls: only these actions ask; the
   * controls inside (filling the field, the mode) are decided by their own ids.
   */
  asksOn?: readonly string[];
};

/** Every control the bridge may reach, by id. */
export const CONTROLS = {
  // Free: read and move around.
  "nav.link": { tier: "free" }, // any link to a dashboard page: tabs, rows, back, pages, the top bar
  "nav.reload": { tier: "free" }, // the dashboard error's "Try again"
  "list.more": { tier: "free" }, // "Show all N" under a short list
  "library.switch": { tier: "free" }, // the library selector
  "library.search": { tier: "free" }, // the header's Search field, its submit, and a phone's search button
  "library.mode": { tier: "free" }, // Ask Libro, beside the field: changes nothing until Enter (library.ask)
  "library.tree": { tier: "free" }, // the explorer's tree: opening a branch, a narrow window's menu button
  "library.sort": { tier: "free" }, // a column's name: the list's order
  "nav.path": { tier: "free" }, // the breadcrumb's "More of the path": the folded steps, each a link
  "library.row-menu": { tier: "free" }, // a row's menu: Open, Copy link, Copy id, a folder's Request a change
  "library.row": { tier: "free" }, // a disclosure: a file's Details, a short list's "Show all"
  "library.view": { tier: "free" }, // a file's Preview and Text, a change's Proposed, a plan's Monthly or Annual
  "account.menu": { tier: "free" }, // the top bar's account menu (its Sign out asks)
  "connect.open": { tier: "free" }, // Connect an agent (every trigger, one dialog), its agents' tabs
  "copy.prompt": { tier: "free" }, // Copy prompt, a command to copy
  "change.request": { tier: "free" }, // opens Request a change (its Send asks: change.ask)
  "file.download": { tier: "free" }, // a file's own download, and "Open in browser"
  "form.field": { tier: "free" }, // typing in a form's field saves nothing; its button asks
  "form.cancel": { tier: "free" }, // closing a form without saving
  "library.add-menu": { tier: "free" }, // the Add menu, and its "Save a link" (the save asks)
  "nav.update": { tier: "free" }, // the stale tab's Reload into the new version: nothing changes
  "team.invites": { tier: "free" }, // Settings › Team's list of invites emailed and waiting

  // Ask first: an ordinary write, once the person allows it.
  "needs.decide": { tier: "ask", does: "Decide this item in Needs you" },
  "needs.dismiss": { tier: "ask", does: "Dismiss this item from Needs you" },
  "change.approve": { tier: "ask", does: "Approve this change request" },
  "change.reject": { tier: "ask", does: "Reject this change request" },
  "change.withdraw": { tier: "ask", does: "Withdraw this change request" },
  "change.send-back": { tier: "ask", does: "Send this change request back to its agent" },
  "change.revert": { tier: "ask", does: "Revert this approved change" },
  "change.ask": { tier: "ask", does: "Leave this note for your agents to change it" },
  // The search pair's submit in Libro's mode (ui/search-bar.tsx SearchBar): typing stays free.
  "library.ask": { tier: "ask", does: "Ask Libro this question (one credit)", asksOn: ["submit"] },
  // "Get Libro's answer" over a search's results (ask-button.tsx): a button, so its press asks.
  // The same sentence as the pair's: one question to the person, whichever way it is asked.
  "library.answer": { tier: "ask", does: "Ask Libro this question (one credit)" },
  "library.editor-approvals": {
    tier: "ask",
    does: "Let Editors approve changes, or only Admins",
    undo: true,
  },
  "library.rename": { tier: "ask", does: "Rename this library" },
  "library.approvals": { tier: "ask", does: "Turn Approve changes on or off", undo: true },
  "library.add": { tier: "ask", does: "Add a file or a link to this library" },
  "data.import": { tier: "ask", does: "Import concepts into this library" },
  "data.export": { tier: "ask", does: "Export this library" },
  // The same two from where people look first: the Add menu's "Import a library…" and the
  // library's own menu's "Export this library" (data-controls.tsx, one implementation).
  "library.import": { tier: "ask", does: "Import a library into this one" },
  "library.export": { tier: "ask", does: "Download an export of this library" },
  "team.invite-role": { tier: "ask", does: "Change who the invite link is for" },
  "team.invite": { tier: "ask", does: "Make a new invite link" },
  "team.role": { tier: "ask", does: "Change a member's role" },
  "account.name": { tier: "ask", does: "Change your name" },
  "account.picture": { tier: "ask", does: "Change your picture" },
  "account.picture-remove": { tier: "ask", does: "Remove your picture" },
  "account.report-email": {
    tier: "ask",
    does: "Turn Libro's review by email on or off",
    undo: true,
  },
  "billing.pay-as-you-go": { tier: "ask", does: "Turn pay-as-you-go on or off", undo: true },
  // Access, billing and what can't be undone: asked like the rest; a dialog of its own follows.
  "account.sign-out": { tier: "ask", does: "Sign out" },
  "account.delete": { tier: "ask", does: "Delete your account" },
  "library.create": { tier: "ask", does: "Create a library" },
  "library.delete": { tier: "ask", does: "Delete this library" },
  "library.empty": { tier: "ask", does: "Empty this library" },
  "library.leave": { tier: "ask", does: "Leave this library" },
  "file.delete": { tier: "ask", does: "Delete this file" },
  "team.remove": { tier: "ask", does: "Remove a member" },
  "team.seat": { tier: "ask", does: "Add a seat" },
  "team.revoke": { tier: "ask", does: "Turn the invite link off" },
  "team.revoke-invite": { tier: "ask", does: "Revoke an invite emailed to someone" },
  "agents.disconnect": { tier: "ask", does: "Disconnect an agent" },
  "billing.plan": { tier: "ask", does: "Choose or change a plan" },
  "billing.seats": { tier: "ask", does: "Change the seats" },
  "billing.portal": { tier: "ask", does: "Open billing" },
  "billing.cap": { tier: "ask", does: "Change pay-as-you-go's cap" },
} as const satisfies Record<string, Control>;

export type ControlId = keyof typeof CONTROLS;

const control = (id: string | null | undefined): Control | undefined =>
  id && Object.hasOwn(CONTROLS, id) ? CONTROLS[id as ControlId] : undefined;

/** The tier of a control id; `null` for one not on the lists (refused). */
export function tierOf(id: string | null | undefined): AgentTier | null {
  return control(id)?.tier ?? null;
}

/** The sentence a control's `data-agent-confirm` carries, which the snapshot shows the agent. */
export function confirmOf(id: ControlId): string | undefined {
  const c: Control = CONTROLS[id];
  return c.tier === "ask" ? `Asks the person first: ${c.does}.` : undefined;
}

/**
 * The attributes that put a control on the lists: its id, and for `ask` the
 * bridge's own "needs a person" mark with what it does.
 * `<Button {...agentMark("library.rename")}>Save</Button>`
 */
export function agentMark(id: ControlId): {
  "data-control": ControlId;
  "data-agent-confirm"?: string;
} {
  const confirm = confirmOf(id);
  return confirm ? { "data-control": id, "data-agent-confirm": confirm } : { "data-control": id };
}

/**
 * Each mark's sentence back to its ids: a step's `confirm` names the controls it
 * touches. Two controls may say the same thing (asking Libro from the pair, or from
 * the results' button), so a sentence can name more than one.
 */
const BY_SENTENCE = new Map<string, ControlId[]>();
for (const id of Object.keys(CONTROLS) as ControlId[]) {
  const s = confirmOf(id);
  if (s) BY_SENTENCE.set(s, [...(BY_SENTENCE.get(s) ?? []), id]);
}

/**
 * Which control a sentence means on this step. The step's own control, when the
 * sentence is its own. Else the mark came from a box around it (the search pair,
 * around its field): a box is an id with `asksOn`, and only its own actions ask.
 */
function meant(ids: readonly ControlId[], own: string | null | undefined): ControlId[] {
  const mine = ids.filter((id) => id === own);
  if (mine.length) return mine;
  const boxes = ids.filter((id) => (CONTROLS[id] as Control).asksOn);
  return boxes.length ? boxes : [...ids];
}

/** A step, as the bridge's `allow` gets it, and the control id found on its element. */
export type Step = { action: string; confirm?: string; control?: string | null };

export type Decision =
  | { run: true }
  | { run: false; reason: string }
  | { ask: string; control: ControlId };

/**
 * Whether a step runs, asks the person, or is refused. A step that touches
 * a marked control comes with `confirm`, every mark's sentence joined by
 * semicolons: each must be one of ours, and the person is asked about all. Else the
 * control id on its element decides, and only `free` runs.
 */
export function decide(step: Step): Decision {
  if (step.confirm) {
    const named = step.confirm.split("; ").map((s) => BY_SENTENCE.get(s.trim()));
    if (named.some((ids) => ids === undefined)) {
      return { run: false, reason: "Not something the agent can do here; ask the person." };
    }
    const known = (named as ControlId[][]).flatMap((ids) => meant(ids, step.control));
    const asks = known.filter((id) => {
      const c: Control = CONTROLS[id];
      return c.tier === "ask" && (!c.asksOn || c.asksOn.includes(step.action));
    });
    if (asks.length)
      return { ask: asks.map((id) => (CONTROLS[id] as Control).does).join("; "), control: asks[0] };
  }
  const own = control(step.control);
  if (!own) return { run: false, reason: "Not something the agent can do here; ask the person." };
  if (own.tier === "free") return { run: true };
  // An ask control that nothing above asked for: reached without its mark, or by an action
  // its `asksOn` doesn't list. The person is asked, never skipped and never refused unasked.
  return { ask: own.does ?? "Do this", control: step.control as ControlId };
}

/** Whether a confirmed change on this control can be put back from the toast. */
export const undoable = (id: string | null | undefined) => control(id)?.undo === true;

/** The ids in a tier, for the docs and the tests. */
export const idsIn = (tier: AgentTier) =>
  (Object.keys(CONTROLS) as ControlId[]).filter((id) => CONTROLS[id].tier === tier);
