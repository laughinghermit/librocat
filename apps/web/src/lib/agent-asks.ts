/**
 * The one question the agent bridge puts to the person (agent-bridge.ts):
 * "Your agent wants to …", Allow or Don't allow. The dialog that shows it
 * (components/agent-bridge.tsx) is kept from the agent, so only the person
 * answers. One at a time: the bridge waits for each answer before the next
 * step. Nothing is remembered: every step asks again.
 */

export type Ask = { does: string; detail?: string; answer: (yes: boolean) => void };

let current: Ask | null = null;
const listeners = new Set<() => void>();
const tell = () => {
  for (const l of listeners) l();
};

/** Ask the person; resolves with their answer, `false` when `signal` aborts first. */
export function askPerson(does: string, detail: string | undefined, signal?: AbortSignal) {
  return new Promise<boolean>((resolve) => {
    const done = (yes: boolean) => {
      if (current?.answer !== done) return;
      current = null;
      signal?.removeEventListener("abort", cancel);
      tell();
      resolve(yes);
    };
    const cancel = () => done(false);
    if (signal?.aborted) return resolve(false);
    signal?.addEventListener("abort", cancel);
    // A question still open (it can't be: the bridge waits) is answered no.
    current?.answer(false);
    current = { does, detail, answer: done };
    tell();
  });
}

export const currentAsk = () => current;

export function onAsk(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
