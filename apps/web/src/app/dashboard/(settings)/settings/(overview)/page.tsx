import { AlertTriangle } from "lucide-react";
import { ApprovalsSwitch } from "@/components/approvals-switch";
import { DeleteIndexButton, ExportButton, ImportButton } from "@/components/data-controls";
import { ErrorAlert } from "@/components/error-alert";
import {
  DeleteLibraryControl,
  LeaveLibraryControl,
  RenameLibraryForm,
} from "@/components/library-controls";
import { Notices, Section, Sections } from "@/components/section";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { deleteLibraryCopy } from "@/lib/delete-copy";
import { getLibraries, getMe } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";

export const metadata = { title: "Library settings | librocat" };

/**
 * Settings › Library: its name, Approve changes (and who approves), export and import, and the
 * way out (empty, leave, delete), as sections under thin rules. Team,
 * Billing, and your account are the other tabs under the title.
 */
export default async function LibrarySettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireSession();
  const { error: failed } = await searchParams;
  const [{ data: libraries, error }, { data: me }] = await Promise.all([getLibraries(), getMe()]);
  const current = libraries?.find((l) => l.current) ?? libraries?.[0];
  // What deleting it does to its plan: a Team's home ends the Team for all
  // its libraries (src/lib/delete-copy.ts).
  const ws = me?.workspace?.id === current?.id ? me?.workspace : null;
  const deleting =
    current &&
    deleteLibraryCopy({
      name: current.name,
      plan: ws?.plan ?? current.plan,
      billedWith: ws?.billedWith ?? null,
      covers: ws?.covers ?? [],
    });
  const admin = current ? current.role === "admin" || current.owner : false;
  // A Reader only reads: export, but no import.
  const reader = current?.role === "reader" && !current.owner;
  // While the library approves changes, only its Admins import (convex/changes.ts).
  const approvals = ws?.approvals ?? false;
  const imports = !reader && (admin || !approvals);

  return (
    <>
      {!current ? (
        <ErrorAlert>{error ?? "No library yet."}</ErrorAlert>
      ) : (
        <>
          <Notices>
            {failed === "approvals" && (
              <Alert variant="destructive">
                <AlertTriangle />
                <AlertDescription>
                  Approve changes couldn't be switched. Please try again.
                </AlertDescription>
              </Alert>
            )}
            {failed === "empty" && (
              <Alert variant="destructive">
                <AlertTriangle />
                <AlertDescription>
                  The library couldn't be emptied. Please try again.
                </AlertDescription>
              </Alert>
            )}
          </Notices>
          <Sections>
            {admin && (
              <Section title="Name">
                <RenameLibraryForm name={current.name} />
              </Section>
            )}

            {admin && ws && (
              <Section
                title="Approve changes"
                note="Agents' changes wait for an Admin to approve them before anyone can search them."
                action={<ApprovalsSwitch enabled={approvals} />}
              >
                {approvals && (
                  <ItemGroup>
                    <Item variant="flush" size="sm">
                      <ItemContent>
                        <ItemTitle>Editors can approve too</ItemTitle>
                        <ItemDescription>Off, only Admins approve changes.</ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <ApprovalsSwitch which="editors" enabled={ws.editorApprovals} />
                      </ItemActions>
                    </Item>
                  </ItemGroup>
                )}
              </Section>
            )}

            <Section title="Your data">
              <ItemGroup>
                <Item variant="flush" size="sm">
                  <ItemContent>
                    <ItemTitle>Export</ItemTitle>
                    <ItemDescription>
                      Markdown, your files, and every concept's history.
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <ExportButton />
                  </ItemActions>
                </Item>
                {imports && (
                  <Item variant="flush" size="sm">
                    <ItemContent>
                      <ItemTitle>Import</ItemTitle>
                      <ItemDescription>
                        Concepts it adds keep their history; others get a new version.
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <ImportButton />
                    </ItemActions>
                  </Item>
                )}
              </ItemGroup>
            </Section>

            {/* Everyone has a way out: admins delete it, and everyone but its owner can leave. */}
            <Section title="Danger zone" description="These can't be undone.">
              <ItemGroup>
                {admin && (
                  <Item variant="flush" size="sm">
                    <ItemContent>
                      <ItemTitle>Empty this library</ItemTitle>
                      <ItemDescription>
                        Every concept, link, and source goes. The library and its plan stay.
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <DeleteIndexButton />
                    </ItemActions>
                  </Item>
                )}
                {!current.owner && (
                  <Item variant="flush" size="sm">
                    <ItemContent>
                      <ItemTitle>Leave this library</ItemTitle>
                      <ItemDescription>
                        It goes from your list. The library stays for its team.
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <LeaveLibraryControl id={current.id} name={current.name} />
                    </ItemActions>
                  </Item>
                )}
                {admin && deleting && (
                  <Item variant="flush" size="sm">
                    <ItemContent>
                      <ItemTitle>Delete this library</ItemTitle>
                      <ItemDescription>{deleting.row}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <DeleteLibraryControl
                        id={current.id}
                        title={deleting.title}
                        description={deleting.description}
                      />
                    </ItemActions>
                  </Item>
                )}
              </ItemGroup>
            </Section>
          </Sections>
        </>
      )}
    </>
  );
}
