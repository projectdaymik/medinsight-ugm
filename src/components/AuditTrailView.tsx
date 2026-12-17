/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Search, FileSpreadsheet } from 'lucide-react';
import { AuditTrailEntry, UserRole } from '../types/medinsight';

interface AuditTrailViewProps {
  entries: AuditTrailEntry[];
  onOpenPatientById?: (patientId: string) => void;
  isReadOnly?: boolean;
}

export const AuditTrailView: React.FC<AuditTrailViewProps> = ({
  entries,
  onOpenPatientById,
  isReadOnly = false,
}) => {
  const [search, setSearch] = useState('');
  const [actionGroup, setActionGroup] = useState<
    'all' | 'edit_upload' | 'view' | 'auth'
  >('all');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');

  const filtered = entries.filter((entry) => {
    const matchesRole = roleFilter === 'all' || entry.actorRole === roleFilter;

    let matchesAction = true;
    if (actionGroup === 'edit_upload') {
      matchesAction =
        entry.actionType === 'mengedit' ||
        entry.actionType === 'melengkapi' ||
        entry.actionType === 'mengunggah' ||
        entry.actionType === 'menghapus' ||
        entry.actionType === 'risiko' ||
        entry.actionType === 'reminder' ||
        entry.actionType === 'tindak_lanjut';
    } else if (actionGroup === 'view') {
      matchesAction = entry.actionType === 'melihat';
    } else if (actionGroup === 'auth') {
      matchesAction =
        entry.actionType === 'masuk' ||
        entry.actionType === 'ganti_peran' ||
        entry.actionType === 'keluar';
    }

    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      entry.actorName.toLowerCase().includes(q) ||
      entry.targetLabel.toLowerCase().includes(q) ||
      entry.actionLabel.toLowerCase().includes(q) ||
      entry.details.toLowerCase().includes(q);

    return matchesRole && matchesAction && matchesSearch;
  });

  const handleExportCSV = () => {
    const headers = 'Waktu,Pengguna,Peran,Aksi,Sasaran,Keterangan\n';
    const rows = filtered
      .map(
        (e) =>
          `"${e.timestamp}","${e.actorName}","${e.actorRoleLabel}","${e.actionLabel}","${e.targetLabel}","${e.details.replace(/"/g, '""')}"`
      )
      .join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `MedInsight_Riwayat_Aktivitas_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Filters & Export */}
      <div className="glass-panel p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-600 z-10 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, No RM, atau aksi..."
              className="w-full pl-9 pr-3 py-1.5 text-xs glass-input"
            />
          </div>

          <div className="flex items-center gap-1 glass-segmented overflow-x-auto self-start">
            {[
              { id: 'all' as const, label: `Semua (${entries.length})` },
              { id: 'edit_upload' as const, label: 'Edit & Upload' },
              { id: 'view' as const, label: 'Melihat' },
              { id: 'auth' as const, label: 'Masuk & Keluar' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActionGroup(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition ${
                  actionGroup === tab.id
                    ? 'bg-white/95 text-blue-950 font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-start xl:self-auto shrink-0">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
            className="px-3 py-1.5 glass-input text-xs font-medium text-slate-700 cursor-pointer"
          >
            <option value="all">Semua Peran</option>
            <option value="rekam_medis">Rekam Medis</option>
            <option value="dokter">Dokter</option>
            <option value="bidan">Bidan</option>
            <option value="manajemen">Manajemen</option>
          </select>

          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2 glass-btn-secondary text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="glass-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-blue-500/[0.06] border-b border-blue-200/50 text-slate-700 font-semibold text-[11px]">
              <tr>
                <th className="py-3 px-4 whitespace-nowrap">Waktu</th>
                <th className="py-3 px-3">Pengguna</th>
                <th className="py-3 px-3 whitespace-nowrap">Aktivitas</th>
                <th className="py-3 px-4">Detail Informasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blue-100/70">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500 text-xs">
                    Belum ada aktivitas yang cocok.
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => {
                  const canOpenPatient =
                    entry.targetType === 'berkas_rm' &&
                    Boolean(entry.targetId) &&
                    Boolean(onOpenPatientById);

                  return (
                    <tr key={entry.id} className="hover:bg-blue-500/[0.06] transition">
                      <td className="py-3 px-4 font-mono-numbers text-slate-600 whitespace-nowrap align-top">
                        {entry.timestamp}
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="font-semibold text-slate-900">
                          {entry.actorName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {entry.actorRoleLabel}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap align-top">
                        <span className="font-semibold text-blue-700">
                          {entry.actionLabel}
                        </span>
                      </td>
                      <td className="py-3 px-4 align-top max-w-md">
                        <div>
                          {canOpenPatient ? (
                            <button
                              type="button"
                              onClick={() => onOpenPatientById!(entry.targetId!)}
                              className="font-semibold text-slate-800 hover:text-blue-700 hover:underline text-left cursor-pointer"
                            >
                              {entry.targetLabel}
                            </button>
                          ) : (
                            <span className="font-semibold text-slate-800">
                              {entry.targetLabel}
                            </span>
                          )}
                        </div>
                        {entry.details && (
                          <div className="mt-0.5 text-slate-600 leading-relaxed">
                            {entry.details}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
