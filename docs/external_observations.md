# External Observation Record

## GitHub repository

The user-supplied public repository at <https://github.com/mizanhoqueuit123-gif/COLLEGE-RESOURCE-HUB> was inspected on 2026-08-24. GitHub reported that it is empty and has no default branch, so no reusable source files or Supabase configuration could be imported from it.

## Public preview

The UIT Resource Hub public preview at `https://3000-ir0xk0fvwaelek6mily60-6f769025.us3.manus.computer/` was observed after the public UI build. The visual shell, navigation, hero, zero-resource states, disclaimer, and footer render correctly. The database-derived home statistics and taxonomy cards remained in loading placeholders after waiting, while the resource-catalogue request completed successfully; this requires investigation before delivery.

## Public-home endpoint diagnostic

On 2026-08-24, a direct browser request to the no-input `public.home` tRPC endpoint did not return within 30 seconds. This confirms the loading state is caused by a stalled server-side home-data procedure rather than only a client rendering issue.

## Protected dashboard

The `/dashboard` route was observed in an unauthenticated browser session. After its initial loading state, it correctly redirected to the platform sign-in page rather than exposing student or management information. This is the expected secure behavior for a protected route.

## Public catalogue regression check

After adding live taxonomy filters, the `/resources` route initially remained in its loading state. The academic-taxonomy read was then serialized and the server restarted. A subsequent browser verification confirmed that the branch, study-year, and document-type controls populated from Supabase and that the selected approved-resource query completed with the correct zero-resource state.
