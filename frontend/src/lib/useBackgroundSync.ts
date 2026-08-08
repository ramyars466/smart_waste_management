import { useEffect, useCallback } from 'react';
import { db } from './db';
import { useNetworkStatus } from './network';
import { toast } from 'sonner';

export function useBackgroundSync() {
  const isOnline = useNetworkStatus();

  const syncPendingScans = useCallback(async () => {
    if (!isOnline) return;
    
    const pendingScans = await db.pendingScans.toArray();
    if (pendingScans.length === 0) return;

    toast.info(`Syncing ${pendingScans.length} offline scans...`);
    
    const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:8000";

    for (const scan of pendingScans) {
      try {
        const formData = new FormData();
        formData.append("image", scan.imageBlob, "offline_snap.jpg");
        if (scan.userEmail) {
          formData.append("user_email", scan.userEmail);
        }

        const response = await fetch(`${apiUrl}/api/v1/predict`, {
          method: "POST",
          body: formData,
        });
        
        if (response.ok) {
          await db.pendingScans.delete(scan.id!);
        }
      } catch (err) {
        console.error("Failed to sync offline scan", err);
      }
    }
    
    const remaining = await db.pendingScans.count();
    if (remaining === 0) {
      toast.success("All offline scans have been synced!");
    }
  }, [isOnline]);

  useEffect(() => {
    if (isOnline) {
      syncPendingScans();
    }
  }, [isOnline, syncPendingScans]);
}
