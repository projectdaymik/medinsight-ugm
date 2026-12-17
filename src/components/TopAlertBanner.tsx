/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BellRing, ArrowRight } from 'lucide-react';
import { PatientAuditRecord } from '../types/medinsight';

interface TopAlertBannerProps {
  urgentRecords: PatientAuditRecord[];
  onFilterUrgent: () => void;
  isFiltered: boolean;
}

export const TopAlertBanner: React.FC<TopAlertBannerProps> = ({
  urgentRecords,
  onFilterUrgent,
  isFiltered: _isFiltered,
}) => {
  if (urgentRecords.length === 0) return null;

  return (
    <div
      className="bg-white/75 backdrop-blur-xl border border-amber-200/70 border-l-4 border-l-amber-400 rounded-2xl shadow-[0_8px_24px_-8px_rgba(30,64,175,0.12),inset_0_1px_1px_rgba(255,255,255,0.9)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      role="alert"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="relative w-8 h-8 rounded-xl bg-amber-50/90 border border-amber-200/80 flex items-center justify-center shrink-0">
          <BellRing className="w-4 h-4 text-amber-600" />
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white"
          />
        </div>
        <div className="text-xs text-slate-700 flex items-center flex-wrap gap-x-2 gap-y-1">
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200/80 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
            Reminder
          </span>
          <span>
            <strong className="font-mono-numbers font-semibold text-slate-900">
              {urgentRecords.length} berkas
            </strong>{' '}
            <span className="text-slate-600 font-medium">
              mendekati batas waktu 24 jam.
            </span>
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onFilterUrgent}
        className="px-3.5 py-1.5 rounded-xl bg-white/90 hover:bg-blue-50/90 text-slate-700 hover:text-blue-700 border border-slate-200/90 hover:border-blue-300/80 shadow-xs text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 self-start sm:self-auto"
      >
        <span>Tampilkan</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
