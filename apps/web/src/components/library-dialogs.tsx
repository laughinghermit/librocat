"use client";

import { MessageSquarePlus } from "lucide-react";
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import { type ConnectController, ConnectDialog } from "@/components/connect-panel";
import {
  type ChangeTarget,
  RequestChangeDialog,
  type RequestController,
} from "@/components/request-change";
import { Button } from "@/components/ui/button";
import { createDialogController, DialogTrigger } from "@/components/ui/dialog";
import { agentMark } from "@/lib/agent-policy";

type Dialogs = {
  /** Connect an agent: its triggers take it, and code opens it (`connect.open()`). */
  connect: ConnectController;
  request: RequestController;
  /** Request a change on a concept or a folder, from code (a menu, the palette). */
  requestChange: (target: ChangeTarget) => void;
  /** Says which concept or folder a trigger's Request a change is about, as it opens. */
  setTarget: (target: ChangeTarget) => void;
};

const DialogsContext = createContext<Dialogs | null>(null);

/**
 * The dashboard's shared dialogs, one of each for every trigger (UI SDK's
 * dialog controller): Connect an agent (connect-panel.tsx) and Request a
 * change (request-change.tsx). A trigger anywhere under the shell opens
 * the same one; a menu item or the command palette opens it from code.
 */
export function LibraryDialogs({ remote, children }: { remote: string; children: ReactNode }) {
  const [connect] = useState(() => createDialogController<unknown, unknown>());
  const [request] = useState(() => createDialogController<unknown, unknown>());
  const [target, setTarget] = useState<ChangeTarget | null>(null);
  const requestChange = useCallback(
    (to: ChangeTarget) => {
      setTarget(to);
      void request.open();
    },
    [request],
  );
  const value = useMemo(
    () => ({ connect, request, requestChange, setTarget }),
    [connect, request, requestChange],
  );
  return (
    <DialogsContext value={value}>
      {children}
      <ConnectDialog controller={connect} remote={remote} />
      <RequestChangeDialog controller={request} target={target} />
    </DialogsContext>
  );
}

/** The shared dialogs, where the shell is; none elsewhere (a page off the dashboard). */
export const useLibraryDialogs = () => useContext(DialogsContext);

/**
 * A button that opens Connect an agent: `header`, the header row's green
 * "Connect" (shown only while no agent has connected); `page`, an empty
 * library's one filled button; `section`, Settings › Team's quiet one.
 */
export function ConnectTrigger({ place }: { place: "header" | "page" | "section" }) {
  const dialogs = useLibraryDialogs();
  if (!dialogs) return null;
  return (
    <DialogTrigger
      controller={dialogs.connect}
      render={
        <Button
          variant={place === "section" ? "outline" : "default"}
          size={place === "page" ? "default" : "sm"}
          {...agentMark("connect.open")}
        />
      }
    >
      {place === "header" ? "Connect" : "Connect an agent"}
    </DialogTrigger>
  );
}

/** "Request a change" on a concept's title row: outlined, an icon and the words. */
export function RequestChangeButton({ target }: { target: ChangeTarget }) {
  const dialogs = useLibraryDialogs();
  if (!dialogs) return null;
  return (
    <DialogTrigger
      controller={dialogs.request}
      onClick={() => dialogs.setTarget(target)}
      render={<Button variant="outline" size="sm" {...agentMark("change.request")} />}
    >
      <MessageSquarePlus /> Request a change
    </DialogTrigger>
  );
}
