
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Package, PlusCircle, Database, Loader2, Sparkles, X, 
  Trash2, Edit2, MessageSquare, Send, Bot, PieChart as PieChartIcon,
  Layers, ChevronRight, Activity, Clock, Calendar as CalendarIcon, AlertCircle, Cloud, 
  Download, Upload, Check, RefreshCw, DollarSign, Tag, Globe, ChevronLeft, 
  ChevronDown, ChevronUp, CheckCircle2, Sun, Moon, Settings
} from 'lucide-react';
import { FilamentRoll, PrintEntry, MaterialType, PrinterInfo, RollStatus } from './types';
import { MATERIALS } from './constants';
import { RollCard } from './components/RollCard';
import { estimatePrintWeight } from './services/geminiService';
import { 
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer
} from 'recharts';
import { GoogleGenAI } from "@google/genai";

const STORAGE_KEY = 'filament_tracker_data_v3';
const THEME_KEY = 'filament_tracker_theme';
const PRINTER_LOGO = "https://cdn.shopify.com/s/files/1/0101/2400/1331/files/centauri-carbon_1024x1024.png?v=1723708144";
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbx-Vm9gm_6Kv4xByEwYFyQTTkTEdLY06gQgWtEyDMOaZNJtI2LD2GNRpzHT3_N-hRJH/exec'; 

