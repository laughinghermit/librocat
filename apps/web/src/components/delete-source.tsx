import { Trash2 } from "lucide-react";
import { deleteSource } from "@/app/dashboard/sources/actions";
import { ConfirmButton } from "@/components/confirm-button";

/** Delete a kept file, after asking (last of the buttons under its title, quiet): its file and text go, back to Files. */
export function DeleteSource({ id }: { id: string }) {
  return (
    <ConfirmButton
      control="file.delete"
      quiet
      label={
        <>
          <Trash2 /> Delete
        </>
      }
      title="Delete this file?"
      description="Its text goes too. Concepts that cite it keep a citation that stops working."
      confirm="Delete the file"
      action={deleteSource}
      fields={{ id }}
    />
  );
}
