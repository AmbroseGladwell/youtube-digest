export const feedKeys = {
  all: ["feed"] as const,
  followed: () => [...feedKeys.all, "followed"] as const,
  lookup: (library: string | null, link: string | null) => [...feedKeys.all, "lookup", { library, link }] as const,
};
