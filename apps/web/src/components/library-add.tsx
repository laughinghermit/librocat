"use client";

import { Link as LinkIcon, Paperclip, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { saveLink } from "@/app/dashboard/sources/actions";
import { AttachInput, useAttach } from "@/components/attach-files";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useFilePicker } from "@/components/ui/file-input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { agentMark } from "@/lib/agent-policy";

/**
 * The main screen's quiet Add: attach files (the picker opens at once), or
 * save a web page to read later, typed right where Add was (Individual and
 * Team; on Free it leads to Billing).
 */
export function LibraryAdd({ canSaveLinks }: { canSaveLinks: boolean }) {
  const router = useRouter();
  const picker = useFilePicker();
  const { busy, attach } = useAttach();
  const [linking, setLinking] = useState(false);

  if (linking) {
    return (
      <form action={saveLink} className="flex w-full max-w-md items-center gap-2">
        <InputGroup>
          <InputGroupAddon>
            <LinkIcon />
          </InputGroupAddon>
          <InputGroupInput
            name="url"
            type="url"
            required
            autoFocus
            placeholder="https://"
            aria-label="A page's URL"
            {...agentMark("form.field")}
            onKeyDown={(e) => {
              if (e.key === "Escape") setLinking(false);
            }}
          />
          <InputGroupAddon align="inline-end">
            <SaveButton />
          </InputGroupAddon>
        </InputGroup>
        <Button
          type="button"
          variant="ghost"
          onClick={() => setLinking(false)}
          {...agentMark("form.cancel")}
        >
          Cancel
        </Button>
      </form>
    );
  }
  return (
    <>
      <AttachInput picker={picker} attach={attach} />
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="default"
              disabled={busy !== null}
              {...agentMark("library.add-menu")}
            />
          }
        >
          {busy ? <Spinner /> : <Plus />}
          {busy ? `Uploading ${busy}` : "Add"}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          <DropdownMenuItem {...agentMark("library.add")} onClick={() => picker.open()}>
            <Paperclip />
            Attach files
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => (canSaveLinks ? setLinking(true) : router.push("/dashboard/billing"))}
          >
            <LinkIcon />
            {canSaveLinks ? "Save a link" : "Save links: upgrade"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}

/** The link's submit: it reads the page first, so it says so while it does. */
function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <InputGroupButton
      type="submit"
      variant="secondary"
      disabled={pending}
      {...agentMark("library.add")}
    >
      {pending && <Spinner />}
      {pending ? "Reading…" : "Save link"}
    </InputGroupButton>
  );
}
