"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const SECTIONS = [
  { href: "/dashboard", label: "Home" },
  { href: "/tasks", label: "Tasks" },
  { href: "/programs", label: "Programs" },
];

/** Section links: a tab row in the header, or a fixed bar along the bottom on phones. */
export function AppNav({ variant }: { variant: "header" | "bottom" }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Sections"
      className={cn(
        variant === "header"
          ? "hidden sm:flex"
          : "fixed inset-x-0 bottom-0 z-10 flex border-t-2 border-foreground bg-card pb-[env(safe-area-inset-bottom)] sm:hidden",
      )}
    >
      {SECTIONS.map((section) => {
        const active = pathname === section.href || pathname.startsWith(`${section.href}/`);

        return (
          <Link
            key={section.href}
            href={section.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center justify-center text-xs font-semibold uppercase tracking-widest transition-colors",
              variant === "header" ? "min-h-11 px-4" : "min-h-14 flex-1",
              active ? "bg-foreground text-background" : "hover:bg-secondary",
            )}
          >
            {section.label}
          </Link>
        );
      })}
    </nav>
  );
}
