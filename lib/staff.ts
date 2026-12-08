import { currentUser } from "@clerk/nextjs/server";

const STAFF_DOMAIN = "@austinstemcenter.org";

/** True when the signed-in person has a verified ASC email. Clerk dedupes the lookup per request. */
export async function isStaff() {
  const user = await currentUser();

  return Boolean(
    user?.emailAddresses.some(
      (address) =>
        address.verification?.status === "verified" &&
        address.emailAddress.toLowerCase().endsWith(STAFF_DOMAIN),
    ),
  );
}
