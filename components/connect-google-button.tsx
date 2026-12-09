"use client";

import { useState } from "react";
import { useUser } from "@clerk/nextjs";

import { GOOGLE_SCOPES, type GoogleService } from "@/lib/google-scopes";

/** Sends the user to Google to grant one optional, read-only permission. */
export function ConnectGoogleButton({ service, label }: { service: GoogleService; label: string }) {
  const { user } = useUser();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connect = async () => {
    const account = user?.externalAccounts.find((external) => external.provider === "google");

    if (!account) {
      return;
    }

    setError(null);
    setPending(true);

    try {
      // Ask again for optional scopes that were already granted, so connecting
      // one service does not drop the other.
      const granted = account.approvedScopes.split(" ");
      const additionalScopes = Object.values(GOOGLE_SCOPES).filter(
        (scope) => scope === GOOGLE_SCOPES[service] || granted.includes(scope),
      );
      const result = await account.reauthorize({
        additionalScopes,
        redirectUrl: window.location.href,
      });
      const url = result.verification?.externalVerificationRedirectURL;

      if (!url) {
        throw new Error("Clerk did not return a Google authorization URL");
      }

      window.location.assign(url.href);
    } catch (connectError) {
      console.error("Failed to start the Google connection", connectError);
      setPending(false);
      setError("Could not start the Google connection. Please try again.");
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={connect}
        disabled={!user || pending}
        className="mt-4 bg-primary px-4 py-2 text-xs font-semibold uppercase tracking-widest text-primary-foreground transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-50"
      >
        {pending ? "Redirecting to Google…" : label}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </>
  );
}
