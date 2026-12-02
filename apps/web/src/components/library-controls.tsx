"use client";

import { AlertTriangle } from "lucide-react";
import { useState, useTransition } from "react";
import { createLibraryAndCheckout } from "@/app/dashboard/(settings)/billing/actions";
import {
  createLibrary,
  deleteLibrary,
  type LibraryResult,
  leaveLibrary,
  renameLibrary,
} from "@/app/dashboard/library/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { SaveField } from "@/components/save-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { agentMark } from "@/lib/agent-policy";
import { count, countRedirect } from "@/lib/analytics";
import { toast } from "@/lib/toast";
import { sentence } from "@/lib/utils";

function useAction() {
  const [pending, start] = useTransition();
  const act = (fn: () => Promise<LibraryResult>, done?: string) =>
    start(async () => {
      const result = await fn();
      if (!result.ok) toast.error(sentence(result.error));
      else if (done) toast.success(done);
    });
  return { pending, act };
}

/** Name a new library; it opens on its Connect page. */
export function NewLibraryForm() {
  const { pending, act } = useAction();
  const [name, setName] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        act(() => countRedirect("library_created", () => createLibrary(name)));
      }}
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="library-name">Name</FieldLabel>
          <Input
            id="library-name"
            value={name}
            maxLength={60}
            placeholder="Acme docs"
            onChange={(e) => setName(e.target.value)}
            required
            {...agentMark("form.field")}
          />
          <FieldDescription>You can rename it later.</FieldDescription>
        </Field>
        <Field orientation="horizontal">
          <Button type="submit" disabled={pending || !name.trim()} {...agentMark("library.create")}>
            Create library
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
}

/**
 * Name a library that comes with a plan (past the one Free library): it is
 * made, then its Checkout opens, billed yearly.
 */
export function NewPaidLibraryForm() {
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const buy = (plan: "individual" | "team") =>
    start(async () => {
      count("checkout_started", { plan, interval: "annual" });
      const result = await createLibraryAndCheckout(name, plan);
      setError(result.error);
    });
  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <FieldGroup>
        {error && (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Field>
          <FieldLabel htmlFor="library-name">Name</FieldLabel>
          <Input
            id="library-name"
            value={name}
            maxLength={60}
            placeholder="Acme engineering"
            onChange={(e) => setName(e.target.value)}
            required
            {...agentMark("form.field")}
          />
          <FieldDescription>You can rename it later.</FieldDescription>
        </Field>
        <Field orientation="horizontal">
          <Button
            type="button"
            disabled={pending || !name.trim()}
            onClick={() => buy("team")}
            {...agentMark("billing.plan")}
          >
            Create with Team
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={pending || !name.trim()}
            onClick={() => buy("individual")}
            {...agentMark("billing.plan")}
          >
            Create with Individual
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
}

export function RenameLibraryForm({ name: initial }: { name: string }) {
  const { pending, act } = useAction();
  // No toast: the top bar's selector shows the new name, and Save goes.
  return (
    <SaveField
      label="Library name"
      control="library.rename"
      initial={initial}
      pending={pending}
      onSave={(name) => act(() => renameLibrary(name))}
    />
  );
}

/**
 * Delete one library for good: its concepts, members' access, and plan, after
 * asking in words that say what happens to the plan (src/lib/delete-copy.ts).
 */
export function DeleteLibraryControl({
  id,
  title,
  description,
}: {
  id: string;
  title: string;
  description: string;
}) {
  const { pending, act } = useAction();
  return (
    <ConfirmButton
      control="library.delete"
      label="Delete library"
      title={title}
      description={description}
      confirm="Delete the library"
      danger
      pending={pending}
      onConfirm={() => act(() => deleteLibrary(id))}
    />
  );
}

/** Leave a library someone else owns: it goes from your list, and stays for its team. */
export function LeaveLibraryControl({ id, name }: { id: string; name: string }) {
  const { pending, act } = useAction();
  return (
    <ConfirmButton
      control="library.leave"
      label="Leave library"
      title={`Leave “${name}”?`}
      description="It goes from your list and stays for its team. Its admins can invite you back."
      confirm="Leave the library"
      pending={pending}
      onConfirm={() => act(() => leaveLibrary(id))}
    />
  );
}
