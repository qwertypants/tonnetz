export async function registerOfflineApp() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;

  try {
    const registration = await navigator.serviceWorker.register(
      `${import.meta.env.BASE_URL}sw.js`,
      { updateViaCache: "none" },
    );
    const checkForUpdate = () => {
      if (registration.active && !registration.installing && !registration.waiting) {
        void registration.update().catch(() => {
          // An offline or failed update leaves the installed release available.
        });
      }
    };

    checkForUpdate();
    window.addEventListener("online", checkForUpdate);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") checkForUpdate();
    });
  } catch (error) {
    console.warn("Tonnetz could not set up offline use.", error);
  }
}
