import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { locationV } from "./locations";

// librocat's store: one row per OKF concept, per workspace. The workspace
// is the hosted library's source of truth (docs/architecture.md); export gives
// the same OKF files back. Git is optional and there is no repo sync
// (a decision): commit the exported zip to keep it in Git.
// Users, sessions, and OAuth grants live in the Better Auth component
// (convex/betterAuth/schema.ts); a user id here is Better Auth's (the `sub`
// of every token, convex/auth.config.ts).
export default defineSchema({
  // A library. A person can belong to several (convex/membership.ts); the
  // slug names it in `/mcp?library=<slug>` and never changes.
  workspaces: defineTable({
    name: v.string(),
    slug: v.optional(v.string()),
    ownerId: v.string(),
    plan: v.union(v.literal("free"), v.literal("individual"), v.literal("team")),
    conceptCount: v.number(),
    stripeCustomerId: v.optional(v.string()),
    stripeSubscriptionId: v.optional(v.string()),
    // Team: the seats its subscription pays for (the webhook keeps it in step).
    seats: v.optional(v.number()),
    subscriptionStatus: v.optional(v.string()),
    // When a cancelled subscription ends (ms), set until then; unset while it renews.
    cancelAt: v.optional(v.number()),
    // The library whose Team subscription covers this one (convex/teamCover.ts):
    // its plan, seats, and bill are the home's.
    coveredBy: v.optional(v.id("workspaces")),
    // Paused, on Free, past its owner's one Free library, 30 days after a
    // paid plan ended (convex/grace.ts): no agent reaches it, and the
    // dashboard only opens, exports, or deletes it. A plan brings it back.
    pausedAt: v.optional(v.number()),
    // Index credits (cataloging by Jev), per calendar month (UTC,
    // "YYYY-MM"). `indexUsed` counts included credits spent this period;
    // `indexOverage` counts pay-as-you-go credits beyond them. See
    // INDEX_CREDITS in model.ts.
    indexPeriod: v.optional(v.string()),
    indexUsed: v.optional(v.number()),
    indexOverage: v.optional(v.number()),
    // Opt-in: keep indexing past the included credits, billed per credit.
    payAsYouGo: v.optional(v.boolean()),
    // Pay-as-you-go's monthly cap, in cents (PAY_AS_YOU_GO_CAP_CENTS in
    // model.ts); unset reads as the default. `capNotice` is the highest cap
    // email sent this period (80 or 100, percent of the cap), so each goes
    // out once; a new cap clears it.
    payAsYouGoCapCents: v.optional(v.number()),
    capNotice: v.optional(v.object({ period: v.string(), level: v.number() })),
    // Last time Libro started a review for this workspace (cron or "Review
    // now"), the cooldown clock the dashboard button is checked against
    // (convex/libro.ts RUN_COOLDOWN_MS).
    libroRunAt: v.optional(v.number()),
    // Unused: Libro's model sessions and their credits, removed in 3.0.0
    // (Libro now writes nothing). Kept optional because stored rows may
    // still carry them.
    libroReviewedAt: v.optional(v.number()),
    libroPeriod: v.optional(v.string()),
    libroUsed: v.optional(v.number()),
    libroOverage: v.optional(v.number()),
    // Written only before 2026-10-20, when librocat dropped its embedding
    // model (when an embedding was scheduled, and when the duplicate screen
    // by meaning last ran): kept optional so a database from before still
    // validates. Nothing reads them.
    embedAt: v.optional(v.number()),
    duplicatesScreenedAt: v.optional(v.number()),
    // The text of the library's source copies, in bytes (convex/sources.ts),
    // against SOURCE_BYTES in model.ts.
    sourceBytes: v.optional(v.number()),
    // Of sourceBytes, the text (kept, and read from files): model.ts TEXT_BYTES.
    textBytes: v.optional(v.number()),
    sourceCount: v.optional(v.number()),
    // Revisions the library keeps (convex/model.ts recordRevision), against
    // REVISIONS_KEPT; unset on a library from before the count.
    revisionCount: v.optional(v.number()),
    // "Approve changes" (convex/changes.ts): every agent write that changes
    // a concept waits as a change request until someone who approves does, on the
    // dashboard. Off when unset, on every plan.
    approvals: v.optional(v.boolean()),
    // "Editors can approve too" (changes.ts mayApprove): its Editors approve
    // change requests as its Admins do, never their own. Off when unset.
    editorApprovals: v.optional(v.boolean()),
    // When those who approve were last emailed that change requests wait
    // (changes.ts noticeApprovers), and when the next such email is due, if
    // one is scheduled: at most one an hour, and none while one is on its way.
    approvalNoticeAt: v.optional(v.number()),
    approvalNoticeDue: v.optional(v.number()),
    // Its sources counted by kind (facetCounts `source_kind`) by
    // migrations.ts countSourceKinds; a library made since counts as it goes.
    sourceKindsCounted: v.optional(v.boolean()),
    // Its folders (`folders`, `folderLinks`) and each concept's `dir` were
    // built from its concepts (folders.ts rebuildFolders, migrations.ts
    // backfillFolders); a library made since keeps them as it goes. Until
    // then the explorer reads its folders from the concepts' ids instead.
    foldersBuilt: v.optional(v.boolean()),
  })
    .index("by_owner", ["ownerId"])
    .index("by_covered", ["coveredBy"])
    .index("by_slug", ["slug"])
    .index("by_stripe_customer", ["stripeCustomerId"])
    // The largest libraries, for the weekly funnel email (convex/funnel.ts largest).
    .index("by_concepts", ["conceptCount"])
    .index("by_source_bytes", ["sourceBytes"])
    .index("by_text_bytes", ["textBytes"]),

  // The library the dashboard shows each person: the one they last switched
  // to. Agents are unaffected: they use their own (agentLibraries).
  currentLibrary: defineTable({
    userId: v.string(),
    workspaceId: v.id("workspaces"),
  })
    .index("by_user", ["userId"])
    .index("by_workspace", ["workspaceId"]),

  // The library each agent works in, picked by its person on /consent when
  // they approved it (convex/agents.ts choose): one row per person and agent
  // (OAuth client). Without one, the agent uses the default library, and
  // `?library=` on its MCP URL beats both (convex/mcp.ts).
  agentLibraries: defineTable({
    userId: v.string(),
    clientId: v.string(),
    workspaceId: v.id("workspaces"),
  }).index("by_user_client", ["userId", "clientId"]),

  // Each connected agent, for Connect's list (convex/agents.ts): one row per
  // person and agent, made when they approve it (the oauthConsent trigger,
  // convex/auth.ts) and gone when it's disconnected. `workspaceId` is the
  // library its calls last reached, `usedAt` when, written at most hourly.
  agents: defineTable({
    userId: v.string(),
    clientId: v.string(),
    workspaceId: v.id("workspaces"),
    // The name its OAuth client registered with (apps.ts appLabel shows it).
    name: v.string(),
    connectedAt: v.number(),
    usedAt: v.optional(v.number()),
  })
    .index("by_user_client", ["userId", "clientId"])
    .index("by_user", ["userId"])
    .index("by_workspace", ["workspaceId"]),

  // Each library's last weeding report for review_shelf (model.ts
  // keptWeedReport): one row, replaced when the library or the question
  // changes, or after a day.
  weedings: defineTable({
    workspaceId: v.id("workspaces"),
    key: v.string(),
    at: v.number(),
    report: v.any(),
  }).index("by_workspace", ["workspaceId"]),

  members: defineTable({
    workspaceId: v.id("workspaces"),
    userId: v.string(),
    // An admin runs the library (team, billing); a member (an Editor, as
    // people see it) and their agents change it; a reader and their agents
    // only read it (membership.ts canWrite).
    role: v.union(v.literal("admin"), v.literal("member"), v.literal("reader")),
    // Libro's weekly report by email (convex/report.ts). Unset: on for
    // admins, off for members.
    reportEmail: v.optional(v.boolean()),
  })
    .index("by_workspace", ["workspaceId"])
    .index("by_user", ["userId"]),

  // A paid plan of its owner's ended (convex/grace.ts): from `since`, 30 days
  // for their libraries to come within Free's limits. `keep` is the Free
  // library that stays when they have more than Free's one.
  graces: defineTable({
    ownerId: v.string(),
    since: v.number(),
    keep: v.optional(v.id("workspaces")),
    // When what's still over is deleted: a year on, or later if a warning
    // went out late. `warned`: when each email was sent; the deletion
    // waits for `soon` and `last` (grace.ts expire).
    deleteAt: v.optional(v.number()),
    warned: v.optional(
      v.object({
        start: v.optional(v.number()),
        soon: v.optional(v.number()),
        last: v.optional(v.number()),
      }),
    ),
  }).index("by_owner", ["ownerId"]),

  // Team invites: one share link per workspace (convex/team.ts). Anyone with
  // the link who signs in joins the workspace, up to the plan's seats; an
  // admin regenerates the link to revoke it. A row with `email` is an invite
  // an Admin's agent emailed to one person (convex/manage.ts): only that
  // address joins with it, until `expiresAt`, and it's gone once used.
  invites: defineTable({
    workspaceId: v.id("workspaces"),
    code: v.string(),
    createdBy: v.string(),
    // Who joins through it: Editors (members) unless it says readers.
    role: v.optional(v.union(v.literal("member"), v.literal("reader"))),
    email: v.optional(v.string()),
    expiresAt: v.optional(v.number()),
  })
    .index("by_code", ["code"])
    .index("by_workspace", ["workspaceId"]),

  concepts: defineTable({
    workspaceId: v.id("workspaces"),
    cid: v.string(),
    type: v.string(),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    tags: v.array(v.string()),
    status: v.string(),
    frontmatter: v.any(),
    links: v.array(v.string()),
    // The body and the search text live in `bodies`: a Convex transaction
    // reads at most 16 MiB, and the metadata paths (list, status, weeding,
    // finding aids, Libro's review) collect every row of a workspace.
    // Provenance: last write (creation is Convex's built-in _creationTime).
    updatedAt: v.optional(v.number()),
    // Circulation: bumped by MCP get_concept; powers "never retrieved" weeding.
    lastAccessedAt: v.optional(v.number()),
    accessCount: v.optional(v.number()),
    // When automatic indexation last filled this concept's catalog record,
    // and when a job was scheduled and is still in flight (cleared by apply).
    indexedAt: v.optional(v.number()),
    indexingAt: v.optional(v.number()),
    // Libro couldn't catalog it yet (Jev unreachable, or no credit left):
    // the daily job tries again (indexation.ts resumeWaiting). Cleared once
    // it's cataloged, or Jev finds nothing to pick, or its writer fills it.
    catalogWaiting: v.optional(v.boolean()),
    // When Libro last had Jev read this concept for claims tied to a date
    // (convex/libro.ts datesScreen); read again only after it changes.
    datesCheckedAt: v.optional(v.number()),
    // Written only before 2026-10-20 (the concept's vector: when, with which
    // model, and whether it waited for one): kept optional so a database
    // from before still validates. Nothing reads them.
    embeddedAt: v.optional(v.number()),
    embeddedWith: v.optional(v.string()),
    embedDue: v.optional(v.boolean()),
    // Author entry (Cutter's object D): everyone who wrote a revision, as
    // actor keys: `human:<userId>`, the agent's client name, `process:<name>`.
    // Kept on the catalog record so `author` filters never read revisions.
    authors: v.optional(v.array(v.string())),
    // The catalog record's words, stemmed (title, description, tags): search
    // weighs a match here twice one in the body (model.ts search). On this
    // small row, so ranking the catalog never reads bodies.
    catalogStem: v.optional(v.string()),
    // The folder it sits in: its id's part before the last `/` ("" for an
    // id with none; folders.ts dirOf). Set by every write and rename, and by
    // folders.ts rebuildFolders on a concept from before; the thesaurus has none.
    dir: v.optional(v.string()),
    // Its name's sort key (@librocat/core/order titleKey, of its title, else its id): a
    // folder lists its concepts A to Z by it. Set by every write and rename, and by
    // migrations.ts backfillTitleKeys on a concept from before (one without sorts first).
    titleKey: v.optional(v.string()),
  })
    .index("by_workspace_cid", ["workspaceId", "cid"])
    // A folder's own concepts, newest or oldest first, or by id (the explorer, folders.ts).
    .index("by_workspace_dir_updated", ["workspaceId", "dir", "updatedAt"])
    .index("by_workspace_dir_cid", ["workspaceId", "dir", "cid"])
    // A folder's own concepts A to Z, the explorer's order (folders.ts filesIn).
    .index("by_workspace_dir_titleKey", ["workspaceId", "dir", "titleKey"])
    // What changed lately (duplicate screening, the capped review passes).
    .index("by_workspace_updated", ["workspaceId", "updatedAt"])
    // What waits for Libro, library by library (indexation.ts resumeWaiting).
    .index("by_catalog_waiting", ["catalogWaiting", "workspaceId"])
    .searchIndex("search_catalog", {
      searchField: "catalogStem",
      filterFields: ["workspaceId", "type", "status"],
    }),

  // One row per concept: the Markdown body and the searchable text (title +
  // description + tags + body, stemmed by @librocat/core stemText; Convex
  // search indexes exactly one field). `type` and `status` are copied here
  // so search can filter on them. Search reads it with the catalog record's
  // own on `concepts` (model.ts search). `searchText`, the same text
  // unstemmed, was never searched: no longer written, and cleared by
  // migrations:dropSearchText before the field goes.
  bodies: defineTable({
    workspaceId: v.id("workspaces"),
    cid: v.string(),
    type: v.string(),
    status: v.string(),
    body: v.string(),
    searchText: v.optional(v.string()),
    searchStem: v.optional(v.string()),
  })
    .index("by_workspace_cid", ["workspaceId", "cid"])
    .searchIndex("search_stem", {
      searchField: "searchStem",
      filterFields: ["workspaceId", "type", "status"],
    }),

  // Source copies (convex/sources.ts): the text of a document, page, or
  // transcript an agent read, kept so an agent can quote it exactly later.
  // The original stays where it lives. A concept cites a copy in its OKF
  // `sources` by the copy's URL, or as `source:<sid>`.
  sources: defineTable({
    workspaceId: v.id("workspaces"),
    sid: v.string(),
    title: v.string(),
    // An attached file (convex/attachments.ts): the original, in Convex file
    // storage, its type and name, and where reading it stands. `bytes` stays
    // the text's size; the library's `sourceBytes` counts both.
    storageId: v.optional(v.id("_storage")),
    mime: v.optional(v.string()),
    filename: v.optional(v.string()),
    fileBytes: v.optional(v.number()),
    status: v.optional(v.union(v.literal("processing"), v.literal("ready"), v.literal("failed"))),
    // Why it failed, or what couldn't be read (a picture that couldn't be converted).
    error: v.optional(v.string()),
    // Written only before 2026-10-20 (parts that waited for index credits
    // to be embedded): kept optional so a database from before still
    // validates. Nothing reads it.
    waiting: v.optional(v.number()),
    // Where the original lives, as given: a URL, or a path.
    location: v.optional(v.string()),
    // md, txt, html, pdf, docx, document, sheet, slides, transcript, or other:
    // how the text was made.
    kind: v.string(),
    bytes: v.number(),
    parts: v.number(),
    // The text's fingerprint (@librocat/core/sources hashText): the same text
    // added again is the same source.
    hash: v.string(),
    userId: v.optional(v.string()),
    client: v.optional(v.string()),
    updatedAt: v.number(),
    // Source watch (convex/fetching.ts): when librocat last fetched the page
    // to compare, and why it couldn't, if it couldn't.
    checkedAt: v.optional(v.number()),
    checkError: v.optional(v.string()),
    // The title, stemmed as a concept's catalog record is (model.ts
    // titleStemOf): search finds a source by it (sources.ts sourceHits), so
    // a picture or a scan with no text is found too. Unset on a source from
    // before it, until migrations:indexSourceTitles. Its tags join it.
    titleStem: v.optional(v.string()),
    // Its title's sort key (@librocat/core/order titleKey): Files lists A to Z by it.
    // Set when it's kept, and by migrations.ts backfillTitleKeys on one from before.
    titleKey: v.optional(v.string()),
    // What Jev picked when it read a person's file (convex/fileCatalog.ts):
    // one of its own sentences as its description, and tags from the
    // library's vocabulary; `cataloged` says so, and by which model.
    description: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
    cataloged: v.optional(
      v.object({
        description: v.optional(v.literal("transcribed")),
        tags: v.optional(v.literal("selected")),
        by: v.array(v.string()),
        at: v.number(),
      }),
    ),
    // How far Libro has read it, in parts (fileCatalog.ts): all of them
    // once it's done.
    libroRead: v.optional(v.number()),
  })
    .index("by_workspace_sid", ["workspaceId", "sid"])
    .index("by_workspace_location", ["workspaceId", "location"])
    .index("by_workspace_hash", ["workspaceId", "hash"])
    .index("by_storage", ["storageId"])
    // The newest first (get_source's list).
    .index("by_workspace_updated", ["workspaceId", "updatedAt"])
    // One kind's, newest first (the explorer's Files, folders.ts filesOf).
    .index("by_workspace_kind_updated", ["workspaceId", "kind", "updatedAt"])
    // A to Z, all kinds or one (the explorer's Files, explorer.ts files).
    .index("by_workspace_titleKey", ["workspaceId", "titleKey"])
    .index("by_workspace_kind_titleKey", ["workspaceId", "kind", "titleKey"])
    .searchIndex("search_title", {
      searchField: "titleStem",
      filterFields: ["workspaceId"],
    }),

  // A source's parts, in order: its text a page at a time (about 4,000
  // characters), searched for passages (`get_source` with a query), and a
  // file's own parts (`media`): a picture, or, on a source from before
  // 2026-10-20, a PDF window of pages.
  // A person's file Libro is still reading (convex/fileCatalog.ts), a read
  // at a time: the next part, the concepts already flagged (not asked
  // again), and `waiting` when the month's file credits ran out (a daily
  // job goes on once they renew). Gone once the file is read to its end.
  fileReads: defineTable({
    workspaceId: v.id("workspaces"),
    sourceId: v.id("sources"),
    next: v.number(),
    flagged: v.array(v.string()),
    waiting: v.optional(v.boolean()),
  })
    .index("by_source", ["sourceId"])
    .index("by_workspace", ["workspaceId"])
    .index("by_waiting", ["waiting"]),

  sourceParts: defineTable({
    workspaceId: v.id("workspaces"),
    sourceId: v.id("sources"),
    n: v.number(),
    text: v.string(),
    media: v.optional(
      v.object({
        mime: v.string(),
        // A PDF window, its first and last page: written only before 2026-10-20.
        pages: v.optional(v.array(v.number())),
        // The part's own file: a picture converted to JPEG.
        storageId: v.optional(v.id("_storage")),
      }),
    ),
    // Written only before 2026-10-20 (the model the part's vector was made
    // with): kept optional so a database from before still validates.
    vectorModel: v.optional(v.string()),
  })
    .index("by_source_n", ["sourceId", "n"])
    .index("by_workspace", ["workspaceId"])
    // Which part holds a converted picture (sources.ts pruneUnattached).
    .index("by_media_storage", ["media.storageId"])
    .searchIndex("search_text", {
      searchField: "text",
      filterFields: ["workspaceId", "sourceId"],
    }),

  // Libro's review shelf: what Libro, the library cat, proposes,
  // for a human to approve or dismiss. Libro proposes, the user disposes: nothing here
  // changes a concept until someone clicks approve (which records a revision).
  proposals: defineTable({
    workspaceId: v.id("workspaces"),
    kind: v.union(
      v.literal("supersede"),
      v.literal("deprecate"),
      v.literal("synonym"),
      v.literal("merge"),
      v.literal("stale"),
      v.literal("date"),
      v.literal("gap"),
      v.literal("add"),
      v.literal("edit"),
      v.literal("delete"),
      v.literal("related"),
      v.literal("shelve"),
    ),
    // add, edit, delete: a change request (convex/changes.ts), an agent's
    //        write held while the library approves changes. `subject` is the
    //        concept (for an add, the id it will take); `change` holds what
    //        the agent sent (an add: every field; an edit: only those it
    //        sent, a rename as `new_id`); `base` the concept's newest
    //        revision when it was filed; `note` an Admin's reason for
    //        rejecting it.
    // supersede: `subject` (older) is superseded by `target` (newer).
    // deprecate: `subject` should be retired (never read, or already superseded).
    // synonym: tag `subject` is a spelling of preferred tag `target`.
    // merge: fold `subject` into `target`, rewriting `target` with `draft`
    //        (title, description, tags, body) and superseding `subject`.
    // stale: `subject` is past its review date (OKF stale_after, kept in
    //        `target`, so a new date is a new proposal): verify it, or retire it.
    // date:  `subject` states something tied to a date, a version, a price,
    //        or a person, and has no review date: set `target` (an ISO date)
    //        as its OKF stale_after.
    // gap:   agents asked a question (key `target`, convex/reference.ts) and
    //        found no answer, and `subject` is about it: approve sets its OKF
    //        stale_after to today, so it reads as stale until someone checks it.
    //        Filed only before 2026-10-20 (the screen ran on embeddings); the
    //        rows already on a shelf are still decided as before.
    // related: `subject` and `target` are distinct concepts a reader of one
    //        wants next (see also): approve adds `target` to `subject`'s
    //        frontmatter `related` (a librocat extension, docs/okf.md).
    // shelve: `subject` has no shelf and belongs on shelf `target`: approve
    //        moves it to `<target>/<subject>`, rewriting the links to it.
    subject: v.string(),
    target: v.optional(v.string()),
    reason: v.string(),
    draft: v.optional(
      v.object({
        title: v.optional(v.string()),
        description: v.optional(v.string()),
        tags: v.optional(v.array(v.string())),
        body: v.optional(v.string()),
      }),
    ),
    change: v.optional(
      v.object({
        type: v.optional(v.string()),
        title: v.optional(v.string()),
        description: v.optional(v.string()),
        body: v.optional(v.string()),
        tags: v.optional(v.array(v.string())),
        status: v.optional(v.string()),
        stale_after: v.optional(v.string()),
        sources: v.optional(v.array(v.string())),
        superseded_by: v.optional(v.string()),
        new_id: v.optional(v.string()),
        verify: v.optional(v.boolean()),
        // See also (frontmatter `related`), replacing the list.
        related: v.optional(v.array(v.string())),
      }),
    ),
    base: v.optional(v.number()),
    note: v.optional(v.string()),
    // A change request (add, edit, delete) that is one of several an agent
    // grouped (convex/changes.ts): their title and message are the batch's.
    batch: v.optional(v.id("changeRequests")),
    // A change request still open but not waiting for a reviewer: sent back
    // with a note (`note`) for its agent to fix and send again, or out of
    // date (`conflict` says how: the concept changed, is gone, or its id
    // was taken), for its agent to redo or a reviewer to reject. Unset: it
    // waits for a reviewer.
    state: v.optional(v.union(v.literal("changes_requested"), v.literal("out_of_date"))),
    conflict: v.optional(v.union(v.literal("changed"), v.literal("gone"), v.literal("taken"))),
    // merge: Jev's probability that everything the draft says is in its two
    // source concepts (libro.ts checkDraft). Unset until checked, or when Jev
    // could not be asked.
    support: v.optional(v.number()),
    // Libro is sure: the judgment cleared the bar it would have needed to act
    // alone (libro.ts SURE_*), so the dashboard groups it under one Approve
    // all. A person still approves it.
    sure: v.optional(v.boolean()),
    // An agent took it (MCP `review_shelf` with `take`): who, through which
    // agent, and when; the claim lapses after an hour (libro.ts TAKE_MS).
    takenBy: v.optional(v.string()),
    takenClient: v.optional(v.string()),
    takenAt: v.optional(v.number()),
    // An agent did its part (a merge drafted for this pair, or a decision
    // through an agent): which agent, and when, for "Claude Code did this".
    doneClient: v.optional(v.string()),
    doneAt: v.optional(v.number()),
    // Who filed it: "libro" (the review and Jev's screens), or "agent" (a
    // person's agent, through the MCP `propose`) with the user it was filed
    // for and the OAuth client, as a revision names them. Older rows may say
    // "libro-eve", Libro's former model sessions.
    by: v.optional(v.string()),
    userId: v.optional(v.string()),
    client: v.optional(v.string()),
    status: v.union(
      v.literal("open"),
      v.literal("approved"),
      v.literal("dismissed"),
      v.literal("verified"),
    ),
    decidedAt: v.optional(v.number()),
    decidedBy: v.optional(v.string()),
    // An imported change request (an export's history.jsonl, convex/portable.ts),
    // as revisions mark theirs: when it was filed in the library it came
    // from; who asked and who decided as that library recorded them, kept
    // as text when no member here has that email (else `userId` /
    // `decidedBy` name the member); and the import that brought it.
    recordedAt: v.optional(v.number()),
    person: v.optional(v.string()),
    decider: v.optional(v.string()),
    importedAt: v.optional(v.number()),
    importedBy: v.optional(v.string()),
  })
    .index("by_workspace_status", ["workspaceId", "status"])
    .index("by_workspace_key", ["workspaceId", "kind", "subject", "target"])
    // The open change requests, kind by kind, past the shelf's first 100.
    .index("by_workspace_status_kind", ["workspaceId", "status", "kind"])
    // A person's own requests, newest first (review_shelf `your_requests`).
    .index("by_workspace_user", ["workspaceId", "userId"])
    // What agents did lately (status `libro.done_this_week`).
    .index("by_workspace_done", ["workspaceId", "doneAt"])
    // The changes of one grouped request (convex/changes.ts).
    .index("by_batch", ["batch"]),

  // A change request of several changes (convex/changes.ts): an agent's
  // related writes, held together while the library approves changes, with
  // the agent's own title and message for the reviewer. Each change is a
  // `proposals` row whose `batch` is this; who filed it is as theirs.
  changeRequests: defineTable({
    workspaceId: v.id("workspaces"),
    title: v.string(),
    message: v.optional(v.string()),
    by: v.string(),
    userId: v.optional(v.string()),
    client: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_workspace", ["workspaceId"]),

  // A person's note for agents (convex/notes.ts, "Request a change"): one
  // sentence about what should change in a concept (`cid`) or a folder
  // (`dir`), left on the dashboard by an Editor or Admin (`userId`). Open,
  // it waits for an agent (Needs you, Waiting for your agent; MCP `status`
  // and `review_shelf`); `done` once an agent wrote the change for it (its
  // change request, `request`, when the library approves changes, else the
  // concept it wrote, `concept`), by `doneClient` at `doneAt`; `dismissed`
  // when its asker or an Admin (`closedBy`) took it back. Kept with the
  // library, deleted with it.
  changeNotes: defineTable({
    workspaceId: v.id("workspaces"),
    text: v.string(),
    // Who asked; gone once their account is deleted (account.ts removeIdentity): the sentence stays.
    userId: v.optional(v.string()),
    cid: v.optional(v.string()),
    dir: v.optional(v.string()),
    status: v.union(v.literal("open"), v.literal("done"), v.literal("dismissed")),
    request: v.optional(v.string()),
    concept: v.optional(v.string()),
    doneClient: v.optional(v.string()),
    doneAt: v.optional(v.number()),
    closedBy: v.optional(v.string()),
  })
    .index("by_workspace_status", ["workspaceId", "status"])
    // A closed note is deleted 90 days after it closed (notes.ts prune): by when.
    .index("by_done", ["doneAt"])
    .index("by_user", ["userId"]),

  // The ready-reference file (convex/reference.ts): the questions agents ask
  // the library (MCP `search` queries) and the concept that answered each, so
  // a repeated question gets its answer first, and a question that found
  // nothing shows where the collection has a gap. Kept 90 days.
  questions: defineTable({
    workspaceId: v.id("workspaces"),
    // The query as asked (trimmed, capped) and its folded form for grouping.
    text: v.string(),
    key: v.string(),
    // How many results it found, and the first few ids.
    hits: v.number(),
    results: v.array(v.string()),
    // The first of those results the same asker opened within ten minutes.
    answeredBy: v.optional(v.string()),
    // Written only before 2026-10-20, when search also ran by meaning and Jev
    // judged it (the top hits by words alone, whether the answer was among
    // them, Jev's probability that a result answered, and an earlier
    // question's key it was filed under): kept optional so a question from
    // before still validates until it ages out (90 days). Nothing reads them.
    wordTop: v.optional(v.array(v.string())),
    answerByWords: v.optional(v.boolean()),
    relevance: v.optional(v.number()),
    fold: v.optional(v.string()),
    // Asked of Libro (MCP `ask`, the dashboard's Ask, convex/ask.ts): the
    // concept Libro judged answers it, how sure it was of its best, and
    // the passage it picked. No `cid`: Libro found no answer, a gap.
    libro: v.optional(
      v.object({
        cid: v.optional(v.string()),
        p: v.number(),
        passage: v.optional(v.string()),
      }),
    ),
    userId: v.optional(v.string()),
    client: v.optional(v.string()),
  })
    .index("by_workspace", ["workspaceId"])
    .index("by_workspace_key", ["workspaceId", "key"]),

  // A library's questions of the last 7 days, added up for the Library's
  // Needs you (convex/dashboard.ts weekOf): how many were asked, how many
  // found nothing, and the most asked of those. A look reads this row
  // instead of the week's questions, until a newer question (`newest`) or
  // an hour (`at`). Goes with the library.
  questionWeeks: defineTable({
    workspaceId: v.id("workspaces"),
    at: v.number(),
    newest: v.number(),
    asked: v.number(),
    found_nothing: v.number(),
    unanswered: v.array(
      v.object({ key: v.string(), text: v.string(), count: v.number(), last_asked: v.number() }),
    ),
  }).index("by_workspace", ["workspaceId"]),

  // Where an agent asked the person's open dashboard to go (MCP `show`,
  // convex/show.ts): one row per person per library, overwritten by each
  // call, read with what the dashboard already loads (workspaces.me) for
  // SHOW_MS, and cleared once the dashboard went there. An agent leaves one
  // only for its own person. Goes with the library and with the person.
  shown: defineTable({
    userId: v.string(),
    workspaceId: v.id("workspaces"),
    location: locationV,
    // The agent that asked, as its OAuth client registered (apps.ts appLabel shows it).
    by: v.optional(v.string()),
    at: v.number(),
  })
    .index("by_user_workspace", ["userId", "workspaceId"])
    .index("by_workspace", ["workspaceId"]),

  // A person's own picture (convex/avatars.ts): one each, a WebP or JPEG of
  // 100 KB at most in file storage, counted against no library. `updatedAt`
  // versions its address. Goes with the person (account.ts removeIdentity).
  avatars: defineTable({
    userId: v.string(),
    storageId: v.id("_storage"),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),

  // What Home's "Needs your review" was told to stop showing
  // (convex/dashboard.ts): a question no search answered, by its key, or a
  // source no concept cites, by its id. It shows again once asked again (or
  // the source changes) after `at`. Goes with the library.
  dismissedGaps: defineTable({
    workspaceId: v.id("workspaces"),
    kind: v.union(v.literal("question"), v.literal("source")),
    key: v.string(),
    at: v.number(),
  }).index("by_workspace_kind_key", ["workspaceId", "kind", "key"]),

  // Files librocat refused (it keeps text and pictures), counted by kind and
  // door alone, never by name or library: the weekly funnel email reports
  // them, to show whether people want recordings kept (sources.ts refuseFile).
  refusals: defineTable({
    kind: v.union(v.literal("audio"), v.literal("video"), v.literal("other")),
    door: v.union(v.literal("dashboard"), v.literal("agent")),
  }),

  // The catalog index (model.ts facetsOf): what each concept is filed under,
  // one row per facet, so a filter, a citation, or a count is a lookup and no
  // call reads the whole library. Kinds: type, status, tag, author, cite (a
  // live concept's sources), superseded_by.
  facets: defineTable({
    workspaceId: v.id("workspaces"),
    kind: v.string(),
    value: v.string(),
    cid: v.string(),
  })
    .index("by_kind_value", ["workspaceId", "kind", "value", "cid"])
    .index("by_cid", ["workspaceId", "cid"]),

  // How many concepts carry each type and tag, and the library's links in
  // all (kind "links"): `status` and cataloging read the top ones by count.
  facetCounts: defineTable({
    workspaceId: v.id("workspaces"),
    kind: v.string(),
    value: v.string(),
    count: v.number(),
  })
    .index("by_kind_value", ["workspaceId", "kind", "value"])
    .index("by_kind_count", ["workspaceId", "kind", "count"]),

  // The library's shelves (a concept id's part before its first `/`; ""
  // for ids with none): how many concepts each holds and when one last
  // changed. Derived, kept in step by every concept write, rename and
  // delete (shelves.ts), and rebuildable (shelves.ts rebuildShelves,
  // migrations.ts backfillShelves): reading the shelves reads these rows,
  // never the concepts. The thesaurus is not on a shelf.
  shelves: defineTable({
    workspaceId: v.id("workspaces"),
    shelf: v.string(),
    count: v.number(),
    updatedAt: v.number(),
  })
    .index("by_workspace_shelf", ["workspaceId", "shelf"])
    .index("by_workspace_updated", ["workspaceId", "updatedAt"]),

  // The library's folders at every depth (docs/okf.md, "Shelves"): a folder
  // is a concept id's part before a `/` (`deploys/runbooks/rollback` is in
  // `deploys/runbooks`, inside `deploys`). `count` is the concepts directly
  // in it, `total` those beneath it at any depth, `updatedAt` when one of
  // them last changed; `parent` the folder it's in ("" at the top). Derived,
  // kept in step with `shelves` (folders.ts moveFolders) and rebuildable
  // (folders.ts rebuildFolders): a folder goes when nothing is beneath it.
  // The ids with no `/` sit at the root, in no folder.
  folders: defineTable({
    workspaceId: v.id("workspaces"),
    path: v.string(),
    parent: v.string(),
    count: v.number(),
    total: v.number(),
    updatedAt: v.number(),
    // Its scope note: one sentence on what belongs in it, at most folders.ts ABOUT_MAX.
    about: v.optional(v.string()),
  })
    .index("by_workspace_path", ["workspaceId", "path"])
    .index("by_workspace_parent_path", ["workspaceId", "parent", "path"]),

  // Folders as nodes of the knowledge graph: how many concepts in folder
  // `from` link to, or name as related (see also), a concept in folder `to`,
  // each concept and target counted once (folders.ts folderEdges). Counted
  // at each concept's own folder; a reader rolls them up to the folders
  // above. Concepts at the root, and pairs within one folder, count
  // nowhere. Derived from the concepts' links and `related`, kept in step
  // by every change to a concept (model.ts reindexConcept), rebuildable
  // (folders.ts rebuildFolders).
  folderLinks: defineTable({
    workspaceId: v.id("workspaces"),
    from: v.string(),
    to: v.string(),
    count: v.number(),
  })
    .index("by_workspace_from_to", ["workspaceId", "from", "to"])
    .index("by_workspace_to", ["workspaceId", "to"]),

  // Retired accession numbers (Dana, ch. XIX): the ids of deleted concepts,
  // and of renamed ones (`movedTo`), so a new concept never takes one by
  // default and reading one says what became of it. The export writes them
  // as OKF's update log, log.md (@librocat/core/library Tombstone).
  tombstones: defineTable({
    workspaceId: v.id("workspaces"),
    cid: v.string(),
    at: v.number(),
    title: v.optional(v.string()),
    movedTo: v.optional(v.string()),
  }).index("by_workspace_cid", ["workspaceId", "cid"]),

  links: defineTable({
    workspaceId: v.id("workspaces"),
    src: v.string(),
    dst: v.string(),
  })
    .index("by_ws_src", ["workspaceId", "src"])
    .index("by_ws_dst", ["workspaceId", "dst"]),

  // Revision history: one snapshot per write, the "commit" of the hosted
  // tier. Keyed by the concept row, so history survives a rename.
  // ponytail: full snapshots, not diffs; a per-concept cap if storage matters.
  revisions: defineTable({
    workspaceId: v.id("workspaces"),
    conceptId: v.id("concepts"),
    cid: v.string(),
    seq: v.number(),
    kind: v.union(
      v.literal("create"),
      v.literal("update"),
      v.literal("rename"),
      v.literal("index"),
    ),
    // Who wrote it: "agent" (the MCP), "indexer", "libro", or "human" (the
    // dashboard); older rows may say "libro-eve".
    by: v.string(),
    // Provenance of an MCP write: the signed-in user it was made for, and
    // the OAuth client (the agent) that made it, e.g. "Claude Code".
    userId: v.optional(v.string()),
    client: v.optional(v.string()),
    // A change request's write (convex/changes.ts): who approved it, the
    // request (its change), and the grouped request it was part of.
    approvedBy: v.optional(v.string()),
    request: v.optional(v.id("proposals")),
    batch: v.optional(v.id("changeRequests")),
    // An imported revision (an export's history.jsonl, convex/importZip.ts):
    // when it was first written, in the library it came from; who it was
    // written for and who approved it as that library recorded them (e.g.
    // "Maya <maya@acme.test>"), kept as text when no member here has that
    // email (else `userId` / `approvedBy` name the member); and the import
    // that brought it: when, and the person who imported it.
    recordedAt: v.optional(v.number()),
    person: v.optional(v.string()),
    approver: v.optional(v.string()),
    importedAt: v.optional(v.number()),
    importedBy: v.optional(v.string()),
    frontmatter: v.any(),
    body: v.string(),
  })
    .index("by_concept", ["conceptId", "seq"])
    .index("by_workspace", ["workspaceId"])
    // History by the change's own time (`recordedAt`, written on every revision since
    // 2026-12-02 and backfilled by migrations:backfillRecordedAt): its periods and spans.
    .index("by_workspace_recorded", ["workspaceId", "recordedAt"]),
});
