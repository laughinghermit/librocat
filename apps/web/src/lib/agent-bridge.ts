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

  // A change the person allowed that a switch can take back: say so, with Undo.
  bridge.subscribe((change) => {
    if (change.source !== "agent" || undoing?.ref === change.ref) return;
    if (change.key !== "checked" || !undoable(controlOf(change.ref))) return;
    const ref = change.ref;
    const previous = change.previous;
    toast("Changed by your agent", {
      action: {
        label: "Undo",
        onAction: async () => {
          undoing = { ref, action: "setChecked" };
          try {
            await bridge.act({ steps: [{ ref, action: "setChecked", args: [previous] }] });
          } finally {
            undoing = null;
          }
        },
      },
    });
  });
}
