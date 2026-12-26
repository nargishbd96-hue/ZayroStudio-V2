// External Firebase dependency removed — Zayro Studio runs 100% standalone using localStorage & IndexedDB.
export const db = null;
export const auth = null;
export const storage = null;
export const googleProvider = null;

export async function testConnection(): Promise<void> {
  // No-op in standalone client-side mode
}
