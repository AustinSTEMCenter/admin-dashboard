"use client";

import { useEffect } from "react";
import { useAuth } from "@clerk/nextjs";
import { ConvexReactClient, useConvexAuth, useMutation, useQuery } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";

import { api } from "@/convex/_generated/api";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;

/** Creates or refreshes the signed-in person's task-board profile, once per page load. */
function EnsureProfile() {
  const { isAuthenticated } = useConvexAuth();
  const allowed = useQuery(api.users.canUseTasks, isAuthenticated ? {} : "skip");
  const ensure = useMutation(api.users.ensure);

  useEffect(() => {
    if (allowed) {
      ensure().catch((error: unknown) => console.error("Could not set up the task board profile", error));
    }
  }, [allowed, ensure]);

  return null;
}

/** Without a Convex URL the app still renders; task components show a "not set up" state. */
export function ConvexClientProvider({ children }: { children: React.ReactNode }) {
  if (!convex) {
    return children;
  }

  return (
    <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
      <EnsureProfile />
      {children}
    </ConvexProviderWithClerk>
  );
}
