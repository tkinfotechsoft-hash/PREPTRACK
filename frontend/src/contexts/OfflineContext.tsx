import React, { createContext, useContext, useEffect, useState } from 'react';
import { studyService } from '../services/studyService';

interface PendingProgressItem {
  id: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

interface OfflineContextType {
  isOnline: boolean;
  pendingCount: number;
  syncing: boolean;
  queueProgressUpdate: (payload: Record<string, unknown>) => void;
  syncNow: () => Promise<void>;
}

const QUEUE_KEY = 'preptrack_offline_queue';
const OfflineContext = createContext<OfflineContextType | undefined>(undefined);

export const OfflineProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [queue, setQueue] = useState<PendingProgressItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [syncing, setSyncing] = useState(false);

  const persistQueue = (items: PendingProgressItem[]) => {
    setQueue(items);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  };

  const syncNow = async () => {
    if (!navigator.onLine || queue.length === 0 || syncing) return;
    setSyncing(true);
    const remaining: PendingProgressItem[] = [];
    for (const item of queue) {
      try {
        await studyService.updateProgress(item.payload);
      } catch {
        remaining.push(item);
      }
    }
    persistQueue(remaining);
    setSyncing(false);
  };

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      syncNow();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [queue]);

  const queueProgressUpdate = (payload: Record<string, unknown>) => {
    const item: PendingProgressItem = {
      id: `${Date.now()}`,
      payload,
      createdAt: new Date().toISOString(),
    };
    persistQueue([...queue, item]);
  };

  return (
    <OfflineContext.Provider value={{ isOnline, pendingCount: queue.length, syncing, queueProgressUpdate, syncNow }}>
      {children}
    </OfflineContext.Provider>
  );
};

export const useOffline = () => {
  const ctx = useContext(OfflineContext);
  if (!ctx) throw new Error('useOffline must be used inside OfflineProvider');
  return ctx;
};