export default function App() {
  const [rolls, setRolls] = useState<FilamentRoll[]>([]);
  const [printer, setPrinter] = useState<PrinterInfo>({
    name: 'Elegoo',
    model: 'Centauri Carbon',
    color: 'Black',
    year: '2025',
    thumbnail: PRINTER_LOGO
  });
  
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('synced');
  const [isAddingRoll, setIsAddingRoll] = useState(false);
  const [editingRollId, setEditingRollId] = useState<string | null>(null);
  const [activeRollId, setActiveRollId] = useState<string | null>(null);
  const [historyRollId, setHistoryRollId] = useState<string | null>(null);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isPrinterModalOpen, setIsPrinterModalOpen] = useState(false);
  const [isMatrixExpanded, setIsMatrixExpanded] = useState(false);

  // Chatbot State
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'model', text: string }[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // AI Analysis State
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiReport, setAiReport] = useState<string | null>(null);

  // Form states
  const [newRoll, setNewRoll] = useState({
    name: '', brand: '', material: 'PLA' as MaterialType, color: '#4f46e5', initialWeight: 1000,
    purchaseDate: new Date().toISOString().split('T')[0], cost: 25.00, status: 'Online' as RollStatus
  });
  const [printerForm, setPrinterForm] = useState<PrinterInfo>(printer);
  const [newPrint, setNewPrint] = useState({
    name: '', weight: '', description: '', date: new Date().toISOString().split('T')[0],
    durationHours: '', durationMinutes: '',
  });
  const [isEstimating, setIsEstimating] = useState(false);

  // Calendar State
  const [currentCalendarDate, setCurrentCalendarDate] = useState(new Date());

  useEffect(() => {
    // Theme initialization
    const savedTheme = localStorage.getItem(THEME_KEY);
    const initialTheme = savedTheme ? savedTheme === 'dark' : true;
    setIsDarkMode(initialTheme);
    if (initialTheme) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    // Data initialization
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const hydratedRolls = (parsed.rolls || []).map((r: any) => ({
          ...r,
          status: r.status || 'Online'
        }));
        setRolls(hydratedRolls);
        if (parsed.printer) {
          setPrinter({ ...parsed.printer, thumbnail: PRINTER_LOGO });
          setPrinterForm({ ...parsed.printer, thumbnail: PRINTER_LOGO });
        }
      } catch (e) { console.error(e); }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ rolls, printer }));
  }, [rolls, printer]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const toggleTheme = () => {
    const newTheme = !isDarkMode;
    setIsDarkMode(newTheme);
    localStorage.setItem(THEME_KEY, newTheme ? 'dark' : 'light');
    if (newTheme) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  const handleCreateOrUpdateRoll = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingRollId) {
      setRolls(rolls.map(r => r.id === editingRollId ? {
        ...r, name: newRoll.name, brand: newRoll.brand, material: newRoll.material, color: newRoll.color,
        initialWeightGrams: newRoll.initialWeight, purchaseDate: newRoll.purchaseDate, cost: newRoll.cost,
        status: newRoll.status
      } : r));
    } else {
      const roll: FilamentRoll = {
        id: crypto.randomUUID(), name: newRoll.name, brand: newRoll.brand, material: newRoll.material,
        color: newRoll.color, initialWeightGrams: newRoll.initialWeight, purchaseDate: newRoll.purchaseDate,
        cost: newRoll.cost, prints: [], status: newRoll.status
      };
      setRolls([...rolls, roll]);
    }
    closeRollModal();
  };

  const handleStatusChange = (id: string, status: RollStatus) => {
    setRolls(rolls.map(r => r.id === id ? { ...r, status } : r));
  };

  const closeRollModal = () => {
    setIsAddingRoll(false);
    setEditingRollId(null);
    setNewRoll({ 
      name: '', brand: '', material: 'PLA', color: '#4f46e5', initialWeight: 1000, 
      purchaseDate: new Date().toISOString().split('T')[0], cost: 25.00, status: 'Online'
    });
  };

  const handleUpdatePrinter = (e: React.FormEvent) => {
    e.preventDefault();
    setPrinter({ ...printerForm, thumbnail: PRINTER_LOGO });
    setIsPrinterModalOpen(false);
  };

  const openEditModal = (roll: FilamentRoll) => {
    setNewRoll({
      name: roll.name, brand: roll.brand, material: roll.material, color: roll.color, initialWeight: roll.initialWeightGrams,
      purchaseDate: roll.purchaseDate || new Date().toISOString().split('T')[0], cost: roll.cost || 0,
      status: roll.status || 'Online'
    });
    setEditingRollId(roll.id);
    setIsAddingRoll(true);
  };

  const handleAddPrint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRollId) return;
    
    const weight = parseFloat(newPrint.weight);
    if (isNaN(weight)) return;
    
    const totalMinutes = (parseInt(newPrint.durationHours || '0') * 60) + parseInt(newPrint.durationMinutes || '0');
    const roll = rolls.find(r => r.id === activeRollId);
    
    if (!roll) return;

    const print: PrintEntry = {
      id: crypto.randomUUID(), name: newPrint.name, weightGrams: weight,
      date: new Date(newPrint.date).toISOString(), durationMinutes: totalMinutes > 0 ? totalMinutes : undefined,
    };

    setRolls(prevRolls => prevRolls.map(r => 
      r.id === activeRollId ? { ...r, prints: [print, ...r.prints].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()) } : r
    ));

    if (SCRIPT_URL) {
      setSyncStatus('syncing');
      try {
        await fetch(SCRIPT_URL, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rollId: roll.id,
            rollName: roll.name,
            material: roll.material,
            printName: print.name,
            weightGrams: print.weightGrams,
            durationMinutes: print.durationMinutes || 0,
            date: print.date
          }),
        });
        setSyncStatus('synced');
      } catch (err) {
        console.error("Cloud sync failed:", err);
        setSyncStatus('error');
      }
    }

    setActiveRollId(null);
    setNewPrint({ 
      name: '', weight: '', description: '', date: new Date().toISOString().split('T')[0], durationHours: '', durationMinutes: ''
    });
  };

  const calculatePrintCost = (weightGrams: number, initialWeightGrams: number, rollCost: number) => {
    if (!initialWeightGrams || !rollCost) return 0;
    return (weightGrams / initialWeightGrams) * rollCost;
  };

  const handleEstimateWeight = async () => {
    if (!newPrint.description) return;
    setIsEstimating(true);
    try {
      const result = await estimatePrintWeight(newPrint.description);
      setNewPrint(prev => ({ ...prev, weight: result.weight.toString() }));
    } catch (err) { console.error(err); } finally { setIsEstimating(false); }
  };

  const deleteRoll = (id: string) => {
    if (confirm("Delete this roll? All history will be lost.")) setRolls(rolls.filter(r => r.id !== id));
  };

  const deletePrint = (rollId: string, printId: string) => {
    setRolls(rolls.map(r => r.id === rollId ? { ...r, prints: r.prints.filter(p => p.id !== printId) } : r));
  };

  const exportManifest = () => {
    const data = JSON.stringify({ rolls, printer });
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `filament-flow-backup-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importManifest = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const manifest = JSON.parse(event.target?.result as string);
        if (manifest.rolls) {
          const hydratedRolls = manifest.rolls.map((r: any) => ({
            ...r,
            status: r.status || 'Online'
          }));
          setRolls(hydratedRolls);
        }
        if (manifest.printer) {
          setPrinter({ ...manifest.printer, thumbnail: PRINTER_LOGO });
          setPrinterForm({ ...manifest.printer, thumbnail: PRINTER_LOGO });
        }
        setIsSyncModalOpen(false);
      } catch (err) {
        console.error("Import failed:", err);
      }
    };
    reader.readAsText(file);
  };

  const generateIntelligenceReport = async () => {
    if (rolls.length === 0) return;
    setIsAnalyzing(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: `Generate intelligence report for these 3D printing filaments: ${JSON.stringify(rolls)}`
      });
      setAiReport(response.text || "Failed to generate report.");
    } catch (err) { setAiReport("Error connecting to intelligence engine."); } finally { setIsAnalyzing(false); }
  };

  const handleChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isTyping) return;
    const userMsg = chatInput;
    setChatInput('');
    setChatMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsTyping(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const chat = ai.chats.create({ 
        model: 'gemini-3-pro-preview', 
        config: { systemInstruction: "You are an expert 3D printing consultant named 'FlowBot'. You help users manage their filament inventory, optimize print settings, and troubleshoot quality issues. Use the context of their current rolls if relevant." } 
      });
      const response = await chat.sendMessage({ message: userMsg });
      setChatMessages(prev => [...prev, { role: 'model', text: response.text || 'I encountered an error processing that request.' }]);
    } catch (err) { setChatMessages(prev => [...prev, { role: 'model', text: 'Intelligence connection failed.' }]); } finally { setIsTyping(false); }
  };

  const totalFilament = useMemo(() => rolls.reduce((acc, r) => acc + r.initialWeightGrams, 0), [rolls]);
  const totalUsed = useMemo(() => rolls.reduce((acc, r) => acc + r.prints.reduce((pAcc, p) => pAcc + p.weightGrams, 0), 0), [rolls]);
  const remainingTotal = Math.max(0, totalFilament - totalUsed);
  const totalPrintsCount = useMemo(() => rolls.reduce((acc, r) => acc + r.prints.length, 0), [rolls]);
  const remainingPercentage = useMemo(() => totalFilament ? (remainingTotal / totalFilament) * 100 : 0, [totalFilament, remainingTotal]);

  const pieData = [
    { name: 'Consumed', value: totalUsed, color: isDarkMode ? '#262626' : '#e2e8f0' },
    { name: 'Net Remaining', value: remainingTotal, color: '#4f46e5' },
  ];

  const printHistoryMap = useMemo(() => {
    const map: Record<string, Array<{ job: string, roll: string, mass: number, material: string }>> = {};
    rolls.forEach(roll => {
      roll.prints.forEach(print => {
        const dateKey = new Date(print.date).toISOString().split('T')[0];
        if (!map[dateKey]) map[dateKey] = [];
        map[dateKey].push({
          job: print.name,
          roll: roll.name,
          mass: print.weightGrams,
          material: roll.material
        });
      });
    });
    return map;
  }, [rolls]);

  const calendarDays = useMemo(() => {
    const year = currentCalendarDate.getFullYear();
    const month = currentCalendarDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const lastDate = new Date(year, month + 1, 0).getDate();
    const days = [];
    const prevMonthLastDate = new Date(year, month, 0).getDate();
    const offset = firstDay === 0 ? 6 : firstDay - 1;
    for (let i = offset; i > 0; i--) {
      days.push({ day: prevMonthLastDate - i + 1, month: month - 1, year, current: false });
    }
    for (let i = 1; i <= lastDate; i++) {
      days.push({ day: i, month: month, year, current: true });
    }
    while (days.length % 7 !== 0) {
      days.push({ day: days.length - (lastDate + offset) + 1, month: month + 1, year, current: false });
    }
    return days;
  }, [currentCalendarDate]);

  const monthName = currentCalendarDate.toLocaleString('default', { month: 'long' });
  const currentRoll = useMemo(() => rolls.find(r => r.id === historyRollId), [rolls, historyRollId]);

  return (
    <div className="min-h-screen flex flex-col transition-colors duration-300 bg-slate-50 dark:bg-neutral-950 text-slate-900 dark:text-neutral-100">
      <nav className="sticky top-0 z-30 backdrop-blur-md border-b bg-white/80 dark:bg-neutral-900/80 border-slate-200 dark:border-neutral-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 h-16 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-xl text-white shadow-lg"><Package size={24} /></div>
            <div className="flex flex-col">
              <span className="text-xl font-black tracking-tight leading-none">FilamentFlow</span>
              <button 
                onClick={toggleTheme}
                className="mt-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-neutral-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
              >
                {isDarkMode ? <Sun size={10} /> : <Moon size={10} />}
                {isDarkMode ? 'Switch to Light' : 'Switch to Dark'}
              </button>
            </div>
            <div className={`ml-4 hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${syncStatus === 'syncing' ? 'bg-amber-100/10 text-amber-500 animate-pulse' : syncStatus === 'error' ? 'bg-red-100/10 text-red-500' : 'bg-emerald-100/10 text-emerald-500'}`}>
              {syncStatus === 'syncing' ? <RefreshCw size={10} className="animate-spin" /> : syncStatus === 'error' ? <AlertCircle size={10} /> : <Check size={10} />}
              {syncStatus === 'syncing' ? 'Syncing' : syncStatus === 'error' ? 'Sync Error' : 'Cloud Enabled'}
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => setIsSyncModalOpen(true)} className="flex items-center gap-2 px-3 py-2 rounded-xl font-bold text-xs uppercase tracking-widest text-slate-400 dark:text-neutral-400 hover:text-indigo-600 dark:hover:text-indigo-400">
              <Cloud size={18} />
              <span className="hidden md:inline">Persistence</span>
            </button>
            <button onClick={() => setIsAddingRoll(true)} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl font-bold text-xs uppercase hover:bg-indigo-700 transition-all shadow-lg whitespace-nowrap">
              <PlusCircle size={18} />
              <span className="hidden md:inline">Register Roll</span>
            </button>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-7xl mx-auto px-4 py-8 w-full">
        <div className="mb-8 p-6 rounded-3xl border bg-white dark:bg-neutral-900 border-slate-200 dark:border-neutral-800 shadow-sm flex flex-col md:flex-row gap-6 items-center">
          <div className="flex-1 text-center md:text-left">
            <div className="flex flex-col md:flex-row md:items-center gap-4 mb-2">
              <h2 className="text-2xl font-black tracking-tight">{printer.name} {printer.model}</h2>
              <div className="flex items-center gap-2 justify-center">
                <a 
                  href="http://10.0.0.205" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-widest bg-slate-100 dark:bg-neutral-800 text-indigo-600 dark:text-indigo-400 hover:bg-slate-200 dark:hover:bg-neutral-700 transition-colors"
                >
                  <Globe size={10} /> Live Dashboard
                </a>
              </div>
            </div>
            <div className="flex flex-wrap justify-center md:justify-start gap-4 text-xs font-bold text-slate-400 dark:text-neutral-400 uppercase">
              <div className="flex items-center gap-1.5"><CalendarIcon size={12}/> Deploy Year: {printer.year}</div>
              <div className="flex items-center gap-1.5"><Sparkles size={12}/> Color: {printer.color}</div>
            </div>
          </div>
          <div className="flex gap-3">
             <button onClick={() => setIsPrinterModalOpen(true)} className="p-4 rounded-2xl bg-slate-100 dark:bg-neutral-800 text-slate-400 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white transition-colors border border-slate-200 dark:border-neutral-700 shadow-sm">
               <Settings size={20} />
             </button>
             <div className="text-right px-6 py-4 rounded-3xl bg-indigo-50 dark:bg-indigo-900/10 border border-indigo-100 dark:border-indigo-500/20 shadow-sm">
                <span className="block text-[10px] font-black uppercase text-slate-500 dark:text-neutral-400 mb-1">Total Mass Out</span>
                <span className="text-3xl font-black text-indigo-600 dark:text-indigo-500 tracking-tighter">{(totalUsed / 1000).toFixed(2)}<span className="text-xs ml-1 font-bold">kg</span></span>
             </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="p-6 rounded-3xl border bg-white dark:bg-neutral-900 border-slate-200 dark:border-neutral-800 flex items-center gap-5 shadow-sm transition-all hover:shadow-md">
            <div className="p-4 rounded-2xl bg-slate-100 dark:bg-neutral-800 text-slate-400 dark:text-neutral-400"><Database size={24} /></div>
            <div>
              <p className="text-[10px] font-black uppercase text-slate-500 dark:text-neutral-400 tracking-widest mb-1">Gross Filament</p>
              <h3 className="text-2xl font-black">{(totalFilament / 1000).toFixed(2)} <span className="text-sm font-bold text-slate-400 dark:text-neutral-500">kg</span></h3>
            </div>
          </div>
          <div className="p-6 rounded-3xl border bg-white dark:bg-neutral-900 border-slate-200 dark:border-neutral-800 flex items-center gap-5 shadow-sm transition-all hover:shadow-md">
            <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-500"><Activity size={24} /></div>
            <div>
              <p className="text-[10px] font-black uppercase text-slate-500 dark:text-neutral-400 tracking-widest mb-1">Net Remaining</p>
              <h3 className="text-2xl font-black text-indigo-600 dark:text-indigo-500">{(remainingTotal / 1000).toFixed(2)} <span className="text-sm font-bold text-slate-400 dark:text-neutral-500">kg</span></h3>
            </div>
          </div>
          <div className="p-6 rounded-3xl border bg-white dark:bg-neutral-900 border-slate-200 dark:border-neutral-800 flex items-center gap-5 shadow-sm transition-all hover:shadow-md">
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-500"><CheckCircle2 size={24} /></div>
            <div>
              <p className="text-[10px] font-black uppercase text-slate-500 dark:text-neutral-400 tracking-widest mb-1">Completed Cycles</p>
              <h3 className="text-2xl font-black text-emerald-600 dark:text-emerald-500">{totalPrintsCount} <span className="text-sm font-bold text-slate-400 dark:text-neutral-500">prints</span></h3>
            </div>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-8 mb-12">
          <div className="lg:w-2/3 flex flex-col gap-6">
            <div className="p-8 rounded-3xl border bg-white dark:bg-neutral-900 border-slate-200 dark:border-neutral-800 shadow-sm relative overflow-hidden h-full transition-all hover:shadow-md">
               <div className="flex justify-between items-start mb-10">
                 <div>
                   <div className="flex items-center gap-2 mb-2 text-slate-400 dark:text-neutral-500 text-sm font-bold uppercase tracking-widest">
                     <span>{currentCalendarDate.getFullYear()}</span>
                     <ChevronLeft size={16} className="cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-500 transition-colors" onClick={() => setCurrentCalendarDate(new Date(currentCalendarDate.setMonth(currentCalendarDate.getMonth() - 1)))} />
                     <ChevronRight size={16} className="cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-500 transition-colors" onClick={() => setCurrentCalendarDate(new Date(currentCalendarDate.setMonth(currentCalendarDate.getMonth() + 1)))} />
                   </div>
                   <h2 className="text-6xl font-black text-red-600 dark:text-red-500 -ml-1 tracking-tighter">{monthName}</h2>
                 </div>
               </div>

               <div className="grid grid-cols-7 gap-4">
                 {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map((day, idx) => (
                   <div key={day} className={`text-center text-[10px] font-black uppercase tracking-widest ${idx === 6 ? 'text-red-600 dark:text-red-500' : 'text-slate-400 dark:text-neutral-500'}`}>{day}</div>
                 ))}
                 {calendarDays.map((dateObj, idx) => {
                   const formattedDate = `${dateObj.year}-${String(dateObj.month + 1).padStart(2, '0')}-${String(dateObj.day).padStart(2, '0')}`;
                   const dayPrints = printHistoryMap[formattedDate] || [];
                   const isSunday = idx % 7 === 6;
                   return (
                     <div key={idx} className="relative group/day flex flex-col items-center">
                        <div className={`
                          w-12 h-12 flex items-center justify-center rounded-full text-sm font-bold transition-all relative
                          ${dateObj.current ? (isSunday ? 'text-red-600 dark:text-red-500' : 'text-slate-900 dark:text-neutral-100') : 'text-slate-300 dark:text-neutral-700'}
                          ${dateObj.current && dayPrints.length > 0 ? 'cursor-pointer' : ''}
                        `}>
                          {dateObj.day}
                          {dayPrints.length > 0 && (
                             <div className="absolute -bottom-1 w-1.5 h-1.5 bg-red-600 dark:bg-red-500 rounded-full" />
                          )}
                        </div>
                        {dayPrints.length > 0 && (
                          <div className="absolute z-50 bottom-full mb-3 left-1/2 -translate-x-1/2 hidden group-hover/day:block w-56 p-4 rounded-2xl bg-white dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 shadow-2xl pointer-events-none animate-in fade-in zoom-in duration-200">
                             <h4 className="text-[10px] font-black uppercase text-slate-400 dark:text-neutral-400 mb-3 tracking-widest border-b border-slate-100 dark:border-neutral-700 pb-2">
                               {monthName} {dateObj.day}, {dateObj.year}
                             </h4>
                             <div className="space-y-3">
                               {dayPrints.map((p, pIdx) => (
                                 <div key={pIdx} className="flex flex-col gap-0.5">
                                   <div className="flex justify-between items-center">
                                     <span className="text-xs font-black truncate max-w-[120px] text-slate-900 dark:text-neutral-100">{p.job}</span>
                                     <span className="text-[10px] font-black text-indigo-600 dark:text-indigo-400">{p.mass}g</span>
                                   </div>
                                   <div className="text-[9px] font-bold text-slate-500 dark:text-neutral-500 flex items-center gap-1">
                                      <Tag size={8}/> {p.roll}
                                   </div>
                                 </div>
                               ))}
                             </div>
                          </div>
                        )}
                     </div>
                   );
                 })}
               </div>
            </div>
          </div>

          <div className="lg:w-1/3 flex flex-col gap-6">
            <div className="p-6 rounded-3xl border bg-white dark:bg-neutral-900 border-slate-200 dark:border-neutral-800 shadow-sm flex flex-col h-full overflow-hidden transition-all duration-300 hover:shadow-md">
              <div className="flex items-center justify-between mb-6 shrink-0">
                <div className="flex items-center gap-3 text-slate-400 dark:text-neutral-400">
                  <PieChartIcon size={16} />
                  <span className="text-[10px] font-black uppercase tracking-widest">Global Status Matrix</span>
                </div>
                <button 
                  onClick={() => setIsMatrixExpanded(!isMatrixExpanded)}
                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-neutral-800 text-slate-400 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-100 transition-colors"
                >
                  {isMatrixExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
              </div>
              <div className={`relative mb-8 shrink-0 transition-all duration-500 ${isMatrixExpanded ? 'h-40' : 'h-[22rem]'}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={isMatrixExpanded ? 45 : 90} outerRadius={isMatrixExpanded ? 65 : 120} paddingAngle={4} dataKey="value" stroke="none">
                      {pieData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
                    </Pie>
                    <Tooltip 
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          return (
                            <div className="bg-white dark:bg-neutral-800 p-3 rounded-xl border border-slate-200 dark:border-neutral-700 shadow-xl">
                              <p className="text-xs font-black text-slate-900 dark:text-neutral-100 mb-1">{payload[0].name}</p>
                              <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400">{(payload[0].value as number).toFixed(1)} g</p>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[10px] text-slate-400 dark:text-neutral-400 font-black uppercase tracking-widest">Remaining</span>
                  <span className={`${isMatrixExpanded ? 'text-lg' : 'text-3xl'} font-black text-indigo-600 transition-all duration-500`}>
                    {remainingPercentage.toFixed(1)}%
                  </span>
                </div>
              </div>
              {isMatrixExpanded && (
                <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin animate-in fade-in slide-in-from-top-2 duration-300">
                  {rolls.map(roll => {
                    const used = roll.prints.reduce((a, b) => a + b.weightGrams, 0);
                    const rem = Math.max(0, roll.initialWeightGrams - used);
                    const pct = (rem / roll.initialWeightGrams) * 100;
                    return (
                      <div key={roll.id} className="p-4 rounded-xl border bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 relative group/bar hover:bg-slate-100 dark:hover:bg-neutral-800/80 transition-colors shadow-sm">
                        <div className="flex justify-between items-center mb-2">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: roll.color }} />
                            <span className="text-xs font-bold truncate max-w-[120px] text-slate-900 dark:text-neutral-100">{roll.name}</span>
                          </div>
                          <span className="text-[10px] font-black text-slate-400 dark:text-neutral-400">{pct.toFixed(1)}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full overflow-hidden bg-slate-200 dark:bg-neutral-700 shadow-inner">
                          <div className={`h-full rounded-full transition-all duration-500 ${pct < 20 ? 'bg-red-500' : 'bg-indigo-600'}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3"><Layers className="text-indigo-600" size={24} /><h2 className="text-2xl font-black tracking-tight text-slate-900 dark:text-neutral-100">Filament Repository</h2></div>
        </div>

        {rolls.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center rounded-[32px] border-2 border-dashed bg-white dark:bg-neutral-900 border-slate-200 dark:border-neutral-800 shadow-inner">
             <Package size={48} className="text-slate-200 dark:text-neutral-200 mb-8" /><h2 className="text-2xl font-black mb-3 text-slate-900 dark:text-neutral-100">No Data Detected</h2><button onClick={() => setIsAddingRoll(true)} className="px-10 py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase text-xs shadow-xl transition-transform active:scale-95">Initialize Repository</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {rolls.map(roll => (
              <RollCard 
                key={roll.id} 
                roll={roll} 
                onAddPrint={setActiveRollId} 
                onDeleteRoll={deleteRoll} 
                onViewHistory={setHistoryRollId} 
                onEditRoll={openEditModal}
                onStatusChange={handleStatusChange}
              />
            ))}
          </div>
        )}
      </main>

      {/* Persistent Chatbot UI */}
      <div className="fixed bottom-8 right-8 z-40 flex flex-col items-end">
        {isChatOpen && (
          <div className="mb-6 w-80 sm:w-96 rounded-[24px] shadow-2xl border flex flex-col h-[550px] overflow-hidden bg-white dark:bg-neutral-900 border-slate-200 dark:border-neutral-800 animate-in fade-in slide-in-from-bottom-8 duration-300">
             <div className="p-5 bg-indigo-600 text-white flex justify-between items-center shrink-0">
               <div className="flex items-center gap-3"><Bot size={20} /><span className="font-black text-sm uppercase tracking-widest">Expert Intelligence</span></div>
               <button onClick={() => setIsChatOpen(false)}><X size={20} /></button>
             </div>
             <div className="flex-1 overflow-y-auto p-5 space-y-5 scrollbar-thin">
                {chatMessages.map((msg, idx) => (
                  <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] p-4 rounded-2xl text-sm ${msg.role === 'user' ? 'bg-indigo-600 text-white rounded-tr-none shadow-md' : 'bg-slate-50 dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 text-slate-800 dark:text-neutral-100'}`}>
                      {msg.text}
                    </div>
                  </div>
                ))}
                {isTyping && (
                  <div className="flex justify-start">
                    <div className="bg-slate-50 dark:bg-neutral-800 p-4 rounded-2xl text-slate-400 dark:text-neutral-400">
                      <Loader2 size={16} className="animate-spin" />
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
             </div>
             <form onSubmit={handleChat} className="p-4 border-t flex gap-3 bg-slate-50/50 dark:bg-neutral-800/50 border-slate-200 dark:border-neutral-700">
               <input value={chatInput} onChange={e => setChatInput(e.target.value)} placeholder="Consult the AI..." className="flex-1 text-sm rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-neutral-900 border-slate-200 dark:border-neutral-700 text-slate-900 dark:text-neutral-100 shadow-sm" />
               <button type="submit" className="p-3 bg-indigo-600 text-white rounded-xl active:scale-90 transition-transform shadow-lg"><Send size={20} /></button>
             </form>
          </div>
        )}
        <button onClick={() => setIsChatOpen(!isChatOpen)} className="bg-indigo-600 text-white p-5 rounded-2xl shadow-2xl hover:scale-110 transition-all flex items-center justify-center">
          {isChatOpen ? <X size={24} /> : <MessageSquare size={24} />}
        </button>
      </div>

      {/* Modals with theme support */}
      {isAddingRoll && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-neutral-900/60 backdrop-blur-md">
          <div className="rounded-[32px] shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-300 bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100">
            <div className="px-8 py-6 border-b flex justify-between items-center bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-800">
              <h3 className="text-xl font-black tracking-tight">{editingRollId ? 'Update Identity' : 'Register Roll'}</h3>
              <button onClick={closeRollModal} className="text-slate-400 dark:text-neutral-400 hover:text-red-500 transition-colors"><X size={20} /></button>
            </div>
            <form onSubmit={handleCreateOrUpdateRoll} className="p-8 space-y-5">
              <input required placeholder="Nickname/Title" className="w-full px-5 py-3 rounded-2xl border font-bold bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-900 dark:text-neutral-100" value={newRoll.name} onChange={e => setNewRoll({...newRoll, name: e.target.value})} />
              <div className="grid grid-cols-2 gap-4">
                <input required placeholder="Brand" className="w-full px-5 py-3 rounded-2xl border font-bold bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-900 dark:text-neutral-100" value={newRoll.brand} onChange={e => setNewRoll({...newRoll, brand: e.target.value})} />
                <select className="w-full px-5 py-3 rounded-2xl border font-bold bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-900 dark:text-neutral-100" value={newRoll.material} onChange={e => setNewRoll({...newRoll, material: e.target.value as MaterialType})}>
                  {MATERIALS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                 <div>
                   <label className="block text-[8px] font-black uppercase text-slate-400 dark:text-neutral-400 mb-1 ml-1 tracking-widest">Net Capacity (g)</label>
                   <input type="number" className="w-full px-4 py-2 rounded-xl border font-bold bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-900 dark:text-neutral-100" value={newRoll.initialWeight} onChange={e => setNewRoll({...newRoll, initialWeight: parseInt(e.target.value) || 0})} />
                 </div>
                 <div>
                   <label className="block text-[8px] font-black uppercase text-slate-400 dark:text-neutral-400 mb-1 ml-1 tracking-widest">Total Cost ($)</label>
                   <input type="number" step="0.01" required className="w-full px-4 py-2 rounded-xl border font-bold bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-900 dark:text-neutral-100" value={newRoll.cost} onChange={e => setNewRoll({...newRoll, cost: parseFloat(e.target.value) || 0})} />
                 </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-1">
                  <label className="block text-[8px] font-black uppercase text-slate-400 dark:text-neutral-400 mb-1 ml-1 tracking-widest">Hue Picker</label>
                  <input type="color" className="h-[44px] w-full p-1 bg-transparent cursor-pointer rounded-xl border border-slate-200 dark:border-neutral-700" value={newRoll.color} onChange={e => setNewRoll({...newRoll, color: e.target.value})} />
                </div>
                <div className="col-span-1">
                  <label className="block text-[8px] font-black uppercase text-slate-400 dark:text-neutral-400 mb-1 ml-1 tracking-widest">Purchase Date</label>
                  <input type="date" required className="w-full px-4 py-2 rounded-xl border font-bold bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-900 dark:text-neutral-100" value={newRoll.purchaseDate} onChange={e => setNewRoll({...newRoll, purchaseDate: e.target.value})} />
                </div>
              </div>
              <div className="col-span-2">
                <label className="block text-[8px] font-black uppercase text-slate-400 dark:text-neutral-400 mb-1 ml-1 tracking-widest">Initial Status</label>
                <select className="w-full px-5 py-3 rounded-2xl border font-bold bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-900 dark:text-neutral-100" value={newRoll.status} onChange={e => setNewRoll({...newRoll, status: e.target.value as RollStatus})}>
                  <option value="Online">Online</option>
                  <option value="Stored">Stored</option>
                  <option value="Archived">Archived</option>
                  <option value="Offline">Offline</option>
                </select>
              </div>
              <button type="submit" className="w-full py-5 bg-indigo-600 text-white rounded-[20px] font-black uppercase text-xs shadow-xl active:scale-95 transition-transform">Commit Log</button>
            </form>
          </div>
        </div>
      )}

      {activeRollId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-neutral-900/60 backdrop-blur-md">
          <div className="rounded-[32px] shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-300 bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100">
            <div className="px-8 py-6 border-b flex justify-between items-center bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-800">
              <h3 className="text-xl font-black tracking-tight">Register Cycle</h3>
              <button onClick={() => setActiveRollId(null)} className="text-slate-400 dark:text-neutral-400 hover:text-red-500 transition-colors"><X size={20} /></button>
            </div>
            <form onSubmit={handleAddPrint} className="p-8 space-y-6">
              <input required placeholder="Job Identity" className="w-full px-5 py-3 rounded-2xl border font-bold bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-900 dark:text-neutral-100" value={newPrint.name} onChange={e => setNewPrint({...newPrint, name: e.target.value})} />
              <div className="grid grid-cols-2 gap-4">
                <input type="date" required className="w-full px-5 py-3 rounded-2xl border font-bold bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-900 dark:text-neutral-100" value={newPrint.date} onChange={e => setNewPrint({...newPrint, date: e.target.value})} />
                <div className="flex gap-2">
                  <input type="number" placeholder="H" className="w-full px-3 py-3 rounded-2xl border font-bold text-center bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-900 dark:text-neutral-100" value={newPrint.durationHours} onChange={e => setNewPrint({...newPrint, durationHours: e.target.value})} />
                  <input type="number" placeholder="M" className="w-full px-3 py-3 rounded-2xl border font-bold text-center bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-900 dark:text-neutral-100" value={newPrint.durationMinutes} onChange={e => setNewPrint({...newPrint, durationMinutes: e.target.value})} />
                </div>
              </div>
              <div className="p-5 rounded-3xl relative overflow-hidden group shadow-inner bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-900">
                <textarea placeholder="AI Inference: Describe the job details..." className="w-full px-4 py-4 text-sm rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none h-24 bg-white dark:bg-neutral-900 border-slate-200 dark:border-neutral-800 text-slate-900 dark:text-neutral-100" value={newPrint.description} onChange={e => setNewPrint({...newPrint, description: e.target.value})} />
                <button type="button" disabled={isEstimating || !newPrint.description} onClick={handleEstimateWeight} className="mt-3 px-5 py-2.5 bg-indigo-600 text-white text-[10px] font-black uppercase rounded-xl flex items-center gap-2 shadow-lg disabled:opacity-50">
                  {isEstimating ? <Loader2 className="animate-spin" size={14} /> : <Sparkles size={14} />}
                  Estimate Weight
                </button>
              </div>
              <input required type="number" step="0.1" placeholder="Verified Mass (g)" className="w-full px-5 py-4 rounded-2xl border focus:outline-none focus:ring-2 focus:ring-indigo-500 text-lg font-black bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-900 dark:text-neutral-100" value={newPrint.weight} onChange={e => setNewPrint({...newPrint, weight: e.target.value})} />
              <button type="submit" className="w-full py-5 bg-indigo-600 text-white rounded-[20px] font-black uppercase text-xs shadow-xl active:scale-95 transition-transform">Save Cycle</button>
            </form>
          </div>
        </div>
      )}

      {historyRollId && currentRoll && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-neutral-900/60 backdrop-blur-md">
          <div className="rounded-[32px] shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-8 duration-400 bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100">
            <div className="px-8 py-7 border-b flex justify-between items-center bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-800">
              <div>
                <h3 className="text-xl font-black tracking-tight">Job Matrix: {currentRoll.name}</h3>
                <p className="text-[10px] font-black text-slate-400 dark:text-neutral-400 uppercase tracking-widest mt-1">Lifecycle Insights • Total Expenditure Logging</p>
              </div>
              <button onClick={() => setHistoryRollId(null)} className="text-slate-400 dark:text-neutral-400 hover:text-red-500 transition-colors"><X size={20} /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-8 space-y-3 scrollbar-thin">
              {currentRoll.prints.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-24 text-center">
                   <AlertCircle size={36} className="text-amber-500 mb-6" /><h4 className="text-xl font-black mb-2">Zero Cycles Found</h4>
                </div>
              ) : (
                currentRoll.prints.map(print => (
                  <div key={print.id} className="flex items-center justify-between p-4 rounded-2xl border bg-slate-50 dark:bg-neutral-800/50 border-slate-200 dark:border-neutral-700 hover:bg-slate-100 dark:hover:bg-neutral-800 transition-all shadow-sm">
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] font-black text-slate-400 dark:text-neutral-400 uppercase tracking-widest">{new Date(print.date).toLocaleDateString()}</span>
                      <span className="text-sm font-black">{print.name}</span>
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 text-[10px] font-black text-emerald-600 dark:text-emerald-500 uppercase">
                          <DollarSign size={10} /> ${calculatePrintCost(print.weightGrams, currentRoll.initialWeightGrams, currentRoll.cost).toFixed(2)}
                        </div>
                        {print.durationMinutes !== undefined && print.durationMinutes > 0 && (
                          <div className="flex items-center gap-1 text-[10px] font-black text-amber-600 dark:text-amber-500 uppercase">
                            <Clock size={10} /> {Math.floor(print.durationMinutes / 60)}h {print.durationMinutes % 60}m
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <span className="text-base font-black text-indigo-600 tracking-tighter">{print.weightGrams}g</span>
                      <button onClick={() => deletePrint(currentRoll.id, print.id)} className="p-2 text-slate-300 dark:text-neutral-600 hover:text-red-500 transition-colors"><Trash2 size={16} /></button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="px-8 py-6 border-t flex justify-between items-center bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-800">
              <div className="flex flex-col">
                 <span className="text-[10px] font-black uppercase text-slate-500 dark:text-neutral-400 tracking-widest">Aggregate Cost</span>
                 <span className="text-2xl font-black text-emerald-600 dark:text-emerald-500 tracking-tighter">
                   ${currentRoll.prints.reduce((acc, p) => acc + calculatePrintCost(p.weightGrams, currentRoll.initialWeightGrams, currentRoll.cost), 0).toFixed(2)}
                 </span>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-[10px] font-black uppercase text-slate-500 dark:text-neutral-400 tracking-widest">Cumulative Mass</span>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-black text-indigo-600">{currentRoll.prints.reduce((a, b) => a + b.weightGrams, 0).toFixed(1)}</span>
                  <span className="text-[10px] font-black text-slate-400 dark:text-neutral-400 uppercase tracking-widest">GRAMS</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {isPrinterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-neutral-900/60 backdrop-blur-md">
          <div className="rounded-[32px] shadow-2xl w-full max-w-md overflow-hidden bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-2xl">
            <div className="px-8 py-6 border-b flex justify-between items-center bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-800">
              <h3 className="text-xl font-black tracking-tight">Machine Setup</h3>
              <button onClick={() => setIsPrinterModalOpen(false)} className="text-slate-400 dark:text-neutral-400 hover:text-red-500 transition-colors"><X size={20} /></button>
            </div>
            <form onSubmit={handleUpdatePrinter} className="p-8 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-[10px] font-black uppercase text-slate-500 dark:text-neutral-400 mb-2 tracking-widest">Device Identity</label>
                  <input required className="w-full px-5 py-3 rounded-2xl border font-bold bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-900 dark:text-neutral-100" value={printerForm.name} onChange={e => setPrinterForm({...printerForm, name: e.target.value})} />
                </div>
                <div><label className="block text-[10px] font-black uppercase text-slate-500 dark:text-neutral-400 mb-2 tracking-widest">Model Class</label><input required className="w-full px-5 py-3 rounded-2xl border font-bold bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-900 dark:text-neutral-100" value={printerForm.model} onChange={e => setPrinterForm({...printerForm, model: e.target.value})} /></div>
                <div><label className="block text-[10px] font-black uppercase text-slate-500 dark:text-neutral-400 mb-2 tracking-widest">Year</label><input required className="w-full px-5 py-3 rounded-2xl border font-bold bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 text-slate-900 dark:text-neutral-100" value={printerForm.year} onChange={e => setPrinterForm({...printerForm, year: e.target.value})} /></div>
              </div>
              <button type="submit" className="w-full py-5 bg-indigo-600 text-white rounded-[20px] font-black uppercase text-xs shadow-xl active:scale-95 transition-transform">Save Setup</button>
            </form>
          </div>
        </div>
      )}

      {isSyncModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-neutral-900/60 backdrop-blur-md">
          <div className="rounded-[32px] shadow-2xl w-full max-w-md overflow-hidden bg-white dark:bg-neutral-900 text-slate-900 dark:text-neutral-100 shadow-2xl">
            <div className="px-8 py-6 bg-indigo-600 text-white flex justify-between items-center shadow-md">
              <div className="flex items-center gap-3"><Cloud size={24} /><h3 className="text-xl font-black tracking-tight">Cloud Controls</h3></div>
              <button onClick={() => setIsSyncModalOpen(false)}><X size={20} /></button>
            </div>
            <div className="p-8 space-y-8">
              <div className="grid grid-cols-2 gap-4">
                <button onClick={exportManifest} className="flex flex-col items-center justify-center p-6 border rounded-3xl bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 hover:border-indigo-500 dark:hover:border-indigo-500 transition-all group shadow-sm">
                  <Download className="text-indigo-600 mb-3 group-hover:scale-110 transition-transform" size={32} /><span className="text-xs font-black uppercase tracking-widest text-slate-600 dark:text-neutral-400">Export JSON</span>
                </button>
                <label className="flex flex-col items-center justify-center p-6 border rounded-3xl bg-slate-50 dark:bg-neutral-800 border-slate-200 dark:border-neutral-700 hover:border-emerald-500 dark:hover:border-emerald-500 transition-all cursor-pointer group shadow-sm">
                  <Upload className="text-emerald-600 mb-3 group-hover:scale-110 transition-transform" size={32} /><span className="text-xs font-black uppercase tracking-widest text-slate-600 dark:text-neutral-400">Import JSON</span>
                  <input type="file" accept=".json" className="hidden" onChange={importManifest} />
                </label>
              </div>
              <div className="flex flex-col gap-3">
                <button onClick={generateIntelligenceReport} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase text-xs flex items-center justify-center gap-3 shadow-lg hover:bg-indigo-700 transition-all disabled:opacity-50">
                  {isAnalyzing ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />}
                  Generate Analysis
                </button>
                {aiReport && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 text-xs text-slate-700 dark:text-neutral-300 max-h-40 overflow-y-auto scrollbar-thin shadow-inner">
                    {aiReport}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
