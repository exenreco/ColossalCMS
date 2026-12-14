# Colossal CMS

**Version 0.0.3** — A block-based CMS with separate Angular administration and public applications, a shared HTTP API, declarative themes, and bundled extensions.

Manage posts, pages, media, site settings, templates, and team access. Local development uses SQLite and local files. Node production supports MongoDB or Cloudflare D1 records with MongoDB GridFS, R2-compatible object storage, or persistent local files. Production defaults to **MongoDB + GridFS**.

All application files live at the **repository root**. Run commands in the directory containing `package.json`; there is no `app/` directory.

## Contents

- [Contents](#contents)
  - [Install and start](#install-and-start)
  - [First administrator](#first-administrator)
- [Command reference](#command-reference)
  - [Application commands](#application-commands)
  - [Checks and previews](#checks-and-previews)
- [Architecture and project structure](#architecture-and-project-structure)
  - [Request flow](#request-flow)
  - [Data model](#data-model)
- [Administration and publishing](#administration-and-publishing)
  - [Content workflow](#content-workflow)
  - [Routing](#routing)
- [Block editors](#block-editors)
  - [Blocks and layout](#blocks-and-layout)
  - [Appearance controls](#appearance-controls)
  - [HTML mode](#html-mode)
  - [Shortcuts](#shortcuts)
- [Themes and templates](#themes-and-templates)
  - [Authoring workflow](#authoring-workflow)
  - [Packaging](#packaging)
- [Previews and Storybook](#previews-and-storybook)
- [Media management](#media-management)
- [Plugins and extensions](#plugins-and-extensions)
  - [Maintenance](#maintenance)
  - [Google Ads](#google-ads)
  - [Lazy Load](#lazy-load)
  - [Trivia](#trivia)
  - [Messaging](#messaging)
  - [Advanced SEO](#advanced-seo)
  - [Plugin packages and development](#plugin-packages-and-development)
- [Authentication and authorization](#authentication-and-authorization)
  - [Runtime identity boundary](#runtime-identity-boundary)
- [Databases, storage, and migration](#databases-storage-and-migration)
  - [Connections workflow](#connections-workflow)
  - [Optional local migration](#optional-local-migration)
- [Environment configuration](#environment-configuration)
- [API reference](#api-reference)
  - [Request conventions](#request-conventions)
  - [Public and authentication endpoints](#public-and-authentication-endpoints)
  - [Workspace and content](#workspace-and-content)
  - [Media](#media)
  - [Themes](#themes)
  - [Plugins and connections](#plugins-and-connections)
  - [Examples](#examples)
- [Deployment](#deployment)
  - [Node / Render](#node--render)
  - [Native Worker](#native-worker)
  - [Backups and operations](#backups-and-operations)
- [Development and release workflows](#development-and-release-workflows)
  - [Typical change](#typical-change)
  - [CI](#ci)
  - [Release maintenance](#release-maintenance)
- [Troubleshooting](#troubleshooting)
  - [Documentation index](#documentation-index)

<table>
    <caption>Requirements and quick start</caption>
    <thead>
        <tr>
            <th>Requirement</th>
            <th>Version / purpose</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>Node.js</td>
            <td>24.x; supplies the local SQLite runtime</td>
        </tr>
        <tr>
            <td>pnpm</td>
            <td>11.19.0, pinned in `packageManager`</td>
        </tr>
        <tr>
            <td>Browser</td>
            <td>Modern browser; WebGL for interactive 3D models</td>
        </tr>
        <tr>
            <td>Production services</td>
            <td>Configured database and storage; not required locally</td>
        </tr>
    </tbody>
</table>

### Install and start

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm dev
```

<table>
    <caption>Local Addresses</caption>
    <thead>
        <tr>
            <th>Local address</th>
            <th>Purpose</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>`http://127.0.0.1:4200/`</td>
            <td>Public website</td>
        </tr>
        <tr>
            <td>`http://127.0.0.1:4200/admin/`</td>
            <td>Administration</td>
        </tr>
        <tr>
            <td>`http://127.0.0.1:4200/setup`</td>
            <td>First administrator setup</td>
        </tr>
        <tr>
            <td>`http://127.0.0.1:4200/login`</td>
            <td>Password sign-in</td>
        </tr>
    </tbody>
</table>

The development server binds to loopback and serves compiled files from `dist/client/`. It is **not an Angular hot-reload server**. Rebuild after frontend edits and restart the Node process after server edits. Stop an interactive server with **Ctrl+C**.

### First administrator

1. Open `/admin/`; a new installation redirects to `/setup`.
2. Read the generated token from `.local/setup-token`. The console prints its path, not its value.
3. Enter the token, owner email, password, and confirmation.
4. Sign in at `/login`.

There is no shared default root password. Passwords require at least 12 characters and at most 72 UTF-8 bytes. Setup closes once owner credentials exist, including after restart. A setup token cannot reset an existing account.

After sign-in, **Preparing your workspace** replaces the dashboard skeleton. The CMS streams completed database milestones for themes, core plugins, site settings/built-in content, and dashboard data. The bar starts indeterminate while the connection/session is checked, then advances as each of the four operations finishes. The dashboard opens only after its complete state arrives. Failures display a retry action; a stalled request times out after 90 seconds. Existing records are preserved on retries and later logins. Production schemas are initialized before setup is available; the progress view reports workspace preparation rather than a database migration percentage.

<table>
    <caption>Local Paths</caption>
    <thead>
        <tr>
            <th>Local path</th>
            <th>Contents</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>`.local/colossal.sqlite`</td>
            <td>Records, themes, revisions, credentials, and sessions</td>
        </tr>
        <tr>
            <td>`.local/storage/`</td>
            <td>Uploads and installed package assets</td>
        </tr>
        <tr>
            <td>`.local/setup-token`</td>
            <td>Generated first-run token when needed</td>
        </tr>
        <tr>
            <td>`.env.production`</td>
            <td>Optional production configuration, not development records</td>
        </tr>
    </tbody>
</table>

Normal builds and restarts preserve local data. Private/generated paths are ignored by Git; `.env.example` is the committed configuration template.

## Command reference

### Application commands

<table>
    <caption>Application commands</caption>
    <thead>
        <tr>
            <th>Command</th>
            <th>Behavior</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>`pnpm install --frozen-lockfile`</td>
            <td>Install dependencies without changing the lockfile</td>
        </tr>
        <tr>
            <td>`pnpm build`</td>
            <td>Build admin, build frontend, then assemble assets and bundle the Worker API</td>
        </tr>
        <tr>
            <td>`pnpm build:admin`</td>
            <td>Build administration into `dist/admin/`</td>
        </tr>
        <tr>
            <td>`pnpm build:frontend`</td>
            <td>Build the public application into `dist/frontend/`</td>
        </tr>
        <tr>
            <td>`pnpm build:server`</td>
            <td>Recreate `dist/client/` from both Angular builds and bundle `dist/server/index.js`</td>
        </tr>
        <tr>
            <td>`pnpm dev`</td>
            <td>Start the local SQLite/file server, normally on port 4200</td>
        </tr>
        <tr>
            <td>`pnpm dev:local`</td>
            <td>Alias for the local server</td>
        </tr>
        <tr>
            <td>`pnpm start`</td>
            <td>Start Node production with configured providers</td>
        </tr>
        <tr>
            <td>`pnpm db:generate`</td>
            <td>Generate Drizzle SQL migrations from `db/schema.ts`; does not apply them</td>
        </tr>
        <tr>
            <td>`pnpm password:hash`</td>
            <td>Read a password privately in an interactive terminal and print its bcrypt cost-12 hash</td>
        </tr>
    </tbody>
</table>

`build:server` requires both Angular outputs. Run it after either partial application build to refresh served files. Node production imports runtime sources through `scripts/production-server.mjs`: retain source modules and dependencies alongside `dist/client/`. The Worker bundle alone is not a complete Node deployment.

### Checks and previews

<table>
    <caption>Checks and previews</caption>
    <thead>
        <tr>
            <th>Command</th>
            <th>Behavior</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>`pnpm lint`</td>
            <td>TypeScript checks without emitting files</td>
        </tr>
        <tr>
            <td>`pnpm test`</td>
            <td>Node integration tests in `tests/*.test.mjs`</td>
        </tr>
        <tr>
            <td>`pnpm format:check`</td>
            <td>Check source, scripts, tests, docs, and README formatting</td>
        </tr>
        <tr>
            <td>`pnpm format`</td>
            <td>Format those files in place</td>
        </tr>
        <tr>
            <td>`pnpm audit`</td>
            <td>Dependency audit with a high-severity threshold</td>
        </tr>
        <tr>
            <td>`pnpm exec cypress install`</td>
            <td>Install the Cypress binary needed for browser tests</td>
        </tr>
        <tr>
            <td>`pnpm e2e`</td>
            <td>Start an isolated server on port 4201 and run headless Electron workflows</td>
        </tr>
        <tr>
            <td>`pnpm storybook`</td>
            <td>Component preview server on port 6006</td>
        </tr>
        <tr>
            <td>`pnpm storybook:build`</td>
            <td>Static component showcase in `storybook-static/`</td>
        </tr>
    </tbody>
</table>

Build before E2E. Its runner generates ZIP fixtures, uses temporary SQLite data and explicit local authentication bypass, stops its server afterward, and prints the retained data directory. It does not reuse your `.local` installation. Select an existing spec using `CMS_E2E_SPEC`, for example in PowerShell:

```powershell
$env:CMS_E2E_SPEC = 'tests/e2e/themes.cy.mjs'
pnpm e2e
Remove-Item Env:CMS_E2E_SPEC
```

Choose a path that exists in `tests/e2e/`. pnpm warns about dependency drift before scripts; installs are explicit. Run the frozen install when dependencies need repair.

## Architecture and project structure

<table>
    <caption>Architecture and project structure</caption>
    <thead>
        <tr>
            <th>Path</th>
            <th>Responsibility</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>`projects/admin/`</td>
            <td>Angular admin shell, routes, and plugin screens</td>
        </tr>
        <tr>
            <td>`projects/frontend/`</td>
            <td>Public Angular application and rendering hosts</td>
        </tr>
        <tr>
            <td>`shared/`</td>
            <td>Editors, blocks, models, API services, media tools, runtime hosts</td>
        </tr>
        <tr>
            <td>`shared/theme-blocks.json`</td>
            <td>Declarative block catalog and Inspector definitions</td>
        </tr>
        <tr>
            <td>`shared/pickers/`</td>
            <td>Reusable appearance and slide-background popovers</td>
        </tr>
        <tr>
            <td>`server/worker.mjs`</td>
            <td>Shared API and server authorization boundary</td>
        </tr>
        <tr>
            <td>`server/theme-engine.mjs`</td>
            <td>Block validation and safe HTML/CSS rendering</td>
        </tr>
        <tr>
            <td>`server/themes.mjs`</td>
            <td>Installation, drafts, publishing, activation, history, previews</td>
        </tr>
        <tr>
            <td>`server/media.mjs`</td>
            <td>Upload validation, metadata, file access, references</td>
        </tr>
        <tr>
            <td>`scripts/`</td>
            <td>Node hosting, authentication, provider adapters, migration, build/test tools</td>
        </tr>
        <tr>
            <td>`plugins/`</td>
            <td>Bundled manifests and registry</td>
        </tr>
        <tr>
            <td>`db/schema.ts`</td>
            <td>Type-safe database schema and query builders</td>
        </tr>
        <tr>
            <td>`publlic/`<td>
            <td>Static assets copied into builds</td>
        </tr>
        <tr>
            <td>`stories/`, `.storybook/`</td>
            <td>Isolated component examples and configuration</td>
        </tr>
        <tr>
            <td>`tests/`</td>
            <td>Unit and E2E tests</td>
        </tr>
        <tr>
            <td>`docs/`</td>
            <td>Developer documentation and API references</td>
        </tr>
        <tr>
            <td>`render.yaml`</td>
            <td>Node service Blueprint</td>
        </tr>
        <tr>
            <td>`.github/workflows/ci.yml`</td>
            <td>Validation and build artifacts</td>
        </tr>
    </tbody>
</table>                                          |

### Request flow

1. The Node adapter handles setup/login, verifies session cookies, and redirects signed-out administration requests.
2. Verified identity is passed internally to the shared API. Browser-supplied identity headers are removed by Node.
3. The admin app loads its session and workspace state. Plugin manifests determine menus; the server independently authorizes requests.
4. The public app requests public configuration and a theme render for its route.
5. The theme engine resolves the applicable template, shared parts, and current content, then returns sanitized output.
6. Reviewed runtime hosts initialize Swiper, glTF, and permitted live AdSense features.
7. Database adapters persist records; storage adapters persist binary files separately.

Publishing changes persistent data and does not require rebuilding Angular. Scheduled publication is evaluated at request time; no background publishing cron is required.

### Data model

Record stores include `content`, `config`, `members`, `plugins`, `activity`, `api_keys`, `media`, `revisions`, `plugin_packages`, `plugin_versions`, `notices`, `themes`, `theme_history`, `auth_credentials`, and `auth_sessions`.

Content blocks live in `details.contentBlocks`, Main settings in `details.contentMain`, and supplemental rich-text data in `details.richText`. `body` retains a text representation for integrations and older records. Media references use stable IDs. Themes retain separate draft/published documents and history. Passwords, sessions, and API keys persist as appropriate hashes rather than plaintext secrets.

## Administration and publishing

<table>
    <caption>Administration screens</caption>
    <thead>
        <tr>
            <th>Screen</th>
            <th>Route</th>
            <th>Purpose</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>Dashboard</td>
            <td>`/admin/dashboard`</td>
            <td>Activity and notices</td>
        </tr>
        <tr>
            <td>Pages</td>
            <td>`/admin/pages`</td>
            <td>Create and manage pages</td>
        </tr>
        <tr>
            <td>Posts</td>
            <td>`/admin/posts`</td>
            <td>Create and manage posts</td>
        </tr>
        <tr>
            <td>Media</td>
            <td>`/admin/media`</td>
            <td>Library, uploads, selection, replacement</td>
        </tr>
        <tr>
            <td>Settings</td>
            <td>`/admin/settings`</td>
            <td>Site identity, routing, members, read keys</td>
        </tr>
        <tr>
            <td>Themes</td>
            <td>`/admin/themes`</td>
            <td>Design, preview, publish, activate</td>
        </tr>
        <tr>
            <td>Plugins</td>
            <td>`/admin/plugins`</td>
            <td>Bundled extensions and staged packages</td>
        </tr>
        <tr>
            <td>Connections</td>
            <td>`/admin/connections`</td>
            <td>Providers and member passwords; requires active extension</td>
        </tr>
        <tr>
            <td>Google Ads</td>
            <td>`/admin/google-ads`</td>
            <td>AdSense defaults; requires active extension</td>
        </tr>
    </tbody>
</table>

Create at `/admin/posts/new` or `/admin/pages/new`. Edit at `/admin/posts/edit/:id` or `/admin/pages/edit/:id`. Theme editing uses `/admin/themes/edit/:id`.

### Content workflow

1. Create a post/page, set its title and unique slug, and build its block layout.
2. Configure the right panel: excerpt, status, publication date, featured image, author, categories/tags, SEO, applicable template, and revisions.
3. Review Canvas at desktop, tablet, and mobile widths.
4. Save a draft, mark pending review, publish, or schedule a future date.

<table>
    <caption>Content workflow</caption>
    <thead>
        <tr>
            <th>State/action</th>
            <th>Public effect</th>
        </tr>
    </thead>
    <tbody>
        <tr><td>Draft</td><td>Private</td></tr>
        <tr><td>Pending</td><td>Private work awaiting review</td></tr>
        <tr><td>Published</td><td>Visible immediately</td></tr>
        <tr><td>Scheduled</td><td>Visible when its future timestamp becomes due</td></tr>
        <tr><td>Published-entry autosave</td><td>Private revision; live entry stays unchanged</td></tr>
        <tr><td>Save or Ctrl/Cmd+S</td><td>Preserves the selected status; published entries update live and create a revision</td></tr>
        <tr><td>Restore revision</td><td>Loads editor state; save/publish to apply it</td></tr>
    </tbody>
</table>

Dirty content autosaves every 60 seconds. Manual updates use `expectedUpdatedAt` to reject stale changes. Leaving with unsaved work prompts for confirmation. Deleting content removes its revisions and repairs assigned page roles.

### Block patterns

Open **Patterns** from the editor’s compact left rail or sidebar dropdown. Each pattern has a name, category and rendered preview; search/filter the library and choose a card to insert editable native blocks with one Undo step. Core, theme and active plugin patterns use a shared declarative registry. See [registration, previews and editor API](docs/developers/block-patterns.md).

### Admin tables and bulk actions

**Screen options** in the Posts and Pages top toolbar controls table column visibility. Changes apply immediately and persist in browser storage per signed-in member, separately for each screen. **Views (30 days)** counts successful public document GET loads over a rolling 30-day window. Repeat loads count; this is not a unique-visitor metric. Tracking starts with this update, stores no IP addresses or visitor identifiers, and excludes previews, maintenance, 404, HEAD, speculative requests, and render API calls. View records are retained for 60 days so Dashboard charts can compare the latest 30 days with the preceding 30 days. Older records are removed when admin totals are read; deleting content clears its view records. **Actions** provides edit and public-page shortcuts. SEO is available when its plugin is active; Title and row selection always remain visible.

Posts and Pages support sortable Title, Status, and Updated columns, search/filter controls, and pagination with 10, 25, 50, or 100 rows per page. Check a row to select it; the header checkbox selects only the rows on the current page. Selections remain when changing pages or filters until cleared or successfully processed.

- Content bulk actions: Publish, Move to draft, Submit for review, and Delete. Publishing sets the publication time to now. Deletion requires confirmation and removes revision history.
- Plugin bulk actions in list view: Install, Activate, Deactivate, and Uninstall. Core plugins are excluded, only administrators can apply actions, and uploaded plugin activation remains disabled. Uninstall requires confirmation.
- Bulk actions use the existing content/plugin APIs, one entry at a time. They are not an atomic transaction: successful entries are retained and deselected; failed entries remain selected with an error summary. Content updates retain optimistic concurrency checks and existing routing restrictions.

Dashboard includes a separate **Page and post views** panel with daily UTC line charts, current and previous totals, and percentage changes. Hover, touch, or use arrow keys to inspect daily values; expand **View daily data** for an accessible table. The rolling windows do not overlap, and their boundary dates contain partial days. Tracking begins when the feature is deployed; unavailable historical data is not backfilled.

A shared **SEO overview** chart panel appears on Dashboard when Advanced SEO is installed and active, and above Site Identity on the SEO plugin page. It shows the score distribution, average score, Pages/Posts breakdowns, and pillar-content coverage using the same analysis as the editor and content tables. These are content-readiness scores, not search rankings or search-engine traffic.

Quick Edit opens in the reusable `AdminModalComponent` details drawer. Pages and posts can choose a compatible active-theme template or return to **Default (theme)**. Pages assigned Home, Posts or 404 routing roles use that role's compatible templates. It supports the admin color mode, a blurred backdrop, scrolling content, keyboard focus trapping, Escape/backdrop dismissal, and focus restoration. Dismissal is disabled while saving. `BulkActionsComponent`, `TablePaginationComponent`, and `TableSelection` share selection and table controls across content and plugin administration.

### Routing

<table>
    <caption>Route Resolution</caption>
    <thead>
        <tr>
            <th>Route</th>
            <th>Resolution</th>
        </tr>
    </thead>
    <tbody>
        <tr><td>/</td><td>Assigned Home page or posts index</td></tr>
        <tr><td>/:slug</td><td>Published page</td></tr>
        <tr><td>/:year/:month/:slug</td><td>Published post, using publication date in UTC</td></tr>
        <tr><td>/search?q=term</td><td>Search template and public results</td></tr>
        <tr><td>Assigned Posts page URL</td><td>Separate post index when configured</td></tr>
        <tr><td>Unmatched URL</td><td>404 template, using assigned 404 page content when present</td></tr>
    </tbody>
</table>

In **Settings → Reading → Page titles**, choose Page title + Site title, Site title + Page title, Page title only, or Site title only, and select a separator (`|`, `·`, `-`, `—`, or `:`). Browser titles and SEO previews use this format, including each entry’s meta-title override. Existing sites retain Page title · Site title until changed.

In **Settings → Reading → Pages & Routing**, choose published Home, Posts, and 404 pages. A page can have one role. The 404 page is excluded from normal navigation and ordinary page routing. Unpublishing/deleting assigned pages clears the role and creates a notice.

## Block editors

Theme, maintenance, page, and post editors share a vertical tool rail, a left sidebar for Blocks/List/Outline and an independent right Inspector sidebar, a full canvas, responsive viewports, contextual block tools, and a compact top toolbar. Outline stays on the left while Inspector opens on the right using the toggle between Save and Editor settings. Both sidebars can stay open on desktop; the canvas fills their remaining space. The centered template chooser opens with Ctrl/Cmd+K. Save keeps a draft; publishing and additional actions are in Editor settings. Theme preview opens an editable metadata popover, and template preview displays the selected template or shared part.

The workspace inherits Light, Dark, or System mode from Settings > Appearance and supports a one-time per-user interactive walkthrough that can be skipped or replayed. See [Shared editor workspace](docs/developers/shared-editor.md) for components, menus, preferences, preview behavior, shortcuts, and integration details.

<table>
    <caption>Block Editors</caption>
    <thead>
        <tr>
            <th>Control</th>
            <th>Purpose</th>
        </tr>
    </thead>
    <tbody>
        <tr><td>Blocks</td><td>Search and insert available blocks</td></tr>
        <tr><td>Current-block list</td><td>Inspect/rearrange the current tree; contextual copy/cut/paste and related actions</td></tr>
        <tr><td>Canvas</td><td>Review rendered output and select blocks visually</td></tr>
        <tr><td>Outline</td><td>Edit nested structure and insertion positions</td></tr>
        <tr><td>Contextual toolbar</td><td>Quick actions for the selected block</td></tr>
        <tr><td>Inspector</td><td>Detailed block settings and appearance</td></tr>
        <tr><td>Undo/Redo</td><td>Bounded edit history</td></tr>
        <tr><td>Desktop/Tablet/Mobile</td><td>Fixed canvas widths, not full device emulation</td></tr>
    </tbody>
</table>

**Body settings** sits above the theme block list and outline and opens the Inspector to style the editor document's HTML body. Post/page outlines use **Main settings** in the same position. Root children appear directly at the top level; only actual containers expand/collapse. The root remains in saved documents and API snapshots, so top-level drag/drop and document styles retain their existing behavior. Post/page canvases show only the current entry's blocks, without shared headers/footers or an automatically inserted title. Add a heading/title block when needed; the public template can independently supply one. Container remains available as a normal block.

### Blocks and layout

- Layout blocks include Container, Group, Row, Columns, and Column.
- Content blocks include headings, paragraphs, Formatted HTML, media, and other catalog entries.
- Site-context blocks include navigation, search, post lists, pagination, metadata, current content, and shared-part references.
- Interactive blocks include Swiper Slider, Slide, glTF, and Overlay.
- Active extensions and themes can contribute declarative blocks.

The live library and `shared/theme-blocks.json` are the complete catalog. Site-context blocks may have limited meaningful output in a content-only preview. Columns accepts Column children. Movement cannot create descendant or shared-part cycles. Theme trees support up to eight nesting levels and 2,000 blocks.

A Slider contains Slide blocks and uses Swiper settings for behavior/navigation. Slide backgrounds support image, video, and glTF, with applicable position/repeat controls. Overlay accepts nested blocks and renders above its slide/model background.

**Image** and **Featured image** share **Aspect ratio** and **Image fit** controls. Choose the original proportions, 16:9, 4:3, square, or portrait 3:4, then **cover** to crop or **contain** to show the entire image. Images fill the available width; small/medium/large presets cap that width. For an Image, choose **Size → custom** to reveal **Width (px)** and **Height (px)** in the theme, page or post Inspector. Each dimension accepts 0–4096 pixels; `0` keeps that dimension automatic. Fixed width and height take precedence over the preferred aspect ratio. Switching presets preserves the saved custom dimensions.

**Gallery** (`core/gallery`) contains Image blocks. Select the Gallery and use **Add image** in its toolbar, or insert/drag an Image from Blocks. Each child uses the Image Inspector's media-library picker or external URL, alt text, caption, and sizing controls. Gallery settings control 1–6 columns, spacing, original/square/landscape/wide thumbnails, thumbnail captions, and **Enlarge images on click**. The grid reduces to two columns on tablets (unless configured for one) and one on phones. The public image viewer supports previous/next buttons, Left/Right arrow keys, Escape, and close/backdrop clicks; closing returns focus to the thumbnail and restores scrolling. Enlargement is disabled in the editor canvas so image children remain editable. Gallery children can be reordered with the normal block tools and outline commands; other block types are not accepted inside a Gallery.

### Lists

**List** (`core/list`) supports ordered and unordered lists and accepts **List Item** (`core/list-item`) children only. Each new List starts with one item containing an editable Paragraph. List Items accept ordinary content and layout blocks, including nested Lists. Select a List and use **Add item** in its toolbar; use Blocks or **Add paragraph** to add content inside an item. Bullet styles include disc, circle, square, and none. Ordered lists support decimal, alphabetic, and Roman numerals, a starting number (`0` means automatic), and reverse numbering. Ordered-only controls appear when the list type is ordered. The editor, outline API, and saved-content validation enforce the same placement rules. Public output uses native `ol`/`ul` with direct `li` children.

### Code block

**Code** (`core/code`) displays a syntax-highlighted snippet with a **Copy** button. Edit **Source code** in the Inspector and select Plain text, JavaScript, TypeScript, HTML, CSS, JSON, Python, Bash, SQL, YAML, Markdown, Java, C#, PHP, Go, or Rust. An optional file label appears above the snippet. **Wrap long lines** controls wrapping and **Show Copy button** controls copying. Code is always displayed as text, including HTML and CMS template tokens; use Formatted HTML when you intend to render markup. Copy uses the snippet text without syntax markup or labels, reports success/failure, and has a selection-based fallback. Snippets accept up to 20,000 characters; unusually large highlighting markup falls back to plain text. Highlight.js runs on the server with bundled language grammars, without a frontend highlighter download or CDN request.

### Buttons and navigation menus

**Project Download** (`core/project-release`) displays an application download button with the selected operating system's icon and a **Choose version** toggle. In its Inspector, enter the application name, release version, button label, and download URLs for Android, iOS, Windows, Linux, macOS Apple Silicon, macOS Intel, and optionally macOS Universal. Empty platforms are omitted. Links accept HTTP(S) URLs or site-relative paths; they can point to installers or app-store listings. The block links to existing releases and does not build or upload binaries.

**Detect visitor's system** is enabled by default. Detection selects an available matching download; visitors can always choose another version. Macs use architecture hints when the browser supplies them. An ambiguous Mac uses the universal build if supplied, otherwise asks the visitor to choose Apple Silicon or Intel. Unsupported/unknown systems ask for a manual choice instead of guessing. Detection stays in the browser and is not stored or sent to the server. Enable **Open links in new tab** to open downloads and fallback version links in a separate tab; it is off by default. The shared editor canvas previews the controls with the primary download disabled. Without JavaScript, the version toggle exposes ordinary download links. See [browser architecture-hint availability](https://developer.mozilla.org/en-US/docs/Web/API/NavigatorUAData/getHighEntropyValues) for browser limitations.

**Button** provides editable text, a link, optional new-tab behavior, and a bundled SVG icon before or after its text. Set Icon position to **none** for a text-only button. Icon size and the shared Typography and appearance controls work in theme, maintenance, post, and page editors.

Project Download's **Appearance → Button background** uses the shared color picker; reset restores the default green. **Text color** also controls the download button's label and icon. These controls update the theme, page and post canvases and apply to published downloads.

**Menu** contains **Menu Item**, **Custom Link**, and **Button** blocks. Add a Menu Item from Blocks while a Menu is selected, then use its Inspector to choose an existing site page or enter a custom link. Leave its label empty to use the page title. Selected page URLs follow slug changes; unpublished or deleted pages are omitted publicly.

Menu Items are selectable in Canvas, List, and Outline. Use the normal block commands to drag, reorder, copy, duplicate, cut, or remove them. Nest Menu Items to create dropdowns; dropdowns can also contain Custom Link and Button blocks. Each Menu Item has independent Typography and appearance controls. Menu Item blocks can only be placed inside Menu or another Menu Item. Add a **Custom Link** block for an external URL, relative path, anchor, email, or telephone link. Its Inspector controls link text, URL, new-tab behavior, and shared Typography and appearance. Custom Links work in menus and nested dropdowns as well as ordinary page/post content, and support the normal drag, copy, and reorder commands.

Desktop Menu controls set orientation and alignment. Mobile controls set the breakpoint (640, 768, or 1024 px), collapsed/expanded behavior, orientation, alignment, toggle text, and icon. Suggested toggle icons sit beside the full icon picker. Dropdowns open by click or keyboard; Escape closes navigation. Settings save with the draft and become public when published.

Existing custom item arrays migrate to nested Menu Item blocks. Older automatic navigation is converted to page-link blocks using the site's current pages. New menus start with editable Menu Item blocks for the current published site pages, excluding the designated 404 page; existing menus are not repopulated. Links accept relative site paths, anchors, HTTP(S), email, and telephone destinations; executable and protocol-relative links are rejected. The editor's normal nesting and block-count limits apply.

### Table block

**Advanced cell editing:** click a cell and Shift-click another to select a rectangle, then use **Merge cells** in the canvas toolbar or Inspector. **Split cell** restores the original cells and text; editing a merged cell replaces that combined text. Merges stay within header, body or footer sections. Drag the right edge of a cell to resize its column, or the bottom edge to resize its row. Resize handles also support arrow keys. The Inspector provides selection coordinates, exact pixel dimensions and **Reset sizes** (`0` means automatic). Dragging previews locally and saves as one Undo step on release; Escape cancels. Row/column insertion and deletion adjust merges and sizes. Split merged cells before reordering rows.

Add **Table** from the Content category in theme, maintenance, page or post editors. Edit plain-text cells directly in the canvas or in the Inspector grid. Add/remove rows and columns and move rows up/down. The Inspector controls the header row, first-column row headers, footer row, caption, independent odd/even row colors, header/footer backgrounds, header text color, cell borders, padding, alignment and equal column widths. Shared Typography and appearance controls also apply. Wide tables scroll horizontally without widening the page. Tables support up to 50 rows, 12 columns and 1,000 characters per cell, subject to the editor's total block-settings limit. Content and presentation save with normal drafts, revisions and publishing.

### Password-protected file block

Add **Password-protected file** from the editor's Content category. In its Inspector, enter the button label, choose a Media Library file, set a password and click **Create protected copy**. Publish the page/template to display the button. Visitors enter the password before downloading; the original media file remains unchanged. Passwords are hashed on the server, with download-attempt limits and private attachment responses. See [configuration, storage and API details](docs/developers/protected-files.md).

### Appearance controls

Reusable popovers cover color, gradients, background, typography, layout, dimensions, margin, padding, border, link, animation, glass, and slide backgrounds. Color uses a custom drag wheel. Gradient stops slide along their track; clicking the track adds a stop. Applicable numeric controls expose units and `auto` values.

Layout includes display-dependent flex controls, position/offsets, z-index, and transform ranges/inputs. Supported blocks expose max width and optional min height. Generic animation supports looping but is not used for Slider animation, which Swiper controls.

### HTML mode

**Formatted HTML** displays an editable code editor directly on the canvas in themes, shared parts, maintenance layouts, posts, and pages. It includes syntax highlighting, line numbers, a cursor position indicator, Tab/Shift+Tab indentation, and document Undo/Redo. It follows the editor's light/dark mode. Public pages and template previews render the resulting HTML normally.

HTML mode edits the selected **Paragraph or Formatted HTML block**. With no applicable selection, it selects an existing text block or creates a Formatted HTML block. Adding block-level markup to a Paragraph changes that block to Formatted HTML. Surrounding structured blocks remain intact. Existing Rich text blocks automatically use the new name and code editor. Legacy HTML fragment blocks (`core/html`) migrate to Formatted HTML (`core/rich-text`) in theme templates, shared parts, posts, and pages, preserving their IDs, HTML, appearance settings, and custom labels. New HTML imports use Formatted HTML for markup that does not match another structured block.

Safe source is retained on that block. Scripts, styles, frames, embeds, forms, unsafe links, and event attributes are rejected or sanitized. HTML blocks cannot introduce arbitrary JavaScript. The source limit is 100,000 characters.

### Shortcuts

<table>
    <caption>Block Editor Shortcuts</caption>
    <thead>
        <tr>
            <th>Shortcut</th>
            <th>Action</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>Ctrl/Cmd+S</td>
            <td>Save draft</td>
        </tr>
        <tr>
            <td>Ctrl/Cmd+Enter</td>
            <td>Publish in post/page editor</td>
        </tr>
        <tr>
            <td>Ctrl/Cmd+B</td>
            <td>Toggle Blocks outside typing fields</td>
        </tr>
        <tr>
            <td>Ctrl/Cmd+Shift+C / O</td>
            <td>Close / open Outline in the sidebar; canvas remains visible</td>
        </tr>
        <tr>
            <td>Ctrl/Cmd+1 / 2 / 3</td>
            <td>Desktop / Tablet / Mobile</td>
        </tr>
        <tr>
            <td>Ctrl/Cmd+Z / Shift+Z</td>
            <td>Undo / Redo</td>
        </tr>
        <tr>
            <td>Alt+F10</td>
            <td>Focus theme contextual toolbar</td>
        </tr>
        <tr>
            <td>Escape</td>
            <td>Dismiss active drawer/context according to editor state</td>
        </tr>
    </tbody>
</table>

Panel and viewport menus support arrow-key navigation. Editor shortcuts defer to typing where applicable. Sidebar and menu transitions respect reduced-motion preferences.

**Settings > Appearance** controls the dashboard and every shared editor with **Light**, **Dark**, or **System** mode. System follows the device color scheme and updates live. This workspace setting persists in the database; the editor has no separate mode toggle. Public theme colors remain controlled by the Theme Editor.

**Settings > General > Site Icon** controls browser tabs and bookmarks in the admin and frontend (and their favicon in SEO previews). Public pages link to the stable `/site-icon` endpoint, outside the `/api/` path blocked by robots.txt. On Node hosting, uploaded icons (including SVG) are rendered as a transparent, square 512 × 512 PNG for search engines. The original is retained; the rendition refreshes when the selected media changes. This core endpoint works without the SEO plugin. External library icons redirect to their original URL, and runtimes without the image codec serve the original format. Search engines still need to recrawl the homepage before their displayed icon changes.

**Site Logo** separately supplies the image for Site Identity blocks and the frontend brand. Both use the shared image library. Existing installations copy their former identity image into Site Logo once to preserve their design; afterward, changing or removing either setting does not change the other. Legacy Logo URLs become external library images without server downloads.

The Media Library accepts multi-size `.ico` files as images, including PNG and classic Windows bitmap frames. ICO uploads can be previewed, replaced, and selected as Site Icons; original bytes are retained. Embedded PNG frames can produce the square PNG favicon rendition. Bitmap-only ICOs are served in their original, search-engine-compatible ICO format.

## Themes and templates

The shared sidebar defaults to **List view**, a compact block hierarchy available from the sidebar menu and the vertical toolbar. List shares its selection, context menu, keyboard actions, and drag/drop behavior with Outline. Switch to **Outline** for dark rounded block cards, connected hierarchy lines, expandable branches, per-block icons, inline labels, and an animated context menu. Drag a block onto the middle of a container to nest it, or onto its upper/lower edge to reorder it. Right-click or use the actions button for copy, cut, paste, duplicate, move, rename, shared-part editing, and deletion. Arrow keys navigate the tree; F2 renames an outline label. Outline changes share the Inspector's undo/redo journal. Outline opens in the shared left sidebar and keeps the canvas visible.

Themes can supply `editor: { label, icon }` metadata on block nodes. Reviewed editor integrations can use `window.colossalThemeEditor` or inject `ThemeOutlineApi`; external tools can read or change private drafts through `/api/themes/:id/outline`. See the [Outline editor API](docs/developers/outline-api.md) for commands, subscriptions, metadata, authentication, and revision checks.

**Colossal Default** is the protected core theme. **Glossy** is bundled as a regular theme and can be deleted when inactive. Themes supply declarative presentation; plugins supply capabilities.

**Glossy** is an editable dark portfolio with silver liquid glass panels, sticky navigation, a three-column footer, and Projects and Resume templates. Its hero fills the viewport and displays a transparent full-body ice figure seated on a slender carved royal throne, preserving the artwork's aspect ratio. A persistent Three.js background has a partially cropped top-left moon, independently tumbling snowflakes, wind, terrain, stars, and an animated charcoal pixel veil. Smooth camera zoom and parallax respond to scrolling; transparent section backgrounds keep the scene visible. It is seeded inactive without changing existing content or the active theme; earlier Glossy trees receive the scene and glass upgrades while preserving authored copy, custom images, and scene settings. The shared Glass popover exposes blur and saturation. The 3D model block's `portrait` source exposes scene speed, zoom, veil, pixels, image, moon, snow, wind, lighting, pointer, scroll, and framing controls in theme, post, and page Inspectors. Reduced-motion preferences stop scene animation. See the [Glossy guide](docs/guides/colossal-2027.md) for activation, sample content, assets, and controls, and [artwork provenance](docs/guides/colossal-2027-artwork.md) for the exact image prompt and snowflake source.

Glossy project, education, and toolkit cards use `#17191bc9` glass backgrounds. Its pixel veil and animated rain lines share the same editable tint; the overlay defaults to 0.75 opacity. Lines extend across the canvas at 45 degrees and default to 2 px thickness and 0.35 opacity. The angle is calculated in pixels so it stays consistent on wide and narrow screens. Rain controls cover density, falling speed, stroke thickness from 0.3–4 px, and opacity. These controls appear in theme, post, and page Inspectors, and reduced-motion preferences stop their animation. The persistent background stretches between all four viewport edges with zero margin, including during scrolling and mobile viewport resizing. On the public site it fades in over 1.2 seconds after its first rendered frame; reduced-motion preferences reveal it immediately.

**Template settings → Landing page at /** selects an optional Home template when `/` normally renders the post index. Choose **Follow site routing** to remove that preference. Glossy selects Home by default; separately configured post-index pages retain their normal routing.

<table>
    <caption>Default Theme</caption>
    <thead>
        <tr>
            <th>Default template</th>
            <th>Role</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>Home</td>
            <td>Assigned homepage</td>
        </tr>
        <tr>
            <td>Page</td>
            <td>Ordinary page</td>
        </tr>
        <tr>
            <td>Posts</td>
            <td>Post index</td>
        </tr>
        <tr>
            <td>Single</td>
            <td>Individual post</td>
        </tr>
        <tr>
            <td>Search</td>
            <td>Search results</td>
        </tr>
        <tr>
            <td>404</td>
            <td>Missing route</td>
        </tr>
    </tbody>
</table>

Older themes gain missing role templates while retaining layouts and additional templates. Resolution prefers an applicable content override, then type default, then theme default, with a built-in fallback. Missing overrides remain stored rather than destroying content choices.

### Authoring workflow

Public pages include their sanitized theme content, CSS and metadata in the first HTML response. Angular reuses that render, so the page does not switch to a generic journal skeleton while starting. Images, sliders and 3D scenes load independently; normal links and content remain available without JavaScript. Missing routes return HTTP 404, and maintenance retains HTTP 503.

Configure **Inspector → Theme loading appearance** to set theme-wide loading background, text, accent and placeholder animation. These settings are stored in `manifest.loading`, support older themes through defaults and respect reduced motion. The CMS owns failures and retries. Glossy uses its dark palette and keeps the background's independent first-render fade. See [Public loading and initial HTML](docs/developers/themes.md#public-loading-and-initial-html) for the presentation contract and fallback behavior.

1. Install a ZIP or create an independent copy of the default theme.
2. Open the editor, which starts with Home by default.
3. Edit templates/shared parts with blocks and Inspector controls.
4. Save a draft and review a canvas or signed site preview.
5. Publish the draft; an inactive theme is not activated automatically.
6. Activate its published version to control the public site.

Header, Footer, Sidebar, and Content parts are reusable. Put `core/content` in the Content part and reference it from templates that need the current entry body. Shared-part references can move within valid layouts; cycles are rejected. Publishing a shared-part edit preserves the current editor context.

Saves use numeric `revision` checks. Publishing increments the theme patch version and retains the previous published snapshot. Revert discards the draft; history restore creates a draft. Clone copies owned assets independently. Export prefers an existing draft and produces a portable ZIP; core exports receive a non-core identity. Active and core themes are protected from deletion.

### Packaging

A ZIP contains root `theme.manifest.json`, declared template/part/block files, styles/assets, and optionally `theme.draft.json` for editable trees. The manifest declares ID, version, CMS compatibility, templates, parts, blocks, and assets. Declared blocks require unique icon tokens.

Installation validates compatibility, archive structure/paths, required files, and content, then registers the theme inactive. HTML/CSS are sanitized and uploaded JavaScript does not execute. Exporting Colossal Default is the easiest compatible starter. See [theme development](docs/developers/themes.md) for package details; some specialized historical examples describe earlier prototype behavior.

## Previews and Storybook

<table>
    <caption>Previews and Storybook</caption>
    <thead>
        <tr>
            <th>Preview</th>
            <th>Behavior</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>Theme Canvas</td>
            <td>Server-rendered unsaved theme document</td>
        </tr>
        <tr>
            <td>Content Canvas</td>
            <td>Unsaved current entry inside Main</td>
        </tr>
        <tr>
            <td>Signed theme preview</td>
            <td>Saved theme draft/published version without activation</td>
        </tr>
        <tr>
            <td>Public site</td>
            <td>Active published theme and eligible public content</td>
        </tr>
        <tr>
            <td>Storybook</td>
            <td>Isolated component examples with mock state</td>
        </tr>
    </tbody>
</table>

Signed preview links expire after **15 minutes** and bind to a theme revision. Saving/publishing invalidates older links. Generate a new link after changes. Preview access only grants media reads referenced by that theme; treat the link as temporary access.

Editor canvases use isolated frames. Reviewed parent-side runtime hosts provide slider/model interactivity instead of allowing arbitrary scripts from theme HTML. Live AdSense never loads in canvases or signed theme previews.

Run `pnpm storybook` and visit `http://localhost:6006/` for workspace, theme, and skeleton examples. `pnpm storybook:build` creates a static showcase, not a working production CMS.

## Media management

Search/filter the shared library, switch grid/list, upload/select media, edit metadata, and replace files while preserving stable IDs.

<table>
    <caption>Media Formats</caption>
    <thead>
        <tr>
            <th>Type</th>
            <th>Formats</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>Image</td>
            <td>PNG, JPEG, GIF, WebP, static sanitized SVG, ICO</td>
        </tr>
        <tr>
            <td>Audio</td>
            <td>MP3, WAV, OGG</td>
        </tr>
        <tr>
            <td>Document</td>
            <td>PDF (validated header and end marker)</td>
        </tr>
        <tr>
            <td>Video</td>
            <td>MP4, WebM</td>
        </tr>
        <tr>
            <td>Model</td>
            <td>GLB, self-contained glTF, ZIP with one glTF and local resources</td>
        </tr>
    </tbody>
</table>

Images/PDFs/audio/video must be **25 MB or smaller**. Model validation supports **100 MB**, but both Node adapters currently cap the whole HTTP request at **51 MiB**, including multipart overhead. Keep Node model uploads below that ceiling. Worker hosts may add limits. `MAX_MEDIA_UPLOAD_BYTES`, when supplied as an API binding, can lower the media limit but cannot raise the Node request ceiling.

Images require alt text. Models receive generated schematic posters; opening one loads its interactive preview. Uploaded models cannot reference remote resources. Direct model URLs must use HTTPS and permit browser CORS access.

Replacement retains IDs and must preserve media type. Deletion is blocked while content, settings, themes, or history reference a file. Private files require a session; published and authorized preview references permit public access. Stable URLs use `/api/media/:id/file`; posters use `/api/media/:id/poster`. Audio/video responses support byte ranges.

## Plugins and extensions

### AI Assistant

Install and activate **AI Assistant** from Plugins to add chat to the shared theme, maintenance, post and page editors. Its plugin page configures OpenAI, Anthropic, Google Gemini or a Custom provider using private API keys. Available models load automatically when a configured provider is selected. Save and enable the assistant, open its chat button from the editor rail, then choose a discovered text chat model from its dropdown. Manual model entry is not required.

The assistant proposes native block changes using the current document and actual block catalog. Review the before/after changes, then apply the validated batch as one undo step. Changes cannot publish automatically; normal editor save/publish and content autosave behavior still apply. Editing the document while reviewing a proposal invalidates that proposal.

AI keys are saved encrypted through the shared credential service. Configure `CMS_ENCRYPTION_KEY` once, then manage keys on the plugin page without redeploying. Existing `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` and Custom provider environment overrides remain supported; changing those explicit overrides requires redeployment. Configuration responses show only whether a key is configured; blank inputs preserve it. Provider requests send current block content/settings, media names and recent chat, and may incur charges. Chat is retained only in editor-session memory. **Test saved provider** sends a small request.

See [AI Assistant and editor automation API](docs/developers/ai-assistant.md) for configuration, streaming endpoints, block catalog, media search, batch previews, revision protection and limits.

### Shared SMTP mail

Open **Settings → SMTP** to configure outgoing mail for the entire site. Mail2World is the default provider; **Other SMTP provider** supports any provider offering authenticated SMTP. Enter the outgoing hostname supplied for your account, port, encryption, From address/name, and optional Reply-to address. Mail2World lists SMTP access with its [Premium offering](https://www.mail2world.com/); verify the capabilities of your own account. The CMS does not assume a universal Mail2World server hostname.

The SMTP tab uses two separate panels: **SMTP** configuration on the left and **Test email** on the right. They sit side by side on wider screens and stack on narrow screens. The **Enable outgoing mail** checkbox and label are displayed inline. Use the SMTP panel to save account settings and verify the connection; use the Test email panel to check delivery to a specific recipient.

Save settings before testing. **Verify connection** connects/authenticates without sending mail. **Send test email** submits a fixed test message to the entered recipient. SMTP acceptance does not guarantee inbox delivery; check spam and the provider’s sender/domain requirements. SMTP is disabled initially, and all test/configuration endpoints require administrator access. No mail is sent automatically during setup or configuration.

| Setting                                                   | Storage                                           | Purpose                                                    |
| --------------------------------------------------------- | ------------------------------------------------- | ---------------------------------------------------------- |
| Provider, host, port, encryption, From, Reply-to, enabled | Database `config` record `smtp`                   | Shared site-wide configuration                             |
| `SMTP_USERNAME`                                           | Encrypted database; optional environment override | Account login                                              |
| `SMTP_PASSWORD`                                           | Encrypted database; optional environment override | Password/app password; never returned by SMTP settings API |

The SMTP tab saves credentials encrypted in the database through the shared credential service, including on Vercel. Configure CMS_ENCRYPTION_KEY in hosting secrets first. Blank passwords preserve existing credentials. Explicit hosting overrides remain read-only and require redeployment when changed. Native Cloudflare Workers require a compatible MAIL adapter; the supplied SMTP transport runs on Node, including Vercel Functions.

Trusted server plugins call the shared capability instead of creating their own transports or storing credentials:

```js
import { sendSiteMail } from "../../server/mail.mjs";
await sendSiteMail(env, {
  to: "recipient@example.com",
  subject: "Your notification",
  text: "Message supplied by the plugin.",
});
```

The service enforces the configured sender, TLS/certificate validation, bounded connection timeouts, and disabled URL/filesystem content loading. It accepts 1–50 recipients with text and/or HTML bodies; attachment and transport overrides are not part of this initial contract. Plugins must call it from trusted, authorized workflows, not create public arbitrary-recipient sending endpoints. Disabled or incomplete configurations fail explicitly; provider errors are masked. Existing features that do not send email are unchanged; future mail features should use `sendSiteMail`. There is no background queue or automatic retry.

| Endpoint                          | Method | Behavior                                                           |
| --------------------------------- | ------ | ------------------------------------------------------------------ |
| `/api/admin/settings/smtp`        | GET    | Settings and credential availability/management flags; no password |
| `/api/admin/settings/smtp`        | POST   | Save `{ settings, username?, password? }`                          |
| `/api/admin/settings/smtp/verify` | POST   | Verify saved connection without sending mail                       |
| `/api/admin/settings/smtp/test`   | POST   | Send a fixed test message using `{ to }`                           |

Plugin server routes, document overrides, metadata, block rendering, and admin dashboard widgets use reviewed extension registries. See the [Plugin extension registry guide](docs/developers/plugin-extensions.md) for contribution contracts, composition roots, permission rules, and the current decoupling status.

<table>
    <caption>Plugins and extensions</caption>
    <thead>
        <tr>
            <th>Category</th>
            <th>Plugins</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>Locked core</td>
            <td>Dashboard, Media, Posts, Pages, Settings, Themes, Plugins, Production Connections</td>
        </tr>
        <tr>
            <td>Optional bundled</td>
            <td>Reading time, Announcement bar, Google Ads, Login Security, Maintenance, Advanced SEO</td>
        </tr>
    </tbody>
</table>

Core plugins stay active and cannot be changed through ordinary plugin management. Optional extensions expose menus/features when activated.

The Plugins page initially opens in **List view**, with alternating table row colors. Use the **Grid/List** icon buttons beside search to switch layouts. Core plugins are hidden initially; the visibility icon to the left of **View site** shows or hides them in either layout. Search and Installed/Available tabs apply to both views. Both display preferences are saved in browser local storage and restored after reloads and browser restarts on the same site. Clearing site storage restores the defaults. If browser storage is unavailable, the controls still work for the current admin session.

### Maintenance

Install and activate **Maintenance** from Plugins, then open its admin menu. It includes three editable layouts: **Quiet**, **Midnight**, and **Studio**. Maintenance mode starts disabled. **Midnight** is a full-screen transparent layout with a deep blue overlay at 88% opacity, centered message, and Site Identity. Its Moving geometry block animates circles and connections, responds to the pointer, and offers circle count, speed, and connection-distance controls. It respects reduced motion and works in the editor and public previews.

1. Choose **Edit** on a layout, or **New layout** to start blank. The shared Theme Editor provides blocks, Canvas, Outline, Inspector, responsive previews, CSS, and template settings.
2. Save drafts, preview privately as an administrator, then publish. Add templates through the editor's template menu; **Save as new layout** duplicates a layout. Version history supports restoring a published version as a draft.
3. Select the published layout and template, set **Retry after** (60–86,400 seconds; default 3,600), and save settings.
4. Use the **Maintenance On/Off** switch immediately left of **View site** on the Maintenance page. Green means on; red means off. Switching saves immediately using the published layout settings. Switch off to reopen the site. Deactivating the plugin also stops maintenance without deleting layouts.

Anonymous visitors receive the published maintenance page with **HTTP 503**, `Retry-After`, `Cache-Control: no-store`, and `X-Robots-Tag: noindex`. Signed-in administrators retain normal site access. Login, setup, admin, health checks, cron, and assets remain reachable. Public content listing is suppressed during maintenance. Drafts and maintenance previews require administrator access; publishing a draft updates the active layout immediately.

Each maintenance layout card and its details dialog display **Views · last 30 days**. Counts start when tracking is deployed; older visits cannot be reconstructed. A view is a public GET document load, including the intentional maintenance HTTP 503 response. Reloads count again; these are views, not unique visitors. Editor canvases, layout previews, render API calls, HEAD requests, and prefetch/prerender requests do not count. Administrator visits to the normal site do not count against maintenance layouts. Maintenance views stay separate from page/post counts and dashboard charts.

Core analytics owns recording, storage, and reporting. A server renderer declares `analyticsTarget: analyticsTarget("maintenance", layoutId)` using `server/view-analytics.mjs`; the core document handler calls `recordDocumentView` when delivering HTML. Plugins must not call the recorder in render/preview handlers. Admin plugins read `GET /api/admin/analytics/views?type=maintenance`, returning `{ type, days: 30, start, end, counts }` with totals keyed by layout ID; absent IDs have zero views. Other renderers can declare their own target type using the same contract. There is no public view-submission endpoint.

The `analytics_views` table stores only event ID, target type, target ID, and timestamp, with no IP address, cookie, or visitor identifier. Reports aggregate in the database and discard records older than 60 days when read. Migration `drizzle/0007_analytics_views.sql` runs automatically for local SQLite; MongoDB collections, validators, and indexes derive from the common migrations during connection initialization. Node production applies these migrations automatically when connecting to Cloudflare D1. Native Worker deployments must apply the SQL migrations to their D1 binding before release. Tracking failures do not replace the public page with an error.

Layouts are independent of site themes and use the configured database's `config` record named `maintenance`. Media uses the existing library and storage provider, and referenced files are protected against deletion. There is no maintenance ZIP upload, installation, or export workflow. See the [Maintenance API and developer guide](docs/developers/maintenance.md).

### MongoDB heartbeat

Production Connections includes a **MongoDB heartbeat** panel under **Connections → Heartbeat**. It sends a native MongoDB `ping` command with a 10-second timeout to the configured MongoDB database, or to MongoDB GridFS storage when the database provider is Cloudflare D1. SQLite and D1 without GridFS have no MongoDB target. The heartbeat runs on the server, so the admin browser does not need to remain open.

#### Enable and verify heartbeat

1. Open **Connections**. Production Connections is a core plugin that is automatically installed, always active, and cannot be deactivated or uninstalled. Existing installations are upgraded on startup without resetting connection or heartbeat settings.
2. For Vercel, configure the Production `CRON_SECRET` and redeploy using the [Vercel setup instructions](#vercel). Persistent Node hosting starts its scheduler with `pnpm start`.
3. Check **Enable scheduled heartbeat**, choose an interval, and save.
4. Select **Ping now** to verify connectivity, then use **Refresh status** to check subsequent scheduled results.

| Control                    | Default / behavior                                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Enable scheduled heartbeat | Disabled by default; the core Connections plugin is always active.                                                       |
| Interval                   | Whole days from **1–14**; defaults to **1 day**.                                                                         |
| Save                       | Persists the enable setting and interval without discarding the last result.                                             |
| Ping now                   | Performs a manual ping, including when scheduled heartbeat is disabled. A successful ping updates the next eligible day. |
| Refresh status             | Loads the latest persisted result and scheduling capabilities.                                                           |

Once daily is the CMS recommendation because Atlas Free clusters can auto-pause after 30 days of inactivity. It provides margin without frequent polling; it is not an Atlas-required frequency. See [Atlas inactivity rules](https://www.mongodb.com/docs/atlas/pause-terminate-cluster/).

#### Scheduling and hosting

| Hosting            | Scheduling behavior                                                                                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vercel Production  | `vercel.json` schedules `/api/cron/mongodb-heartbeat` daily around **12:00 UTC** (`0 12 * * *`). The saved interval determines whether a ping is due. Vercel Hobby timing can vary within the scheduled hour. |
| Vercel Preview     | Production cron scheduling does not run automatically on preview deployments.                                                                                                                                 |
| Persistent Node    | A server timer checks for due work once per minute and pings only at the saved day interval. It stops when the server shuts down and cannot run while the hosting process is asleep or stopped.               |
| External scheduler | May call the authenticated cron endpoint on a running Node deployment. It requires `CRON_SECRET`; static-only hosting cannot execute the backend.                                                             |

The CMS requires a random **`CRON_SECRET` of at least 32 characters** for authenticated scheduled requests. On Vercel, store it in the Production environment and redeploy after changing it. Vercel sends `Authorization: Bearer <CRON_SECRET>`; the handler validates authorization before initializing the database runtime. Do not put this secret in a URL or commit it. It is separate from the initial-owner `CMS_SETUP_TOKEN` and remains necessary after setup.

#### Configure the cron secret

1. Generate a separate secret locally:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

2. Save the generated value as `CRON_SECRET` in your private `.env.production`. The blank entry in `.env.example` is a placeholder; never commit the actual secret.
3. In your Vercel project, open **Settings → Environment Variables**, add `CRON_SECRET` with the same value, and select **Production**. Local dotenv files do not synchronize with Vercel automatically.
4. Redeploy Production, then open **Connections → Heartbeat**, enable scheduled heartbeat, and save. Confirm that the missing-secret warning is gone. **Ping now** checks database connectivity; a later scheduled result verifies cron execution.

Vercel must read this secret from its hosting environment to authenticate requests; storing it only in the CMS database would not supply Vercel's authorization header. Heartbeat enablement, interval, leases and results remain in the database. Persistent Node hosting uses its internal timer without requiring `CRON_SECRET`; configure the secret there only when using an external scheduler. See [Vercel cron authentication](https://vercel.com/docs/cron-jobs/manage-cron-jobs#securing-cron-jobs).

Intervals use **UTC calendar days** to accommodate cron timing variation. Changing the interval in Connections does not require redeployment. A persisted lease prevents simultaneous scheduled/manual invocations from duplicating work and expires after 10 minutes if a run terminates unexpectedly. Failed pings use a one-hour retry backoff on persistent Node; Vercel retries at its next daily invocation.

#### Status and troubleshooting

The panel displays **last result** (`never`, `running`, `success`, or `failed`), last attempt, last successful ping, duration, invocation source, and next eligible day. Settings and status are stored separately in the existing `config` collection/table. Failure messages omit credentials and raw provider errors. If MongoDB cannot be reached, saving the failed status may also fail; check server logs for the safe diagnostic.

Disabling the checkbox stops explicit scheduled ping commands. On Vercel, the daily cron still reads settings and a cold invocation initializes MongoDB clients. To stop **all scheduled database access**, remove/disable the cron job or remove its configuration and redeploy. Normal site requests continue using the database. A paused Atlas cluster may need manual resumption in Atlas, and heartbeats cannot guarantee availability during database or hosting outages. `/healthz` reports application readiness and does not replace a fresh MongoDB ping.

#### Heartbeat API

Admin endpoints require an authenticated administrator and the core Connections plugin; POST requests require same-origin JSON. Heartbeat and encrypted plugin/storage settings remain writable on Vercel; database bootstrap fields remain host-managed.

| Method | Endpoint                                | Purpose                                                         |
| ------ | --------------------------------------- | --------------------------------------------------------------- |
| GET    | `/api/admin/connections/heartbeat`      | Read settings, status, and scheduling capabilities.             |
| POST   | `/api/admin/connections/heartbeat`      | Save `{ "enabled": true, "intervalDays": 1 }`.                  |
| POST   | `/api/admin/connections/heartbeat/ping` | Send a manual ping with an empty JSON body (`{}`).              |
| GET    | `/api/cron/mongodb-heartbeat`           | Run scheduled work using `Authorization: Bearer <CRON_SECRET>`. |

The cron endpoint returns **200** for successful or skipped runs and **503** for a failed ping. Skip reasons include `disabled`, `not-due`, `already-running`, `retry-backoff`, `plugin-inactive`, and `not-mongodb`. Responses use `Cache-Control: no-store`. See the [heartbeat developer guide](docs/developers/mongodb-heartbeat.md) for additional scheduling and API details.

### Login Security

Login Security is an optional bundled plugin activated by default. It provides persistent IP attempt limits, automatic timed blocks, admin-managed blocks, sign-in activity monitoring and login-form retry countdowns. Open **Admin → Login Security** to configure it. See [Login Security workflows, hosting behavior and API](docs/developers/login-security.md).

### Advanced SEO

Advanced SEO is an optional bundled plugin enabled when first registered. Open **Admin → SEO** to configure the production site origin, publisher identity, default page/post schemas and breadcrumb metadata. In each page or post’s right Inspector, expand **SEO** for a focus keyword, a live score and checklist, desktop/mobile search previews, canonical URL, indexing, social sharing and schema controls. Pages and Posts tables also display scores.

Schemas include WebPage, Article, BlogPosting, AboutPage, ContactPage, ProfilePage and per-entry FAQPage questions/answers. Published pages receive metadata and JSON-LD in their first HTML response; frontend navigation refreshes that metadata. `/sitemap.xml` lists public indexable content, and `/robots.txt` links to it. Deactivation removes plugin output without deleting saved settings or the existing title/description fields. Scores and previews are guidance, not guarantees of rankings or search result layouts. See the [Advanced SEO workflow, storage and API guide](docs/developers/seo.md).

Hover or keyboard-focus a page/post title to reveal **Edit**, **Quick Edit**, and **Delete** without shifting the table. With SEO active, the menu adds **Instant Index** for published, indexable content. Configure IndexNow in **SEO → Instant indexing** with the production HTTPS origin and generated verification key, save and deploy. The CMS hosts the public key file and submits the saved entry URL to IndexNow on demand, reporting acceptance or pending verification. This notifies participating search engines; it does not guarantee indexing and does not use Google's restricted Indexing API for ordinary content.

### Google Ads

The extension integrates **AdSense display ads**, not campaign management or Google Ad Manager. Set publisher ID, numeric default slot, format, and sizing. Ads blocks inherit defaults and allow overrides. Live ads are off by default. With the plugin active, saving a valid publisher ID publishes a verification meta tag in public HTML and a plain-text `/ads.txt` file, even without an ad slot or live ads. Verify ownership in **AdSense → Sites** using the meta tag or ads.txt method and request review. See [site verification and browser-blocking troubleshooting](docs/developers/google-ads.md#site-verification-and-adstxt).

Configure verification from **Google Ads → Site verification**: independently enable the meta tag and `/ads.txt`, inspect their previews, and optionally enter custom plain-text ads.txt content. Leave custom content blank to generate Google's entry from the Publisher ID; custom content replaces the entire file. Save to publish. These controls work independently of live ads and default to enabled for existing installations.

On public pages, valid visible units load the validated asynchronous AdSense script once and initialize each unit once. Previews use placeholders. Deactivation suppresses live rendering but retains settings. Account approval and ad availability are outside the CMS.

### Lazy Load

Install and activate **Lazy Load** in Plugins, then open its settings page to enable image lazy loading and configure the spinner color and size. Images display a spinner while loading, which clears on success or failure. The first content image loads eagerly by default; logos, header images and 3D scene artwork retain their original loading behavior. Add the `no-lazy` CSS class to an image block or its parent to exclude it. Theme previews and editor canvases are unaffected. No environment variables are required. See [Lazy Load behavior, settings and APIs](docs/developers/lazy-load.md).

### Trivia

Install and activate **Trivia**, then configure its source scope, excluded pages/posts and default round length on the Trivia plugin page. Add the **Trivia** block from the editor's Plugin category to display a quiz. Its Inspector controls the heading, introduction, content source, multiple-choice or typed answers, and round length (`0` inherits the plugin default).

Questions are fill-in-the-blank statements extracted from current published page/post content, without an AI provider or new environment variables. Visitors receive correct/incorrect feedback, the source statement and link, and a final round score. Drafts, future scheduled content and the assigned 404 page are excluded. Responses and scores are not stored. See [Trivia configuration, generation and API](docs/developers/trivia.md).

### Messaging

Install and activate **Messaging**, then open **Messaging → Settings** to configure up to 20 fields, labels, required values, field order and confirmation text. Supported fields include text, email, message text, telephone, URL, number, dropdown and checkbox. Add the **Message form** block from the editor's Plugin category; its Inspector provides one- or two-column layout and optional heading/description overrides.

Received messages are saved in the database and displayed in **Messaging → Inbox**, with read/unread, archive, trash/restore and email retry bulk actions. Configure shared outgoing mail under **Settings → SMTP**, then enable notifications and set the recipient in Messaging. A blank recipient uses the SMTP From address. Failed or unconfigured delivery does not discard the message. No Messaging-specific environment variables are needed.

Glossy includes a **Contact** page template with the Message form block and shared Sidebar. Create a page and assign **Contact** in its editor or Quick Edit; creating the template does not create a public page automatically. See [Messaging configuration, delivery and API](docs/developers/messaging.md).

### Plugin packages and development

Uploaded ZIPs are validated and stored **inactive**. Uploaded JavaScript execution/activation is currently disabled; installation does not mean code has run.

A package needs a root `plugin.manifest.json`, compatible CMS range, dependencies, and the module named by `runtime.entry`. Compatibility must include `0.0.1`; historical `>=2.0.0` examples do not match this release. Archive checks cover size, paths, CRCs, module presence, versions, and routes. Staging cleans up failed installs and retains prior versions for rollback. Uploads cannot replace bundled plugins.

Reviewed bundled extensions register manifests, allowlisted lazy Angular components, and authorized server handlers. Shared extension points include declarative blocks, media selection, skeletons, and namespaced editor panels. See the [plugin API](docs/plugin-api.md), [ZIP guide](docs/developers/plugin-zip.md), and [media/editor APIs](docs/developers/media-and-editor.md).

## Authentication and authorization

<table>
    <caption>Authentication and authorization</caption>
    <thead>
        <tr>
            <th>Role/access</th>
            <th>Capabilities</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>Owner</td>
            <td>Protected administrator; cannot be demoted/removed through membership UI</td>
        </tr>
        <tr>
            <td>Administrator</td>
            <td>Content/media, settings, themes, plugins, connections, members, keys</td>
        </tr>
        <tr>
            <td>Editor</td>
            <td>Content and media management</td>
        </tr>
        <tr>
            <td>Anonymous</td>
            <td>Published content and eligible public media</td>
        </tr>
        <tr>
            <td>Read key</td>
            <td>Published-content integration endpoint only; no admin writes</td>
        </tr>
    </tbody>
</table>

Use **Connections → Member password** to set email/password directly. New accounts are Editors; existing accounts retain their role. Password changes revoke existing sessions. Use Settings to change eligible roles. No invitation email is sent.

Node passwords use bcrypt cost 12. Eight-hour session cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` in production. Session token digests are stored with SHA-256. Setup/login attempts are rate-limited; logout revokes its session. There is no self-service reset-email workflow.

Read keys are generated in Settings, shown once, SHA-256 hashed at rest, and revocable. They cannot authenticate admin mutations.

### Runtime identity boundary

Node implements password screens and strips incoming identity headers. Native Workers require a trusted hosting gateway that authenticates users and overwrites identity headers. The legacy `/api/admin/setup` gateway flow is disabled in Node password mode. A raw Worker trusting browser identity headers is not a safe deployment.

`CMS_DEV_AUTH_BYPASS=true` enables explicit automatic identity only in loopback development. Production does not honor it.

## Databases, storage, and migration

<table>
    <caption>Databases, storage, and migration</caption>
    <thead>
        <tr>
            <th>Runtime</th>
            <th>Records</th>
            <th>Uploads</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>`pnpm dev`</td>
            <td>SQLite</td>
            <td>Local files</td>
        </tr>
        <tr>
            <td>Node production</td>
            <td>MongoDB or D1 REST</td>
            <td>GridFS, R2-compatible S3, persistent local files</td>
        </tr>
        <tr>
            <td>Native Worker</td>
            <td>D1 `DB` binding</td>
            <td>R2-compatible `STORAGE` binding</td>
        </tr>
    </tbody>
</table>

MongoDB uses the native **`mongodb` Node driver**, not Mongoose. Its adapter implements supported CMS operations and ensures collections, validators, and indexes. Record transactions require a replica set. The database defaults to **`ColossalCMS`**.

GridFS uses `<bucket>.files`, `<bucket>.chunks`, and `<bucket>.keys`; default bucket: `colossal_media`. It can accompany either MongoDB or D1 records on Node. GridFS itself does not require a replica set, but MongoDB record transactions do. Current downloads assemble files in memory.

D1 on Node uses the REST adapter and applies checked-in SQL migrations. R2-compatible storage uses the S3 adapter. Local production files require a persistent disk.

### Connections workflow

1. Open Connections; Production Connections is always active as a core plugin.
2. Select database and storage independently, enter values, and save.
3. Test connectivity/read access with **Test connections**.
4. Optionally check **Migrate local data to production**.
5. Run **Connect & initialize schemas**, watching timestamped console progress.
6. Restart production to use new settings.

Tests do not initialize schemas/copy files and do not prove all write/index permissions. Initialization/startup seed missing built-in themes, plugins, settings, and samples while preserving edits. Saving configuration does not switch development away from SQLite.

Database bootstrap credentials stay in `.env.production` or hosting secrets. AI, SMTP and storage settings can be saved encrypted in reserved database configuration rows. Explicit host variables take precedence and appear host-managed. Blank secrets preserve saved values; encrypted database secrets cannot be revealed. Connections includes an explicit migration action that copies existing plugin credentials without deleting source values. Console run history is in memory and lost on restart.

### Optional local migration

The checkbox defaults off. The running server must access SQLite and upload files; use development if the production host has no local source.

- Read a consistent, read-only SQLite snapshot; never delete local data.
- Copy content/blocks, themes/history, revisions, settings, plugin packages/state, media/files, members/password hashes, API-key hashes, activity, and notices.
- Exclude sessions, migration bookkeeping, and encrypted credentials; configure destination credentials separately.
- Preflight unique-key conflicts, edited production data, missing referenced files, and destination hashes.
- Skip identical data; replace untouched built-in samples with local edited versions where appropriate.
- Verify copied files with SHA-256 before transactional record batches of up to 50 statements.
- Retain completed files/batches after failure; retries skip identical work. This is not one globally atomic migration.

Avoid concurrent edits during migration. This workflow does not migrate an existing R2 provider to GridFS.

If production has no owner, initialization can register the local setup owner and bcrypt hash without full migration. It preserves an existing production owner/credentials, copies no other members or sessions in that case, and rejects email conflicts. Production browser setup writes directly to its active database.

## Environment configuration

Configure the database provider explicitly in your private environment. The MongoDB/GridFS setup uses six variables: `CMS_DB_PROVIDER=mongodb`, `CMS_PUBLIC_URL`, `MONGODB_URI`, `MONGODB_DNS_SERVERS=1.1.1.1,8.8.8.8`, `CMS_SETUP_TOKEN` and `CMS_ENCRYPTION_KEY`. For Cloudflare D1, set `CMS_DB_PROVIDER=d1` and its three bootstrap credentials; choose `CMS_STORAGE_PROVIDER=r2` with R2 credentials if you do not want MongoDB for media storage. MongoDB uses `ColossalCMS` by default. Configure AI, SMTP and optional storage through the admin; plugin credential changes do not require a redeploy. Storage provider changes require a restart/redeploy and do not migrate files automatically. See [encrypted credentials, migration and recovery](docs/developers/credentials.md).

Use [.env.example](.env.example) as a template. Never commit credentials or embed them in frontend code. Development does not automatically load `.env.production`; production startup and the Connections manager read it for their respective operations.

<table>
    <caption>Environment variables</caption>
    <thead>
        <tr>
            <th>Variable</th>
            <th>Purpose/default</th>
        </tr>
    </thead>
    <tbody>
        <tr><td><code>CMS_ENCRYPTION_KEY</code></td><td>Persistent 64-hex-character key for encrypted plugin credentials; keep outside the database and back up securely.</td></tr>
        <tr>
            <td>`CMS_PUBLIC_URL`</td>
            <td>Required exact production HTTPS origin; no path/query/credentials</td>
        </tr>
        <tr>
            <td>`CMS_DB_PROVIDER`</td>
            <td>`mongodb` or `d1`; default `mongodb`</td>
        </tr>
        <tr>
            <td>`CMS_STORAGE_PROVIDER`</td>
            <td>`gridfs`, `r2`, or `local`; default `gridfs`</td>
        </tr>
        <tr>
            <td>`CMS_SETUP_TOKEN`</td>
            <td>Random 32–4096 character token until first owner credentials exist</td>
        </tr>
        <tr>
            <td>`CRON_SECRET`</td>
            <td>Random secret of at least 32 characters for authenticated MongoDB heartbeat scheduling. Set in Vercel Production and redeploy; Vercel sends it as a Bearer token.</td>
        </tr>
        <tr>
            <td>`CMS_ADMIN_EMAIL`</td>
            <td>Optional headless/legacy bootstrap email</td>
        </tr>
        <tr>
            <td>`CMS_ADMIN_PASSWORD_HASH`</td>
            <td>Optional bcrypt bootstrap hash; never replaces credentials</td>
        </tr>
        <tr>
            <td>`CMS_DATA_DIR`</td>
            <td>Dev data directory (default `.local`); production local-storage directory when selected</td>
        </tr>
        <tr>
            <td>`CMS_PORT`</td>
            <td>Development port, default `4200`</td>
        </tr>
        <tr>
            <td>`PORT`</td>
            <td>Production port, default `3000`, usually host supplied</td>
        </tr>
        <tr>
            <td>`CMS_DEV_AUTH_BYPASS`</td>
            <td>Explicit local-only identity bypass</td>
        </tr>
        <tr>
            <td>`CMS_E2E_SPEC`</td>
            <td>Optional selected Cypress spec</td>
        </tr>
        <tr>
            <td>`NODE_ENV`</td>
            <td>`production` on hosting</td>
        </tr>
        <tr>
            <td>`NODE_VERSION`</td>
            <td>Blueprint runtime selection: `24`</td>
        </tr>
    </tbody>
</table>

<table>
    <caption>Database and Storage Providers</caption>
    <thead>
        <tr>
            <th>Provider</th>
            <th>Variables</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>MongoDB records / GridFS</td>
            <td>`MONGODB_URI`, `MONGODB_DATABASE` (`ColossalCMS`), `MONGODB_DNS_SERVERS` (`1.1.1.1,8.8.8.8`)</td>
        </tr>
        <tr>
            <td>GridFS</td>
            <td>`MONGODB_GRIDFS_BUCKET` (`colossal_media`)</td>
        </tr>
        <tr>
            <td>D1 REST</td>
            <td>`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_DATABASE_ID`, `CLOUDFLARE_API_TOKEN`</td>
        </tr>
        <tr>
            <td>R2-compatible S3</td>
            <td>`R2_ENDPOINT`, `R2_BUCKET`, `R2_REGION` (`auto`), `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_FORCE_PATH_STYLE` (`false`)</td>
        </tr>
    </tbody>
</table>

MongoDB DNS accepts up to four comma-separated server IPs; blank explicitly uses system DNS. SRV connections require working SRV/TXT lookups. Use a standard cluster `mongodb://` URI if SRV queries are blocked. Encode reserved password characters in URIs.

Generate a setup token:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Store it in host secrets, complete setup, then remove it. Optional headless bootstrap uses `pnpm password:hash` interactively and matching email/hash variables.

## API reference

All paths are relative to the site's origin. IDs identify persisted records. `/api` is the common prefix; `/healthz` belongs to Node production.

### Request conventions

- Administrative operations require an authorized session; read keys are insufficient.
- Worker mutations require the exact same-origin `Origin` and `Content-Type: application/json`, including DELETE. Uploads accept multipart form data instead.
- Node authentication mutations also require same-origin JSON. Browsers send same-origin cookies automatically.
- Let the browser set multipart boundaries; do not manually set that content type for `FormData`.
- Errors generally return `{ "error": "message" }`; reference conflicts may include `references`.
- Common statuses: 400 validation, 401 authentication, 403 origin/permissions, 404 missing record, 409 conflict, 410 stale preview, 413 size, 415 content type, and 429 authentication rate limit.
- Ordinary connection responses mask secrets. Provider failures are sanitized to avoid leaking credentials.

[OpenAPI](docs/openapi.yaml) supplies existing schemas but retains historical version/auth descriptions and partial endpoint coverage. The tables below reflect current code for this release.

### Public and authentication endpoints

<table>
    <caption>Public and authentication endpoints</caption>
    <thead>
        <tr>
            <th>Method</th>
            <th>Endpoint</th>
            <th>Access/result</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>GET</td>
            <td>`/api/public`</td>
            <td>Public configuration, active plugins, published/due content, eligible media metadata</td>
        </tr>
        <tr>
            <td>GET</td>
            <td>`/api/content`</td>
            <td>Published/due entries; `Authorization: Bearer <read-key>` required</td>
        </tr>
        <tr>
            <td>GET</td>
            <td>`/api/themes/render`</td>
            <td>Render; query `path`, `q`, `page`, optional `themePreview`</td>
        </tr>
        <tr>
            <td>GET</td>
            <td>`/api/themes/:id/assets/:path`</td>
            <td>Theme asset with publication/session/preview checks</td>
        </tr>
        <tr>
            <td>GET, HEAD</td>
            <td>`/api/media/:id/file`</td>
            <td>Media bytes with access/range handling</td>
        </tr>
        <tr>
            <td>GET, HEAD</td>
            <td>`/api/media/:id/poster`</td>
            <td>Model poster with access checks</td>
        </tr>
        <tr>
            <td>GET</td>
            <td>`/login`, `/setup`</td>
            <td>Node authentication screens</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/auth/setup`</td>
            <td>Node setup: `{ email, password, token }`</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/auth/login`</td>
            <td>Node login: `{ email, password }`; sets cookie</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/auth/logout`</td>
            <td>Node logout: submit `{}` with current cookie</td>
        </tr>
        <tr>
            <td>GET</td>
            <td>`/healthz`</td>
            <td>Node production readiness after initialization</td>
        </tr>
    </tbody>
</table>

### Workspace and content

<table>
    <caption>Workspace and content</caption>
    <thead>
        <tr>
            <th>Method</th>
            <th>Endpoint</th>
            <th>Role/purpose</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>GET</td>
            <td>`/api/admin/session`</td>
            <td>Verified session and auth mode</td>
        </tr>
        <tr>
            <td>GET</td>
            <td>`/api/admin/bootstrap`</td>
            <td>Authenticated NDJSON stream of real workspace/database progress, followed by role-filtered state; returns JSON `{ setup: true }` when gateway setup is needed</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/admin/setup`</td>
            <td>Trusted-gateway legacy setup only; disabled on Node password hosting</td>
        </tr>
        <tr>
            <td>GET</td>
            <td>`/api/admin/state`</td>
            <td>Member workspace state; admin-only member/key metadata</td>
        </tr>
        <tr>
            <td>GET / PUT</td>
            <td>`/api/admin/editor/preferences`</td>
            <td>Current member’s one-time walkthrough state; legacy color mode is retained for API compatibility but does not override Settings > Appearance</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/admin/content`</td>
            <td>Admin/editor creates or updates entry</td>
        </tr>
        <tr>
            <td>DELETE</td>
            <td>`/api/admin/content/:id`</td>
            <td>Admin/editor deletes entry/revisions</td>
        </tr>
        <tr>
            <td>GET</td>
            <td>`/api/admin/content/:id/revisions`</td>
            <td>Member reads up to 30 recent snapshots</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/admin/content/render`</td>
            <td>Admin/editor previews unsaved content</td>
        </tr>
        <tr>
            <td>DELETE</td>
            <td>`/api/admin/notices/:id`</td>
            <td>Member dismisses notice</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/admin/settings`</td>
            <td>Administrator saves settings/routing</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/admin/members`</td>
            <td>Administrator manages `{ email, role }`</td>
        </tr>
        <tr>
            <td>DELETE</td>
            <td>`/api/admin/members/:id`</td>
            <td>Administrator removes eligible member</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/admin/keys`</td>
            <td>Administrator creates `{ name }`; key returned once</td>
        </tr>
        <tr>
            <td>DELETE</td>
            <td>`/api/admin/keys/:id`</td>
            <td>Administrator revokes key</td>
        </tr>
    </tbody>
</table>

Content requires `kind`, `title`, `slug`, and `status`. Optional fields include `id`, `body`, `excerpt`, `publishAt`, `templateId`, `details`, `expectedUpdatedAt`, and `autosave`. Kind: `post`/`page`; status: `draft`/`pending`/`published`/`scheduled`. Limits: title 200 characters, slug 160, excerpt 500, body 100,000. Slugs must be unique lowercase alphanumeric segments separated by hyphens. Scheduled content requires a future timestamp.

Content preview accepts `{ content, contentBlocks?, mainSettings?, mainId? }` without saving. Updates should include the current concurrency token.

For block-based integrations, populate `details.contentBlocks` with declarative nodes rather than treating `body` as the complete layout. For example:

```json
{
  "contentBlocks": [
    {
      "id": "blk_intro",
      "type": "core/heading",
      "settings": { "text": "Welcome", "level": "h1" }
    }
  ],
  "contentMain": {}
}
```

Place this object under `details` in a content write. Block IDs must be unique within the tree, and types/settings must pass the active block validator. Use `children` for nested blocks. The server validates media references and layout constraints instead of trusting client-generated HTML.

### Media

<table>
    <caption>Media API</caption>
    <thead>
        <tr>
            <th>Method</th>
            <th>Endpoint</th>
            <th>Admin/editor operation</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>GET</td>
            <td>`/api/media`</td>
            <td>List metadata</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/media`</td>
            <td>Upload multipart `file`, `altText`, optional metadata</td>
        </tr>
        <tr>
            <td>PATCH</td>
            <td>`/api/media/:id`</td>
            <td>Edit metadata</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/media/:id/replace`</td>
            <td>Replace via multipart</td>
        </tr>
        <tr>
            <td>GET</td>
            <td>`/api/media/:id/references`</td>
            <td>Inspect references</td>
        </tr>
        <tr>
            <td>DELETE</td>
            <td>`/api/media/:id`</td>
            <td>Delete unreferenced item</td>
        </tr>
    </tbody>
</table>

### Themes

Listings and the active manifest require membership. Document/package/edit operations require Administrator. Revision-sensitive actions need the latest numeric `revision`.
<table>
    <caption>Themes API</caption>
    <thead>
        <tr>
            <th>Method</th>
            <th>Endpoint</th>
            <th>Admin/editor operation</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>GET</td>
            <td>`/api/themes`</td>
            <td>List installed themes</td>
        </tr>
        <tr>
            <td>GET</td>
            <td>`/api/themes/active`</td>
            <td>Active manifest</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/themes/install`</td>
            <td>Multipart ZIP install, inactive</td>
        </tr>
        <tr>
            <td>GET</td>
            <td>`/api/themes/:id`</td>
            <td>Published/draft documents, revision, history</td>
        </tr>
        <tr>
            <td>GET</td>
            <td>`/api/themes/:id/outline`</td>
            <td>Versioned block tree for a template or shared part; optional published-only view</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/themes/:id/outline`</td>
            <td>Administrator-only block command; validates and saves a private draft with a revision check</td>
        </tr>
        <tr>
            <td>DELETE</td>
            <td>`/api/themes/:id`</td>
            <td>Delete inactive non-core theme</td>
        </tr>
        <tr>
            <td>GET</td>
            <td>`/api/themes/:id/export`</td>
            <td>ZIP export, preferring draft</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/themes/:id/render`</td>
            <td>`{ document, templateId, part? }` unsaved render</td>
        </tr>
        <tr>
            <td>PUT, POST</td>
            <td>`/api/themes/:id/draft`</td>
            <td>`{ document, revision }`</td>
        </tr>
        <tr>
            <td>PUT, POST</td>
            <td>`/api/themes/:id/templates/:templateId`</td>
            <td>`{ root, revision }`</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/themes/:id/publish`</td>
            <td>Publish saved draft: `{ revision }`</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/themes/:id/activate`</td>
            <td>`{ revision }`; returns affected fallbacks</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/themes/:id/preview`</td>
            <td>Signed URL; optional `{ draft: false }`</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/themes/:id/revert`</td>
            <td>Discard draft: `{ revision }`</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/themes/:id/restore`</td>
            <td>`{ historyId, revision }` to draft</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/themes/:id/clone`</td>
            <td>`{ name, revision }` independent copy</td>
        </tr>
    </tbody>
</table>

### Plugins and connections

<table>
    <caption>Plugins and connections API</caption>
    <thead>
        <tr>
            <th>Method</th>
            <th>Endpoint</th>
            <th>Operation</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>POST</td>
            <td>`/api/admin/plugins`</td>
            <td>Administrator manages bundled plugin state</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/plugins/install`</td>
            <td>Administrator stages uploaded ZIP</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/plugins/:id/:action`</td>
            <td>Admin actions: activate/deactivate/discard/rollback/uninstall; uploaded activation disabled</td>
        </tr>
        <tr>
            <td>GET</td>
            <td>`/api/plugins/:id/files/:version/:path`</td>
            <td>Authorized file read; does not execute code</td>
        </tr>
        <tr>
            <td>GET, POST</td>
            <td>`/api/admin/google-ads`</td>
            <td>Administrator reads/saves AdSense settings</td>
        </tr>
        <tr>
            <td>GET</td>
            <td>`/api/admin/connections`</td>
            <td>Administrator reads masked config/runtime</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/admin/connections/save`</td>
            <td>Save allowlisted environment values</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/admin/connections/reveal`</td>
            <td>Reveal `{ key }`</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/admin/connections/run`</td>
            <td>`{ action: "test" or "initialize", migrateLocal: boolean }`; returns `{ id }`</td>
        </tr>
        <tr>
            <td>GET</td>
            <td>`/api/admin/connections/runs/:id`</td>
            <td>Poll status/sanitized operation console</td>
        </tr>
        <tr>
            <td>POST</td>
            <td>`/api/admin/connections/password`</td>
            <td>Set `{ email, password }` </td>
        </tr>
    </tbody>
</table>

Connections endpoints require Administrator and the active plugin. Native Workers report read-only bindings; Node-only operations are unavailable.

Bundled plugin writes use `{ id, action }`, with `action` equal to `install`, `activate`, `deactivate`, or `uninstall`. Connection saves use a flat environment-key object such as `{ "CMS_DB_PROVIDER": "mongodb", "MONGODB_DATABASE": "ColossalCMS" }`; they do not accept arbitrary environment keys. Theme/plugin ZIP uploads both use multipart field `file`.

### Examples

Read published content with a Settings-generated key:

```sh
curl http://127.0.0.1:4200/api/content \
  -H "Authorization: Bearer YOUR_READ_KEY"
```

Render a public page:

```sh
curl "http://127.0.0.1:4200/api/themes/render?path=/about"
```

Create a draft from a signed-in, same-origin browser context:

```js
const response = await fetch("/api/admin/content", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    kind: "page",
    title: "About example",
    slug: "about-example",
    excerpt: "A short introduction.",
    body: "Hello from Colossal CMS.",
    status: "draft",
    details: {},
  }),
});
const result = await response.json();
if (!response.ok) throw new Error(result.error);
console.log(result.id, result.updatedAt);
```

For curl mutations, authenticate through Node login, retain its cookie, and explicitly send the exact `Origin` and required content type. A read key cannot authorize those writes.

## Deployment

### Vercel

Use the root `vercel.json` with Framework preset **Other**, Node **24.x**, and output directory **`dist/client`**. Vercel uses the `api/cms.mjs` Function for authentication and the CMS API; it does not run `pnpm start`. Configure MongoDB/GridFS (or D1/R2) and the exact `CMS_PUBLIC_URL` in Vercel environment variables.

#### Configure `CRON_SECRET` for MongoDB heartbeat

1. Generate a random secret locally:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

2. In **Vercel → Project Settings → Environment Variables**, add the key **`CRON_SECRET`**, paste the generated value, and select **Production**. Use the value alone, without surrounding quotes. Keep it private; never commit it or paste it into logs.
3. **Redeploy** after saving. Environment updates do not change an already-running deployment.
4. Open **Connections → MongoDB heartbeat**, check **Enable scheduled heartbeat**, choose an interval, and save. The recommended default is **1 day**.
5. Use **Ping now** to verify connectivity, then check Vercel's cron logs and the panel's last-success status after the scheduled run.

The checked-in cron calls `/api/cron/mongodb-heartbeat` daily around **12:00 UTC**. Vercel automatically sends `Authorization: Bearer <CRON_SECRET>`; the application rejects missing/incorrect authorization before connecting to MongoDB. The saved interval controls which daily checks send a ping. Without `CRON_SECRET`, Vercel's scheduled heartbeat cannot run, although an authenticated admin can still use **Ping now**.

Do not remove `CRON_SECRET` after administrator setup: it is separate from the temporary `CMS_SETUP_TOKEN`. Disabling the heartbeat checkbox stops explicit pings; remove the cron schedule to stop all scheduled database access. See [heartbeat scheduling, limits and API](docs/developers/mongodb-heartbeat.md).

See [Vercel deployment](docs/developers/vercel.md) for setup, preview configuration, and serverless differences. Local production storage, dotenv writes, and background connection jobs are unavailable there. The platform's 4.5 MB Function payload limit also restricts media transfers and package operations.

### Node / Render

1. Commit source, migrations, lockfile, `.env.example`, and deployment configuration.
2. Create a Node service from root `render.yaml`, or configure equivalent settings.
3. Leave **Root Directory empty**; clear old `app` or `/` values on existing services.
4. Use Node 24 and pnpm 11.19.0.
5. Build: `pnpm install --frozen-lockfile --prod=false && pnpm build`.
6. Start: `pnpm start`; health check: `/healthz`.
7. Set exact HTTPS `CMS_PUBLIC_URL`, database credentials, random `CMS_SETUP_TOKEN` and a persistent 64-hex-character `CMS_ENCRYPTION_KEY` in hosting secrets.
8. Deploy, complete `/setup`, sign in, then remove the setup token.

The Blueprint provides MongoDB/GridFS defaults and prompts for secret values; it does **not** generate a setup-token value. Host variables override `.env.production`. Production binds to `0.0.0.0` on `PORT`.

Startup validates settings, connects providers, prepares schema/indexes or migrations, establishes authentication, and seeds missing built-ins before listening. Failures stop startup; there is no silent SQLite fallback. GitHub can host source/CI artifacts, but GitHub Pages cannot run this dynamic API.

### Native Worker

The build emits `dist/server/index.js` and `dist/client/`. Native deployment needs `DB`, `STORAGE`, and `ASSETS` bindings, applied SQL migrations, and a trusted identity gateway.

There is no general Wrangler configuration or `pnpm deploy` command supplied here. Configure host bindings, secrets, migrations, and access policy before deploying. Node password pages are not automatically part of the Worker bundle.

### Backups and operations

Back up records and blob storage together. For local SQLite, stop writes or take a consistent SQLite backup; copying only the main file during WAL writes may omit data. Keep environment credentials separate from source control. Back up CMS_ENCRYPTION_KEY separately from the database: restoring encrypted credentials requires the original key.

The repository does not configure scheduled production backups. Use provider facilities and verify restoration. Migration retry is not a backup. Interrupted GridFS writes/cleanup can leave orphaned files or chunks needing maintenance. Account for in-memory media processing and request limits.

## Development and release workflows

### Typical change

1. Edit the owning application/component/handler.
2. Update schema/migrations for persistence changes; review generated SQL.
3. Format, type-check, and run relevant integration tests.
4. Build and review locally.
5. Use isolated E2E for changed workflows and Storybook for shared states.
6. Update docs for behavior, API, or environment changes.

```sh
pnpm format:check
pnpm lint
pnpm test
pnpm build
pnpm exec cypress install
pnpm e2e
pnpm storybook:build
```

### CI

GitHub Actions runs for pushes/PRs to `main` and `develop`, plus manual dispatch. It performs frozen install, formatting, TypeScript, Node tests, dependency audit, production builds, Cypress installation/workflows, and Storybook build.

Successful builds upload assembled output, runtime sources, plugins, migrations, and package/lock/workspace files as an artifact retained for 14 days. Artifact upload is not deployment; hosting approval/release policy is separate.

### Release maintenance

Keep package version, CMS compatibility constants, manifests, and user-facing version displays aligned. Exclude credentials, local data, caches, and temporary outputs via `.gitignore`.

A maintenance script has an explicit destructive reset mode:

```sh
node scripts/prepare-release.mjs --restore-local-defaults
```

**This resets local posts/pages, revisions, routing defaults, and the core theme to release defaults, and removes legacy Brilliant entries.** It preserves administrator credentials/connection settings. It is not part of build, startup, deployment, or routine upgrades. Back up before intentionally running it.

## Troubleshooting

<table>
    <caption>Troubleshooting</caption>
    <thead>
        <tr>
            <th>Symptom</th>
            <th>Check/action</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>Old `app/` paths after moving files</td>
            <td>Run at root, reinstall there, clear hosting Root Directory</td>
        </tr>
        <tr>
            <td>Missing/stale UI</td>
            <td>`pnpm build`; partial Angular builds need `pnpm build:server`</td>
        </tr>
        <tr>
            <td>Port in use</td>
            <td>Stop prior process or change `CMS_PORT`; E2E uses 4201</td>
        </tr>
        <tr>
            <td>Admin redirects</td>
            <td>Expected when signed out; complete setup/login</td>
        </tr>
        <tr>
            <td>Setup closed</td>
            <td>Owner credentials exist; token cannot reset them</td>
        </tr>
        <tr>
            <td>Migration unavailable</td>
            <td>Local SQLite/files cannot be found by the server</td>
        </tr>
        <tr>
            <td>Local owner not in production</td>
            <td>Initialize Connections or complete production setup; dev remains SQLite</td>
        </tr>
        <tr>
            <td>MongoDB DNS error</td>
            <td>Check SRV/TXT access, DNS/VPN/firewall, or standard URI</td>
        </tr>
        <tr>
            <td>MongoDB denied operation</td>
            <td>Check database and read/write, collection, validator, index permissions</td>
        </tr>
        <tr>
            <td>Transaction failure</td>
            <td>MongoDB records need replica-set support</td>
        </tr>
        <tr>
            <td>Production startup failure</td>
            <td>Verify HTTPS origin, setup/bootstrap, credentials, migrations, provider access</td>
        </tr>
        <tr>
            <td>Preview invalid</td>
            <td>Generate a fresh link after changes or expiration</td>
        </tr>
        <tr>
            <td>Save Conflict (409)</td>
            <td>Preserve work, reload current revision, reconcile changes</td>
        </tr>
        <tr>
            <td>Model upload too large</td>
            <td>Node 51 MiB ceiling includes multipart overhead</td>
        </tr>
        <tr>
            <td>Blank Model</td>
            <td>Check WebGL, valid/local resources, direct-URL CORS, browser errors</td>
        </tr>
        <tr>
            <td>Media deletion blocked</td>
            <td>Inspect content/settings/theme/history references</td>
        </tr>
        <tr>
            <td>Uploaded plugin activation blocked</td>
            <td>Execution is disabled; use reviewed bundled extensions</td>
        </tr>
        <tr>
            <td>Ads placeholders</td>
            <td>Expected in previews/live-off mode; otherwise check activation/IDs</td>
        </tr>
        <tr>
            <td>Cypress missing</td>
            <td>Install binary, build, rerun E2E</td>
        </tr>
        <tr>
            <td>Production files disappear</td>
            <td>Use GridFS/object storage or persistent disk</td>
        </tr>
    </tbody>
</table>

### Documentation index

<table>
    <caption>Documentation index</caption>
    <thead>
        <tr>
            <th>Document</th>
            <th>Focus</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>Administrator guide</td>
            <td>Day-to-day content/media/settings</td>
        </tr>
        <tr>
            <td>Theme guide</td>
            <td>Authoring, drafts, controls, publishing</td>
        </tr>
        <tr>
            <td>Architecture</td>
            <td>Applications, persistence, identity</td>
        </tr>
        <tr>
            <td>Theme development</td>
            <td>Packages, compiler, block trees</td>
        </tr>
        <tr>
            <td>Appearance pickers</td>
            <td>Reusable Inspector controls</td>
        </tr>
        <tr>
            <td>Production Connections</td>
            <td>Providers, migration, hosting</td>
        </tr>
        <tr>
            <td>Google Ads</td>
            <td>AdSense configuration/runtime</td>
        </tr>
        <tr>
            <td>Plugin API</td>
            <td>Bundled integration</td>
        </tr>
        <tr>
            <td>Plugin ZIP</td>
            <td>Packaging, staging, rollback</td>
        </tr>
        <tr>
            <td>Media/editor APIs</td>
            <td>Selection and editor panels</td>
        </tr>
        <tr>
            <td>Verification</td>
            <td>Recorded checks and limitations</td>
        </tr>
        <tr>
            <td>Historical V2 status</td>
            <td>Prototype specification tracking</td>
        </tr>
    </tbody>
</table>

This README describes the current repository implementation. Historical V2 labels identify specification iterations, not the current `0.0.1` release.

## License

Colossal CMS is licensed under the [MIT License](LICENSE). Copyright (c) 2026 Exenreco Bell.

### Nested table blocks

Table blocks contain **Table Header**, **Table Body**, and **Table Footer** sections. Each section contains **Table Row** blocks, and each row contains **Table Cell** blocks. Cells accept ordinary blocks such as paragraphs, headings, images, buttons, and layouts. Edit paragraph and heading text directly in the canvas; use the block list to select, reorder, copy, or remove nested blocks. Table toolbars provide shortcuts to add sections, rows, and cells.

Existing tables automatically become native child blocks when opened or saved. Cell text, column widths, row heights, colors, and merged regions are preserved. Table-level sizing, merge/split, and appearance controls continue to apply. Merging displays the selected cells’ inner blocks together; splitting restores their original cell placement. The authenticated outline HTTP endpoints and editor commands enforce the same semantic nesting rules.

## Caching plugin

Install **Caching** from **Plugins**, then open **Caching** in the admin sidebar. Installation activates the plugin. Public response caching is enabled by default with a **300-second (5-minute)** lifetime. Existing installations retain their plugin settings after deployment; install the new plugin once to start caching.

### What is cached

| Response                                                                                                     | Behavior                                                                                                |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Anonymous public page HTML                                                                                   | Cached after a successful render; subsequent requests skip theme compilation and render/plugin queries. |
| `GET /api/themes/render`                                                                                     | Cached separately for each public path and pagination value.                                            |
| `GET /api/public`                                                                                            | Caches the public site snapshot.                                                                        |
| Admin, setup, login, signed-in or cookie-bearing requests                                                    | Always bypass the cache.                                                                                |
| Theme previews, searches, unknown query parameters, private downloads, message forms and dynamic plugin APIs | Always bypass the cache.                                                                                |
| Errors, maintenance responses, redirects, private responses and responses setting cookies                    | Never stored.                                                                                           |

The plugin uses an **origin response cache**, rather than browser/CDN page caching. Responses retain `Cache-Control: no-store`, allowing automatic invalidation and accurate document-view tracking on every visit. Static media loading and large 3D scene performance remain separate concerns.

### Storage, freshness and limits

- Cached output lives in the `response_cache` table/collection in the configured SQLite, MongoDB, or Cloudflare D1 database. No new credentials or environment variables are required.
- A bounded memory cache accelerates warm instances. Database entries allow separate Vercel instances running the same deployment to reuse rendered output.
- The shared cache holds **up to 64 responses**, each at most **512 KB**, using bounded hash slots. Collisions replace older entries. Expired entries are not served; slots are reused automatically.
- Successful content, theme, media, settings, maintenance, and plugin mutations invalidate cached responses. Draft changes may also invalidate the cache. Editor render/preview requests and editor preferences do not trigger a purge.
- A database generation changes on invalidation. All instances check the current generation before reuse, so an older in-flight render cannot restore a valid stale entry after a purge.
- Cache expiry is shortened to the next scheduled publication time. New bundled builds have a new namespace, preventing cached HTML from referencing assets from a previous deployment. Source-mode server restarts also use a fresh namespace.
- Excluded paths include their descendants. For example, `/contact` excludes `/contact` and `/contact/team` from page/render caching. Public site-snapshot caching is controlled separately.
- View analytics still run on cached document requests; render API calls, HEAD requests and previews do not count as document views.
- Cache failures fall back to normal rendering. Purge and settings errors are reported on the plugin page. The cache is disposable and excluded from local-to-production data migration.

### Admin controls and diagnostics

The settings panel controls caching, public HTML, public APIs, lifetime (30–3600 seconds), and path exclusions. Saving settings clears existing entries. **Purge cache** invalidates output across server instances. **Refresh statistics** reloads stored response count, size, and the last invalidation time. Hit, miss, bypass, and error counters describe only the current server instance and reset when it restarts; they are not aggregate site analytics.

To verify caching, open a public page twice while signed out (without cookies). Inspect its response headers:

| Header                     | Meaning                                                                                      |
| -------------------------- | -------------------------------------------------------------------------------------------- |
| `X-Colossal-Cache: MISS`   | The response was rendered and stored.                                                        |
| `X-Colossal-Cache: HIT`    | The response came from memory or the database cache.                                         |
| `X-Colossal-Cache: BYPASS` | This response was not suitable for storage. Some excluded/inactive requests omit the header. |
| `X-Colossal-Cache: ERROR`  | Storage failed; the normally rendered response was still delivered.                          |
| `Age`                      | Age of a cached response, in seconds.                                                        |

### Caching API

These endpoints require an administrator session. Mutations use the same same-origin protection as other admin APIs.

| Method | Endpoint                   | Purpose                                                                                       |
| ------ | -------------------------- | --------------------------------------------------------------------------------------------- |
| GET    | `/api/admin/caching`       | Read settings and cache statistics.                                                           |
| POST   | `/api/admin/caching`       | Save `{ enabled, ttl, cachePages, cacheApi, excludedPaths }` and invalidate cached responses. |
| POST   | `/api/admin/caching/purge` | Invalidate all cached responses.                                                              |

Caching is isolated in `plugins/caching`. The plugin registry's generic `request(context, next)` contribution wraps requests, and `withResponseMetadata(response, metadata)` marks reviewed public responses eligible for reuse. Core document delivery supplies the shared view-tracking callback; the caching plugin does not own analytics SQL or special-case other plugins.

## Automatic WebP image delivery

The core **Media** plugin automatically generates a WebP rendition of uploaded **PNG, JPEG, and GIF** images on local Node development, Node production hosting, and Vercel. The original upload remains unchanged in storage. Existing eligible uploads are optimized on their first authorized request from a WebP-capable browser, so re-uploading is not required.

| Request or format                                               | Delivery behavior                                                                                                           |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Image request with `Accept: image/webp`                         | Serves the stored WebP variant when available, with `Content-Type: image/webp` and `Vary: Accept`.                          |
| Browser without explicit WebP support                           | Serves the original file and MIME type.                                                                                     |
| `/api/media/:id/file?format=original&download=1`                | Downloads the original upload after the normal authorization check. The Media details panel includes **Download original**. |
| SVG                                                             | Remains a vector image; existing SVG safety validation still applies.                                                       |
| Existing WebP                                                   | Served directly without another conversion.                                                                                 |
| Animated GIF                                                    | Converted with its frames, delays, loop setting and transparency preserved when within processing limits.                   |
| Animated PNG, oversized animations or an unavailable converter  | The original remains available; animated PNG is not flattened to a still image.                                             |
| External image URL, video, audio, PDF, 3D model or model poster | Retains its existing behavior.                                                                                              |

WebP encoding uses Sharp at quality **85**, with alpha quality **100**. JPEG EXIF orientation is applied to the WebP rendition; the original retains its original bytes and metadata. No new environment variables are required. A Node-only image capability is injected into the portable Media API, keeping native image libraries out of the Worker bundle. On an edge-only runtime without this capability, existing WebP variants can still be delivered and other images retain their originals.

Processing is bounded to **40 million decoded pixels**, **100 frames**, and a **10-second codec timeout**, with at most two simultaneous conversions per Node instance. Busy instances immediately use the original and defer optimization; unsupported or failed conversions retain original delivery. These limits supplement the existing upload size and type checks.

Both originals and variants use the configured local filesystem, MongoDB GridFS, or R2-compatible storage adapter. A variant's storage key is tied to its original's unique storage key. Replacement and deletion remove the associated variant; failed database writes clean up newly generated blobs. Local storage migration already copies both files. Protected-download copies continue to use the original upload.

The Media details panel shows the generated WebP size alongside the original format and original file size. The existing `/api/media/:id/file` URL stays stable, so themes, blocks, site logos and featured images do not need URL changes. HEAD and byte-range responses describe the selected representation correctly. Media authorization runs before first-use conversion or delivery; unpublished/private media does not become public through optimization.

## Production performance

The Vercel configuration runs the CMS Function in **Cleveland (`cle1`)**, a nearby compute region for Nebraska. For database-heavy deployments, keep the Atlas cluster in the same region where possible; choosing a Function region does not move an existing database.

| Optimization                   | Behavior                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Versioned startup provisioning | MongoDB validators and indexes are applied when the derived schema changes. GridFS provisions its collections/indexes once per bucket schema version. Built-in content/catalog migrations run once per bundled deployment, with completion recorded only after successful initialization. Existing data is preserved.                                                                                        |
| Connection reuse               | Warm Vercel requests reuse their runtime. MongoDB and GridFS share a client when URI and database match. Pools use at most 10 application connections per server, no minimum, and a 60-second idle timeout. Separate credentials retain separate clients.                                                                                                                                                    |
| Database reads                 | Repeated identical reads share work within a request; writes clear the request cache. MongoDB projects requested fields and limits `first()` reads to one result. Public render context loads independent data in parallel. Migration `0011` adds publication, active-theme and theme-history indexes.                                                                                                       |
| Responsive images              | Native image/featured-image blocks, rich content, and fallback frontend images emit versioned `srcset` candidates at 320, 640, 960, 1280 and 1920 pixels, up to the original width. Each required WebP size is generated on demand and stored using the configured media provider. Animated images and SVG retain their existing delivery. Originals remain available.                                       |
| Public image caching           | Explicit `format=webp` or `format=original` image requests with a current `v` value can be cached by Vercel for **60 seconds**. Browser responses require revalidation. Cookies, authorization, preview tokens, downloads, ranges, and private media bypass CDN caching. Replacement changes the image version; withdrawing an already public image can take up to 60 seconds to disappear from a CDN cache. |
| Frontend loading               | Three.js stays in lazy chunks; frontend sliders initialize when near the viewport, while editor sliders initialize immediately. Mobile/tablet scenes use lower pixel ratios, and the ice scene renders at approximately 30 fps on those devices. Model rendering skips hidden/offscreen frames and honors reduced motion.                                                                                    |

Responsive media requests use `/api/media/:id/file?format=webp&width=640&v=<updatedAt>`. Widths are restricted to the five sizes above, with no upscaling. Unsupported codecs or processing failures fall back to full-size delivery. Replacement/deletion removes stored responsive variants. `MediaItem.srcset` exposes the candidates for custom frontend renderers; theme previews retain their preview token on each candidate.

Use browser **Developer Tools → Network → Timing** or inspect `Server-Timing` response headers to measure the result:

| Metric               | Meaning                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------ |
| `runtime`            | Vercel runtime initialization or reuse, labeled `cold` or `warm`.                                            |
| `auth`               | Vercel authentication handling before CMS rendering.                                                         |
| `app`                | CMS request processing, including response-cache lookup.                                                     |
| `db`                 | Sum of measured database operation durations; parallel operations can make this exceed elapsed request time. |
| `queries` / `reused` | Database operation count (a batch counts as one) and duplicate reads reused in this request.                 |
| `total`              | Vercel processing time before sending response headers; excludes body transfer and client rendering.         |

Media responses also report `media-access`, `media-optimize`, and `media-storage` durations. File delivery checks current published references only; it never scans revisions or theme history. Site logos/icons short-circuit at site settings, and verified signed-in users are authorized directly without a public-reference scan. The separate media references/deletion checks retain their full historical audit.

Headers contain durations and counts only, never queries, credentials or content. `X-Colossal-Cache` identifies origin response-cache hits; `X-Vercel-Cache` identifies Vercel CDN behavior. Dynamic HTML and authenticated responses remain `no-store`; the Caching plugin still caches eligible HTML internally without bypassing view analytics.

Verify these paths with `node --test tests/production-performance.test.mjs tests/media-webp.test.mjs tests/gridfs-storage.test.mjs tests/vercel.test.mjs tests/caching.test.mjs`. No new environment variables or paid caching service are required.

### Glossy LCP loading

Published Glossy pages, including copies that retain Glossy's body/header/hero styling, retain the server-rendered DOM and load a small enhancement entry point. Copies do not have to keep the original theme ID or name. Angular remains available as a lazy fallback for other themes and previews. The hero is visible before JavaScript, with `loading="eager"`, `fetchpriority="high"` and a responsive image preload at the start of the document head. Bundled portrait/throne PNGs use prebuilt transparent WebP alternatives, described in `shared/glossy-hero-assets.json`; custom artwork URLs are preserved.

Enhanced documents send a compact `enhance-v1` startup payload containing body metadata and runtime flags, rather than a duplicate copy of the HTML, CSS and SEO data. Startup JSON is placed after visible page content. Full render APIs and editor previews retain their complete render payloads. Native image and featured-image output reserves intrinsic dimensions, and the final HTML sanitizer preserves generated `srcset`, `sizes`, asynchronous decoding and fetch-priority attributes while continuing to reject executable image URLs and event handlers.

The Three.js scene starts after the hero image loads and the browser has an idle opportunity. It reuses that decoded image and fades only the live canvas over the static artwork. If JavaScript, a scene chunk or WebGL fails, the static artwork remains visible. A static veil preserves the theme's dark appearance before the canvas is ready.

`pnpm build:server` creates a hashed Glossy stylesheet without unused DM Sans/Manrope font faces. The server also removes those faces from Angular's inline critical CSS when Glossy uses system fonts. Authored theme typography selecting either font keeps the original stylesheet and declarations. Theme settings/content are not overwritten by these delivery optimizations. After deployment, measure production LCP with PageSpeed Insights or browser performance tools; local asset-size reductions alone are not a field LCP measurement.
