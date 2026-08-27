# External Observation Record

## Gemini academic assistant

On 2026-08-27, the configured server-only Gemini credential successfully authenticated against the official `v1beta/models` endpoint. The returned model list exposed `models/gemini-3.1-flash-lite` with `generateContent` support. The academic assistant uses a server-side `POST` to `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent`, authenticating solely through the `x-goog-api-key` header. The key is not returned to, stored in, or referenced by browser code. The live academic-chat response test passed.

## GitHub repository

The user-supplied public repository at <https://github.com/mizanhoqueuit123-gif/COLLEGE-RESOURCE-HUB> was inspected on 2026-08-24. GitHub reported that it is empty and has no default branch, so no reusable source files or Supabase configuration could be imported from it.

## Public preview

The UIT Resource Hub public preview at `https://3000-ir0xk0fvwaelek6mily60-6f769025.us3.manus.computer/` was observed after the public UI build. The visual shell, navigation, hero, zero-resource states, disclaimer, and footer render correctly. The database-derived home statistics and taxonomy cards remained in loading placeholders after waiting, while the resource-catalogue request completed successfully; this requires investigation before delivery.

## Public-home endpoint diagnostic

On 2026-08-24, a direct browser request to the no-input `public.home` tRPC endpoint did not return within 30 seconds. This confirms the loading state is caused by a stalled server-side home-data procedure rather than only a client rendering issue.

## Protected dashboard

The `/dashboard` route was observed in an unauthenticated browser session. After its initial loading state, it correctly redirected to the platform sign-in page rather than exposing student or management information. This is the expected secure behavior for a protected route.

The secure sign-in page is now open for authorized moderator or super-admin verification of the staff dashboard. No protected data or management controls were exposed before authentication.

## OAuth redirect incident

The login trigger was corrected to use the supported `/login` path with `app_id` and `redirect_url` authorization parameters. A browser attempt then reached the corrected URL but received a CloudFront-generated HTTP 403 before authentication. The failure is therefore outside the application callback logic and requires the platform OAuth application/portal configuration to allow this redirect and application identifier.

The dashboard route was also found to invoke an automatic OAuth redirect from the page component before its layout could display the local fallback form. This redirect must be removed so the user can choose the secure local-administrator fallback when the external OAuth portal is unavailable.

After removing the premature redirect, the protected dashboard now renders its local administrator fallback with an email field, password field, and rate-limited sign-in control instead of navigating away to the external OAuth portal.

The browser automation interface did not submit the collapsed local fallback form reliably after credential entry. The same endpoint was independently verified with the generated administrator credentials: it returned HTTP 200, issued the application session cookie, and authorized the authenticated `auth.me` endpoint as a `super_admin` user.

The local authentication endpoint also returned HTTP 200 when invoked in the browser, establishing its same-origin session cookie before reloading the protected dashboard for administrator verification.

The authenticated dashboard subsequently loaded as the local `super_admin` account and displayed the student profile, live platform overview, approval queue, reports, announcement, branch-taxonomy, institution-role, and editable public-disclaimer controls. This confirms the local fallback session is accepted by the protected server and the role-aware dashboard.

The dashboard was reloaded after serializing student queries and increasing the bounded Supabase pool capacity. Its initial loading skeleton appeared as expected; the subsequent settled state is being verified separately.

The functional dashboard upload form was verified in an authenticated super-admin session. It exposes title, file, branch, study year, semester, subject, resource type, academic-year, and description controls. Selecting CSE revealed the live `CSE101 · Fundamentals of Computing` subject option from the database.

After reseeding the academic taxonomy, the authenticated upload form's AEIE subject selector exposed the new live subject catalog, including `AEIE501 · Control Systems`, `AEIE502 · Microprocessors and Microcontrollers`, and `AEIE503 · Industrial Instrumentation`.

With AEIE, 3rd Year, and 5th Semester selected, the upload form correctly narrowed the subject list to Control Systems, Microprocessors and Microcontrollers, Industrial Instrumentation, Process Control, and Digital Signal Processing.

The authenticated dashboard was rechecked after the storage-conservation update. The form shows a `Document — PDF or ZIP, max 5 MB` control, the optional `External Resource Link (Google Drive / OneDrive)` field, and the guidance to use an external link for larger resources.

After the manual-subject update, the authenticated dashboard exposed an editable `Subject` text field with the `Type the subject name` placeholder. The former subject dropdown is absent, while branch, study year, semester, and resource type remain live taxonomy selections.

