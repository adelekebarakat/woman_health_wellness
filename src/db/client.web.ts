import { resetWebDatabase } from './webStorage';

export async function getDb(): Promise<never> {
  throw new Error('SQLite is not available on web; use the web storage adapter.');
}

export async function resetDatabase() {
  resetWebDatabase();
}
