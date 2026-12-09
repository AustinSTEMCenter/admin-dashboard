import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const ACTION_CLASS =
  "inline-flex min-h-9 items-center gap-1.5 border border-foreground/40 px-3 text-xs font-semibold uppercase tracking-widest whitespace-nowrap transition-colors hover:bg-foreground hover:text-background";

export function PageHeading({ title, detail }: { title: string; detail?: string }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold sm:text-[28px]">{title}</h1>
      {detail ? <p className="mt-1 text-sm text-muted-foreground">{detail}</p> : null}
    </div>
  );
}

/** A dashboard card with an optional action link in its header. */
export function Section({
  title,
  detail,
  action,
  children,
}: {
  title: string;
  detail?: string;
  action?: { href: string; label: string };
  children: React.ReactNode;
}) {
  const external = action?.href.startsWith("http");

  return (
    <section className="min-w-0 border border-border border-t-2 border-t-foreground bg-card p-5 text-card-foreground sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-widest">{title}</h2>
          {detail ? <p className="mt-1 text-xs text-muted-foreground">{detail}</p> : null}
        </div>
        {action && external ? (
          <a href={action.href} target="_blank" rel="noreferrer" className={ACTION_CLASS}>
            {action.label}
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
        ) : action ? (
          <Link href={action.href} className={ACTION_CLASS}>
            {action.label}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  message,
  children,
}: {
  icon?: LucideIcon;
  title: string;
  message: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mt-5 flex min-h-48 flex-col items-center justify-center border border-dashed border-border px-6 py-8 text-center">
      {Icon ? <Icon className="size-5 text-muted-foreground" aria-hidden="true" /> : null}
      <p className={cn("text-sm font-medium", Icon && "mt-3")}>{title}</p>
      <p className="mt-1 max-w-lg text-sm text-muted-foreground">{message}</p>
      {children}
    </div>
  );
}
