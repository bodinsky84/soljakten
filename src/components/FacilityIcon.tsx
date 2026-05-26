import React from 'react';

export const FacilityIcon = ({ icon, label, active }: { icon: React.ReactNode, label: string, active: boolean }) => (
  <div className={`flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all ${active ? 'bg-sky-600 border-sky-600 text-white shadow-lg shadow-sky-600/30' : 'bg-white border-slate-100 text-slate-400 hover:border-sky-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-500 dark:hover:border-sky-600'}`}>
    {icon}
    <span className="text-[8px] font-black uppercase tracking-widest">{label}</span>
  </div>
);
