import { isStaff } from "@/lib/staff";

const API_URL = "https://api.givebutter.com/v1";
const REVALIDATE_SECONDS = 300;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

type Page<T> = { data: T[]; meta?: { last_page?: number } };

type ApiCampaign = {
  id: number;
  type: string;
  title: string;
  status: string;
  url: string;
  event: { start_at: string | null; end_at: string | null } | null;
};

type ApiTicketType = { id: number; name: string; price: string | number; total_quantity: number | null; active: boolean };

type ApiCustomField = { title: string; value: string | null };

type ApiTicket = {
  id: string;
  transaction_id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  title: string;
  created_at: string;
  checked_in_at: string | null;
  custom_fields: ApiCustomField[] | null;
};

type ApiTransaction = {
  id: string;
  campaign_id: number | null;
  transactions: Array<{ refunded: boolean }> | null;
};

export type Signup = {
  id: string;
  student: string;
  age: string;
  adult: string;
  email: string;
  phone: string;
  ticket: string;
  /** The ticket name without its club and program, e.g. "5 Sessions". */
  option: string;
  signedUpAt: string;
  notes: string;
  checkedIn: boolean;
};

export type TicketType = {
  id: number;
  name: string;
  option: string;
  price: number;
  capacity: number | null;
  sold: number;
};

/** One club's tickets and roster. `name` is null when a program isn't split into clubs. */
export type ProgramGroup = { name: string | null; ticketTypes: TicketType[]; signups: Signup[] };

export type Program = {
  id: number;
  title: string;
  url: string;
  startAt: string | null;
  endAt: string | null;
  isPast: boolean;
  ticketTypes: TicketType[];
  capacity: number | null;
  sold: number;
  newThisWeek: number;
  signups: Signup[];
  groups: ProgramGroup[];
};

export type ProgramsResult =
  | { status: "connected"; programs: Program[] }
  | { status: "not_configured" }
  | { status: "unavailable" };

class GivebutterError extends Error {}

async function getPage<T>(path: string, apiKey: string): Promise<Page<T>> {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
    next: { revalidate: REVALIDATE_SECONDS },
  });

  if (!response.ok) {
    throw new GivebutterError(`Givebutter responded ${response.status} for ${path}`);
  }

  return (await response.json()) as Page<T>;
}

async function getAll<T>(path: string, apiKey: string) {
  const separator = path.includes("?") ? "&" : "?";
  const first = await getPage<T>(`${path}${separator}per_page=100`, apiKey);
  const lastPage = first.meta?.last_page ?? 1;
  const rest = await Promise.all(
    Array.from({ length: lastPage - 1 }, (_, index) =>
      getPage<T>(`${path}${separator}per_page=100&page=${index + 2}`, apiKey),
    ),
  );

  return [first, ...rest].flatMap((page) => page.data);
}

/** Event times come back as "YYYY-MM-DD HH:MM:SS" in UTC. */
function toIso(value: string | null) {
  if (!value) {
    return null;
  }

  return value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
}

/**
 * Club tickets are named "Club: Program - Option", e.g.
 * "Homeschool Club: Spark & Motion - 5 Sessions" → club "Homeschool Club", option "5 Sessions".
 * Any other name has no club and is shown whole.
 */
function parseTicketName(name: string) {
  const match = /^([^:]+): .+? - (.+)$/.exec(name);

  return match ? { club: match[1].trim(), option: match[2].trim() } : { club: null, option: name };
}

/**
 * Some campaigns hold more than one club (Maker Impact and Homeschool share a
 * campaign), so split their tickets and rosters by club, alphabetically so the
 * order is the same in every program.
 */
function groupByClub(ticketTypes: TicketType[], signups: Signup[]): ProgramGroup[] {
  const clubs = new Set(
    [...ticketTypes.map((type) => type.name), ...signups.map((signup) => signup.ticket)].map(
      (name) => parseTicketName(name).club,
    ),
  );

  if (clubs.size < 2) {
    return [{ name: null, ticketTypes, signups }];
  }

  return [...clubs]
    // Tickets outside any club (an add-on, say) go last.
    .sort((a, b) => (a === null ? 1 : b === null ? -1 : a.localeCompare(b)))
    .map((club) => ({
      name: club ?? "Other tickets",
      ticketTypes: ticketTypes.filter((type) => parseTicketName(type.name).club === club),
      signups: signups.filter((signup) => parseTicketName(signup.ticket).club === club),
    }));
}