After the upload-feedback update, the authenticated dashboard displayed the explicit note that the subject is saved exactly as typed and needs no subject ID or dropdown selection. The submit action remains available so missing or invalid required inputs can produce a persistent in-form explanation instead of failing silently.

The repaired dashboard was verified live. An incomplete submission displayed the persistent message `Enter a resource title with at least 4 characters.` A completed AEIE third-year resource with the typed subject `Control Systems` and a Google Drive link then showed the success confirmation and appeared in `Recent uploads` as `pending`.

The reported `Unexpected token '<'` response was traced to a Microsoft Azure Application Gateway `403` HTML page. The submitted 4.82 MB PDF had expanded to an oversized base64 tRPC JSON request before reaching the application; it was not a Supabase `subject_id` or raw-subject persistence failure. Direct document bytes now use a short-lived private Supabase signed upload URL, while tRPC receives only metadata and the storage key. An exact 5 MB typed-subject signed upload was verified end-to-end and cleaned up afterward.

For final feedback coverage, the authenticated dashboard was prepared with required AEIE third-year metadata and an intentionally invalid PDF-signature fixture. This exercises server-side signed-object verification rather than the old gateway-blocked base64 route.

The live signed-upload failure verification completed with the persistent in-form message `The PDF file content could not be verified.` The dashboard did not expose a raw JSON parse error, and no pending resource was created for the invalid fixture.

The public catalogue subject selector now reads dynamic approved-resource subject options. With no approved resources left after cleanup, the selector correctly exposes only `All subjects`, confirming it no longer leaks static subject-table records into the public filter.

The dynamic subject UI was then verified with a temporary approved manual-subject resource. `Dynamic Catalogue Subject Verification` appeared as a selectable Subject option; selecting it produced the subject query parameter and returned its single matching public resource. The temporary fixture will be removed after this verification.

The authenticated super-admin dashboard now renders the pending queue with the user’s `Sensor and Transducer Complete Notes by Mainak Raj` resource, including both `Open` and `Approve` controls. This confirms the new pending-review UI is visible against a real submitted document.

With user confirmation, the resource was approved through the live dashboard. The interface displayed `Resource approved and published to the public catalogue.`, and the super-admin pending queue refreshed from one item to zero.

Immediately after approval, the public catalogue search returned the resource under its title and displayed `SENSOR AMD TRANSDUCER` in the dynamic Subject filter. The result card is public and labeled Notes, AEIE, 3rd Semester.

Selecting `SENSOR AMD TRANSDUCER` as the sole public Subject filter retained the same single approved resource, confirming the approval-to-filter query path works independently of text search.

The approved real resource detail page renders successfully and exposes its authenticated `Secure download` control alongside the published branch, subject, year, semester, and document type metadata.

The real public resource’s `Secure download` action completed successfully and displayed `Secure download link created.`, confirming its signed private-file access path resolves after publication.

The branch-first route `/resources?branch=aeie` loaded an isolated AEIE catalogue view and returned only the approved AEIE resource, validating the homepage branch-card destination pattern.

The redesigned homepage was inspected in-browser at desktop size after live data settled. It contains six branch-first navigation cards, no popular or important resource-card sections, and a single `Recently approved` section containing the one current approved resource (capped by the four-item data contract).

On 2026-08-25, the same settled browser page was inspected under a true 375 × 812 mobile device emulation. It reported a 375-pixel viewport below the `sm` breakpoint, six live branch-card links targeting their isolated `/resources?branch=<slug>` catalogue routes, and a single-column `343px` branch grid. The only individual-resource section was `Recently approved`: its live row used `display: flex` with horizontal `overflow-x: auto`; it contained the single real approved resource (therefore within the four-resource maximum). The runtime DOM also confirmed that `Popular resources` and `Important questions` were absent. The rendered-component integration test separately fed six recent items and verified that only four resource cards are emitted.

## Public catalogue regression check

After adding live taxonomy filters, the `/resources` route initially remained in its loading state. The academic-taxonomy read was then serialized and the server restarted. A subsequent browser verification confirmed that the branch, study-year, and document-type controls populated from Supabase and that the selected approved-resource query completed with the correct zero-resource state.

## Catalogue filter interaction repair

On 2026-08-25, the public catalogue was reproduced with a live AEIE branch selection. The prior implementation changed the URL but allowed a stale router location value to reset the controlled select back to `All branches`. The catalogue now retains filter parameters in immediate React state, updates that state and the URL together, and only synchronizes from browser history on `popstate`.

