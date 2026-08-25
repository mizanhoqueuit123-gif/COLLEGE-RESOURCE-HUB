# UIT Resource Hub

UIT Resource Hub is a mobile-first academic resource platform for **University Institute of Technology, The University of Burdwan**. Its public interface is backed by a Supabase PostgreSQL database; approved resources are discoverable by academic taxonomy, while student and administrative capabilities remain protected behind authenticated server procedures.

## Architecture

| Area | Implementation |
|---|---|
| Public application | React, TypeScript, Tailwind CSS, shadcn/ui, Lucide Icons, Wouter, and tRPC React Query |
| Server | Express and tRPC procedures with server-side validation |
| Database | PostgreSQL on Supabase, with Drizzle schema and migrations |
| Authentication | Secure platform OAuth session flow; user records are synchronized to the project database |
| Roles | `student`, `moderator`, and `super_admin` institution roles, plus application-level `user` and `admin` roles |
| File storage | Private Supabase Storage bucket with server-only service-role access and short-lived signed download URLs |
| Tests | Vitest coverage for OAuth logout, super-admin bootstrap behavior, Supabase connectivity/schema, and upload validation |

> **Authentication design:** This project uses the managed OAuth session system included in the application template. It intentionally does not add a second, separate password database. The `SUPER_ADMIN_EMAIL` environment value promotes the authenticated matching account to `super_admin` during normal user synchronization.

## Required environment variables

All values must be configured as secure project secrets; they must never be committed in a `.env` file or source repository.

| Variable | Purpose |
|---|---|
| `SUPABASE_DB_URL` | Supabase **Session Pooler** PostgreSQL URI for Drizzle migrations and server-side SQL. It must begin with `postgresql://` and use SSL. |
| `SUPABASE_URL` | Supabase project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only service-role key for private document storage. Never expose this value to client code. |
| `SUPABASE_STORAGE_BUCKET` | Optional private bucket name. Defaults to `uit-resources`. |
| `SUPER_ADMIN_EMAIL` | Email address that is promoted to `super_admin` after secure authentication. |

## Local, Replit, and managed development

Install dependencies, configure the secret values above in the environment, then use the following commands.

```bash
pnpm install
pnpm db:push
pnpm seed:academic
pnpm dev
```

For a Replit-based workspace, place the same commands in the run configuration, configure the four required Supabase/server secrets in Replit Secrets, and keep the process command as `pnpm dev`. The development server chooses its runtime port from `PORT`; do not hard-code a port.

## Database lifecycle

The canonical PostgreSQL schema is located at `drizzle/schema.ts`. The migration configuration targets Supabase and emits SQL to `drizzle/supabase/`.

```bash
# Generate and apply schema changes
pnpm db:push

# Seed only safe academic taxonomy and editable footer settings
pnpm seed:academic

# Verify the Supabase schema, connection, storage client, and application query layer
pnpm vitest run server/supabase-connection.test.ts
```

The seed command only creates a baseline academic taxonomy: UIT branch names, study years, semesters, resource types, permissions, and an editable disclaimer. It **does not** create resource documents, engagement events, reviews, ratings, testimonials, announcements, or user-generated activity.

If the platform OAuth portal is unavailable during first-run setup, run `pnpm bootstrap:local-admin` once. It prints a one-time local administrator credential pair; store it in a password manager, then sign in through the protected dashboard’s **Use local administrator fallback** form. The password is stored only as a salted scrypt hash.

## Document-security policy

Resource submissions are validated before storage. The server accepts PDF, OpenXML document/presentation/spreadsheet formats, ZIP archives, and text files up to **25 MB**. File names are normalized, byte length is checked against declared size, storage is private by default, and download access is issued only as a short-lived server-side signed URL after authorization and activity recording.

Approved public resources may appear in discovery pages only after a moderator or super-admin reviews them. Pending, rejected, archived, private, and restricted documents are excluded from public queries and public search paths.

## Quality checks

```bash
pnpm test
pnpm check
pnpm build
```

Before a production release, ensure the full test suite and TypeScript check pass, verify public pages using an unauthenticated browser session, verify dashboard access with each applicable role, and review the generated migration before applying it to any populated environment.
