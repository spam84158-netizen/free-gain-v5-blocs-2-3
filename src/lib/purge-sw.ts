if (typeof window !== "undefined") {
  const FLAG = "fg-purge-v1";
  try {
    if (!localStorage.getItem(FLAG)) {
      localStorage.setItem(FLAG, "1");
      (async () => {
        try {
          const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
          await Promise.all(regs.map((r) => r.unregister()));
          if ("caches" in window) {
            const ks = await caches.keys();
            await Promise.all(ks.map((k) => caches.delete(k)));
          }
          if (regs.length) location.reload();
        } catch {}
      })();
    }
  } catch {}
}
export {};
