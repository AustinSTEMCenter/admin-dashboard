import Image from "next/image";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";

import { AppNav } from "@/components/app-nav";
import { ConvexClientProvider } from "@/components/convex-provider";
import { GOOGLE_WORKSPACE_OAUTH_SCOPES } from "@/lib/google-workspace";
import { isStaff } from "@/lib/staff";
import { getWeekDays } from "@/lib/week";

// The header shows the current week, so it can't be prerendered.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const week = getWeekDays();
  const staff = await isStaff();

  return (
    <div className="min-h-screen px-4 pt-6 pb-24 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <header className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4 border-t-2 border-foreground pt-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
            {/* The logo already names the org on phones, so the strip shows just the week there. */}
            <span className="hidden sm:inline">Austin STEM Center · Internal Operations</span>
            <span className="sm:text-right">
              WK {week[0].key} → {week[6].key}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 border-b border-border">
            <div className="flex items-center gap-6">
              <Link href="/dashboard" className="py-2">
                <Image
                  src="/asc-logo-horizontal.png"
                  alt="Austin STEM Center admin"
                  width={1600}
                  height={467}
                  priority
                  className="h-9 w-auto sm:h-10"
                />
              </Link>
              <AppNav variant="header" />
            </div>
            <UserButton
              userProfileProps={{
                additionalOAuthScopes: { google: GOOGLE_WORKSPACE_OAUTH_SCOPES },
              }}
            />
          </div>
        </header>
        <main className="flex flex-col gap-6">
          {staff ? (
            <ConvexClientProvider>{children}</ConvexClientProvider>
          ) : (
            <div className="flex min-h-48 flex-col items-center justify-center border border-dashed border-border px-6 py-8 text-center">
              <p className="text-sm font-medium">This account doesn&apos;t have access</p>
              <p className="mt-1 max-w-lg text-sm text-muted-foreground">
                This dashboard is for ASC staff. Sign out, then sign back in with your austinstemcenter.org Google account.
              </p>
            </div>
          )}
        </main>
      </div>
      <AppNav variant="bottom" />
    </div>
  );
}
