import { purgeExpiredJobs } from "./career.repository.js";

let midnightTimer = null;

/**
 * Calculates milliseconds from `now` until the next local midnight (00:00:00).
 */
export const msUntilNextMidnight = (now = new Date()) => {
  const nextMidnight = new Date(now);
  nextMidnight.setHours(24, 0, 0, 0);
  return Math.max(1000, nextMidnight.getTime() - now.getTime());
};

/**
 * Runs daily at midnight to execute:
 *   DELETE FROM job_circular WHERE application_deadline < CURRENT_DATE;
 */
export const startExpiredJobCleanupScheduler = () => {
  stopExpiredJobCleanupScheduler();

  const scheduleNextRun = () => {
    const delayMs = msUntilNextMidnight();
    midnightTimer = setTimeout(async () => {
      try {
        const deleted = await purgeExpiredJobs();
        if (deleted > 0) {
          console.log(`[CareerScheduler] Purged ${deleted} expired job circular(s)`);
        }
      } catch (error) {
        console.error("[CareerScheduler] Failed to purge expired jobs:", error.message);
      } finally {
        scheduleNextRun();
      }
    }, delayMs);

    if (typeof midnightTimer.unref === "function") {
      midnightTimer.unref();
    }
  };

  scheduleNextRun();
  return () => stopExpiredJobCleanupScheduler();
};

export const stopExpiredJobCleanupScheduler = () => {
  if (midnightTimer) {
    clearTimeout(midnightTimer);
    midnightTimer = null;
  }
};
