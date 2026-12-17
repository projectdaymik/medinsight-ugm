/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  DoctorReminder,
  FollowUpActionType,
  FollowUpEscalation,
  PatientAuditRecord,
  ReminderLogEntry,
  ReminderTargetRole,
} from '../types/medinsight';
import { DOCTOR_PROFILES, MOCK_USERS } from '../data/mockData';
import { formatAuditTimestamp } from './permissions';
import {
  countFilledMidwiferyForms,
  MIDWIFERY_TEMPLATES,
} from './midwiferyTemplates';

export const MAX_REMINDER_LIMIT = 2;
export const DEFAULT_MIDWIFE_NAME = 'Bdn. Siti Aminah, S.Tr.Keb';

const CLINICIAN_WHATSAPP_NUMBERS: Record<string, string> = {
  'user-01': '0812-2701-4401',
  'user-04': '0812-2701-4404',
  'user-05': '0812-2701-4405',
  'user-06': '0812-2701-4406',
  'user-07': '0812-2701-4407',
  'user-08': '0812-2701-4408',
  'user-09': '0812-2701-4409',
  'user-10': '0813-2845-1902',
};

export function getClinicianContact(
  targetRole: ReminderTargetRole,
  targetPersonName: string
): { email: string; whatsapp: string } {
  const lower = targetPersonName.toLowerCase();
  if (targetRole === 'bidan') {
    const bidan = MOCK_USERS.bidan;
    const isDefaultBidan =
      lower.includes('siti aminah') ||
      bidan.name.toLowerCase().includes(lower);
    if (isDefaultBidan) {
      return {
        email: bidan.email,
        whatsapp: CLINICIAN_WHATSAPP_NUMBERS[bidan.id] || '0813-2845-1902',
      };
    }
    const slug =
      lower
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.|\.$/g, '') || 'bidan';
    return {
      email: `${slug}@medinsight.hospital.id`,
      whatsapp: '0813-2845-1900',
    };
  }

  const docMatch = DOCTOR_PROFILES.find((d) => {
    const cleanDoc = d.name.toLowerCase().split(',')[0].replace(/^dr\.\s*/, '');
    const cleanTarget = lower.split(',')[0].replace(/^dr\.\s*/, '');
    return (
      cleanDoc === cleanTarget ||
      lower.includes(cleanDoc) ||
      cleanDoc.includes(cleanTarget)
    );
  });

  if (docMatch) {
    return {
      email: docMatch.email,
      whatsapp: CLINICIAN_WHATSAPP_NUMBERS[docMatch.id] || '0812-2701-4400',
    };
  }

  const slug =
    lower
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.|\.$/g, '') || 'dokter';
  return {
    email: `${slug}@medinsight.hospital.id`,
    whatsapp: '0812-2701-4400',
  };
}

export const FOLLOW_UP_ACTION_LABELS: Record<FollowUpActionType, string> = {
  pembinaan_langsung: 'Pembinaan Langsung & Jadwal Pengisian',
  eskalasi_komite: 'Eskalasi ke Komite Medis / Kebidanan',
  surat_peringatan: 'Surat Teguran / Peringatan Tertulis',
  audit_khusus: 'Penjadwalan Audit Mutu Khusus',
};

const REMINDER_STORAGE_KEY = 'medinsight_doctor_reminders_v3';
const ESCALATION_STORAGE_KEY = 'medinsight_follow_up_escalations_v2';

let memoryReminders: DoctorReminder[] | null = null;
let memoryEscalations: FollowUpEscalation[] | null = null;

export function getAssignedMidwifeName(patient: PatientAuditRecord): string {
  const fromFiles = patient.uploadedFiles.find(
    (f) => f.uploadedByRole === 'bidan' && f.uploadedBy.trim()
  );
  if (fromFiles) return fromFiles.uploadedBy;

  if (patient.midwiferyRecords) {
    for (const tpl of MIDWIFERY_TEMPLATES) {
      const entry = patient.midwiferyRecords[tpl.id];
      if (entry?.updatedBy?.trim()) {
        return entry.updatedBy;
      }
    }
  }

  return DEFAULT_MIDWIFE_NAME;
}

export function getMissingMidwiferyLabels(
  patient: PatientAuditRecord
): string[] {
  return MIDWIFERY_TEMPLATES.filter(
    (tpl) => !patient.midwiferyRecords?.[tpl.id]?.filled
  ).map((tpl) => tpl.shortLabel);
}

