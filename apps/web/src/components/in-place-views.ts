/**
 * What a row opens in place comes from a server action
 * (app/dashboard/concepts/actions.tsx), and an action's answer can only
 * name client components the page already loads: a production build
 * lists them per page, from what the page's own server components import,
 * and an action's imports aren't followed. Without this, opening a concept
 * from the Library failed with "Could not find the module … in the React
 * Client Manifest" (`next dev` lists every module, so it never showed).
 *
 * So a screen whose rows open in place imports this file, which brings each
 * view an action returns, and through it every client component inside.
 * A new view returned by an action goes here too.
 */
import "@/components/concept-view";
import "@/components/revision-changes";
