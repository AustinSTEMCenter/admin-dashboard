export const STATUSES = [
  { id: "todo", label: "To do" },
  { id: "in_progress", label: "In progress" },
  { id: "waiting", label: "Waiting" },
  { id: "done", label: "Done" },
] as const;

export const AREAS = ["Facility", "Programs", "Purchasing", "Admin", "IT", "Outreach"] as const;

export type TaskStatus = (typeof STATUSES)[number]["id"];
export type TaskArea = (typeof AREAS)[number];

/** Done tasks drop off the board after this long. */
export const DONE_VISIBLE_DAYS = 14;

/**
 * The only people who can use the task board, matched against the verified
 * email on their sign-in (lowercase). Everyone here can be assigned tasks
 * straight away; the name is used until their first sign-in supplies the real
 * one. Adding someone also lets them into the dashboard if their email is
 * outside the ASC domain.
 */
export const TASK_TEAM = [
  { email: "luke@austinstemcenter.org", name: "Luke Spence" },
  { email: "lexi@austinstemcenter.org", name: "Lexi Little" },
  { email: "meason@austinstemcenter.org", name: "Meason Wiley" },
  { email: "zane@austinstemcenter.org", name: "Zane Lewin" },
  { email: "adrian@austinstemcenter.org", name: "Adrian Perez" },
  { email: "joseph@austinstemcenter.org", name: "Joseph" },
  { email: "jennifer.marchman@atxrobotics.org", name: "Jennifer Marchman" },
];

export function isOnTaskTeam(email: string | undefined) {
  return Boolean(email && TASK_TEAM.some((member) => member.email === email.toLowerCase()));
}
