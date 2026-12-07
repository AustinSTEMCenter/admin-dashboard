import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const ACTION_CLASS =
  "inline-flex min-h-9 items-center gap-1.5 border border-foreground/40 px-3 text-xs font-semibold uppercase tracking-widest whitespace-nowrap transition-colors hover:bg-foreground hover:text-background";

export function PageHeading({ title, detail }: { title: string; detail: string }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold sm:text-[28px]">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
    </div>
  );
}

/** A numbered dashboard card with an optional action link in its header. */
export function Section({
  index,
  title,
  detail,
  action,
  children,
}: {
  index?: string;
  title: string;
  detail: string;
  action?: { href: string; label: string };
  children: React.ReactNode;
}) {
  const external = action?.href.startsWith("http");

  return (
    <section className="min-w-0 border border-border border-t-2 border-t-foreground bg-card p-5 text-card-foreground sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-baseline gap-2 text-sm font-semibold uppercase tracking-widest">
            {index ? (
              <span className="font-mono text-chart-2" aria-hidden="true">
                {index}
              </span>
            ) : null}
            {title}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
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

/** One cell of a stat strip; the whole cell is a link. */
export function Stat({
  label,
  value,
  note,
  href,
  alert = false,
}: {
  label: string;
  value: string;
  note: string;
  href: string;
  alert?: boolean;
}) {
  const className = "relative block bg-card px-5 py-4 transition-colors hover:bg-secondary";
  const content = (
    <>
      <span className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <span className={cn("block text-3xl font-semibold leading-tight", alert && "text-destructive")}>
        {value}
      </span>
      <span className="line-clamp-2 text-[13px] text-muted-foreground">{note}</span>
    </>
  );

  return href.startsWith("http") ? (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {content}
      <ArrowUpRight className="absolute right-3 top-3 size-3.5 text-muted-foreground" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  ) : (
    <Link href={href} className={className}>
      {content}
    </Link>
  );
}
