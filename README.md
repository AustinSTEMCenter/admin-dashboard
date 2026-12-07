# ASC Admin Dashboard

An internal Austin STEM Center dashboard that brings together a team member's Google Calendar and recent Google Drive files, the team's task board, and program signups from Givebutter.

This project is currently in a small internal pilot. It is intended for a few ASC staff members to test on a Vercel deployment before the product and integrations are finalized.

## Current pilot scope

- Google-only sign-in through Clerk
- This week's events from the signed-in user's primary Google Calendar
- The eight most recently modified files visible to the user in Google Drive
- A shared team task board (Convex): four fixed statuses, areas, assignees, due dates, checklists, and comments
- Program signups from Givebutter: seats filled per program, rosters, and CSV export
- Responsive desktop and mobile layouts

Google and Givebutter data is read-only: the dashboard does not edit Calendar events, modify Drive files, or change anything in Givebutter. The task board is the only part that stores data.

## Local development

Requirements:

- Node.js 20 or newer
- pnpm 11
- A Clerk application with Google enabled

Install dependencies and start the app:

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3001](http://localhost:3001).

Create `.env.local` with the Clerk keys:

```bash
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
```

## Task board (Convex)

The task board stores its data in a Convex project. Without `NEXT_PUBLIC_CONVEX_URL` the Tasks page shows a "not set up" state.

1. Run `pnpm dlx convex dev` and pick the project. It writes `CONVEX_DEPLOYMENT` and `NEXT_PUBLIC_CONVEX_URL` to `.env.local`, pushes the functions in `convex/`, and keeps them in sync while it runs.
2. In the Clerk dashboard, create a JWT template named `convex` with the claims `aud: "convex"`, `email`, `email_verified`, `name`, and `picture` (the development instance already has one). The board refuses tokens without an email.
3. In the Convex dashboard, set the deployment's `CLERK_JWT_ISSUER_DOMAIN` environment variable to Clerk's Frontend API URL.

The task board is limited to the verified emails listed in `TASK_TEAM` in `convex/constants.ts`; edit that list to add or remove someone. The dashboard pages themselves require a verified `@austinstemcenter.org` account or an email on that list.

## Program signups (Givebutter)

Set `GIVEBUTTER_API_KEY` to a key created by a Givebutter admin. Each active event campaign is treated as a program; its tickets are the signups and each ticket type's quantity is its capacity. Data is fetched on the server and refreshed every five minutes.

## Google and Clerk setup

Google sign-in and Google Workspace access are managed through Clerk. The application does not use a separate `NEXT_PUBLIC_GOOGLE_CLIENT_ID` variable.

1. In Google Cloud Console, create or select the ASC Google Cloud project.
2. Enable the Google Calendar API and Google Drive API.
3. Configure the OAuth consent screen as **Internal** so only ASC Google Workspace accounts can authorize the app.
4. Create a Web application OAuth client.
5. In Clerk, add a Google social connection, enable sign-up and sign-in, turn on **Use custom credentials**, and copy Clerk's authorized redirect URI.
6. Add that exact Clerk redirect URI to the Google OAuth client, then enter the Google client ID and secret in Clerk.
7. Configure the following scopes in both Clerk's Google connection and the Google OAuth consent screen:

   ```text
   openid
   email
   profile
   https://www.googleapis.com/auth/calendar.readonly
   https://www.googleapis.com/auth/drive.metadata.readonly
   ```

The scopes above match the current pilot implementation. The dashboard only displays Calendar events and Drive metadata; it does not read or download Drive file contents.

After changing Google scopes, existing users must open `/account` and reconnect Google so their access token includes the updated permissions.

### Archived: Grand Opening event tools

The Grand Opening guest dashboard, door check-in counter, and live board were removed after the event. The code is preserved on the `archive/grand-opening` branch and the `grand-opening-2026` tag.

## Deploying the pilot to Vercel

1. Import this repository into Vercel.
2. Add these required environment variables to the Vercel project:

   ```text
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
   CLERK_SECRET_KEY
   ```

3. Deploy the project.
4. Add the Vercel deployment URL as an allowed origin in Google Cloud and an allowed URL in Clerk, following the redirect URL shown by Clerk.
5. Confirm that the Google OAuth consent screen remains restricted to the ASC Workspace domain.
6. For the task board, create a production Convex deployment (`pnpm dlx convex deploy`), set its `CLERK_JWT_ISSUER_DOMAIN`, and add `NEXT_PUBLIC_CONVEX_URL` to the Vercel project. Without it the Tasks page shows "The task board isn't set up yet".
7. For program signups, add `GIVEBUTTER_API_KEY` to the Vercel project. Without it the Programs page shows "Givebutter isn't connected yet".

Changing `TASK_TEAM` needs both a Convex deploy (board access) and a Vercel deploy (dashboard access).

Clerk development keys are acceptable for a brief, low-traffic preview, subject to Clerk's development-instance limits. Use a Clerk production instance and production keys before treating the dashboard as a permanent internal service.

## Assistant pilot checklist

Ask the first tester to check the following:

- Sign in using an ASC Google Workspace account.
- Confirm that a non-ASC account cannot gain access.
- Confirm that `/dashboard` loads after sign-in.
- Confirm that this week's Calendar events appear and open in Google Calendar.
- Confirm that recent Drive files appear and open in Google Drive.
- If prompted to reconnect Google, use `/account`, reconnect, and reload the dashboard.
- Check the dashboard on both a phone and a desktop browser.
- Sign out and confirm that `/dashboard`, `/tasks`, and `/programs` are no longer accessible.
- Record any permission errors, blank states, incorrect data, layout problems, or confusing instructions.

## Validation

Before deploying a new pilot build, run:

```bash
pnpm lint
pnpm exec tsc --noEmit --incremental false
pnpm build
```

There is not yet an automated test suite. Authentication and third-party integrations should be manually smoke-tested on the deployed Vercel URL.

## Known pre-production follow-ups

- Narrow Google OAuth scopes to the final least-privilege set and keep the code, Clerk, and Google Cloud configuration synchronized.
- Replace Clerk development credentials with production credentials.
- Add automated coverage for authentication, integration error states, and core dashboard rendering.
- Finalize which shared calendars and Drive folders the team should see.