The live repaired interface was verified by selecting AEIE, 2nd Year, 3rd Semester, `SENSOR AMD TRANSDUCER`, and Notes in sequence. Each control visibly retained its selection, the URL accumulated the matching `branch`, `year`, `semester`, `subject`, and `type` parameters, and the compound query returned the one matching approved resource. `Clear filters` then restored the unfiltered URL and visible `All …` select states.

The public catalogue Subject selector now displays the requested muted helper text directly beneath the control: `Note: Only subjects with available resources appear in this list. If your subject is missing, it means no materials have been uploaded for it yet.` The copy was confirmed in the live rendered page and covered by the catalogue-filter regression test.

## PDF fidelity and resource removal management

The direct document path was audited on 2026-08-25. Browser uploads send the original `File` bytes directly to the short-lived private Supabase upload URL; the server verifies those bytes without rewriting them, and secure download links now request the original stored filename as a download. A byte-for-byte SHA-256 regression check confirms that PDF validation does not compress, alter, or degrade the document payload.

The authenticated super-admin dashboard now shows a `Remove` action beside `Approve` for pending submissions and a separate `Approved resources` management list with `View` and `Remove` actions. Removal requires an accessible in-app confirmation and is restricted to the dedicated super-admin-only removal capability. It removes the database resource and its public/private access reference, invalidates public discovery caches, and retains an audit record. The user-confirmed real approved resource was not modified.

For final live workflow verification, two isolated external-link fixtures were created: one pending and one approved. The authenticated super-admin dashboard displayed the pending fixture in the review queue and the approved fixture in published catalogue management, while the user-confirmed AEIE Notes resource remained separate and untouched.

On 2026-08-25, each isolated fixture was removed through the dashboard’s in-app confirmation dialog. The pending queue fell from one item to zero, and the published management list fell from two items to one. The remaining published resource was the user-confirmed AEIE Notes document, confirming that no user content was removed during the verification.

The former public URL for the removed approved fixture then resolved to the application’s `This approved resource is unavailable.` state with a `Browse resources` link. This verifies that removal is reflected in public-detail access as well as the super-admin management lists.

## Upload timestamp display

On 2026-08-25, the live public catalogue rendered the real approved AEIE Notes resource with `Uploaded on: Aug 25, 2026, 6:00 AM`. The label is formatted in the browser’s local time from the database-derived `createdAt` value returned by the public resource query.

The authenticated super-admin dashboard rendered the same approved resource with the identical visible `Uploaded on: Aug 25, 2026, 6:00 AM` label in its Approved resources management card. Pending-resource and Recent uploads cards use the same shared formatter against their existing database `createdAt` values.

## Announcement management

On 2026-08-25, the authenticated super-admin dashboard displayed the new **Announcement management** module. It includes Title and Description fields, a `Publish on the homepage now` control, draft/published status handling, and actions for editing, publishing/unpublishing, and deleting announcements. No persistent user announcement was created during interface inspection.

The live homepage’s Latest announcements section was also verified with no published notices present. It now displays `No new announcements at this time.` and notice-specific guidance, with no resource-specific `Newly approved resources will appear here automatically.` fallback text.

With user confirmation on 2026-08-25, the live workflow verification began from the authenticated super-admin dashboard with zero announcements published and an empty management list. The temporary verification notice will be removed after the create, publish, edit, and homepage checks.

The confirmed workflow created `Temporary announcement verification` with its short temporary description and publication enabled. The super-admin management card refreshed to show one Published announcement with Edit, Unpublish, and Delete actions.

The live homepage then rendered the same temporary title and description in its Latest announcements section, confirming published dashboard notices are returned by the public homepage query.

The temporary notice was edited in the super-admin form. The dashboard displayed an `Announcement updated.` confirmation and the management card refreshed with the revised description while retaining Published status.

The live homepage then refreshed with the revised temporary description, confirming that an edit to a published announcement also propagates through the public homepage query.

Before cleanup, the super-admin dashboard still showed exactly one published temporary verification announcement with its Edit, Unpublish, and Delete controls available.

The deletion confirmation dialog for the temporary verification announcement was opened and its `Delete announcement` action was confirmed under the user-approved cleanup workflow; the dashboard refresh is being checked to confirm removal.

