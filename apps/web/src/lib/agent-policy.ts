/**
 * What a person's browser agent may do on the dashboard, through UI SDK's
 * agent bridge (src/lib/agent-bridge.ts, docs/cloud.md "The dashboard's page
 * tools"). An agent does knowledge work; only a person changes access,
 * billing and what can't be undone. Every control the bridge can reach
 * carries one of the ids below (`agentMark`), in one of three tiers:
 *
 * - `free`: reading and moving around (tabs, search, filters, pages,
 *   opening a row, switching library, Connect, copying a prompt). Runs.
 * - `ask`: an ordinary write. The person is asked in the page, Allow or
 *   Don't allow, before anything happens; never remembered.
 * - `person`: access, billing, deleting, signing out. Refused outright.
 *
 * Anything else is refused: a control with no id, an id not listed here, a
 * mark this file didn't write. That is the default-deny.
 */

export type AgentTier = "free" | "ask" | "person";

type Control = {
  tier: AgentTier;
  /** For `ask` and `person`: what it does, in the person's words, for the snapshot and the question. */
  does?: string;
  /** For `ask`: a change the toast can put back ("Changed by your agent. Undo"). */
  undo?: boolean;
};

/** Every control the bridge may reach, by id. */
export const CONTROLS = {
  // Free: read and move around.
  "nav.link": { tier: "free" }, // any link to a dashboard page: tabs, rows, back, pages, the top bar
  "nav.reload": { tier: "free" }, // the dashboard error's "Try again"
  "list.more": { tier: "free" }, // "Show all N" under a short list
  "library.switch": { tier: "free" }, // the library selector
  "library.search": { tier: "free" },
  "library.filter": { tier: "free" }, // Filter and order
  "library.row": { tier: "free" }, // a row opening in place, a short list's "Show all" toggle
  "library.view": { tier: "free" }, // a file's Preview and Text, a plan's Monthly or Annual
  "account.menu": { tier: "free" }, // the top bar's account menu (its Sign out is person-only)
  "connect.open": { tier: "free" }, // Connect an agent, its agents' tabs
  "copy.prompt": { tier: "free" }, // Copy prompt, a command to copy
  "file.download": { tier: "free" }, // a file's own download, a preview shown on demand
  "form.field": { tier: "free" }, // typing in a form's field saves nothing; its button asks
  "form.cancel": { tier: "free" }, // closing a form without saving
  "library.add-menu": { tier: "free" }, // the Add menu, and its "Save a link" (the save asks)

  // Ask first: an ordinary write, once the person allows it.
  "needs.decide": { tier: "ask", does: "Decide this item in Needs you" },
  "needs.bulk": { tier: "ask", does: "Decide every item of this kind in Needs you" },
  "needs.dismiss": { tier: "ask", does: "Dismiss this item from Needs you" },
  "change.approve": { tier: "ask", does: "Approve this change request" },
  "change.reject": { tier: "ask", does: "Reject this change request" },
  "change.withdraw": { tier: "ask", does: "Withdraw this change request" },
  "library.rename": { tier: "ask", does: "Rename this library" },
  "library.approvals": { tier: "ask", does: "Turn Approve changes on or off", undo: true },
  "library.add": { tier: "ask", does: "Add a file or a link to this library" },
  "data.import": { tier: "ask", does: "Import concepts into this library" },
  "data.export": { tier: "ask", does: "Export this library" },
  "team.invite-role": { tier: "ask", does: "Change who the invite link is for" },
  "team.invite": { tier: "ask", does: "Make a new invite link" },
  "team.role": { tier: "ask", does: "Change a member's role" },
  "account.name": { tier: "ask", does: "Change your name" },
  "account.report-email": {
    tier: "ask",
    does: "Turn Libro's review by email on or off",
    undo: true,
  },
  "billing.pay-as-you-go": { tier: "ask", does: "Turn pay-as-you-go on or off", undo: true },

  // Person only: refused to the agent.
  "nav.update": { tier: "person", does: "Reload into the new version of librocat" }, // the stale tab's Reload
  "account.sign-out": { tier: "person", does: "Sign out" },
  "account.delete": { tier: "person", does: "Delete your account" },
  "library.create": { tier: "person", does: "Create a library" },
  "library.delete": { tier: "person", does: "Delete this library" },
  "library.empty": { tier: "person", does: "Empty this library" },
  "library.leave": { tier: "person", does: "Leave this library" },
  "file.delete": { tier: "person", does: "Delete this file" },
  "team.remove": { tier: "person", does: "Remove a member" },
  "team.seat": { tier: "person", does: "Add a seat" },
  "team.revoke": { tier: "person", does: "Turn the invite link off" },
  "agents.disconnect": { tier: "person", does: "Disconnect an agent" },
  "billing.plan": { tier: "person", does: "Choose or change a plan" },
  "billing.seats": { tier: "person", does: "Change the seats" },
  "billing.portal": { tier: "person", does: "Open billing" },
  "billing.cap": { tier: "person", does: "Change pay-as-you-go's cap" },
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
  if (c.tier === "ask") return `Asks the person first: ${c.does}.`;
  if (c.tier === "person") return `Only the person can do this: ${c.does}.`;
  return undefined;
}