function field(ticket: ApiTicket, match: (title: string) => boolean) {
  return (ticket.custom_fields ?? [])
    .filter((item) => match(item.title.toLowerCase()) && item.value?.trim())
    .map((item) => item.value!.trim());
}

function toSignup(ticket: ApiTicket): Signup {
  const first = field(ticket, (title) => title.includes("student") && title.includes("first"))[0];
  const last = field(ticket, (title) => title.includes("student") && title.includes("last"))[0];
  const notes = field(
    ticket,
    (title) => title.includes("allerg") || title.includes("medical") || title.includes("anything else"),
  ).filter((value) => !/^(n\/?a|none|no|nope)\.?$/i.test(value));

  return {
    id: ticket.id,
    student: [first, last].filter(Boolean).join(" ") || ticket.name || "Unnamed",
    age: field(ticket, (title) => title.includes("age"))[0] ?? "",
    adult: ticket.name ?? "",
    email: ticket.email ?? "",
    phone: ticket.phone ?? "",
    ticket: ticket.title,
    option: parseTicketName(ticket.title).option,
    signedUpAt: ticket.created_at,
    notes: notes.join(" · "),
    checkedIn: Boolean(ticket.checked_in_at),
  };
}

/**
 * Programs are Givebutter event campaigns. Tickets can't be filtered by
 * campaign, so every ticket is matched to its program through its transaction.
 */
export async function getPrograms(): Promise<ProgramsResult> {
  const apiKey = process.env.GIVEBUTTER_API_KEY;

  if (!apiKey) {
    return { status: "not_configured" };
  }

  // Rosters hold children's details, so never load them for a non-staff session.
  if (!(await isStaff())) {
    return { status: "unavailable" };
  }

  try {
    const [campaigns, tickets, transactions] = await Promise.all([
      getAll<ApiCampaign>("/campaigns", apiKey),
      getAll<ApiTicket>("/tickets", apiKey),
      getAll<ApiTransaction>("/transactions", apiKey),
    ]);
    const events = campaigns.filter((campaign) => campaign.type === "event" && campaign.status === "active");
    const ticketTypes = await Promise.all(
      events.map((campaign) => getAll<ApiTicketType>(`/campaigns/${campaign.id}/items/tickets`, apiKey)),
    );
    const transactionsById = new Map(transactions.map((transaction) => [transaction.id, transaction]));
    const now = Date.now();

    const programs = events.map((campaign, index): Program => {
      const types = ticketTypes[index];
      const sold = tickets.filter((ticket) => {
        const transaction = transactionsById.get(ticket.transaction_id);

        const parts = transaction?.transactions ?? [];
        const refunded = parts.length > 0 && parts.every((part) => part.refunded);

        return transaction?.campaign_id === campaign.id && !refunded;
      });
      const startAt = toIso(campaign.event?.start_at ?? null);
      const endAt = toIso(campaign.event?.end_at ?? null);
      const capacities = types.map((type) => type.total_quantity);
      const programTicketTypes = types.map((type) => ({
        id: type.id,
        name: type.name,
        option: parseTicketName(type.name).option,
        price: Number(type.price),
        capacity: type.total_quantity,
        sold: sold.filter((ticket) => ticket.title === type.name).length,
      }));
      const signups = sold.map(toSignup).sort((a, b) => b.signedUpAt.localeCompare(a.signedUpAt));

      return {
        id: campaign.id,
        title: campaign.title,
        url: campaign.url,
        startAt,
        endAt,
        isPast: Boolean(endAt && new Date(endAt).getTime() < now),
        ticketTypes: programTicketTypes,
        capacity: capacities.length === 0 || capacities.some((capacity) => capacity === null)
          ? null
          : capacities.reduce<number>((total, capacity) => total + (capacity ?? 0), 0),
        sold: sold.length,
        newThisWeek: sold.filter((ticket) => now - new Date(ticket.created_at).getTime() < WEEK_MS).length,
        signups,
        groups: groupByClub(programTicketTypes, signups),
      };
    });

    // Dated programs soonest first, then open-ended ones.
    programs.sort((a, b) => (a.startAt ?? "9999").localeCompare(b.startAt ?? "9999"));

    return { status: "connected", programs };
  } catch (error) {
    console.error("Givebutter request failed", error);
    return { status: "unavailable" };
  }
}
