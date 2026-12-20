import { useSyncExternalStore } from "react";

/** Messages / annonces : nombre de non lus partagé entre BroadcastCenter, la cloche du haut et Mon compte. */
export const OPEN_MESSAGES_EVENT = "fg:open-messages";
let unread = 0;
const subs = new Set<() => void>();
export const setUnreadMessages = (n: number) => { if (n !== unread) { unread = n; subs.forEach((f) => f()); } };
export const openMessages = () => { if (typeof window !== "undefined") window.dispatchEvent(new Event(OPEN_MESSAGES_EVENT)); };
export const useUnreadMessages = () => useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => unread, () => 0);
