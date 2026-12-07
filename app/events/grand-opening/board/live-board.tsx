"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

import type {
  DonationStats,
  GrandOpeningBoardStats,
  GuestStats,
  SourceResult,
} from "@/lib/grand-opening-board";
import { cn } from "@/lib/utils";

const POLL_MS = 15_000;
const TIME_ZONE = "America/Chicago";

const DEMO: GrandOpeningBoardStats = {
  guests: { status: "ok", checkedIn: 137 },
  donations: { status: "ok", totalCents: 482_500, count: 23 },
  updatedAt: "",
};

// What the board shows per source: the latest good numbers (kept across a
// failed poll, flagged stale) or why there are none.
type Shown<T> =
  | { kind: "value"; value: T; stale: boolean }
  | { kind: "unconfigured" }
  | { kind: "error" };

function merge<T>(prev: Shown<T> | undefined, next: SourceResult<T>): Shown<T> {
  if (next.status === "ok") return { kind: "value", value: next, stale: false };
  if (next.status === "error" && prev?.kind === "value") return { ...prev, stale: true };
  return { kind: next.status };
}

type Board = {
  guests: Shown<GuestStats>;
  donations: Shown<DonationStats>;
  updatedAt: string;
  reachable: boolean;
};

function toBoard(prev: Board | null, stats: GrandOpeningBoardStats): Board {
  return {
    guests: merge(prev?.guests, stats.guests),
    donations: merge(prev?.donations, stats.donations),
    updatedAt: stats.updatedAt,
    reachable: stats.guests.status !== "error" && stats.donations.status !== "error",
  };
}

const usdWhole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const usdCents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => (cents % 100 === 0 ? usdWhole : usdCents).format(cents / 100);
const count = (v: number) => v.toLocaleString("en-US");
const time = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});

type Props = { initial: GrandOpeningBoardStats | null; demo: boolean };

export function LiveBoard({ initial, demo }: Props) {
  const [live, setLive] = useState<Board | null>(() => (initial ? toBoard(null, initial) : null));
  const [offline, setOffline] = useState(false);
  const board = demo ? toBoard(null, DEMO) : live;

  useEffect(() => {
    if (demo) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function poll() {
      try {
        const res = await fetch("/api/grand-opening/board", { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as GrandOpeningBoardStats;
        if (cancelled) return;
        setLive((prev) => toBoard(prev, data));
        setOffline(false);
      } catch {
        if (!cancelled) setOffline(true);
      }
      // Schedule the next poll only after this one settles, so polls never overlap.
      if (!cancelled) timer = setTimeout(poll, POLL_MS);
    }

    // The server rendered the first numbers, so wait one interval before polling.
    timer = setTimeout(poll, POLL_MS);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [demo]);

  const status = demo ? "demo" : offline || (board && !board.reachable) ? "offline" : "live";
  const guests = board?.guests;
  const donations = board?.donations;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
            Grand Opening · Saturday, August 22
          </p>
          <h1 className="mt-2 text-3xl font-semibold uppercase tracking-widest sm:text-4xl">Live board</h1>
        </div>
        <span
          className={cn(
            "border px-3 py-1.5 font-mono text-xs uppercase tracking-widest",
            status === "live" && "border-chart-4 text-chart-4",
            status === "offline" && "border-destructive text-destructive",
            status === "demo" && "border-border text-muted-foreground",
          )}
        >
          {status}
        </span>
      </div>

      <section className="grid gap-6 md:grid-cols-2" aria-live="polite">
        <Tile
          label="Guests checked in"
          value={guests?.kind === "value" ? count(guests.value.checkedIn) : "—"}
          accent="text-chart-1"
          note={
            guests?.kind === "value"
              ? guests.stale
                ? "Last good count · counter unreachable, retrying"
                : "Counted at the door tonight"
              : guests?.kind === "error"
                ? "Door counter isn't answering · retrying"
                : "Door counter not connected yet"
          }
        />
        <Tile
          label="Donations raised"
          value={donations?.kind === "value" ? money(donations.value.totalCents) : "—"}
          accent="text-chart-2"
          note={
            donations?.kind === "value"
              ? `${count(donations.value.count)} ${donations.value.count === 1 ? "gift" : "gifts"} so far${
                  donations.stale ? " · last good total, Stripe unreachable" : ""
                }`
              : donations?.kind === "error"
                ? "Stripe isn't answering · retrying"
                : "Connect Stripe to total gifts"
          }
        />
      </section>

      <section className="mx-auto flex w-fit flex-col items-center border border-border border-t-2 border-t-foreground bg-card px-10 pt-7 pb-5 text-center">
        <Image
          src="/grand-opening-donate-qr.png"
          alt="QR code: scan to donate to Austin STEM Center"
          width={184}
          height={221}
          priority
        />
        <h2 className="mt-4 text-sm font-semibold uppercase tracking-widest">Scan to donate</h2>
      </section>

      <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
        {demo
          ? "Demo numbers · nothing is connected"
          : board
            ? `Updated ${time.format(new Date(board.updatedAt))} · refreshes every ${POLL_MS / 1000}s${
                offline ? " · can't reach the admin app, retrying" : ""
              }`
            : offline
              ? "Can't reach the admin app · retrying"
              : "Loading…"}
      </p>
    </>
  );
}

function Tile({
  label,
  value,
  note,
  accent,
}: {
  label: string;
  value: string;
  note: string;
  accent: string;
}) {
  return (
    <article className="border border-border border-t-2 border-t-foreground bg-card px-6 py-7 text-card-foreground sm:px-8">
      <h2 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">{label}</h2>
      <p
        className={cn(
          "mt-3 text-[clamp(56px,9vw,128px)] leading-none font-semibold tabular-nums tracking-tight",
          accent,
        )}
      >
        {value}
      </p>
      <p className="mt-4 text-lg text-muted-foreground">{note}</p>
    </article>
  );
}
