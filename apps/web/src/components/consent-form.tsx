"use client";

import { useEffect, useState } from "react";
import { pickLibrary } from "@/app/(auth)/consent/actions";
import { Button } from "@/components/ui/button";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { count } from "@/lib/analytics";
import { authClient } from "@/lib/auth-client";
import { toast } from "@/lib/toast";

type PublicClient = { client_name?: string; client_uri?: string };

const SCOPE_LABELS: Record<string, string> = {
  openid: "Know who you are",
  profile: "See your name",
  email: "See your email address",
  offline_access: "Stay connected until you disconnect it",
};

type Library = { slug: string; name: string };

/**
 * Approve or deny an agent's request; Better Auth redirects back to the
 * agent. With several libraries, the person first picks the one the agent
 * works in (`initial`: the one the dashboard has open).
 */
export function ConsentForm({
  clientId,
  scopes,
  libraries = [],
  initial,
}: {
  clientId: string;
  scopes: string[];
  libraries?: Library[];
  initial?: string;
}) {
  const [client, setClient] = useState<PublicClient | null>(null);
  const [loading, setLoading] = useState(false);
  const [library, setLibrary] = useState(initial ?? libraries[0]?.slug ?? "");
  const several = libraries.length > 1;

  useEffect(() => {
    if (!clientId) return;
    authClient.oauth2
      .publicClient({ query: { client_id: clientId } })
      .then(({ data }) => setClient((data as PublicClient) ?? null));
  }, [clientId]);

  async function decide(accept: boolean) {
    setLoading(true);
    // The library first, so the agent's first call already reaches it.
    if (accept && several && clientId) {
      const failed = await pickLibrary(clientId, library);
      if (failed) {
        toast.error(failed);
        setLoading(false);
        return;
      }
    }
    const { error } = await authClient.oauth2.consent({ accept });
    if (error) {
      toast.error(error.message ?? "Could not record your decision");
      setLoading(false);
    } else if (accept) count("agent_approved");
    // On success Better Auth redirects the browser back to the agent.
  }

  const name = client?.client_name ?? "An MCP client";
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="type-heading">{name}</p>
        {client?.client_uri && <p className="text-sm text-muted-foreground">{client.client_uri}</p>}
      </div>
      {several && (
        <FieldSet>
          <FieldLegend variant="label">Library</FieldLegend>
          <RadioGroup value={library} onValueChange={(v) => setLibrary(String(v))}>
            {libraries.map((l) => (
              // The legend names the group; each radio's label is the one around it.
              <Label key={l.slug}>
                <RadioGroupItem value={l.slug} />
                {l.name}
              </Label>
            ))}
          </RadioGroup>
        </FieldSet>
      )}
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
        <li>
          Search, read, and write the concepts and files in{" "}
          {several ? "the library you pick" : "your library"}
        </li>
        {scopes
          .filter((s) => SCOPE_LABELS[s])
          .map((s) => (
            <li key={s}>{SCOPE_LABELS[s]}</li>
          ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        You can disconnect it anytime in the dashboard&apos;s Settings, under Team.
      </p>
      <div className="flex gap-2">
        <Button className="flex-1" disabled={loading} onClick={() => decide(true)}>
          Approve
        </Button>
        <Button
          variant="outline"
          className="flex-1"
          disabled={loading}
          onClick={() => decide(false)}
        >
          Deny
        </Button>
      </div>
    </div>
  );
}
