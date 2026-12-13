'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

const IDB_NAME = 'myrose_signed_vault_v1';
const IDB_STORE = 'bundles';

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key: string): Promise<string | null> {
  try {
    const db = await openVaultDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbSet(key: string, value: string): Promise<void> {
  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore private browsing quota issues
  }
}

export async function snapshotSignedVault(storageKey = 'primary'): Promise<void> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return;
  try {
    const res = await fetch('/api/vault-sync', { cache: 'no-store' });
    if (!res.ok) return;
    const data = (await res.json()) as {
      ok?: boolean;
      recordCount?: number;
      signedBundle?: string;
    };
    if (data.ok && data.signedBundle && (data.recordCount ?? 0) > 0) {
      await idbSet(storageKey, data.signedBundle);
    }
  } catch {
    // ignore network hiccups
  }
}

export function VaultPersistenceSync({ scopeKey }: { scopeKey: string }) {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (typeof window === 'undefined' || !('indexedDB' in window)) return;

      // 1. Restore any signed records missing after a serverless cold start or redeployment
      const cachedBundle = await idbGet(scopeKey);
      if (cachedBundle) {
        try {
          const restoreRes = await fetch('/api/vault-sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ signedBundle: cachedBundle }),
          });
          if (restoreRes.ok) {
            const restoreData = (await restoreRes.json()) as { restoredRecords?: number };
            if (!cancelled && (restoreData.restoredRecords ?? 0) > 0) {
              window.dispatchEvent(new CustomEvent('myrose:vault-restored'));
              router.refresh();
            }
          }
        } catch {
          // ignore
        }
      }

      // 2. Refresh local signed snapshot with latest server state
      if (!cancelled) {
        await snapshotSignedVault(scopeKey);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router, scopeKey]);

  return null;
}
