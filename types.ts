
export type RollStatus = 'Online' | 'Stored' | 'Archived' | 'Offline';

export interface PrintEntry {
  id: string;
  name: string;
  weightGrams: number;
  date: string;
  durationMinutes?: number;
  notes?: string;
}

export interface FilamentRoll {
  id: string;
  name: string;
  brand: string;
  material: 'PLA' | 'PETG' | 'ABS' | 'TPU' | 'ASA' | 'Other';
  color: string;
  initialWeightGrams: number; // usually 1000
  purchaseDate: string;
  cost: number;
  prints: PrintEntry[];
  status: RollStatus;
}

export interface PrinterInfo {
  name: string;
  model: string;
  color: string;
  year: string;
  thumbnail?: string;
}

export type MaterialType = FilamentRoll['material'];
