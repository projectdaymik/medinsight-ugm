/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { History, ArrowRight, Eye, PenTool, FileUp, LogIn, BellRing } from 'lucide-react';
import { AuditTrailEntry } from '../types/medinsight';

interface RecentActivityStripProps {
  entries: AuditTrailEntry[];
  onViewAll: () => void;
  onOpenPatientById: (patientId: string) => void;
}

export const RecentActivityStrip: React.FC<RecentActivityStripProps> = ({
  entries,
  onViewAll,
  onOpenPatientById,
}) => {
  const recent = entries.slice(0, 5);

  const getIcon = (type: AuditTrailEntry['actionType']) => {
    switch (type) {
      case 'melihat':
        return <Eye className="w-3.5 h-3.5 text-purple-600 shrink-0" />;
      case 'mengunggah':
        return <FileUp className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
      case 'reminder':
        return <BellRing className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
      case 'masuk':
      case 'ganti_peran':
      case 'keluar':
        return <LogIn className="w-3.5 h-3.5 text-slate-600 shrink-0" />;
      default:
        return <PenTool className="w-3.5 h-3.5 text-blue-600 shrink-0" />;
    }
  };

  return (
    <div className="glass-panel overflow-hidden">
      <div className="px-4 py-3 border-b border-blue-200/50 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-blue-500/12 border border-blue-300/50 flex items-center justify-center shrink-0">
            <History className="w-3.5 h-3.5 text-blue-600" />
          </span>
          <h3 className="font-bold text-sm text-slate-900">
            Aktivitas Terbaru
          </h3>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="text-xs font-semibold text-blue-700 hover:text-blue-800 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Lihat Semua ({entries.length})</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="divide-y divide-blue-100/70">
        {recent.map((entry) => (
          <div
            key={entry.id}
            className="px-4 py-2.5 grid grid-cols-1 md:grid-cols-[minmax(210px,1.4fr)_110px_165px_minmax(190px,1.3fr)_125px] md:items-center gap-y-1 md:gap-x-4 text-xs hover:bg-blue-500/[0.05] transition"
          >
            <div className="flex items-center gap-2 min-w-0">
              {getIcon(entry.actionType)}
              <span
                className="font-semibold text-slate-900 truncate"
                title={entry.actorName}
              >
                {entry.actorName}
              </span>
            </div>

            <div className="text-slate-600 truncate pl-5.5 md:pl-0">
              {entry.actorRoleLabel}
            </div>

            <div
              className="font-medium text-blue-700 truncate pl-5.5 md:pl-0"
              title={entry.actionLabel}
            >
              {entry.actionLabel}
            </div>

            <div className="min-w-0 pl-5.5 md:pl-0">
              {entry.targetType === 'berkas_rm' && entry.targetId ? (
                <button
                  type="button"
                  onClick={() => onOpenPatientById(entry.targetId!)}
                  title={entry.targetLabel}
                  className="text-slate-800 hover:text-blue-700 hover:underline font-medium cursor-pointer truncate block max-w-full text-left"
                >
                  {entry.targetLabel}
                </button>
              ) : (
                <span
                  className="text-slate-700 truncate block"
                  title={entry.targetLabel}
                >
                  {entry.targetLabel}
                </span>
              )}
            </div>

            <div className="font-mono-numbers text-[11px] text-slate-500 pl-5.5 md:pl-0 md:text-right whitespace-nowrap">
              {entry.timestamp}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
