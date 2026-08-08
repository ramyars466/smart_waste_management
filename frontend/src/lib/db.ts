import Dexie, { type Table } from 'dexie';

export interface PendingScan {
  id?: number;
  imageBlob: Blob;
  userEmail: string;
  timestamp: number;
}

export class SwachhScanDB extends Dexie {
  pendingScans!: Table<PendingScan>;

  constructor() {
    super('SwachhScanDB');
    this.version(2).stores({
      pendingScans: '++id, timestamp'
    });
  }
}

export const db = new SwachhScanDB();
