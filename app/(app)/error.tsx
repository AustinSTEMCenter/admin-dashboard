"use client";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center border border-dashed border-border px-6 py-8 text-center">
      <p className="text-sm font-medium">Something went wrong loading this page</p>
      <p className="mt-1 max-w-lg text-sm text-muted-foreground">
        Try again. If it keeps happening, let Joseph know.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 min-h-11 bg-primary px-4 text-xs font-semibold uppercase tracking-widest text-primary-foreground transition-opacity hover:opacity-90"
      >
        Try again
      </button>
    </div>
  );
}
