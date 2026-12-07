import { currentUser } from "@clerk/nextjs/server";

import { isOnTaskTeam } from "@/convex/constants";

const STAFF_DOMAIN = "@austinstemcenter.org";

/** True when the signed-in person has a verified ASC email or is on the task team. Clerk dedupes the lookup per request. */
export async function isStaff() {
  const user = await currentUser();

  return Boolean(
    user?.emailAddresses.some(
      (address) =>
        address.verification?.status === "verified" &&
        (address.emailAddress.toLowerCase().endsWith(STAFF_DOMAIN) || isOnTaskTeam(address.emailAddress)),
    ),
  );
}
