import { z } from "zod";

const NO_ACCOUNT = "noAccount";

const WaitingForYouMemory = z.object({
  open: z.record(z.string(), z.boolean()).catch({}),
  lastLooked: z.record(z.string(), z.iso.datetime()).catch({}),
});
export type WaitingForYouMemory = z.infer<typeof WaitingForYouMemory>;

const EMPTY: WaitingForYouMemory = { open: {}, lastLooked: {} };

const storageKey = (accountId: string | null) => `overview.waitingForYou.${accountId ?? NO_ACCOUNT}`;

// This device's own: which sources it keeps open, and when it last showed each (219e).
export const readWaitingForYou = (accountId: string | null, storage: Storage = globalThis.localStorage): WaitingForYouMemory => {
  try {
    const parsed = WaitingForYouMemory.safeParse(JSON.parse(storage.getItem(storageKey(accountId)) ?? "null"));
    return parsed.success ? parsed.data : EMPTY;
  } catch {
    return EMPTY;
  }
};

export const writeWaitingForYou = (
  accountId: string | null,
  memory: WaitingForYouMemory,
  storage: Storage = globalThis.localStorage,
): void => {
  try {
    storage.setItem(storageKey(accountId), JSON.stringify(memory));
  } catch {
    return;
  }
};
