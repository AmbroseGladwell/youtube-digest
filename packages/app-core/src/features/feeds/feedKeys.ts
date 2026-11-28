export const feedKeys = {
  all: ["feed"] as const,
  followed: () => [...feedKeys.all, "followed"] as const,
  checks: () => [...feedKeys.all, "checks"] as const,
  lookup: (library: string | null, link: string | null) => [...feedKeys.all, "lookup", { library, link }] as const,
};
