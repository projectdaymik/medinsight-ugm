/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ChevronRight, Plus, X, Eye, ArrowRight } from 'lucide-react';
import { RiskRegisterItem } from '../types/medinsight';
import { getRiskStatusLabel } from '../utils/permissions';

interface RiskRegisterTableProps {
  risks: RiskRegisterItem[];
  onAddRisk?: (risk: Omit<RiskRegisterItem, 'id'>) => void;
  onUpdateRiskStatus?: (
    id: string,
    newStatus: 'Open' | 'In Progress' | 'Resolved'
  ) => void;
  onViewRisk?: (risk: RiskRegisterItem) => void;
  onViewAll?: () => void;
  compact?: boolean;
  canEdit?: boolean;
}

export const RiskRegisterTable: React.FC<RiskRegisterTableProps> = ({
  risks,
  onAddRisk,
  onUpdateRiskStatus,
  onViewRisk,
  onViewAll,
  compact = false,
  canEdit = true,
}) => {
  const [selectedRisk, setSelectedRisk] = useState<RiskRegisterItem | null>(
    null
  );
  const [showAddModal, setShowAddModal] = useState(false);
  const [filterLevel, setFilterLevel] = useState<'all' | 'tinggi'>('all');

  const [newUnit, setNewUnit] = useState('');
  const [newStandard, setNewStandard] = useState('MRMIK 5');
  const [newDesc, setNewDesc] = useState('');
  const [newLevel, setNewLevel] = useState<'Tinggi' | 'Sedang' | 'Rendah'>(
    'Tinggi'
  );
  const [newMitigation, setNewMitigation] = useState('');

  const filteredRisks = risks.filter((r) => {
    if (filterLevel === 'all') return true;
    return r.riskLevel.toLowerCase() === 'tinggi';
  });

  const visibleRisks = compact ? filteredRisks.slice(0, 5) : filteredRisks;

  const getLevelTextClass = (level: 'Tinggi' | 'Sedang' | 'Rendah') => {
    switch (level) {
      case 'Tinggi':
        return 'text-red-700 font-semibold';
      case 'Sedang':
        return 'text-amber-700 font-semibold';
      case 'Rendah':
        return 'text-emerald-700 font-semibold';
    }
  };

  const getStatusTextClass = (status: RiskRegisterItem['status']) => {
    switch (status) {
      case 'Open':
        return 'text-red-700 font-medium';
      case 'In Progress':
        return 'text-blue-700 font-medium';
      case 'Resolved':
        return 'text-emerald-700 font-medium';
    }
  };

  const handleCreateRisk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUnit.trim() || !newDesc.trim()) return;

    if (onAddRisk) {
      onAddRisk({
        unit: newUnit.trim(),
        starkesStandard: newStandard,
        standardDescription: 'Temuan Mutu Pelayanan',
        riskDescription: newDesc.trim(),
        potentialImpact: 'Berpotensi memengaruhi mutu berkas dan layanan',
        riskLevel: newLevel,
        mitigationPlan:
          newMitigation.trim() || 'Tindak lanjut bersama unit terkait',
        pic: 'Tim Rekam Medis & Mutu',
        targetCompletion: '30 November 2026',
        status: 'Open',
      });
    }

    setShowAddModal(false);
    setNewUnit('');
    setNewDesc('');
    setNewMitigation('');
  };

  return (
    <div className="glass-panel overflow-hidden h-full flex flex-col justify-between">
      <div>
        {/* Header */}
        <div className="p-4 border-b border-blue-200/50 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-sm text-slate-900 whitespace-nowrap">
            Daftar Risiko
          </h3>

          <div className="flex items-center gap-2">
            <div className="flex items-center glass-segmented text-[11px]">
              <button
                type="button"
                onClick={() => setFilterLevel('all')}
                className={`px-2.5 py-0.5 rounded-lg font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                  filterLevel === 'all'
                    ? 'bg-white/95 text-blue-950 font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua ({risks.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterLevel('tinggi')}
                className={`px-2.5 py-0.5 rounded-lg font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                  filterLevel === 'tinggi'
                    ? 'bg-white/95 text-red-700 font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tinggi ({risks.filter((r) => r.riskLevel === 'Tinggi').length})
              </button>
            </div>

            {canEdit ? (
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-1 px-3 py-1.5 glass-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 whitespace-nowrap shrink-0">
                <Eye className="w-3.5 h-3.5" />
                <span>Lihat</span>
              </span>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-blue-500/[0.06] border-b border-blue-200/50 text-slate-700 font-semibold text-[11px]">
              <tr>
                <th className="py-2.5 px-4">Standar</th>
                <th className="py-2.5 px-3">Masalah & Unit</th>
                <th className="py-2.5 px-3">Tingkat</th>
                {!compact && <th className="py-2.5 px-3">Status</th>}
                <th className="py-2.5 px-4 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blue-100/70">
              {visibleRisks.map((risk) => (
                <tr
                  key={risk.id}
                  onClick={() => {
                    setSelectedRisk(risk);
                    onViewRisk?.(risk);
                  }}
                  className="hover:bg-blue-500/[0.07] transition cursor-pointer"
                >
                  <td className="py-3 px-4 whitespace-nowrap align-top">
                    <span className="font-mono-numbers font-bold text-slate-900">
                      {risk.starkesStandard}
                    </span>
                  </td>
                  <td className="py-3 px-3 max-w-[220px]">
                    <div className="text-slate-800 font-medium truncate">
                      {risk.riskDescription}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {risk.unit}
                    </div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className={getLevelTextClass(risk.riskLevel)}>
                      {risk.riskLevel}
                    </span>
                  </td>
                  {!compact && (
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={getStatusTextClass(risk.status)}>
                        {getRiskStatusLabel(risk.status)}
                      </span>
                    </td>
                  )}
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <ChevronRight className="w-4 h-4 text-blue-400 inline" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {compact && onViewAll && (
        <div className="px-4 py-3 border-t border-blue-200/50 flex items-center justify-between text-xs">
          <span className="text-slate-600">
            Menampilkan {visibleRisks.length} dari {filteredRisks.length} temuan
          </span>
          <button
            type="button"
            onClick={onViewAll}
            className="font-semibold text-blue-700 hover:text-blue-800 flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <span>Semua Risiko</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Modal Detail */}
      {selectedRisk && (
        <div className="fixed inset-0 bg-[#0A1931]/45 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="glass-modal max-w-lg w-full p-5 text-xs space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-blue-200/50">
              <div>
                <div className="text-[11px] text-slate-500">
                  {selectedRisk.unit} ·{' '}
                  <span className={getLevelTextClass(selectedRisk.riskLevel)}>
                    Risiko {selectedRisk.riskLevel}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 font-mono-numbers mt-0.5">
                  {selectedRisk.starkesStandard}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRisk(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-blue-500/10 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-slate-700">
              <div>
                <div className="text-[11px] text-slate-500">Temuan</div>
                <div className="text-slate-900 font-medium mt-0.5 leading-relaxed">
                  {selectedRisk.riskDescription}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500">
                  Rencana Perbaikan
                </div>
                <div className="text-slate-800 mt-0.5 leading-relaxed">
                  {selectedRisk.mitigationPlan}
                </div>
              </div>

              {canEdit ? (
                <div className="pt-2 border-t border-blue-100/80 flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-700">Status:</span>
                  <div className="flex items-center gap-1 glass-segmented">
                    {(['Open', 'In Progress', 'Resolved'] as const).map((st) => (
                      <button
                        type="button"
                        key={st}
                        onClick={() => {
                          onUpdateRiskStatus?.(selectedRisk.id, st);
                          setSelectedRisk({ ...selectedRisk, status: st });
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                          selectedRisk.status === st
                            ? 'bg-white/95 text-blue-950 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {getRiskStatusLabel(st)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="pt-2 border-t border-blue-100/80 flex items-center justify-between">
                  <span className="text-slate-500">Status:</span>
                  <span className={getStatusTextClass(selectedRisk.status)}>
                    {getRiskStatusLabel(selectedRisk.status)}
                  </span>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-blue-200/50 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedRisk(null)}
                className="px-4 py-1.5 glass-btn-primary text-xs font-semibold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Risk Modal */}
      {canEdit && showAddModal && (
        <div className="fixed inset-0 bg-[#0A1931]/45 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="glass-modal max-w-md w-full p-5 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-blue-200/50">
              <h3 className="font-bold text-sm text-slate-900">
                Tambah Risiko Baru
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-blue-500/10 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRisk} className="space-y-3 mt-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Standar
                  </label>
                  <select
                    value={newStandard}
                    onChange={(e) => setNewStandard(e.target.value)}
                    className="w-full px-2.5 py-2 glass-input text-xs"
                  >
                    <option value="MRMIK 5">MRMIK 5</option>
                    <option value="SKP 1">SKP 1</option>
                    <option value="PAP 2.1">PAP 2.1</option>
                    <option value="PAB 7">PAB 7</option>
                    <option value="MRMIK 13">MRMIK 13</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Tingkat Risiko
                  </label>
                  <select
                    value={newLevel}
                    onChange={(e) =>
                      setNewLevel(
                        e.target.value as 'Tinggi' | 'Sedang' | 'Rendah'
                      )
                    }
                    className="w-full px-2.5 py-2 glass-input text-xs"
                  >
                    <option value="Tinggi">Tinggi</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Rendah">Rendah</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Unit Terkait *
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Ruang Bersalin"
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  required
                  className="w-full px-3 py-2 glass-input text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Deskripsi Risiko *
                </label>
                <textarea
                  rows={2}
                  placeholder="Tuliskan temuan singkat..."
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  required
                  className="w-full px-3 py-2 glass-input text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Rencana Perbaikan (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Langkah perbaikan singkat..."
                  value={newMitigation}
                  onChange={(e) => setNewMitigation(e.target.value)}
                  className="w-full px-3 py-2 glass-input text-xs"
                />
              </div>

              <div className="pt-3 border-t border-blue-200/50 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-1.5 glass-btn-secondary text-xs font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 glass-btn-primary text-xs font-semibold cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
