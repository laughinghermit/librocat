import { AlertTriangle } from "lucide-react";
import { ApprovalsSwitch } from "@/components/approvals-switch";
import { DeleteIndexButton, ExportButton, ImportButton } from "@/components/data-controls";
import { ErrorAlert } from "@/components/error-alert";
import {
  DeleteLibraryControl,
  LeaveLibraryControl,
  RenameLibraryForm,
} from "@/components/library-controls";
import { Notices, Sections, SettingRow, SettingRows, SettingsSection } from "@/components/section";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { deleteLibraryCopy } from "@/lib/delete-copy";
import { getLibraries, getMe } from "@/lib/librocat";
import { requireSession } from "@/lib/require-session";

export const metadata = { title: "Library settings | librocat" };

/**
 * Settings › Library: its name, Approve changes (and who approves), export and import, and the
 * way out (empty, leave, delete): each a row (section.tsx SettingRow) under its
 * section's heading. Team, Billing and your account are the side bar's other sections.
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
              <SettingsSection title="General">
                <SettingRows>
                  <SettingRow
                    stacked
                    title="Name"
                    description="What your team and their agents see."
                  >
                    <RenameLibraryForm name={current.name} />
                  </SettingRow>
                </SettingRows>
              </SettingsSection>
            )}

            {admin && ws && (
              <SettingsSection title="Approvals">
                <SettingRows>
                  <SettingRow
                    title="Approve changes"
                    description="Agents' changes wait for an Admin to approve them before anyone can search them."
                  >
                    <ApprovalsSwitch enabled={approvals} />
                  </SettingRow>
                  {approvals && (
                    <SettingRow
                      title="Editors can approve too"
                      description="Off, only Admins approve changes."
                    >
                      <ApprovalsSwitch which="editors" enabled={ws.editorApprovals} />
                    </SettingRow>
                  )}
                </SettingRows>
              </SettingsSection>
            )}

            <SettingsSection title="Your data">
              <SettingRows>
                <SettingRow
                  title="Export"
                  description="Markdown, your files, and every concept's history."
                >
                  <ExportButton />
                </SettingRow>
                {imports && (
                  <SettingRow
                    title="Import"
                    description="Concepts it adds keep their history; others get a new version."
                  >
                    <ImportButton />
                  </SettingRow>
                )}
              </SettingRows>
            </SettingsSection>

            {/* Everyone has a way out: admins delete it, and everyone but its owner can leave. */}
            <SettingsSection title="Danger zone" description="These can't be undone.">
              <SettingRows>
                {admin && (
                  <SettingRow
                    title="Empty this library"
                    description="Every concept, link, and source goes. The library and its plan stay."
                  >
                    <DeleteIndexButton />
                  </SettingRow>
                )}
                {!current.owner && (
                  <SettingRow
                    title="Leave this library"
                    description="It goes from your list. The library stays for its team."
                  >
                    <LeaveLibraryControl id={current.id} name={current.name} />
                  </SettingRow>
                )}
                {admin && deleting && (
                  <SettingRow title="Delete this library" description={deleting.row}>
                    <DeleteLibraryControl
                      id={current.id}
                      title={deleting.title}
                      description={deleting.description}
                    />
                  </SettingRow>
                )}
              </SettingRows>
            </SettingsSection>
          </Sections>
        </>
      )}
    </>
  );
}
