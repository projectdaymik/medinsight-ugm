/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Clock,
  PenTool,
  CheckCircle2,
  AlertTriangle,
  Lock,
  FileText,
  Search,
  BellRing,
  CheckCheck,
  AlertOctagon,
} from 'lucide-react';
import { PatientAuditRecord, DoctorReminder } from '../types/medinsight';
import {
  formatDeadlineCountdown,
  MAX_REMINDER_LIMIT,
} from '../utils/reminderStorage';

interface DoctorPendingQueueProps {
  patients: PatientAuditRecord[];
  onReviewPatient: (patient: PatientAuditRecord) => void;
  reminders?: DoctorReminder[];
  doctorName?: string;
  onMarkReminderRead?: (reminderId: string) => void;
  onMarkAllRemindersRead?: () => void;
  onOpenFollowUpTab?: () => void;
}

const CHECKLIST_LABELS: Array<{
  key: keyof PatientAuditRecord['auditChecklist'];
  label: string;
}> = [
  { key: 'ringkasanMasukKeluar', label: 'Ringkasan Masuk-Keluar' },
  { key: 'asesmenAwalMedis24Jam', label: 'Asesmen Awal' },
  { key: 'informedConsentLengkap', label: 'Informed Consent' },
  { key: 'laporanOperasiAnestesi', label: 'Laporan Operasi' },
  { key: 'resumeMedisLengkap', label: 'Resume Medis' },
  { key: 'ttdDPJP', label: 'TTD DPJP' },
];