After confirmation, the super-admin dashboard refreshed to zero published announcements and an empty management list, confirming the temporary verification notice was removed from administrative management.

The final live homepage check contained no temporary announcement and returned to `No new announcements at this time.` with its notice-specific secondary guidance. The confirmed test content was therefore fully removed after proving create, publish, edit, homepage synchronization, and deletion.

## Team RBAC

On 2026-08-25, the authenticated Super Admin dashboard was inspected after the Local Admin and Contributor role migration. The new **Team management** module visibly provides Name, Email, temporary-password, and role fields, with Local Admin and Contributor choices. It explains that both team roles may submit resources but cannot access review, removal, announcement, or settings management. No persistent team account was created during UI inspection. Isolated database fixtures and authorization tests confirmed that locally created team accounts authenticate using a salted password hash, retain only the general application user role, and are denied management, approval, removal, team administration, announcements, and generic application-admin operations.

## Authentication state and protected resource access

On 2026-08-26, the settled authenticated homepage header was inspected in the persistent browser. The former Login control had been replaced by a profile chip with the current user’s initial and email plus a Logout control, confirming the shared `auth.me` state drives the visible header after the query resolves. The updated header mirrors this same state in its mobile navigation drawer. Secure PDF access remains signed and server-authenticated; anonymous requests for a signed document URL are now covered by a direct authorization regression test, while the resource page presents the explicit sign-in message before initiating login.

## Download access policy and contribution navigation

On 2026-08-26, the authenticated Super Admin dashboard rendered the new **Global settings** control with an accessible `Require Login for Downloads` switch. Temporarily setting it to Off displayed `Guest downloads are now enabled.` An unauthenticated, CSRF-valid tRPC request for the existing approved AEIE Notes resource then returned a short-lived signed document URL; no storage credential or permanent object URL was exposed. The switch was immediately returned to On and showed `Login is now required for downloads.` The same anonymous request then received HTTP 403 with `Login is required to download this resource.` and no download URL.

The settled public homepage shows a prominent `Upload Notes` button in the desktop header, an equivalent link in the mobile drawer, and a footer link; each targets `/dashboard`. The public catalogue header also includes `Upload Notes`. The compact header avatar now opens a menu containing the authenticated account name and full Gmail address, plus `My Dashboard` and `Logout`; the dashboard action was exercised successfully. The full email is no longer displayed inline in the public header.

## Role-aware profile navigation and contribution route

On 2026-08-26, the authenticated Super Admin homepage menu was verified after the navigation update. The new animated, translucent glass-style account card showed the account identity, generic `Your Profile`, `My Uploads`, and `Logout` actions, plus `Admin Dashboard` only for the authenticated Super Admin session. The conditional menu implementation and regression coverage ensure regular student/contributor sessions receive only the generic actions and cannot receive the administrative menu entry.

The public header, mobile drawer, catalogue header, and footer `Upload Notes` links now target `/submit`. The authenticated `/submit` route was inspected live: it renders a focused `Contribution workspace` with the secure upload form, pending-review explanation, and no Super Admin management modules. Its sidebar contains only `Submit notes` and `Resource catalogue`, confirming that even a Super Admin using the contribution entry point is not redirected into administrative controls.

## Separate account destinations

On 2026-08-26, the authenticated `/profile` route was verified as a dedicated page rather than an anchor within the management dashboard. It displayed the account name, email, role/access, roll-number/sign-in details, privacy guidance, and live personal totals for uploads, bookmarks, downloads, and open reports. Its navigation contains user-focused Profile, My uploads, Submit notes, and catalogue entries, without the Super Admin management destination.

The authenticated `/my-uploads` route was then verified separately. It presents a dedicated personal submission-history page, queried through the current user’s protected upload scope, with an explicit resource count, a status-capable list, and a focused empty state when the account has no submissions. It contains no platform-wide review, settings, or approval controls.

The authenticated Super Admin `/dashboard` route was also verified as a distinct management workspace. Its navigation exposes the `Admin dashboard` destination only in this authorized session, and its content includes the global download setting, team and announcement management, pending-resource approvals, and published-resource removal—controls absent from the Profile and My Uploads views.

## Dashboard-to-catalogue navigation

On 2026-08-26, the authenticated Profile sidebar was verified to expose a prominent `Back to public hub` link plus a native `Resource catalogue` link. Selecting the catalogue left the protected dashboard frame and opened the standalone public route at `/resources?returnTo=%2Fprofile`. The catalogue header rendered `Back to workspace`, which targets the originating protected Profile page rather than the homepage.

