/** The later of the server-rendered copy and the one in the store, which may hold a newer save. */
export const newest = <T extends { fetchedAt: number }>(stored: T | null, initialData: T) =>
  stored && stored.fetchedAt > initialData.fetchedAt ? stored : initialData;
