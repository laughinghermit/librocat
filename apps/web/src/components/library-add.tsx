"use client";

import { Link as LinkIcon, Paperclip, Plus, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { saveLink } from "@/app/dashboard/sources/actions";
import { AttachInput, useAttach } from "@/components/attach-files";
import { IMPORT_LIBRARY, useImport } from "@/components/data-controls";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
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
 * Team; on Free it leads to Billing); then, apart, "Import a library…"
 * (Settings › Library's Import, data-controls.tsx useImport: moving
 * between `npx librocat` and librocat.com) for who may import
 * (`canImport`; for the others it isn't there).
 */
export function LibraryAdd({
  canSaveLinks,
  canImport = false,
}: {
  canSaveLinks: boolean;
  canImport?: boolean;
}) {
  const router = useRouter();
  const picker = useFilePicker();
  const { busy: uploading, attach } = useAttach();
  const importing = useImport();
  const busy = uploading ?? importing.busy;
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
      {canImport && importing.input}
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
          {busy && <Spinner />}
          <Plus />
          {uploading ? `Uploading ${uploading}` : (importing.busy ?? "Add")}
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
          {canImport && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem {...agentMark("library.import")} onClick={importing.open}>
                <Upload />
                {IMPORT_LIBRARY}
              </DropdownMenuItem>
            </>
          )}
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
      {pending && <Spinner aria-label="Reading" />}
      Save link
    </InputGroupButton>
  );
}
