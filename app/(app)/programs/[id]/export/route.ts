import { getPrograms } from "@/lib/givebutter";
import { TIME_ZONE } from "@/lib/week";

const SIGNED_UP = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function formatSignedUp(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? value : SIGNED_UP.format(date).replace(",", "");
}

// Spreadsheet apps run cells that start with these as formulas.
function cell(value: string) {
  const isPhone = /^\+[\d\s().-]+$/.test(value);
  const safe = !isPhone && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getPrograms();
  const program =
    result.status === "connected" ? result.programs.find((item) => String(item.id) === id) : undefined;

  if (!program) {
    return new Response("Program not found", { status: 404 });
  }

  const byClub = program.groups.length > 1;
  const rows = [
    [
      "Student",
      "Age",
      "Grown-up",
      "Email",
      "Phone",
      "Ticket",
      "Signed up (Central)",
      "Notes from form",
      "Checked in",
      // Last, so the other columns keep their places for any sheet built on them.
      ...(byClub ? ["Club"] : []),
    ],
    ...program.groups.flatMap((group) =>
      group.signups.map((signup) => [
        signup.student,
        signup.age,
        signup.adult,
        signup.email,
        signup.phone,
        signup.ticket,
        formatSignedUp(signup.signedUpAt),
        signup.notes,
        signup.checkedIn ? "Yes" : "No",
        ...(byClub ? [group.name ?? ""] : []),
      ]),
    ),
  ];
  const filename = `${program.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase()}-roster.csv`;

  // The leading BOM makes Excel read accented names as UTF-8.
  return new Response(`\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
