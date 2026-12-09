# ASC Admin Dashboard

An internal Austin STEM Center dashboard that brings together program signups from Givebutter and, for team members who opt in, their Google Calendar and recent Google Drive files.

This project is currently in a small internal pilot. It is intended for a few ASC staff members to test on a Vercel deployment before the product and integrations are finalized.

## Current pilot scope

- Google-only sign-in through Clerk, which shares only the user's name and email
- Opt-in: this week's events from the user's primary Google Calendar
- Opt-in: the eight most recently modified files visible to the user in Google Drive (names and dates only)
- Program signups from Givebutter: seats filled per program, rosters, and CSV export
- Responsive desktop and mobile layouts

Google and Givebutter data is read-only: the dashboard does not edit Calendar events, modify Drive files, or change anything in Givebutter. It stores no data of its own.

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

Create `.env.local` with the Clerk keys and, for program signups, the Givebutter key:

```bash
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
GIVEBUTTER_API_KEY=...
```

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
7. Set the scopes on Clerk's Google connection to the sign-in basics only:

   ```text
   openid
   email
   profile
   ```

8. On the Google OAuth consent screen, list those three plus the two optional scopes:

   ```text
   https://www.googleapis.com/auth/calendar.readonly
   https://www.googleapis.com/auth/drive.metadata.readonly
   ```

Sign-in must never ask for more than name and email. Everything listed on Clerk's Google connection is requested from every user at sign-in, so do not add the Calendar or Drive scopes there.

Calendar and Drive are opt-in and independent. Each has its own Connect button on the dashboard, which requests only that scope (`lib/google-scopes.ts`, `components/connect-google-button.tsx`). The Drive scope covers file names and dates; the dashboard cannot read or download file contents.

Users who signed in before this change may still have a broader grant on file. They can remove it at [myaccount.google.com/permissions](https://myaccount.google.com/permissions) and sign in again.

### Archived: task board

An in-house task board built on Convex was removed before launch. The code is preserved on the `archive/task-board` branch.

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
6. For program signups, add `GIVEBUTTER_API_KEY` to the Vercel project. Without it the Programs page shows "Givebutter isn't connected yet".

Clerk development keys are acceptable for a brief, low-traffic preview, subject to Clerk's development-instance limits. Use a Clerk production instance and production keys before treating the dashboard as a permanent internal service.

## Assistant pilot checklist

Ask the first tester to check the following:

- Sign in using an ASC Google Workspace account.
- Confirm that a non-ASC account cannot gain access.
- Confirm that `/dashboard` loads after sign-in.
- Confirm that Google's sign-in screen asks only for name, email and profile picture, with no Calendar or Drive permission.
- Confirm that the dashboard loads with Calendar and Drive both shown as not connected.
- Click Connect Google Calendar, approve, and confirm that this week's events appear and open in Google Calendar.
- Confirm that Drive is still not connected, then connect it and confirm that recent files appear and Calendar still works.
- Sign out and back in, and confirm that Calendar and Drive are still connected.
- Check the dashboard on both a phone and a desktop browser.
- Sign out and confirm that `/dashboard` and `/programs` are no longer accessible.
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

- Replace Clerk development credentials with production credentials.
- Add automated coverage for authentication, integration error states, and core dashboard rendering.
- Finalize which shared calendars and Drive folders the team should see.
