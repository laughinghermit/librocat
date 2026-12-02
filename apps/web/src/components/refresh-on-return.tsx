"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { type Field, pageBusy, plainSameOriginClick, staleAction } from "@/lib/stale-tab";

/** The least time between two refreshes, however often the tab comes back. */
const APART = 60_000;

/** This build's deployment (next.config.ts); empty off Vercel, where nothing is checked. */
const MINE = process.env.LIBROCAT_DEPLOYMENT || null;

/** The live id an automatic reload went for, so a second one never loops (stale-tab.ts). */
const KEY = "librocat:stale-reload";

/** Which deployment serves now: one small request, null when unsure. */
async function live(): Promise<string | null> {
  try {
    const res = await fetch("/api/deployment", { cache: "no-store" });
    const { id } = (await res.json()) as { id?: unknown };
    return typeof id === "string" ? id : null;
  } catch {
    return null;
  }
}

/** The page's form fields, as stale-tab.ts reads them. */
function fields(): Field[] {
  const active = document.activeElement;
  const out: Field[] = [];
  for (const el of document.querySelectorAll("input, textarea, select, [contenteditable]")) {
    const focused = el === active;
    if (el instanceof HTMLInputElement) {
      if (["hidden", "submit", "button", "reset", "image"].includes(el.type)) continue;
      out.push(
        el.type === "checkbox" || el.type === "radio"
          ? { focused, checked: el.checked, defaultChecked: el.defaultChecked }
          : { focused, value: el.value, defaultValue: el.defaultValue },
      );
    } else if (el instanceof HTMLTextAreaElement) {
      out.push({ focused, value: el.value, defaultValue: el.defaultValue });
    } else if (el instanceof HTMLSelectElement) {
      const picked = (d: boolean) =>
        Array.from(el.options, (o) => ((d ? o.defaultSelected : o.selected) ? "1" : "0")).join("");
      out.push({ focused, value: picked(false), defaultValue: picked(true) });
    } else if (el instanceof HTMLElement && el.isContentEditable) {
      out.push({ focused });
    }
  }
  return out;
}

/** Whether a dialog or a menu is open (one kept mounted but hidden doesn't count). */
const popupOpen = () =>
  Array.from(
    document.querySelectorAll(
      'dialog[open], [aria-modal="true"], [role="dialog"], [role="alertdialog"], [role="menu"], [aria-haspopup][aria-expanded="true"]',
    ),
  ).some((el) => el.checkVisibility?.() ?? true);

/**
 * From now on, a plain click on a same-origin link loads the page in full,
 * which loads the live deployment; Next's own navigation sees the click
 * already handled (link.js checks defaultPrevented).
 */
function fullLinks() {
  document.addEventListener(
    "click",
    (e) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement)) return;
      const go = plainSameOriginClick({
        button: e.button,
        modified: e.metaKey || e.ctrlKey || e.shiftKey || e.altKey,
        target: a.getAttribute("target"),
        download: a.hasAttribute("download"),
        origin: a.origin,
        here: location.origin,
      });
      if (!go || e.defaultPrevented) return;
      e.preventDefault();
      location.href = a.href;
    },
    { capture: true },
  );
}

/**
 * Fresh on return, not live: when the dashboard's tab comes back into view,
 * the screen re-reads its data in place (router.refresh: one request, the
 * page's own reads, no skeleton, the scroll kept), at most once a minute.
 * Nothing runs while the tab is away, and nothing polls.
 *
 * On Vercel the same return first asks which deployment is live (one small
 * request, /api/deployment). A tab from before a deploy then reloads at
 * once if nothing unsaved is on screen, instead of refreshing; with a field
 * in use or a dialog open it refreshes as usual and its next link loads in
 * full (stale-tab.ts). Once it knows it's behind, it asks no more.
 */
export function RefreshOnReturn() {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    let behind: string | null = null;
    let armed = false;
    const back = async () => {
      if (document.visibilityState !== "visible" || Date.now() - last < APART) return;
      last = Date.now();
      if (MINE) {
        const now = behind ?? (await live());
        let reloaded: string | null = null;
        try {
          reloaded = sessionStorage.getItem(KEY);
        } catch {
          // Without storage, one reload for a deploy is still the most it can do here.
        }
        const action = staleAction({
          mine: MINE,
          live: now,
          busy: pageBusy(fields(), popupOpen()),
          reloaded,
        });
        if (action !== "stay") behind = now;
        if (action === "reload") {
          try {
            sessionStorage.setItem(KEY, now ?? "");
          } catch {}
          location.reload();
          return;
        }
        if (action === "full-links" && !armed) {
          armed = true;
          fullLinks();
        }
      }
      router.refresh();
    };
    const onChange = () => void back();
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [router]);
  return null;
}
