/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  BellRing,
  Clock,
  CheckCircle2,
  AlertTriangle,
  History,
  Send,
  CalendarClock,
  UserCheck,
  AlertOctagon,
  Stethoscope,
  Baby,
} from 'lucide-react';
import {
  AuditChecklist,
  DoctorReminder,
  PatientAuditRecord,
  ReminderTargetRole,
  UserRole,
} from '../types/medinsight';
import {
  formatDeadlineCountdown,
  getAssignedMidwifeName,
  getMissingMidwiferyLabels,
  isReminderCompleteForPatient,
  MAX_REMINDER_LIMIT,
} from '../utils/reminderStorage';
import { getStatusLabel, getStatusTextClass } from '../utils/permissions';
import { countFilledMidwiferyForms } from '../utils/midwiferyTemplates';

interface ReminderProgressModalProps {
  patient: PatientAuditRecord;
  reminder?: DoctorReminder;
  patientReminders?: DoctorReminder[];
  userRole: UserRole;
  onClose: () => void;
  onSendReminder: (
    patient: PatientAuditRecord,
    options?: {
      deadlineAtIso?: string;
      note?: string;
      targetRole?: ReminderTargetRole | 'both';
    }
  ) => void;
  onOpenFollowUpTab?: () => void;
}

const CHECKLIST_LABELS: Record<keyof AuditChecklist, string> = {
  ringkasanMasukKeluar: 'Ringkasan Masuk-Keluar',
  asesmenAwalMedis24Jam: 'Asesmen Awal (<24 Jam)',
  informedConsentLengkap: 'Informed Consent',
  laporanOperasiAnestesi: 'Laporan Operasi',
  resumeMedisLengkap: 'Resume Medis',
  ttdDPJP: 'TTD DPJP',
  kodingAkurat: 'Validasi Kode ICD',
};

function toLocalDatetimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const ReminderProgressModal: React.FC<ReminderProgressModalProps> = ({
  patient,
  reminder,
  patientReminders,
  userRole,
  onClose,
  onSendReminder,
  onOpenFollowUpTab,
}) => {
  const isRekamMedis = userRole === 'rekam_medis';

  const allRemindersForPatient =
    patientReminders && patientReminders.length > 0
      ? patientReminders
      : reminder
      ? [reminder]
      : [];

  const dokterReminder = allRemindersForPatient.find(
    (r) => r.targetRole === 'dokter'
  );
  const bidanReminder = allRemindersForPatient.find(
    (r) => r.targetRole === 'bidan'
  );
  const isDoctorComplete = patient.status === 'lengkap';
  const isBidanComplete =
    countFilledMidwiferyForms(patient.midwiferyRecords) >= 4;

  const [selectedTargetRole, setSelectedTargetRole] =
    useState<ReminderTargetRole>(() => {
      if (userRole === 'bidan') return 'bidan';
      if (reminder?.targetRole) return reminder.targetRole;
      if (isDoctorComplete && !isBidanComplete) return 'bidan';
      return 'dokter';
    });

  const activeReminder =
    allRemindersForPatient.find((r) => r.targetRole === selectedTargetRole) ??
    (selectedTargetRole === reminder?.targetRole ? reminder : undefined);

  const defaultHours = 24;
  const [selectedHours, setSelectedHours] = useState<number>(defaultHours);
  const [customDeadline, setCustomDeadline] = useState<string>(() =>
    toLocalDatetimeInputValue(
      new Date(Date.now() + defaultHours * 60 * 60 * 1000)
    )
  );
  const [note, setNote] = useState<string>(patient.reviewerNotes || '');

  const missingItems =
    selectedTargetRole === 'bidan'
      ? getMissingMidwiferyLabels(patient)
      : (Object.keys(CHECKLIST_LABELS) as Array<keyof AuditChecklist>)
          .filter((key) => !patient.auditChecklist[key])
          .map((key) => CHECKLIST_LABELS[key]);

  const isTargetComplete =
    selectedTargetRole === 'bidan'
      ? countFilledMidwiferyForms(patient.midwiferyRecords) >= 4
      : patient.status === 'lengkap';

  const targetPersonName =
    selectedTargetRole === 'bidan'
      ? activeReminder?.targetName || getAssignedMidwifeName(patient)
      : patient.dpjpName;

  const countdown =
    activeReminder && !isTargetComplete
      ? formatDeadlineCountdown(activeReminder.deadlineAtIso)
      : null;

  const exceedsTwoReminders =
    Boolean(activeReminder) &&
    !isTargetComplete &&
    (activeReminder?.reminderCount ?? 0) > MAX_REMINDER_LIMIT;

  const handlePresetHours = (hours: number) => {
    setSelectedHours(hours);
    setCustomDeadline(
      toLocalDatetimeInputValue(new Date(Date.now() + hours * 60 * 60 * 1000))
    );
  };

  const getDeadlineIso = (): string => {
    const parsed = new Date(customDeadline);
    return Number.isNaN(parsed.getTime())
      ? new Date(Date.now() + selectedHours * 60 * 60 * 1000).toISOString()
      : parsed.toISOString();
  };

  const handleSubmitReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isRekamMedis || isTargetComplete) return;

    onSendReminder(patient, {
      deadlineAtIso: getDeadlineIso(),
      note: note.trim(),
      targetRole: selectedTargetRole,
    });
  };

  const handleSendToBoth = () => {
    if (!isRekamMedis || (isDoctorComplete && isBidanComplete)) return;
    onSendReminder(patient, {
      deadlineAtIso: getDeadlineIso(),
      note: note.trim(),
      targetRole: 'both',
    });
  };

  return (
    <div className="fixed inset-0 bg-[#0A1931]/45 backdrop-blur-md flex items-center justify-center p-4 z-50">
      <div className="glass-modal max-w-xl w-full max-h-[88vh] flex flex-col overflow-hidden text-xs">
        {/* Compact Header */}
        <div className="px-5 py-3.5 border-b border-blue-200/50 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-slate-900 truncate">
                {patient.patientName}
              </h2>
              <span className="font-mono-numbers text-[11px] font-semibold text-slate-500">
                {patient.rmNumber}
              </span>
              <span
                className={`text-[11px] font-semibold ${getStatusTextClass(
                  patient.status
                )}`}
              >
                · {getStatusLabel(patient.status)}
              </span>
              {activeReminder && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold font-mono-numbers border ${
                    exceedsTwoReminders
                      ? 'bg-red-50 border-red-200 text-red-700'
                      : 'bg-blue-50 border-blue-200 text-blue-700'
                  }`}
                >
                  {activeReminder.reminderCount}x Reminder
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 truncate">
              {selectedTargetRole === 'bidan' ? 'Bidan' : 'DPJP'}:{' '}
              <span className="font-medium text-slate-700">
                {targetPersonName}
              </span>{' '}
              · {patient.roomWard}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-blue-500/10 transition cursor-pointer shrink-0"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3.5">
          {/* Role Switcher (Dokter & Bidan) */}
          {userRole !== 'dokter' && userRole !== 'bidan' && (
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-medium text-slate-500">
                Sasaran Reminder
              </span>
              <div className="flex items-center gap-1 glass-segmented">
                <button
                  type="button"
                  onClick={() => setSelectedTargetRole('dokter')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition ${
                    selectedTargetRole === 'dokter'
                      ? 'bg-white/95 text-blue-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Stethoscope className="w-3 h-3 text-emerald-600" />
                  <span>Dokter</span>
                  {isDoctorComplete ? (
                    <span className="text-[10px] text-emerald-700 font-semibold">
                      (Lengkap)
                    </span>
                  ) : (
                    dokterReminder && (
                      <span className="px-1 rounded bg-blue-100 text-blue-800 text-[10px] font-mono-numbers">
                        {dokterReminder.reminderCount}x
                      </span>
                    )
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTargetRole('bidan')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition ${
                    selectedTargetRole === 'bidan'
                      ? 'bg-white/95 text-blue-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Baby className="w-3 h-3 text-rose-600" />
                  <span>Bidan</span>
                  {isBidanComplete ? (
                    <span className="text-[10px] text-emerald-700 font-semibold">
                      (Lengkap)
                    </span>
                  ) : (
                    bidanReminder && (
                      <span className="px-1 rounded bg-rose-100 text-rose-800 text-[10px] font-mono-numbers">
                        {bidanReminder.reminderCount}x
                      </span>
                    )
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Compact >2x Escalation Notice */}
          {exceedsTwoReminders && activeReminder && (
            <div className="px-3.5 py-2.5 rounded-xl bg-red-50/90 border border-red-200/80 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <AlertOctagon className="w-4 h-4 text-red-600 shrink-0" />
                <span className="text-[11px] font-semibold text-red-900 truncate">
                  Melebihi 2x reminder ({activeReminder.reminderCount}x) — masuk Tindak Lanjut
                </span>
              </div>
              {onOpenFollowUpTab && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFollowUpTab();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold text-[11px] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Tindak Lanjut
                </button>
              )}
            </div>
          )}

          {/* Simple 3-Column Status Strip */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="px-3 py-2.5 rounded-xl glass-subsurface">
              <div className="text-[10.5px] text-slate-500 flex items-center gap-1">
                <BellRing className="w-3 h-3 text-amber-600 shrink-0" />
                <span>Terakhir Kirim</span>
              </div>
              <div className="font-mono-numbers font-semibold text-slate-900 mt-0.5 truncate">
                {activeReminder ? activeReminder.sentAt : 'Belum ada'}
              </div>
            </div>

            <div
              className={`px-3 py-2.5 rounded-xl border ${
                countdown?.isOverdue
                  ? 'bg-red-50/80 border-red-200/80'
                  : 'glass-subsurface'
              }`}
            >
              <div className="text-[10.5px] text-slate-500 flex items-center gap-1">
                <CalendarClock
                  className={`w-3 h-3 shrink-0 ${
                    countdown?.isOverdue ? 'text-red-600' : 'text-blue-600'
                  }`}
                />
                <span>Batas Waktu</span>
              </div>
              <div
                className={`font-mono-numbers font-semibold mt-0.5 truncate ${
                  countdown?.isOverdue ? 'text-red-700' : 'text-slate-900'
                }`}
              >
                {activeReminder
                  ? isTargetComplete
                    ? activeReminder.deadlineAt
                    : countdown?.label || activeReminder.deadlineAt
                  : `${patient.deadlineHoursLeft} jam lagi`}
              </div>
            </div>

            <div
              className={`px-3 py-2.5 rounded-xl border ${
                isTargetComplete
                  ? 'bg-emerald-50/80 border-emerald-200/80'
                  : 'glass-subsurface'
              }`}
            >
              <div className="text-[10.5px] text-slate-500 flex items-center gap-1">
                {isTargetComplete ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                ) : countdown?.isOverdue ? (
                  <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                ) : (
                  <UserCheck className="w-3 h-3 text-slate-500 shrink-0" />
                )}
                <span>Kelengkapan</span>
              </div>
              <div
                className={`font-semibold mt-0.5 truncate ${
                  isTargetComplete ? 'text-emerald-700' : 'text-slate-900'
                }`}
              >
                {isTargetComplete
                  ? 'Sudah Lengkap'
                  : missingItems.length > 0
                  ? `Kurang ${missingItems.length} item`
                  : 'Belum Lengkap'}
              </div>
            </div>
          </div>

          {/* Subtle Missing Items Line */}
          {!isTargetComplete && missingItems.length > 0 && (
            <div className="flex items-start gap-1.5 px-3 py-2 rounded-xl bg-red-500/[0.05] border border-red-200/60 text-[11px] text-red-800">
              <span className="font-semibold shrink-0">Kurang:</span>
              <span>{missingItems.join(', ')}</span>
            </div>
          )}

          {/* Auto 24h Re-Reminder Notice or Initial Send Form (Rekam Medis Only) */}
          {isRekamMedis &&
            !isTargetComplete &&
            (activeReminder ? (
              <div className="p-3.5 rounded-xl bg-blue-500/[0.05] border border-blue-200/75 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-blue-600" />
                    <span>Reminder Ulang Otomatis</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10.5px] font-semibold">
                    Setiap 24 Jam
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Sistem akan mengirimkan reminder ulang secara otomatis setiap{' '}
                  <span className="font-semibold text-slate-800">24 jam</span>{' '}
                  apabila berkas belum dilengkapi melewati batas waktu (
                  <span className="font-mono-numbers font-medium text-slate-800">
                    {activeReminder.deadlineAt}
                  </span>
                  ).
                </p>
              </div>
            ) : (
              <form
                onSubmit={handleSubmitReminder}
                className="p-3.5 rounded-xl bg-blue-500/[0.04] border border-blue-200/70 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                    <Send className="w-3.5 h-3.5 text-blue-600" />
                    <span>Kirim Reminder</span>
                  </span>
                  <div className="flex items-center gap-1">
                    {[2, 4, 12, 24].map((hr) => (
                      <button
                        key={hr}
                        type="button"
                        onClick={() => handlePresetHours(hr)}
                        className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold cursor-pointer transition ${
                          selectedHours === hr
                            ? 'bg-blue-600 text-white'
                            : 'bg-white/80 text-slate-600 hover:bg-white border border-blue-200/70'
                        }`}
                      >
                        +{hr}j
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="datetime-local"
                    value={customDeadline}
                    onChange={(e) => setCustomDeadline(e.target.value)}
                    required
                    aria-label="Batas waktu reminder"
                    className="w-full px-2.5 py-1.5 glass-input text-[11px] font-mono-numbers"
                  />
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Catatan singkat (opsional)..."
                    aria-label="Catatan reminder"
                    className="w-full px-2.5 py-1.5 glass-input text-[11px]"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[10.5px] text-slate-500">
                    Reminder ulang otomatis berjalan setiap 24 jam setelah batas waktu.
                  </span>
                  <div className="flex items-center gap-2 flex-wrap ml-auto">
                    {!isDoctorComplete && !isBidanComplete && (
                      <button
                        type="button"
                        onClick={handleSendToBoth}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 glass-btn-secondary text-blue-700 font-semibold text-[11px] cursor-pointer"
                      >
                        <BellRing className="w-3.5 h-3.5" />
                        <span>Kirim ke Dokter &amp; Bidan</span>
                      </button>
                    )}
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 glass-btn-primary font-semibold text-[11px] cursor-pointer"
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      <span>
                        {`Kirim ke ${
                          selectedTargetRole === 'bidan' ? 'Bidan' : 'Dokter'
                        }`}
                      </span>
                    </button>
                  </div>
                </div>
              </form>
            ))}

          {/* Clean Compact History */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-blue-600" />
                <span>Riwayat Reminder</span>
              </span>
              {activeReminder && (
                <span className="font-mono-numbers text-slate-400">
                  {activeReminder.history.length} catatan
                </span>
              )}
            </div>

            {!activeReminder || activeReminder.history.length === 0 ? (
              <div className="py-4 rounded-xl glass-subsurface text-center text-[11px] text-slate-500">
                Belum ada riwayat reminder.
              </div>
            ) : (
              <div className="divide-y divide-blue-100/80 rounded-xl border border-blue-200/60 bg-white/55 overflow-hidden">
                {activeReminder.history.map((item) => (
                  <div key={item.id} className="px-3 py-2.5 space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold text-slate-900">
                          Ke-{item.attempt}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span
                          className={`font-medium ${
                            item.attempt > MAX_REMINDER_LIMIT
                              ? 'text-red-700'
                              : item.triggerType === 'auto_overdue'
                              ? 'text-amber-700'
                              : 'text-blue-700'
                          }`}
                        >
                          {item.attempt > MAX_REMINDER_LIMIT
                            ? 'Tindak Lanjut (>2x)'
                            : item.triggerType === 'auto_overdue'
                            ? 'Otomatis'
                            : 'Manual'}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-500 truncate">
                          {item.sentBy}
                        </span>
                      </div>
                      <span className="font-mono-numbers text-slate-500 shrink-0">
                        {item.sentAt}
                      </span>
                    </div>
                    {item.note && (
                      <div className="text-[11px] text-slate-600 truncate">
                        {item.note}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 border-t border-blue-200/50 flex justify-end bg-blue-500/[0.03]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 glass-btn-secondary font-semibold text-[11px] cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
