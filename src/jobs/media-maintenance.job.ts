import { mediaService } from "../modules/media/media.service";

const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
let cleanupTimer: NodeJS.Timeout | null = null;

export const startMediaMaintenanceJob = () => {
  if (cleanupTimer) return;

  const runCleanup = () => {
    void mediaService.cleanupExpiredMediaAssets().catch((error: unknown) => {
      console.error("Media asset cleanup failed", error);
    });
  };

  runCleanup();
  cleanupTimer = setInterval(runCleanup, CLEANUP_INTERVAL_MS);
  cleanupTimer.unref();
};

export const stopMediaMaintenanceJob = () => {
  if (!cleanupTimer) return;
  clearInterval(cleanupTimer);
  cleanupTimer = null;
};
