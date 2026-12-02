import { createAgent, registerTools } from "@ui-sdk/react/agent";
import { elementOf } from "@ui-sdk/react/observe";
import { askPerson } from "@/lib/agent-asks";
import { decide, undoable } from "@/lib/agent-policy";
import { toast } from "@/lib/toast";

/**
 * UI SDK's agent bridge on the signed-in dashboard (docs/cloud.md, "The
 * dashboard's page tools"): `snapshot`, `query` and `act` registered with
 * the browser through WebMCP, for the person's own browser agent. Loaded
 * only where the browser offers WebMCP (components/agent-bridge.tsx), and
 * only on /dashboard. Nothing here sends anything anywhere: the tools run
 * in the page, on what the page already shows.
 *
 * Every step goes through src/lib/agent-policy.ts: free steps run, ordinary
 * writes wait for the person's Allow, the rest is refused. A person's own
 * clicks never pass through here. The only file besides src/components/ui
 * and toast.ts that imports UI SDK (apps/web/.oxlintrc.json).
 */

type Agent = ReturnType<typeof createAgent>;
type Step = Parameters<NonNullable<Parameters<typeof createAgent>[0]>["allow"] & {}>[0];

/**
 * The control id on a component's own element (its root, or its first part,
 * like a menu's trigger). Never one around it: a button inside an open row
 * doesn't take the row's id.
 */
function controlOf(ref: string): string | null {
  try {
    return elementOf(ref)?.getAttribute("data-control") ?? null;
  } catch {
    return null;
  }
}

/** The step in the person's words, under the question: what it changes, to what. */
function detailOf(step: Step): string | undefined {
  const what = step.label?.trim();
  const [arg] = step.args;
  if (step.action === "setChecked") return `${what ?? "It"}: ${arg ? "on" : "off"}`;
  if (step.action === "setValue" && typeof arg === "string") return `${what ?? "It"}: ${arg}`;
  if (step.action === "press" && typeof arg === "string") return arg;
  return what;
}

let agent: Agent | null = null;

/** Starts the bridge once, and registers its tools with the browser. */
export function startAgentBridge(): void {
  if (agent) return;
  // The change the person is putting back from "Undo": it runs without asking again.
  let undoing: { ref: string; action: string } | null = null;

  const bridge = createAgent({
    allow: async (step, { signal }) => {
      if (undoing && undoing.ref === step.ref && undoing.action === step.action) return true;
      const d = decide({
        action: step.action,
        confirm: step.confirm,
        control: controlOf(step.ref),
      });
      if ("ask" in d) return askPerson(d.ask, detailOf(step), signal);
      // A refused press or switch says why: a throw fails the step with its message, where
      // `false` reads only "The app refused …" (UI SDK beta.23's agent: an error from
      // `allow` isn't caught, and a step's error goes back to the agent). Either way it
      // never runs. Not for a value: the bridge also asks before peeking behind a closed
      // tab or section, and a `false` there skips that one, where a throw ends the read.
      if (!d.run && (step.action === "press" || step.action === "setChecked")) {
        throw new Error(d.reason);
      }
      return d.run;
    },
  });
  agent = bridge;

  // The browser's agent gets the same policy again: refused stays refused.
  // An ask step reaching this has the person's Allow already (the bridge's
  // own allow runs first, docs: WebMCP).
  registerTools(bridge, {
    allow: (step) => {
      if (undoing && undoing.ref === step.ref && undoing.action === step.action) return true;
      const d = decide({
        action: step.action,
        confirm: step.confirm,
        control: controlOf(step.ref),
      });
      return "ask" in d || d.run;
    },
  });

  // What a control held before the agent changed it, while its toast shows:
  // a slow save can flip a switch more than once (its optimistic value,
  // then the page's), and Undo goes back to this, not to the last flip.
  const before = new Map<string, unknown>();

  // One Undo for what the agent did, only where it truly goes back without
  // anything new on the server (UI SDK's "Undo the Agent's Changes", kept to
  // these controls: `undoSource` would also put back the search, a list's
  // order and the tree, which are moving around, not changes):
  // - a form's field the agent filled (`form.field`), before it's saved:
  //   the text it held comes back;
  // - a switch the person allowed (`undo` in agent-policy.ts): it's set
  //   back the same way, through the same save.
  // A decision (Approve, Dismiss, Delete) is a server write with no way
  // back in the page, so it gets no Undo: the person allowed it first.
  bridge.subscribe((change) => {
    if (change.source !== "agent" || undoing?.ref === change.ref) return;
    const id = controlOf(change.ref);
    const field = change.key === "value" && id === "form.field";
    const flip = change.key === "checked" && undoable(id);
    // A private value is never put back (nor shown): its field stays as it is.
    if ((!field && !flip) || change.previous === "[redacted]") return;
    const ref = change.ref;
    const action = field ? "setValue" : "setChecked";
    if (!before.has(ref)) before.set(ref, change.previous);
    const previous = before.get(ref);
    // One toast per control, however many times it changed.
    toast(field ? "Filled in by your agent" : "Changed by your agent", {
      id: `agent-undo:${ref}`,
      onDismiss: () => before.delete(ref),
      action: {
        label: "Undo",
        onAction: async () => {
          undoing = { ref, action };
          try {
            // A switch is disabled while its save runs: put it back once it can be.
            await settled(ref);
            const r = await bridge.act({ steps: [{ ref, action, args: [previous ?? ""] }] });
            if (!r.ok) toast.error("Couldn't undo that. Change it back yourself.");
            // Its own save's flips are the person's, not the agent's.
            else if (flip) await settled(ref);
          } finally {
            undoing = null;
            before.delete(ref);
          }
        },
      },
    });
  });

  // In development, the same bridge from the browser's console (UI SDK's "Read It from
  // the Console"): `agent.snapshot()`, `await agent.query(…)`, `await agent.act(…)`, under
  // the same policy. A browser without WebMCP has no other way to it.
  if (process.env.NODE_ENV === "development") {
    (window as unknown as { agent?: Agent }).agent = bridge;
  }
}

/** Waits (up to about 10 s) until a control is enabled: its save has finished. */
async function settled(ref: string): Promise<void> {
  for (let i = 0; i < 100; i++) {
    const el = elementOf(ref);
    const off =
      el?.hasAttribute("disabled") ||
      el?.hasAttribute("data-disabled") ||
      el?.getAttribute("aria-disabled") === "true";
    if (!off) return;
    await new Promise((r) => setTimeout(r, 100));
  }
}
