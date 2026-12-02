"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { SaveField } from "@/components/save-field";
import { authClient } from "@/lib/auth-client";
import { toast } from "@/lib/toast";

/** Your name, as your teammates see it on Team, by its people and its agents. */
export function NameForm({ name }: { name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <SaveField
      label="Your name"
      control="account.name"
      initial={name}
      pending={pending}
      onSave={(next) =>
        start(async () => {
          const { error } = await authClient.updateUser({ name: next });
          if (error) {
            toast.error(error.message ?? "Could not save your name");
            return;
          }
          toast.success("Saved");
          router.refresh();
        })
      }
    />
  );
}
