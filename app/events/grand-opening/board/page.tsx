import type { Metadata } from "next";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { ArrowLeft } from "lucide-react";

import { getGrandOpeningBoardStats } from "@/lib/grand-opening-board";

import { LiveBoard } from "./live-board";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Grand Opening Live Board · ASC Admin Portal",
};

export default async function GrandOpeningBoardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // proxy.ts already requires sign-in; checked again here because this page
  // server-renders the live Stripe total.
  await auth.protect();

  // ?demo shows sample numbers without touching Redis or Stripe.
  const demo = (await searchParams).demo !== undefined;
  const initial = demo ? null : await getGrandOpeningBoardStats();

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-8">
        <header className="flex flex-col gap-4 border-b border-border pb-6">
          <div className="flex items-center justify-between gap-4 border-t-2 border-foreground pt-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
            <span>Austin STEM Center · Event Operations</span>
            <span className="text-right">Grand Opening</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <Link
              href="/events/grand-opening"
              className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Grand Opening dashboard
            </Link>
            <UserButton />
          </div>
        </header>

        <LiveBoard initial={initial} demo={demo} />
      </main>
    </div>
  );
}