export const DoctorPendingQueue: React.FC<DoctorPendingQueueProps> = ({
  patients,
  onReviewPatient,
  reminders = [],
  doctorName,
  onMarkReminderRead,
  onMarkAllRemindersRead,
  onOpenFollowUpTab,
}) => {
  const [viewMode, setViewMode] = useState<'pending' | 'complete'>('pending');
  const [search, setSearch] = useState('');

  const incompletePatients = patients.filter((p) => p.status !== 'lengkap');
  const completedPatients = patients.filter((p) => p.status === 'lengkap');

  const activeReminders = reminders.filter((r) => {
    const matchingPatient = patients.find((p) => p.id === r.patientId);
    return matchingPatient ? matchingPatient.status !== 'lengkap' : r.patientStatus !== 'lengkap';
  });
  const unreadReminders = activeReminders.filter((r) => !r.isRead);

  const sourceList =
    viewMode === 'pending' ? incompletePatients : completedPatients;

  const filtered = sourceList.filter((p) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      p.patientName.toLowerCase().includes(q) ||
      p.rmNumber.toLowerCase().includes(q) ||
      p.roomWard.toLowerCase().includes(q)
    );
  });

  const handleOpenReminderPatient = (reminder: DoctorReminder) => {
    onMarkReminderRead?.(reminder.id);
    const targetPatient = patients.find((p) => p.id === reminder.patientId);
    if (targetPatient) {
      onReviewPatient(targetPatient);
    }
  };

  return (
    <div className="space-y-4">
      {/* Reminder Notifications from Rekam Medis */}
      {activeReminders.length > 0 && (
        <div className="glass-panel overflow-hidden border-amber-300/75 bg-amber-50/45">
          <div className="px-4 py-3 border-b border-amber-200/60 bg-amber-400/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
                <BellRing className="w-3.5 h-3.5 text-amber-700" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                  <span>Notifikasi Reminder Kelengkapan Berkas</span>
                  {unreadReminders.length > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-bold font-mono-numbers">
                      {unreadReminders.length} baru
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600">
                  Permintaan perbaikan &amp; kelengkapan berkas dari Petugas Rekam Medis untuk{' '}
                  <span className="font-semibold text-slate-800">
                    {doctorName || 'DPJP'}
                  </span>
                  .
                </p>
              </div>
            </div>

            {unreadReminders.length > 0 && onMarkAllRemindersRead && (
              <button
                type="button"
                onClick={onMarkAllRemindersRead}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 glass-btn-secondary text-[11px] font-semibold text-amber-900 border-amber-300/70 self-start sm:self-auto cursor-pointer whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Tandai Semua Dibaca</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-amber-200/45">
            {activeReminders.map((reminder) => {
              const countdown = formatDeadlineCountdown(reminder.deadlineAtIso);
              const latestAttempt = reminder.history[0];

              return (
                <div
                  key={reminder.id}
                  className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                    !reminder.isRead ? 'bg-amber-400/[0.08]' : 'bg-white/35'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      {!reminder.isRead && (
                        <span
                          className="w-2 h-2 rounded-full bg-red-500 shrink-0"
                          title="Belum dibaca"
                        />
                      )}
                      <span className="font-mono-numbers font-bold text-slate-900">
                        {reminder.rmNumber}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-semibold text-slate-900">
                        {reminder.patientName}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-slate-600">{reminder.roomWard}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold font-mono-numbers ${
                          reminder.reminderCount > MAX_REMINDER_LIMIT ||
                          countdown.isOverdue ||
                          latestAttempt?.triggerType === 'auto_overdue'
                            ? 'bg-red-100 text-red-700 border border-red-200'
                            : 'bg-amber-100 text-amber-800 border border-amber-200'
                        }`}
                      >
                        Reminder ke-{reminder.reminderCount}
                        {reminder.reminderCount > MAX_REMINDER_LIMIT
                          ? ' · Perlu Tindak Lanjut'
                          : latestAttempt?.triggerType === 'auto_overdue'
                          ? ' · Otomatis Lewat Batas'
                          : ''}
                      </span>
                      {reminder.reminderCount > MAX_REMINDER_LIMIT &&
                        onOpenFollowUpTab && (
                          <button
                            type="button"
                            onClick={onOpenFollowUpTab}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-bold hover:bg-red-700 transition cursor-pointer"
                          >
                            <AlertOctagon className="w-3 h-3" />
                            <span>Lihat Tindak Lanjut</span>
                          </button>
                        )}
                    </div>

                    <div className="text-[11px] text-slate-700">
                      DPJP: <span className="font-semibold">{reminder.dpjpName}</span>
                      {reminder.missingItems.length > 0 && (
                        <>
                          {' · '}
                          <span className="text-red-700 font-medium">
                            Perlu dilengkapi: {reminder.missingItems.join(', ')}
                          </span>
                        </>
                      )}
                    </div>

                    {reminder.note && (
                      <div className="text-[11px] text-slate-600 italic">
                        &ldquo;{reminder.note}&rdquo;
                      </div>
                    )}

                    <div className="text-[10.5px] text-slate-500 flex items-center gap-3 flex-wrap">
                      <span>
                        Dikirim: <span className="font-mono-numbers">{reminder.sentAt}</span>
                      </span>
                      <span
                        className={`font-semibold font-mono-numbers ${
                          countdown.isOverdue ? 'text-red-700' : 'text-blue-700'
                        }`}
                      >
                        Batas waktu: {reminder.deadlineAt} ({countdown.label})
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenReminderPatient(reminder)}
                    className="px-3.5 py-2 glass-btn-primary font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    <span>Lengkapi</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Queue */}
      <div className="glass-panel overflow-hidden">
        {/* Header & Tabs */}
        <div className="p-4 border-b border-blue-200/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 glass-segmented self-start">
            <button
              type="button"
              onClick={() => setViewMode('pending')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
                viewMode === 'pending'
                  ? 'bg-white/95 text-blue-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Perlu Dilengkapi ({incompletePatients.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('complete')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
                viewMode === 'complete'
                  ? 'bg-white/95 text-blue-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sudah Lengkap ({completedPatients.length})
            </button>
          </div>

          <div className="relative sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari pasien atau No RM..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs glass-input"
            />
          </div>
        </div>

        {/* Queue List */}
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-1.5">
            <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
            <div className="text-sm font-bold text-slate-900">
              {viewMode === 'pending'
                ? 'Semua Berkas Sudah Lengkap'
                : 'Belum Ada Berkas Lengkap'}
            </div>
            <p className="text-xs text-slate-500">
              {viewMode === 'pending'
                ? 'Tidak ada berkas yang perlu diisi saat ini.'
                : 'Berkas yang sudah selesai akan muncul di sini.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-blue-100/70">
            {filtered.map((patient) => {
              const missingItems = CHECKLIST_LABELS.filter(
                (item) => !patient.auditChecklist[item.key]
              );
              const isLocked = patient.status === 'lengkap';
              const patientReminder = activeReminders.find(
                (r) => r.patientId === patient.id
              );

              return (
                <div
                  key={patient.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-blue-500/[0.06] transition"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <span className="font-mono-numbers font-bold text-slate-900">
                        {patient.rmNumber}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-semibold text-slate-900">
                        {patient.patientName}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-slate-500">{patient.roomWard}</span>
                      {patientReminder && !isLocked && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100/90 border border-amber-300/70 text-amber-800 text-[10.5px] font-semibold">
                          <BellRing className="w-3 h-3" />
                          <span>
                            {patientReminder.isRead ? 'Ada Reminder' : 'Reminder Baru'}
                          </span>
                        </span>
                      )}
                    </div>

                    {!isLocked ? (
                      <div className="text-xs text-red-700 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Kurang:{' '}
                          <strong>
                            {missingItems.length > 0
                              ? missingItems.map((m) => m.label).join(', ')
                              : 'Validasi akhir'}
                          </strong>
                        </span>
                      </div>
                    ) : (
                      <div className="text-xs text-emerald-700 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Semua dokumen sudah lengkap</span>
                      </div>
                    )}

                    <div className="text-[11px] text-slate-500 flex items-center gap-3 flex-wrap">
                      {!isLocked && (
                        <span className="inline-flex items-center gap-1 font-mono-numbers">
                          <Clock className="w-3 h-3 text-amber-600" />
                          Sisa {patient.deadlineHoursLeft} jam
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 font-mono-numbers">
                        <FileText className="w-3 h-3 text-slate-400" />
                        {patient.uploadedFiles.length} file
                      </span>
                    </div>
                  </div>

                  {isLocked ? (
                    <button
                      type="button"
                      onClick={() => onReviewPatient(patient)}
                      className="px-3.5 py-2 glass-btn-secondary font-medium text-xs flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Lihat</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (patientReminder) {
                          onMarkReminderRead?.(patientReminder.id);
                        }
                        onReviewPatient(patient);
                      }}
                      className="px-4 py-2 glass-btn-primary font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>Lengkapi</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
