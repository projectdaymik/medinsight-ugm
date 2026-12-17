/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Search,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Eye,
  FileUp,
  PenTool,
  Lock,
  FileText,
} from 'lucide-react';
import {
  PatientAuditRecord,
  AuditStatus,
  UserRole,
} from '../types/medinsight';
import { getStatusLabel, getStatusTextClass } from '../utils/permissions';

interface MiddleSectionProps {
  patients: PatientAuditRecord[];
  onReviewPatient: (patient: PatientAuditRecord) => void;
  statusFilter: 'all' | AuditStatus;
  onChangeStatusFilter: (status: 'all' | AuditStatus) => void;
  userRole: UserRole;
  onOpenUpload?: () => void;
}

export const MiddleSection: React.FC<MiddleSectionProps> = ({
  patients,
  onReviewPatient,
  statusFilter,
  onChangeStatusFilter,
  userRole,
  onOpenUpload,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredPatients = patients.filter((p) => {
    const matchesStatus =
      statusFilter === 'all'
        ? true
        : statusFilter === 'lengkap'
        ? p.status === 'lengkap'
        : p.status !== 'lengkap';
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      p.patientName.toLowerCase().includes(q) ||
      p.rmNumber.toLowerCase().includes(q) ||
      p.dpjpName.toLowerCase().includes(q) ||
      p.primaryICD10.code.toLowerCase().includes(q) ||
      p.primaryICD10.description.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const renderStatus = (status: AuditStatus) => {
    const isLengkap = status === 'lengkap';
    const Icon = isLengkap ? CheckCircle2 : XCircle;
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${getStatusTextClass(
          status
        )}`}
      >
        <Icon className="w-3.5 h-3.5 shrink-0" />
        <span>{getStatusLabel(status)}</span>
      </span>
    );
  };

  return (
    <div className="glass-panel overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-blue-100/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-sm text-slate-900">
            Daftar Berkas Pasien
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 font-mono-numbers">
            Menampilkan {filteredPatients.length} dari {patients.length} pasien
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {/* Search */}
          <div className="relative sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-blue-500/70" />
            <input
              type="text"
              placeholder="Cari No RM, nama, dokter..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="glass-input w-full pl-8 pr-3 py-1.5 text-xs"
            />
          </div>

          {/* Filter Tabs */}
          <div className="glass-segmented flex items-center gap-1 overflow-x-auto">
            {[
              { id: 'all' as const, label: 'Semua' },
              { id: 'belum_diisi' as const, label: 'Belum Lengkap' },
              { id: 'lengkap' as const, label: 'Lengkap' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeStatusFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition ${
                  statusFilter === tab.id
                    ? 'bg-white/95 text-blue-950 font-semibold shadow-sm'
                    : 'text-slate-600 hover:text-blue-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {userRole === 'rekam_medis' && onOpenUpload && (
            <button
              type="button"
              onClick={onOpenUpload}
              className="glass-btn-primary px-3 py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>Upload Berkas</span>
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-blue-500/[0.06] border-b border-blue-200/60 text-blue-950 font-semibold text-[11px]">
            <tr>
              <th className="py-2.5 px-4">No RM & Pasien</th>
              <th className="py-2.5 px-3">Ruangan & Dokter</th>
              <th className="py-2.5 px-3">Diagnosis</th>
              <th className="py-2.5 px-3 text-center">File</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-blue-100/60">
            {filteredPatients.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-500 text-xs">
                  Tidak ada berkas yang cocok dengan pencarian.
                </td>
              </tr>
            ) : (
              filteredPatients.map((patient) => {
                const isDoctorLocked =
                  userRole === 'dokter' && patient.status === 'lengkap';
                const isDoctorEditable =
                  userRole === 'dokter' && patient.status !== 'lengkap';
                const isReadOnlyUser = userRole === 'manajemen';

                return (
                  <tr
                    key={patient.id}
                    className="hover:bg-blue-500/[0.05] transition"
                  >
                    <td className="py-3 px-4">
                      <div className="font-mono-numbers font-bold text-slate-900">
                        {patient.rmNumber}
                      </div>
                      <div className="font-medium text-slate-800 mt-0.5">
                        {patient.patientName}
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-800">
                        {patient.roomWard}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {patient.dpjpName}
                      </div>
                    </td>

                    <td className="py-3 px-3 max-w-[260px]">
                      <div className="text-slate-800 truncate" title={patient.primaryICD10.description}>
                        <span className="font-mono-numbers font-semibold text-blue-700 mr-1.5">
                          {patient.primaryICD10.code}
                        </span>
                        {patient.primaryICD10.description}
                      </div>
                    </td>

                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 font-mono-numbers text-slate-700">
                        <FileText className="w-3.5 h-3.5 text-slate-400" />
                        {patient.uploadedFiles.length}
                      </span>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      {renderStatus(patient.status)}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {isReadOnlyUser ? (
                        <button
                          type="button"
                          onClick={() => onReviewPatient(patient)}
                          className="glass-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 font-semibold text-xs cursor-pointer whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Lihat</span>
                        </button>
                      ) : isDoctorLocked ? (
                        <button
                          type="button"
                          onClick={() => onReviewPatient(patient)}
                          className="glass-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-slate-600 font-medium text-xs cursor-pointer whitespace-nowrap"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Lihat</span>
                        </button>
                      ) : isDoctorEditable ? (
                        <button
                          type="button"
                          onClick={() => onReviewPatient(patient)}
                          className="glass-btn-primary inline-flex items-center gap-1 px-3 py-1.5 font-semibold text-xs cursor-pointer whitespace-nowrap"
                        >
                          <PenTool className="w-3.5 h-3.5" />
                          <span>Lengkapi</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onReviewPatient(patient)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-blue-200/80 bg-blue-500/10 text-blue-700 hover:bg-blue-600 hover:text-white font-semibold text-xs transition cursor-pointer whitespace-nowrap backdrop-blur-sm"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Buka</span>
                        </button>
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
  );
};
