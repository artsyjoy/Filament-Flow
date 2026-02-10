
import React from 'react';
import { FilamentRoll, RollStatus } from '../types';
import { Trash2, Plus, History, Edit2 } from 'lucide-react';

interface RollCardProps {
  roll: FilamentRoll;
  onAddPrint: (rollId: string) => void;
  onDeleteRoll: (rollId: string) => void;
  onViewHistory: (rollId: string) => void;
  onEditRoll: (roll: FilamentRoll) => void;
  onStatusChange: (rollId: string, status: RollStatus) => void;
}

export const RollCard: React.FC<RollCardProps> = ({ 
  roll, 
  onAddPrint, 
  onDeleteRoll, 
  onViewHistory, 
  onEditRoll,
  onStatusChange 
}) => {
  const usedWeight = roll.prints.reduce((acc, p) => acc + p.weightGrams, 0);
  const remainingWeight = Math.max(0, roll.initialWeightGrams - usedWeight);
  const percentage = Math.round((remainingWeight / roll.initialWeightGrams) * 100);
  const unitCost = roll.cost / roll.initialWeightGrams;

  const getStatusColor = (status: RollStatus) => {
    switch (status) {
      case 'Online': return 'text-emerald-600 dark:text-emerald-500';
      case 'Stored':
      case 'Archived': return 'text-amber-600 dark:text-amber-500';
      case 'Offline': return 'text-red-600 dark:text-red-500';
      default: return 'text-slate-500 dark:text-neutral-400';
    }
  };

  return (
    <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-sm border border-slate-200 dark:border-neutral-800 overflow-hidden transition-all hover:shadow-md flex flex-col h-full group">
      <div className="h-2" style={{ backgroundColor: roll.color }} />
      <div className="p-5 flex-1">
        <div className="flex justify-between items-start mb-4">
          <div className="flex-1 min-w-0 pr-2">
            <h3 className="text-lg font-bold text-slate-900 dark:text-neutral-100 truncate group-hover:text-indigo-600 transition-colors" title={roll.name}>{roll.name}</h3>
            <p className="text-[10px] font-black uppercase text-slate-400 dark:text-neutral-400 tracking-widest truncate">{roll.brand} • {roll.material}</p>
          </div>
          <div 
            className="w-6 h-6 rounded-lg border border-slate-200 dark:border-neutral-700 shrink-0 shadow-sm"
            style={{ backgroundColor: roll.color }}
            title={roll.color}
          />
        </div>

        <div className="mb-4">
          <select 
            value={roll.status || 'Online'} 
            onChange={(e) => onStatusChange(roll.id, e.target.value as RollStatus)}
            className={`bg-slate-100 dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 rounded-lg px-2 py-1.5 text-[10px] font-black uppercase tracking-widest focus:outline-none focus:ring-1 focus:ring-indigo-500 w-full cursor-pointer appearance-none text-center shadow-sm ${getStatusColor(roll.status || 'Online')}`}
          >
            <option value="Online" className="text-emerald-600 dark:text-emerald-500 bg-white dark:bg-neutral-900">Online</option>
            <option value="Stored" className="text-amber-600 dark:text-amber-500 bg-white dark:bg-neutral-900">Stored</option>
            <option value="Archived" className="text-amber-600 dark:text-amber-500 bg-white dark:bg-neutral-900">Archived</option>
            <option value="Offline" className="text-red-600 dark:text-red-500 bg-white dark:bg-neutral-900">Offline</option>
          </select>
        </div>

        <div className="mb-5">
          <div className="flex justify-between text-[10px] font-black uppercase tracking-tight mb-2">
            <span className="text-slate-500 dark:text-neutral-400">{remainingWeight.toFixed(0)}g Available</span>
            <span className="text-slate-500 dark:text-neutral-400">{percentage}%</span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-neutral-800 rounded-full h-2 overflow-hidden shadow-inner">
            <div 
              className={`h-full rounded-full transition-all duration-700 ${percentage < 20 ? 'bg-red-500' : 'bg-indigo-600'}`}
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 mt-auto">
          <div className="p-2 rounded-xl bg-slate-50 dark:bg-neutral-800/50 border border-slate-200 dark:border-neutral-800 flex flex-col shadow-sm">
            <span className="text-[8px] font-black text-slate-400 dark:text-neutral-400 uppercase tracking-widest mb-0.5">Investment</span>
            <span className="text-xs font-black text-emerald-600 dark:text-emerald-500">${roll.cost.toFixed(2)}</span>
          </div>
          <div className="p-2 rounded-xl bg-slate-50 dark:bg-neutral-800/50 border border-slate-200 dark:border-neutral-800 flex flex-col shadow-sm">
            <span className="text-[8px] font-black text-slate-400 dark:text-neutral-400 uppercase tracking-widest mb-0.5">Unit Mass</span>
            <span className="text-xs font-black text-slate-700 dark:text-neutral-300">${unitCost.toFixed(4)}/g</span>
          </div>
        </div>
      </div>

      <div className="p-2 bg-slate-50 dark:bg-neutral-800/50 border-t border-slate-200 dark:border-neutral-800 grid grid-cols-4 gap-1">
        <button 
          onClick={() => onAddPrint(roll.id)}
          className="flex flex-col items-center justify-center p-2 rounded-xl text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors"
          title="Log Print"
        >
          <Plus size={18} />
          <span className="text-[8px] mt-0.5 font-black uppercase tracking-widest">Log</span>
        </button>
        <button 
          onClick={() => onViewHistory(roll.id)}
          className="flex flex-col items-center justify-center p-2 rounded-xl text-slate-500 dark:text-neutral-400 hover:bg-slate-200 dark:hover:bg-neutral-700 transition-colors"
          title="History"
        >
          <History size={18} />
          <span className="text-[8px] mt-0.5 font-black uppercase tracking-widest">Stats</span>
        </button>
        <button 
          onClick={() => onEditRoll(roll)}
          className="flex flex-col items-center justify-center p-2 rounded-xl text-slate-500 dark:text-neutral-400 hover:bg-slate-200 dark:hover:bg-neutral-700 transition-colors"
          title="Edit Roll"
        >
          <Edit2 size={18} />
          <span className="text-[8px] mt-0.5 font-black uppercase tracking-widest">Edit</span>
        </button>
        <button 
          onClick={() => onDeleteRoll(roll.id)}
          className="flex flex-col items-center justify-center p-2 rounded-xl text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
          title="Delete Roll"
        >
          <Trash2 size={18} />
          <span className="text-[8px] mt-0.5 font-black uppercase tracking-widest">Del</span>
        </button>
      </div>
    </div>
  );
};
