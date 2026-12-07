import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { getGrandOpeningBoardStats } from "@/lib/grand-opening-board";

export const dynamic = "force-dynamic";

export async function GET() {
  // proxy.ts already requires sign-in for /api/*; this keeps the route closed
  // even if the matcher changes.
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const stats = await getGrandOpeningBoardStats();
  return NextResponse.json(stats, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