export function isReminderCompleteForPatient(
  reminder: DoctorReminder,
  patient?: PatientAuditRecord
): boolean {
  if (!patient) {
    return reminder.patientStatus === 'lengkap';
  }
  if (reminder.targetRole === 'bidan') {
    return countFilledMidwiferyForms(patient.midwiferyRecords) >= 4;
  }
  return patient.status === 'lengkap';
}

function parseSentDate(sentAt?: string, sentAtIso?: string): Date {
  if (sentAtIso) {
    const d = new Date(sentAtIso);
    if (!Number.isNaN(d.getTime())) return d;
  }
  if (sentAt) {
    const d = new Date(sentAt.replace(' ', 'T'));
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

function normalizeHistoryEntry(
  entry: Partial<ReminderLogEntry>,
  index: number,
  fallbackReminder: {
    id?: string;
    sentAt: string;
    sentAtIso: string;
    sentBy: string;
    deadlineAt: string;
    deadlineAtIso: string;
    note?: string;
  }
): ReminderLogEntry {
  const sentDate = parseSentDate(
    entry.sentAt || fallbackReminder.sentAt,
    entry.sentAtIso || fallbackReminder.sentAtIso
  );
  const sentAtIso = entry.sentAtIso || sentDate.toISOString();
  const sentAt =
    entry.sentAt || fallbackReminder.sentAt || formatAuditTimestamp(sentDate);

  const defaultDeadlineDate = new Date(
    sentDate.getTime() + 24 * 60 * 60 * 1000
  );
  const parsedDeadline = entry.deadlineAtIso
    ? new Date(entry.deadlineAtIso)
    : defaultDeadlineDate;
  const deadlineDate = Number.isNaN(parsedDeadline.getTime())
    ? defaultDeadlineDate
    : parsedDeadline;
  const deadlineAtIso = entry.deadlineAtIso || deadlineDate.toISOString();

  const needsDeadlineRepair =
    !entry.deadlineAt ||
    (entry.deadlineAt === sentAt &&
      Math.abs(deadlineDate.getTime() - sentDate.getTime()) >= 60_000);

  const deadlineAt = needsDeadlineRepair
    ? formatAuditTimestamp(deadlineDate)
    : (entry.deadlineAt as string);

  return {
    id: entry.id || `hist-${fallbackReminder.id || Date.now()}-${index}`,
    attempt: entry.attempt || 1,
    sentAt,
    sentAtIso,
    sentBy: entry.sentBy || fallbackReminder.sentBy,
    deadlineAt,
    deadlineAtIso,
    triggerType: entry.triggerType === 'auto_overdue' ? 'auto_overdue' : 'manual',
    note: entry.note ?? fallbackReminder.note,
  };
}

function normalizeReminder(raw: Partial<DoctorReminder>): DoctorReminder {
  const sentDate = parseSentDate(raw.sentAt, raw.sentAtIso);
  const sentAtIso = raw.sentAtIso || sentDate.toISOString();
  const sentAt = raw.sentAt || formatAuditTimestamp(sentDate);

  const fallbackDeadlineDate = new Date(
    sentDate.getTime() + 24 * 60 * 60 * 1000
  );
  const parsedDeadline = raw.deadlineAtIso
    ? new Date(raw.deadlineAtIso)
    : fallbackDeadlineDate;
  const deadlineDate = Number.isNaN(parsedDeadline.getTime())
    ? fallbackDeadlineDate
    : parsedDeadline;
  const deadlineAtIso = raw.deadlineAtIso || deadlineDate.toISOString();

  const needsDeadlineRepair =
    !raw.deadlineAt ||
    (raw.deadlineAt === sentAt &&
      Math.abs(deadlineDate.getTime() - sentDate.getTime()) >= 60_000);

  const deadlineAt = needsDeadlineRepair
    ? formatAuditTimestamp(deadlineDate)
    : (raw.deadlineAt as string);

  const sentBy = raw.sentBy || 'Nurul Hidayati, A.Md.RMIK, S.Tr.Kes';
  const targetRole: ReminderTargetRole =
    raw.targetRole === 'bidan' ? 'bidan' : 'dokter';
  const targetName =
    raw.targetName ||
    (targetRole === 'bidan' ? DEFAULT_MIDWIFE_NAME : raw.dpjpName || '');

  const history =
    Array.isArray(raw.history) && raw.history.length > 0
      ? raw.history.map((entry, idx) =>
          normalizeHistoryEntry(entry, idx, {
            id: raw.id,
            sentAt,
            sentAtIso,
            sentBy,
            deadlineAt,
            deadlineAtIso,
            note: raw.note,
          })
        )
      : [
          {
            id: `hist-${raw.id || Date.now()}`,
            attempt: 1,
            sentAt,
            sentAtIso,
            sentBy,
            deadlineAt,
            deadlineAtIso,
            triggerType: 'manual' as const,
            note: raw.note,
          },
        ];

  return {
    id: raw.id || `rem-${Date.now()}`,
    patientId: raw.patientId || '',
    rmNumber: raw.rmNumber || '',
    patientName: raw.patientName || '',
    roomWard: raw.roomWard || '',
    dpjpName: raw.dpjpName || '',
    targetRole,
    targetName,
    patientStatus: raw.patientStatus || 'belum_diisi',
    missingItems: Array.isArray(raw.missingItems) ? raw.missingItems : [],
    note: raw.note || '',
    sentBy,
    sentByRoleLabel: raw.sentByRoleLabel || 'Rekam Medis',
    sentAt,
    sentAtIso,
    deadlineAt,
    deadlineAtIso,
    reminderCount: raw.reminderCount || history.length,
    history,
    completedAt: raw.completedAt,
    completedBy: raw.completedBy,
    isRead: Boolean(raw.isRead),
  };
}

function buildDefaultReminders(): DoctorReminder[] {
  return [];
}

function buildDefaultEscalations(): FollowUpEscalation[] {
  return [];
}

export function readStoredReminders(): DoctorReminder[] {
  if (memoryReminders !== null) {
    return memoryReminders;
  }
  try {
    const raw = window.localStorage.getItem(REMINDER_STORAGE_KEY);
    if (!raw) {
      const seeded = buildDefaultReminders();
      memoryReminders = seeded;
      window.localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const normalized = parsed.map((item) => normalizeReminder(item));
      memoryReminders = normalized;
      return normalized;
    }
  } catch {
    // Fallback below
  }
  const seeded = buildDefaultReminders();
  memoryReminders = seeded;
  return seeded;
}

export function writeStoredReminders(reminders: DoctorReminder[]): void {
  memoryReminders = reminders;
  try {
    window.localStorage.setItem(
      REMINDER_STORAGE_KEY,
      JSON.stringify(reminders)
    );
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function readStoredEscalations(): FollowUpEscalation[] {
  if (memoryEscalations !== null) {
    return memoryEscalations;
  }
  try {
    const raw = window.localStorage.getItem(ESCALATION_STORAGE_KEY);
    if (!raw) {
      const seeded = buildDefaultEscalations();
      memoryEscalations = seeded;
      window.localStorage.setItem(
        ESCALATION_STORAGE_KEY,
        JSON.stringify(seeded)
      );
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      memoryEscalations = parsed as FollowUpEscalation[];
      return memoryEscalations;
    }
  } catch {
    // Fallback below
  }
  const seeded = buildDefaultEscalations();
  memoryEscalations = seeded;
  return seeded;
}

export function writeStoredEscalations(
  escalations: FollowUpEscalation[]
): void {
  memoryEscalations = escalations;
  try {
    window.localStorage.setItem(
      ESCALATION_STORAGE_KEY,
      JSON.stringify(escalations)
    );
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function formatDeadlineCountdown(
  deadlineAtIso: string,
  nowMs: number = Date.now()
): { isOverdue: boolean; label: string } {
  const diffMs = new Date(deadlineAtIso).getTime() - nowMs;
  if (Number.isNaN(diffMs)) {
    return { isOverdue: false, label: '-' };
  }

  const absMinutes = Math.floor(Math.abs(diffMs) / 60000);
  const hours = Math.floor(absMinutes / 60);
  const minutes = absMinutes % 60;

  const durationText =
    hours > 0
      ? minutes > 0
        ? `${hours} jam ${minutes} mnt`
        : `${hours} jam`
      : `${Math.max(minutes, 1)} menit`;

  if (diffMs <= 0) {
    return {
      isOverdue: true,
      label: `Lewat ${durationText}`,
    };
  }

  return {
    isOverdue: false,
    label: `Sisa ${durationText}`,
  };
}