The catalogue return breadcrumb was exercised successfully and returned directly to `/profile`. Browser history was then invoked from Profile and returned to `/resources?returnTo=%2Fprofile`, where the `Back to workspace` breadcrumb remained available. This confirms the protected-to-public transition is recorded as a normal route-history entry rather than replacing the workflow with the root homepage.

## Scoped branch catalogue and premium discovery cards

On 2026-08-26, the homepage was verified at desktop and mobile widths after the branch-discovery refinement. Each branch card now uses a subtle, readable field-specific technical texture inside a light glass surface—for example, code-grid motifs for CSE, circuit and instrumentation motifs for EE/ECE/AEIE, and a structural crosshatch for CE—while preserving strong text contrast and focused-view labels.

The homepage-scoped AEIE route (`/resources?branch=aeie&scope=branch`) was inspected live. The standard Branch dropdown was replaced by an `Active branch` panel showing a lock icon, the AEIE scope, and guidance to use `Clear filters`. The other filters remained functional. Selecting `Clear filters` returned the URL to `/resources` and restored the ordinary selectable Branch dropdown, confirming that branch restrictions are intentional and reversible.

## Photographic branch-card direction

On 2026-08-26, real Unsplash photographs were selected for the next branch-card treatment: a dark multi-monitor coding scene for CSE and IT, a hands-on electronics workbench with a multimeter and circuit board for EE/ECE/AEIE, and a modern-building image for Civil Engineering. The images will be resized for card delivery, lazy loaded, and placed under a strong dark gradient to preserve white text contrast.

The selected photography was reviewed for card use: CSE will use the multimonitor coding scene, IT will use a distinct laptop-code scene, EE/ECE/AEIE will use circuit-board, motherboard, and instrumentation imagery respectively, and CE will use the modern structural-building photo. All images provide an identifiable subject beneath the planned dark overlay.

The live homepage branch section was opened in an interactive browser viewport after the image update. All six optimized WebP photo URLs loaded when the cards entered view, and the dark gradient overlays kept white branch names, resource counts, and `Focused view` labels legible across the coding, electronics, instrumentation, and building photography.

## Premium public visual system

On 2026-08-26, the refreshed Homepage and Resource Catalogue were inspected at desktop and mobile widths. Public pages now use an off-white/slate surface, Inter typography, indigo/tech-blue controls, spacious section rhythm, and glass-styled navigation/filter surfaces. Resource cards and empty states use rounded translucent surfaces with soft diffused shadows; photographic branch cards retain high-contrast overlays. Mobile catalogue filters stack cleanly and remain legible, while the main public controls keep visible focus, hover, and active feedback with reduced-motion protection.

## Advanced public UX verification

On 2026-08-26, the live homepage displayed the new light/dark theme control with an accessible `Switch to dark mode` label. Activating it changed the label to `Switch to light mode`, confirming the persisted theme state updated in place. The shared footer rendered the branded platform summary, Explore links, Support links, and `Contact Admin` action without adding a separate data request.

The dark-theme AEIE scoped catalogue route was then checked live. It first displayed the new six-card shimmer skeleton grid while data loaded, then resolved to the empty-state view without layout shift. The breadcrumb settled as `Hub > Catalogue > AEIE > Year 3 > Semester 3`, and the dark glass filter surface, Active Branch panel, empty state, and shared footer remained readable.

## High-visibility visual override

On 2026-08-26, full-page desktop and mobile previews confirmed the revised visual system is visibly distinct: the catalogue now uses a slate-to-indigo gradient background, high-contrast indigo search/action controls, a large sticky glass header, white filter surfaces, and resource skeleton cards with clear elevation. The homepage preview showed the stronger indigo navigation, indigo primary buttons, clearly raised white resource card, high-contrast photo branch cards with rounded surfaces, and the same hierarchy at a 390px mobile width.

## Explicit stat and resource-card correction

On 2026-08-26, the development service was restarted after applying the requested markup-level utilities. The homepage now visibly renders the four live statistics as separate white rounded cards with borders, strong shadows, and vertical hover movement; at the 390px layout, they stack as individual cards instead of a flat shared strip. The approved resource card now uses the explicit white `rounded-xl`, `p-5`, shadow, border, and hover-lift treatment. Full-page desktop and mobile screenshots confirm the page-level slate/indigo gradient remains visible around these surfaces.
