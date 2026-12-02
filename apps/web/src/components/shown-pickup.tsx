"use client";

import { useEffect, useRef } from "react";
import { shownNow, shownSeen } from "@/app/dashboard/show-actions";
import { useGoTo } from "@/components/explorer";
import { mayAsk, type Shown, shownKey, shownWords } from "@/lib/shown";
import { toast } from "@/lib/toast";

/**
 * An agent's "show this in the dashboard" picked up (convex/show.ts): the
 * explorer goes where the pointer says, says who sent it in one quiet
 * toast, and clears the pointer. The pointer comes with what the page
 * already read (`shown`, from workspaces.me); when the tab comes back to
 * the front it's asked for once more (a small query, at most every ten
 * seconds), never on a timer. Moving is all it does.
 */
export function ShownPickup({ shown }: { shown: Shown | null }) {
  const go = useGoTo();
  const done = useRef(new Set<string>());
  const asked = useRef(0);
  const follow = useRef((_: Shown) => {});
  follow.current = (s: Shown) => {
    const key = shownKey(s);
    if (done.current.has(key)) return;
    done.current.add(key);
    go(s.location);
    toast(shownWords(s.by));
    void shownSeen(s.at);
  };
  const key = shown ? shownKey(shown) : "";
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for the pointer
  useEffect(() => {
    if (shown) follow.current(shown);
  }, [key]);
  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (!mayAsk(asked.current, now)) return;
      asked.current = now;
      void shownNow().then(
        (s) => s && follow.current(s),
        () => {},
      );
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
  return null;
}
