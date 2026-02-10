
import React from 'react';

export const MATERIALS = ['PLA', 'PETG', 'ABS', 'TPU', 'ASA', 'Other'] as const;

export const MATERIAL_COLORS: Record<string, string> = {
  PLA: 'bg-emerald-500',
  PETG: 'bg-blue-500',
  ABS: 'bg-orange-500',
  TPU: 'bg-purple-500',
  ASA: 'bg-red-500',
  Other: 'bg-slate-500',
};