/**
 * The attributes that put a control on the lists: its id, and for `ask` and
 * `person` the bridge's own "needs a person" mark with what it does.
 * `<Button {...agentMark("library.rename")}>Save</Button>`
 */
export function agentMark(id: ControlId): {
  "data-control": ControlId;
  "data-agent-confirm"?: string;
} {
  const confirm = confirmOf(id);
  return confirm ? { "data-control": id, "data-agent-confirm": confirm } : { "data-control": id };
}

/** Each mark's sentence back to its id: a step's `confirm` names the controls it touches. */
const BY_SENTENCE = new Map(
  (Object.keys(CONTROLS) as ControlId[]).flatMap((id) => {
    const s = confirmOf(id);
    return s ? [[s, id] as const] : [];
  }),
);

/** A step, as the bridge's `allow` gets it, and the control id found on its element. */
export type Step = { action: string; confirm?: string; control?: string | null };

export type Decision =
  | { run: true }
  | { run: false; reason: string }
  | { ask: string; control: ControlId };

/**
 * Whether a step runs, asks the person, or is refused. A step that touches
 * a marked control comes with `confirm`, every mark's sentence joined by
 * semicolons: each must be one of ours, and the strictest decides. Else the
 * control id on its element decides, and only `free` runs.
 */
export function decide(step: Step): Decision {
  if (step.confirm) {
    const ids = step.confirm.split("; ").map((s) => BY_SENTENCE.get(s.trim()));
    if (ids.some((id) => id === undefined)) {
      return { run: false, reason: "Not something the agent can do here; ask the person." };
    }
    const known = ids as ControlId[];
    const person = known.find((id) => CONTROLS[id].tier === "person");
    if (person)
      return { run: false, reason: `Only the person can: ${(CONTROLS[person] as Control).does}.` };
    const asks = known.filter((id) => CONTROLS[id].tier === "ask");
    if (asks.length)
      return { ask: asks.map((id) => (CONTROLS[id] as Control).does).join("; "), control: asks[0] };
  }
  const tier = tierOf(step.control);
  if (tier === "free") return { run: true };
  if (tier === null)
    return { run: false, reason: "Not something the agent can do here; ask the person." };
  // An ask or person control reached without its mark: refused all the same.
  return { run: false, reason: "This needs the person." };
}

/** Whether a confirmed change on this control can be put back from the toast. */
export const undoable = (id: string | null | undefined) => control(id)?.undo === true;

/** The ids in a tier, for the docs and the tests. */
export const idsIn = (tier: AgentTier) =>
  (Object.keys(CONTROLS) as ControlId[]).filter((id) => CONTROLS[id].tier === tier);
