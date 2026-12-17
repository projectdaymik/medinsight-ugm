/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Building2,
  Stethoscope,
  ClipboardCheck,
  ChevronDown,
  CheckCircle,
  FileUp,
  Eye,
  PenTool,
  Lock,
  BellRing,
  CheckCheck,
  Baby,
  AlertOctagon,
} from 'lucide-react';

import {
  UserProfile,
  UserRole,
  PatientAuditRecord,
  RiskRegisterItem,
  AuditStatus,
  MedicalRecordFile,
  AuditChecklist,
  AuditTrailEntry,
  DoctorReminder,
  ReminderTargetRole,
  FollowUpEscalation,
  FollowUpActionType,
  FollowUpStatus,
  MidwiferyDocumentCategory,
  MidwiferyRecords,
} from './types/medinsight';
import {
  INITIAL_PATIENTS,
  INITIAL_RISK_REGISTER,
  INITIAL_AUDIT_TRAIL,
} from './data/mockData';
import {
  canUserEditFile,
  canUserEditPatientRecord,
  canUserUploadToPatientRecord,
  formatAuditTimestamp,
  getRolePermissions,
  getShortRoleLabel,
  getStatusLabel,
  MIDWIFERY_DOCUMENT_CATEGORIES,
  NavTabId,
} from './utils/permissions';
import {
  countFilledMidwiferyForms,
  isRecordFullyComplete,
  MIDWIFERY_TEMPLATES,
} from './utils/midwiferyTemplates';
import {
  isClinicianTargetForUser,
  isSameDoctor,
  updateAccountPassword,
} from './utils/authStorage';
import {
  readStoredReminders,
  writeStoredReminders,
  readStoredEscalations,
  writeStoredEscalations,
  formatDeadlineCountdown,
  getAssignedMidwifeName,
  getMissingMidwiferyLabels,
  isReminderCompleteForPatient,
  MAX_REMINDER_LIMIT,
  FOLLOW_UP_ACTION_LABELS,
} from './utils/reminderStorage';

import { Sidebar } from './components/Sidebar';
import { TopAlertBanner } from './components/TopAlertBanner';
import { KPICards } from './components/KPICards';
import { AnalyticsRow } from './components/AnalyticsRow';
import { GeospatialMap } from './components/GeospatialMap';
import { PatientReviewModal } from './components/PatientReviewModal';
import { LoginScreen } from './components/LoginScreen';
import { QuantitativeAuditView } from './components/QuantitativeAuditView';
import { CodingValidationView } from './components/CodingValidationView';
import { StarkesRiskView } from './components/StarkesRiskView';
import { GeospatialFullView } from './components/GeospatialFullView';
import { UploadMedicalRecordView } from './components/UploadMedicalRecordView';
import { DoctorPendingQueue } from './components/DoctorPendingQueue';
import { AuditTrailView } from './components/AuditTrailView';
import { RecentActivityStrip } from './components/RecentActivityStrip';
import { EscalationFollowUpView } from './components/EscalationFollowUpView';
import { SkKebijakanRmeView } from './components/SkKebijakanRmeView';

const CHECKLIST_NAMES: Record<keyof AuditChecklist, string> = {
  ringkasanMasukKeluar: 'RMK',
  asesmenAwalMedis24Jam: 'Asesmen Awal',
  informedConsentLengkap: 'Informed Consent',
  laporanOperasiAnestesi: 'Laporan Operasi',
  resumeMedisLengkap: 'Resume Medis',
  ttdDPJP: 'TTD DPJP',
  kodingAkurat: 'Validasi Kode ICD',
};

const TAB_TITLES: Record<NavTabId, string> = {
  beranda: 'Beranda',
  'upload-berkas': 'Upload Berkas',
  'audit-kuantitatif': 'Monitoring Berkas Rekam Medis',
  'tindak-lanjut': 'Tindak Lanjut',
  'validasi-coding': 'Referensi & Cek Kode ICD',
  'manajemen-risiko': 'Register Risiko',
  'analisis-geospasial':
    'Peta Persebaran Penyakit Kongenital, Perinatal & Kebidanan',
  'audit-trail': 'Riwayat Aktivitas (Audit Trail)',
  'kebijakan-rme': 'SK Kebijakan RME — Kebijakan & Batas Waktu',
};

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [showRoleDropdown, setShowRoleDropdown] = useState<boolean>(false);
  const [currentTab, setCurrentTab] = useState<NavTabId>('beranda');

  const [patients, setPatients] = useState<PatientAuditRecord[]>(INITIAL_PATIENTS);
  const [risks, setRisks] = useState<RiskRegisterItem[]>(INITIAL_RISK_REGISTER);
  const [auditTrail, setAuditTrail] = useState<AuditTrailEntry[]>(INITIAL_AUDIT_TRAIL);
  const [doctorReminders, setDoctorReminders] = useState<DoctorReminder[]>(() =>
    readStoredReminders()
  );
  const [followUpEscalations, setFollowUpEscalations] = useState<
    FollowUpEscalation[]
  >(() => readStoredEscalations());
  const [showNotificationDropdown, setShowNotificationDropdown] =
    useState<boolean>(false);

  const [statusFilter, setStatusFilter] = useState<'all' | AuditStatus>('all');
  const [isUrgentFilterActive, setIsUrgentFilterActive] = useState<boolean>(false);
  const [auditInitialFilter, setAuditInitialFilter] = useState<
    'all' | 'incomplete_only' | 'lengkap' | undefined
  >(undefined);

  const [reviewingPatientId, setReviewingPatientId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const updateDoctorReminders = (
    updater: (prev: DoctorReminder[]) => DoctorReminder[]
  ) => {
    setDoctorReminders((prev) => {
      const next = updater(prev);
      writeStoredReminders(next);
      return next;
    });
  };

  const updateFollowUpEscalations = (
    updater: (prev: FollowUpEscalation[]) => FollowUpEscalation[]
  ) => {
    setFollowUpEscalations((prev) => {
      const next = updater(prev);
      writeStoredEscalations(next);
      return next;
    });
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const appendAuditLog = (
    actor: UserProfile,
    params: Omit<
      AuditTrailEntry,
      'id' | 'timestamp' | 'actorName' | 'actorRole' | 'actorRoleLabel'
    >
  ) => {
    const entry: AuditTrailEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: formatAuditTimestamp(),
      actorName: actor.name,
      actorRole: actor.role,
      actorRoleLabel: getShortRoleLabel(actor.role),
      ...params,
    };
    setAuditTrail((prev) => [entry, ...prev]);
  };

  const scopedPatients =
    currentUser?.role === 'dokter'
      ? patients.filter((p) => isSameDoctor(currentUser, p.dpjpName))
      : patients;

  const urgentRecords = scopedPatients.filter(
    (p) => p.status !== 'lengkap' && p.isApproachingDeadline
  );

  const openPatientReview = (patient: PatientAuditRecord) => {
    setReviewingPatientId(patient.id);
    if (currentUser) {
      appendAuditLog(currentUser, {
        actionType: 'melihat',
        actionLabel: 'Lihat Berkas',
        targetType: 'berkas_rm',
        targetId: patient.id,
        targetLabel: `${patient.rmNumber} · ${patient.patientName}`,
        details: `Membuka berkas (${getStatusLabel(patient.status)})`,
      });
    }
  };

  const handleOpenPatientById = (patientId: string) => {
    const found = patients.find((p) => p.id === patientId);
    if (found) {
      openPatientReview(found);
    }
  };

  const handlePreviewFileAudit = (
    file: MedicalRecordFile,
    patient: PatientAuditRecord
  ) => {
    if (!currentUser) return;
    appendAuditLog(currentUser, {
      actionType: 'melihat',
      actionLabel: 'Lihat File',
      targetType: 'berkas_rm',
      targetId: patient.id,
      targetLabel: `${patient.rmNumber} · ${patient.patientName}`,
      details: `Membuka file ${file.fileName}`,
    });
  };

  const handleViewRiskAudit = (risk: RiskRegisterItem) => {
    if (!currentUser) return;
    appendAuditLog(currentUser, {
      actionType: 'melihat',
      actionLabel: 'Lihat Risiko',
      targetType: 'risiko',
      targetId: risk.id,
      targetLabel: `${risk.starkesStandard} · ${risk.unit}`,
      details: `Melihat temuan risiko`,
    });
  };

  const handleSelectTab = (tabId: string) => {
    if (!currentUser) return;
    const perms = getRolePermissions(currentUser.role);
    const targetTab = tabId as NavTabId;

    if (!perms.allowedTabs.includes(targetTab)) {
      showToast('Menu ini tidak tersedia untuk peran Anda.');
      return;
    }
    setAuditInitialFilter(undefined);
    setCurrentTab(targetTab);
  };

  const handleSaveReviewedPatient = (updated: PatientAuditRecord) => {
    if (!currentUser) return;
    const existing = patients.find((p) => p.id === updated.id);
    if (!existing || !canUserEditPatientRecord(currentUser.role, existing.status)) {
      showToast('Anda tidak punya izin mengedit berkas ini.');
      return;
    }

    const normalizedStatus: AuditStatus =
      updated.status === 'lengkap' &&
      !isRecordFullyComplete(
        updated.auditChecklist,
        updated.midwiferyRecords,
        updated.category,
        updated.auditChecklistNA
      )
        ? 'belum_diisi'
        : updated.status;
    const normalizedUpdated: PatientAuditRecord = {
      ...updated,
      status: normalizedStatus,
      isApproachingDeadline:
        normalizedStatus !== 'lengkap' && updated.deadlineHoursLeft <= 12,
    };

    const diffParts: string[] = [];
    if (existing.status !== normalizedUpdated.status) {
      diffParts.push(
        `Status: ${getStatusLabel(existing.status)} -> ${getStatusLabel(normalizedUpdated.status)}`
      );
    }

    const checkedAdded: string[] = [];
    (Object.keys(CHECKLIST_NAMES) as Array<keyof AuditChecklist>).forEach((key) => {
      if (!existing.auditChecklist[key] && normalizedUpdated.auditChecklist[key]) {
        checkedAdded.push(CHECKLIST_NAMES[key]);
      }
    });
    if (checkedAdded.length > 0) {
      diffParts.push(`Dilengkapi: ${checkedAdded.join(', ')}`);
    }

    const midwiferyAdded: string[] = [];
    const midwiferyEdited: string[] = [];
    MIDWIFERY_TEMPLATES.forEach((tpl) => {
      const prevEntry = existing.midwiferyRecords?.[tpl.id];
      const nextEntry = normalizedUpdated.midwiferyRecords?.[tpl.id];
      if (!prevEntry?.filled && nextEntry?.filled) {
        midwiferyAdded.push(tpl.shortLabel);
      } else if (
        prevEntry?.filled &&
        nextEntry?.filled &&
        (prevEntry.updatedAt !== nextEntry.updatedAt ||
          JSON.stringify(prevEntry.fields) !== JSON.stringify(nextEntry.fields))
      ) {
        midwiferyEdited.push(tpl.shortLabel);
      }
    });
    if (midwiferyAdded.length > 0) {
      diffParts.push(`Tambah berkas kebidanan: ${midwiferyAdded.join(', ')}`);
    }
    if (midwiferyEdited.length > 0) {
      diffParts.push(`Edit berkas kebidanan: ${midwiferyEdited.join(', ')}`);
    }

    if (existing.primaryICD10.code !== normalizedUpdated.primaryICD10.code) {
      diffParts.push(
        `Kode ICD: ${existing.primaryICD10.code} -> ${normalizedUpdated.primaryICD10.code}`
      );
    }
    if ((existing.reviewerNotes || '') !== (normalizedUpdated.reviewerNotes || '')) {
      diffParts.push('Catatan diperbarui');
    }

    const nextPatients = patients.map((p) =>
      p.id === normalizedUpdated.id ? normalizedUpdated : p
    );
    setPatients(nextPatients);

    const updatedMissing = (
      Object.keys(CHECKLIST_NAMES) as Array<keyof AuditChecklist>
    )
      .filter((key) => !normalizedUpdated.auditChecklist[key])
      .map((key) => CHECKLIST_NAMES[key]);

    const completedAtTimestamp = formatAuditTimestamp();
    const updatedMidwiferyMissing = getMissingMidwiferyLabels(normalizedUpdated);
    const isMidwiferyComplete =
      countFilledMidwiferyForms(normalizedUpdated.midwiferyRecords) >= 4;

    updateDoctorReminders((prev) =>
      prev.map((r) => {
        if (r.patientId !== normalizedUpdated.id) return r;
        const isTargetDone =
          r.targetRole === 'bidan'
            ? isMidwiferyComplete
            : normalizedUpdated.status === 'lengkap';
        return {
          ...r,
          patientStatus: normalizedUpdated.status,
          missingItems:
            r.targetRole === 'bidan' ? updatedMidwiferyMissing : updatedMissing,
          isRead: isTargetDone ? true : r.isRead,
          completedAt: isTargetDone
            ? r.completedAt || completedAtTimestamp
            : undefined,
          completedBy: isTargetDone
            ? r.completedBy || currentUser.name
            : undefined,
        };
      })
    );

    // Sync active FollowUpEscalations if all covered patients are now complete for that role
    updateFollowUpEscalations((prev) =>
      prev.map((esc) => {
        if (esc.status === 'Selesai' || !esc.patientIds.includes(updated.id)) {
          return esc;
        }
        const allDone = esc.patientIds.every((pid) => {
          const pt = nextPatients.find((item) => item.id === pid);
          if (!pt) return true;
          return esc.targetRole === 'bidan'
            ? countFilledMidwiferyForms(pt.midwiferyRecords) >= 4
            : pt.status === 'lengkap';
        });
        if (!allDone) return esc;
        return {
          ...esc,
          status: 'Selesai',
          resolvedAt: esc.resolvedAt || completedAtTimestamp,
          resolvedBy: esc.resolvedBy || currentUser.name,
          isReadByTarget: true,
        };
      })
    );

    appendAuditLog(currentUser, {
      actionType: currentUser.role === 'dokter' ? 'melengkapi' : 'mengedit',
      actionLabel:
        currentUser.role === 'dokter'
          ? 'Lengkapi Berkas'
          : currentUser.role === 'bidan'
          ? 'Berkas Kebidanan'
          : 'Edit Berkas',
      targetType: 'berkas_rm',
      targetId: updated.id,
      targetLabel: `${updated.rmNumber} · ${updated.patientName}`,
      details:
        diffParts.length > 0 ? diffParts.join('; ') : 'Berkas diperbarui',
    });

    showToast(`Berkas ${updated.rmNumber} tersimpan.`);
  };

  const handleAddPatientRecord = (newRecord: PatientAuditRecord) => {
    if (!currentUser || !getRolePermissions(currentUser.role).canUploadNewRecord) {
      showToast('Anda tidak memiliki izin upload pasien baru.');
      return;
    }

    setPatients([newRecord, ...patients]);

    appendAuditLog(currentUser, {
      actionType: 'mengunggah',
      actionLabel: 'Upload Pasien Baru',
      targetType: 'berkas_rm',
      targetId: newRecord.id,
      targetLabel: `${newRecord.rmNumber} · ${newRecord.patientName}`,
      details: `Upload ${newRecord.uploadedFiles.length} file (${newRecord.uploadedFiles
        .map((f) => f.fileName)
        .join(', ')})`,
    });

    showToast(`Berkas ${newRecord.rmNumber} berhasil diunggah.`);
  };

  const handleUploadFilesToPatient = (
    patientId: string,
    newFiles: MedicalRecordFile[],
    checklistUpdates?: Partial<AuditChecklist>
  ) => {
    if (!currentUser) return;
    const target = patients.find((p) => p.id === patientId);
    const isRekamMedisBabyIdScan =
      currentUser.role === 'rekam_medis' &&
      newFiles.length > 0 &&
      newFiles.every((f) => f.category === 'identifikasi_bayi_baru_lahir');

    if (
      !target ||
      (!canUserUploadToPatientRecord(currentUser.role, target.status) &&
        !isRekamMedisBabyIdScan)
    ) {
      showToast('Anda tidak dapat mengunggah file pada berkas ini.');
      return;
    }

    const nextPatients = patients.map((p) => {
      if (p.id !== patientId) return p;

      const nextChecklist: AuditChecklist =
        checklistUpdates && currentUser.role !== 'bidan'
          ? { ...p.auditChecklist, ...checklistUpdates }
          : p.auditChecklist;

      let nextMidwifery: MidwiferyRecords | undefined = p.midwiferyRecords
        ? { ...p.midwiferyRecords }
        : undefined;

      newFiles.forEach((f) => {
        if (
          MIDWIFERY_DOCUMENT_CATEGORIES.includes(
            f.category as MidwiferyDocumentCategory
          )
        ) {
          const midCat = f.category as MidwiferyDocumentCategory;
          if (!nextMidwifery) nextMidwifery = {};
          const prevEntry = nextMidwifery[midCat];
          nextMidwifery[midCat] = {
            filled: true,
            updatedAt: formatAuditTimestamp(),
            updatedBy: currentUser.name,
            fields:
              prevEntry?.fields && Object.keys(prevEntry.fields).length > 0
                ? prevEntry.fields
                : isRekamMedisBabyIdScan &&
                  midCat === 'identifikasi_bayi_baru_lahir'
                ? {
                    namaBayi: p.patientName.startsWith('By.')
                      ? p.patientName
                      : `By. ${p.patientName}`,
                    capKakiSidikJari: `Lampiran scan diunggah (${newFiles
                      .map((item) => item.fileName)
                      .join(', ')})`,
                  }
                : {},
          };
        }
      });

      const allComplete = isRecordFullyComplete(
        nextChecklist,
        nextMidwifery,
        p.category,
        p.auditChecklistNA
      );
      const nextStatus: AuditStatus = allComplete
        ? 'lengkap'
        : currentUser.role === 'bidan'
        ? p.status
        : p.status === 'belum_diisi' &&
          nextChecklist.resumeMedisLengkap &&
          nextChecklist.ttdDPJP
        ? 'perlu_perbaikan'
        : p.status;

      return {
        ...p,
        uploadedFiles: [...newFiles, ...p.uploadedFiles],
        auditChecklist: nextChecklist,
        midwiferyRecords: nextMidwifery,
        status: nextStatus,
        isApproachingDeadline:
          nextStatus !== 'lengkap' && p.deadlineHoursLeft <= 12,
      };
    });

    setPatients(nextPatients);

    const updatedPatient = nextPatients.find((p) => p.id === patientId);
    if (updatedPatient) {
      const updatedMissing = (
        Object.keys(CHECKLIST_NAMES) as Array<keyof AuditChecklist>
      )
        .filter((key) => !updatedPatient.auditChecklist[key])
        .map((key) => CHECKLIST_NAMES[key]);

      const completedAtTimestamp = formatAuditTimestamp();
      const updatedMidwiferyMissing = getMissingMidwiferyLabels(updatedPatient);
      const isMidwiferyComplete =
        countFilledMidwiferyForms(updatedPatient.midwiferyRecords) >= 4;

      updateDoctorReminders((prev) =>
        prev.map((r) => {
          if (r.patientId !== patientId) return r;
          const isTargetDone =
            r.targetRole === 'bidan'
              ? isMidwiferyComplete
              : updatedPatient.status === 'lengkap';
          return {
            ...r,
            patientStatus: updatedPatient.status,
            missingItems:
              r.targetRole === 'bidan'
                ? updatedMidwiferyMissing
                : updatedMissing,
            isRead: isTargetDone ? true : r.isRead,
            completedAt: isTargetDone
              ? r.completedAt || completedAtTimestamp
              : undefined,
            completedBy: isTargetDone
              ? r.completedBy || currentUser.name
              : undefined,
          };
        })
      );

      updateFollowUpEscalations((prev) =>
        prev.map((esc) => {
          if (esc.status === 'Selesai' || !esc.patientIds.includes(patientId)) {
            return esc;
          }
          const allDone = esc.patientIds.every((pid) => {
            const pt = nextPatients.find((item) => item.id === pid);
            if (!pt) return true;
            return esc.targetRole === 'bidan'
              ? countFilledMidwiferyForms(pt.midwiferyRecords) >= 4
              : pt.status === 'lengkap';
          });
          if (!allDone) return esc;
          return {
            ...esc,
            status: 'Selesai',
            resolvedAt: esc.resolvedAt || completedAtTimestamp,
            resolvedBy: esc.resolvedBy || currentUser.name,
            isReadByTarget: true,
          };
        })
      );
    }

    appendAuditLog(currentUser, {
      actionType: currentUser.role === 'rekam_medis' ? 'mengedit' : 'mengunggah',
      actionLabel: isRekamMedisBabyIdScan
        ? 'Upload Scan Identifikasi Bayi'
        : currentUser.role === 'rekam_medis'
        ? 'Verifikasi Lampiran'
        : 'Upload File',
      targetType: 'berkas_rm',
      targetId: target.id,
      targetLabel: `${target.rmNumber} · ${target.patientName}`,
      details: isRekamMedisBabyIdScan
        ? `Mengunggah scan Identifikasi Bayi: ${newFiles
            .map((f) => f.fileName)
            .join(', ')}`
        : currentUser.role === 'rekam_medis'
        ? `Melengkapi ${newFiles.length} lampiran verifikasi: ${newFiles
            .map((f) => f.fileName)
            .join(', ')}`
        : `Upload ${newFiles.length} file: ${newFiles
            .map((f) => f.fileName)
            .join(', ')}`,
    });

    showToast(`${newFiles.length} file ditambahkan ke ${target.rmNumber}.`);
  };

  const handleUpdatePatientFile = (
    patientId: string,
    updatedFile: MedicalRecordFile
  ) => {
    if (!currentUser) return;
    const target = patients.find((p) => p.id === patientId);
    const existingFile = target?.uploadedFiles.find(
      (f) => f.id === updatedFile.id
    );
    if (!target || !existingFile || !canUserEditFile(currentUser.role, existingFile)) {
      showToast('Anda tidak memiliki izin mengedit file ini.');
      return;
    }

    setPatients((prev) =>
      prev.map((p) =>
        p.id === patientId
          ? {
              ...p,
              uploadedFiles: p.uploadedFiles.map((f) =>
                f.id === updatedFile.id ? updatedFile : f
              ),
            }
          : p
      )
    );

    appendAuditLog(currentUser, {
      actionType: 'mengedit',
      actionLabel: 'Edit File',
      targetType: 'berkas_rm',
      targetId: target.id,
      targetLabel: `${target.rmNumber} · ${target.patientName}`,
      details: `Memperbarui ${updatedFile.fileName} (${updatedFile.categoryLabel})`,
    });

    showToast(`File ${updatedFile.fileName} berhasil diperbarui.`);
  };

  const handleDeletePatientFile = (patientId: string, fileId: string) => {
    if (!currentUser || !getRolePermissions(currentUser.role).canDeleteAttachment) {
      showToast('Hanya Rekam Medis yang dapat menghapus file.');
      return;
    }

    const target = patients.find((p) => p.id === patientId);
    const deletedFile = target?.uploadedFiles.find((f) => f.id === fileId);

    setPatients((prev) =>
      prev.map((p) => {
        if (p.id !== patientId) return p;
        const targetFile = p.uploadedFiles.find((f) => f.id === fileId);
        if (targetFile?.previewUrl) {
          URL.revokeObjectURL(targetFile.previewUrl);
        }
        return {
          ...p,
          uploadedFiles: p.uploadedFiles.filter((f) => f.id !== fileId),
        };
      })
    );

    if (target && deletedFile) {
      appendAuditLog(currentUser, {
        actionType: 'menghapus',
        actionLabel: 'Hapus File',
        targetType: 'berkas_rm',
        targetId: target.id,
        targetLabel: `${target.rmNumber} · ${target.patientName}`,
        details: `Menghapus ${deletedFile.fileName}`,
      });
    }

    showToast('File berhasil dihapus.');
  };

  const triggerAutoFollowUpForOverLimit = (
    overLimitReminders: DoctorReminder[],
    actorName: string
  ) => {
    const qualified = overLimitReminders.filter(
      (r) => r.reminderCount > MAX_REMINDER_LIMIT
    );
    if (qualified.length === 0) return;

    const now = new Date();
    const createdAtIso = now.toISOString();
    const createdAt = formatAuditTimestamp(now);
    const dueDate = new Date(now.getTime() + 24 * 3600 * 1000);
    const dueAtIso = dueDate.toISOString();
    const dueAt = formatAuditTimestamp(dueDate);

    updateFollowUpEscalations((prev) => {
      let next = [...prev];

      qualified.forEach((rem) => {
        const existingIdx = next.findIndex(
          (esc) =>
            esc.status !== 'Selesai' &&
            esc.targetRole === rem.targetRole &&
            esc.targetPersonName.toLowerCase() === rem.targetName.toLowerCase()
        );

        if (existingIdx >= 0) {
          const existing = next[existingIdx];
          const hasPatient = existing.patientIds.includes(rem.patientId);
          const nextPatientIds = hasPatient
            ? existing.patientIds
            : [...existing.patientIds, rem.patientId];
          const nextRmNumbers = hasPatient
            ? existing.rmNumbers
            : [...existing.rmNumbers, rem.rmNumber];
          const nextPatientNames = hasPatient
            ? existing.patientNames
            : [...existing.patientNames, rem.patientName];
          const nextWards = existing.roomWards.includes(rem.roomWard)
            ? existing.roomWards
            : [...existing.roomWards, rem.roomWard];
          const nextMaxCount = Math.max(
            existing.maxReminderCount,
            rem.reminderCount
          );

          next[existingIdx] = {
            ...existing,
            patientIds: nextPatientIds,
            rmNumbers: nextRmNumbers,
            patientNames: nextPatientNames,
            roomWards: nextWards,
            maxReminderCount: nextMaxCount,
            incompleteFilesCount: nextPatientIds.length,
            triggerReason: `Terdapat ${nextPatientIds.length} berkas belum lengkap yang telah melebihi batas ${MAX_REMINDER_LIMIT}x reminder (hingga ${nextMaxCount}x reminder).`,
            isReadByTarget: hasPatient ? existing.isReadByTarget : false,
          };
        } else {
          const isBidanTarget = rem.targetRole === 'bidan';
          const newEsc: FollowUpEscalation = {
            id: `esc-auto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            targetRole: rem.targetRole,
            targetPersonName: rem.targetName,
            patientIds: [rem.patientId],
            rmNumbers: [rem.rmNumber],
            patientNames: [rem.patientName],
            roomWards: [rem.roomWard],
            maxReminderCount: rem.reminderCount,
            incompleteFilesCount: 1,
            actionType: 'eskalasi_komite',
            escalatedTo: isBidanTarget
              ? 'Kepala Ruang VK & Komite Kebidanan'
              : 'Komite Medis & Direktur Pelayanan',
            triggerReason: `Berkas ${rem.rmNumber} belum lengkap setelah melewati batas ${MAX_REMINDER_LIMIT}x reminder (ke-${rem.reminderCount}).`,
            instructionNote: isBidanTarget
              ? 'Mohon segera melengkapi 4 formulir berkas kebidanan dan identifikasi bayi baru lahir sesuai standar.'
              : 'Mohon segera melengkapi berkas rekam medis & pengesahan TTD DPJP sesuai standar STARKES.',
            createdAt,
            createdAtIso,
            createdBy: actorName,
            dueAt,
            dueAtIso,
            status: 'Menunggu Respons',
            isReadByTarget: false,
            isAutoTriggered: true,
          };
          next = [newEsc, ...next];
        }
      });

      return next;
    });
  };

  const handleSendReminder = (
    patient: PatientAuditRecord,
    options?: {
      deadlineAtIso?: string;
      note?: string;
      targetRole?: ReminderTargetRole | 'both';
      customMissingItems?: Partial<Record<ReminderTargetRole, string[]>>;
    }
  ) => {
    if (!currentUser || currentUser.role !== 'rekam_medis') {
      showToast('Hanya Rekam Medis yang dapat mengirim reminder.');
      return;
    }

    const isDoctorComplete = patient.status === 'lengkap';
    const isBidanComplete =
      countFilledMidwiferyForms(patient.midwiferyRecords) >= 4;

    const requestedRoles: ReminderTargetRole[] =
      options?.customMissingItems
        ? (['dokter', 'bidan'] as ReminderTargetRole[]).filter(
            (role) => (options.customMissingItems?.[role]?.length ?? 0) > 0
          )
        : options?.targetRole === 'both'
        ? ['dokter', 'bidan']
        : options?.targetRole
        ? [options.targetRole]
        : !isDoctorComplete
        ? ['dokter']
        : ['bidan'];

    const eligibleRoles = options?.customMissingItems
      ? requestedRoles
      : requestedRoles.filter((role) =>
          role === 'bidan' ? !isBidanComplete : !isDoctorComplete
        );

    if (eligibleRoles.length === 0) {
      if (options?.targetRole === 'bidan') {
        showToast('Keempat berkas kebidanan pasien ini sudah lengkap.');
      } else if (options?.targetRole === 'both') {
        showToast('Berkas Dokter dan Kebidanan pasien ini sudah lengkap.');
      } else {
        showToast('Berkas sudah lengkap, tidak memerlukan reminder.');
      }
      return;
    }

    const now = new Date();
    const sentAtIso = now.toISOString();
    const sentAt = formatAuditTimestamp(now);
    const defaultHours = 24;
    const parsedDeadline = options?.deadlineAtIso
      ? new Date(options.deadlineAtIso)
      : new Date(now.getTime() + defaultHours * 60 * 60 * 1000);
    const deadlineDate = Number.isNaN(parsedDeadline.getTime())
      ? new Date(now.getTime() + defaultHours * 60 * 60 * 1000)
      : parsedDeadline;
    const deadlineAtIso = deadlineDate.toISOString();
    const deadlineAt = formatAuditTimestamp(deadlineDate);

    const builtReminders: DoctorReminder[] = eligibleRoles.map((targetRole) => {
      const customItems = options?.customMissingItems?.[targetRole];
      const missingItems =
        customItems && customItems.length > 0
          ? customItems
          : targetRole === 'bidan'
          ? getMissingMidwiferyLabels(patient)
          : (Object.keys(CHECKLIST_NAMES) as Array<keyof AuditChecklist>)
              .filter((key) => !patient.auditChecklist[key])
              .map((key) => CHECKLIST_NAMES[key]);

      const targetName =
        targetRole === 'bidan'
          ? getAssignedMidwifeName(patient)
          : patient.dpjpName;

      const reminderNote =
        options?.note?.trim() ||
        (customItems && customItems.length > 0
          ? `Mohon segera melengkapi: ${customItems.join(', ')}.`
          : targetRole === 'bidan'
          ? 'Mohon segera melengkapi 4 formulir berkas kebidanan & bayi baru lahir pasien ini.'
          : patient.reviewerNotes?.trim() ||
            'Mohon segera melengkapi atau memperbaiki berkas rekam medis pasien ini.');

      const existing = doctorReminders.find(
        (r) => r.patientId === patient.id && r.targetRole === targetRole
      );
      const nextAttempt = existing ? existing.reminderCount + 1 : 1;

      const newLogEntry = {
        id: `rem-log-${Date.now()}-${targetRole}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        attempt: nextAttempt,
        sentAt,
        sentAtIso,
        sentBy: currentUser.name,
        deadlineAt,
        deadlineAtIso,
        triggerType: 'manual' as const,
        note: reminderNote,
      };

      return {
        id:
          existing?.id ||
          `rem-${Date.now()}-${targetRole}-${Math.random()
            .toString(36)
            .slice(2, 6)}`,
        patientId: patient.id,
        rmNumber: patient.rmNumber,
        patientName: patient.patientName,
        roomWard: patient.roomWard,
        dpjpName: patient.dpjpName,
        targetRole,
        targetName,
        patientStatus: patient.status,
        missingItems,
        note: reminderNote,
        sentBy: currentUser.name,
        sentByRoleLabel: getShortRoleLabel(currentUser.role),
        sentAt,
        sentAtIso,
        deadlineAt,
        deadlineAtIso,
        reminderCount: nextAttempt,
        history: [newLogEntry, ...(existing?.history || [])],
        completedAt: undefined,
        completedBy: undefined,
        isRead: false,
      };
    });

    const targetRolesSet = new Set(eligibleRoles);
    updateDoctorReminders((prev) => [
      ...builtReminders,
      ...prev.filter(
        (r) => !(r.patientId === patient.id && targetRolesSet.has(r.targetRole))
      ),
    ]);

    const overLimitBuilt = builtReminders.filter(
      (r) => r.reminderCount > MAX_REMINDER_LIMIT
    );
    if (overLimitBuilt.length > 0) {
      triggerAutoFollowUpForOverLimit(overLimitBuilt, currentUser.name);
    }

    builtReminders.forEach((rem) => {
      const roleLabel = rem.targetRole === 'bidan' ? 'Bidan' : 'Dokter';
      if (rem.reminderCount > MAX_REMINDER_LIMIT) {
        appendAuditLog(currentUser, {
          actionType: 'tindak_lanjut',
          actionLabel: 'Melebihi 2x Reminder',
          targetType: 'tindak_lanjut',
          targetId: patient.id,
          targetLabel: `${patient.rmNumber} · ${patient.patientName}`,
          details: `Reminder ke-${rem.reminderCount} ke ${rem.targetName} (${roleLabel}) melebihi batas 2x · Diteruskan ke Tindak Lanjut`,
        });
      } else {
        appendAuditLog(currentUser, {
          actionType: 'reminder',
          actionLabel: `Kirim Reminder ke-${rem.reminderCount}`,
          targetType: 'berkas_rm',
          targetId: patient.id,
          targetLabel: `${patient.rmNumber} · ${patient.patientName}`,
          details: `Reminder ke-${rem.reminderCount} dikirim ke ${rem.targetName} (${roleLabel}) · Batas waktu: ${deadlineAt}${
            rem.missingItems.length > 0
              ? ` · Kurang: ${rem.missingItems.join(', ')}`
              : ''
          }`,
        });
      }
    });

    if (builtReminders.length === 2) {
      showToast(
        overLimitBuilt.length > 0
          ? `Reminder (${patient.rmNumber}) dikirim ke Dokter & Bidan (>2x diteruskan ke Tindak Lanjut).`
          : `Reminder (${patient.rmNumber}) dikirim ke Dokter & Bidan · Batas ${deadlineAt}.`
      );
    } else {
      const single = builtReminders[0];
      showToast(
        single.reminderCount > MAX_REMINDER_LIMIT
          ? `Reminder ke-${single.reminderCount} ke ${single.targetName} melebihi batas 2x reminder — diteruskan ke Tindak Lanjut.`
          : `Reminder ke-${single.reminderCount} (${patient.rmNumber}) dikirim ke ${single.targetName} · Batas ${deadlineAt}.`
      );
    }
  };

  // Automatically issue follow-up reminder if doctor/bidan has not completed record past deadline
  useEffect(() => {
    const checkOverdueReminders = () => {
      const now = new Date();
      const nowMs = now.getTime();

      const overdueItems = doctorReminders.filter((rem) => {
        const patient = patients.find((p) => p.id === rem.patientId);
        if (!patient || isReminderCompleteForPatient(rem, patient)) {
          return false;
        }
        const deadlineMs = new Date(rem.deadlineAtIso).getTime();
        return !Number.isNaN(deadlineMs) && nowMs > deadlineMs;
      });

      if (overdueItems.length === 0) return;

      const sentAtIso = now.toISOString();
      const sentAt = formatAuditTimestamp(now);
      const nextDeadline = new Date(nowMs + 24 * 60 * 60 * 1000);
      const nextDeadlineIso = nextDeadline.toISOString();
      const nextDeadlineFormatted = formatAuditTimestamp(nextDeadline);

      const updatedIds = new Set(overdueItems.map((item) => item.id));
      const nextOverLimitReminders: DoctorReminder[] = [];

      updateDoctorReminders((prev) =>
        prev.map((rem) => {
          if (!updatedIds.has(rem.id)) return rem;
          const nextAttempt = rem.reminderCount + 1;
          const followUpNote =
            nextAttempt > MAX_REMINDER_LIMIT
              ? `Reminder otomatis 24 jam ke-${nextAttempt} (>2x batas): batas waktu ${rem.deadlineAt} terlewat. Kasus diteruskan ke Tindak Lanjut.`
              : `Reminder otomatis setiap 24 jam (ke-${nextAttempt}): batas waktu ${rem.deadlineAt} telah terlewat dan berkas belum dilengkapi.`;
          const autoEntry = {
            id: `rem-auto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            attempt: nextAttempt,
            sentAt,
            sentAtIso,
            sentBy: 'Sistem MedInsight (Otomatis)',
            deadlineAt: nextDeadlineFormatted,
            deadlineAtIso: nextDeadlineIso,
            triggerType: 'auto_overdue' as const,
            note: followUpNote,
          };

          const updatedRem: DoctorReminder = {
            ...rem,
            sentAt,
            sentAtIso,
            deadlineAt: nextDeadlineFormatted,
            deadlineAtIso: nextDeadlineIso,
            reminderCount: nextAttempt,
            note: followUpNote,
            history: [autoEntry, ...rem.history],
            isRead: false,
          };
          if (nextAttempt > MAX_REMINDER_LIMIT) {
            nextOverLimitReminders.push(updatedRem);
          }
          return updatedRem;
        })
      );

      if (nextOverLimitReminders.length > 0) {
        triggerAutoFollowUpForOverLimit(
          nextOverLimitReminders,
          currentUser?.name || 'Sistem MedInsight (Otomatis)'
        );
      }

      if (currentUser) {
        overdueItems.forEach((rem) => {
          const nextAttempt = rem.reminderCount + 1;
          appendAuditLog(currentUser, {
            actionType:
              nextAttempt > MAX_REMINDER_LIMIT ? 'tindak_lanjut' : 'reminder',
            actionLabel:
              nextAttempt > MAX_REMINDER_LIMIT
                ? `Eskalasi >2x Reminder (Ke-${nextAttempt})`
                : `Reminder Otomatis ke-${nextAttempt}`,
            targetType:
              nextAttempt > MAX_REMINDER_LIMIT ? 'tindak_lanjut' : 'berkas_rm',
            targetId: rem.patientId,
            targetLabel: `${rem.rmNumber} · ${rem.patientName}`,
            details: `Melewati batas waktu (${rem.deadlineAt}) · Reminder ulang dikirim ke ${rem.targetName}`,
          });
        });
      }

      if (currentUser?.role === 'rekam_medis') {
        if (nextOverLimitReminders.length > 0) {
          showToast(
            `${nextOverLimitReminders.length} berkas melewati batas 2x reminder — diteruskan ke Tindak Lanjut.`
          );
        } else if (overdueItems.length === 1) {
          showToast(
            `Batas waktu terlewat: reminder ulang otomatis dikirim ke ${overdueItems[0].targetName}.`
          );
        } else {
          showToast(
            `${overdueItems.length} berkas melewati batas waktu: reminder ulang otomatis dikirim.`
          );
        }
      } else if (
        currentUser?.role === 'dokter' ||
        currentUser?.role === 'bidan'
      ) {
        const myOverdue = overdueItems.filter((rem) =>
          isClinicianTargetForUser(currentUser, rem.targetRole, rem.targetName)
        );
        if (myOverdue.length === 1) {
          showToast(
            `Reminder ulang: berkas ${myOverdue[0].rmNumber} melewati batas waktu.`
          );
        } else if (myOverdue.length > 1) {
          showToast(
            `Reminder ulang: ${myOverdue.length} berkas Anda melewati batas waktu.`
          );
        }
      }
    };

    checkOverdueReminders();
    const intervalId = window.setInterval(checkOverdueReminders, 10000);
    return () => window.clearInterval(intervalId);
  }, [doctorReminders, patients, currentUser]);

  const handleMarkReminderRead = (reminderId: string) => {
    updateDoctorReminders((prev) =>
      prev.map((r) => (r.id === reminderId ? { ...r, isRead: true } : r))
    );
  };

  const handleMarkAllRemindersRead = () => {
    updateDoctorReminders((prev) =>
      prev.map((r) => {
        if (
          currentUser &&
          (currentUser.role === 'dokter' || currentUser.role === 'bidan') &&
          !isClinicianTargetForUser(currentUser, r.targetRole, r.targetName)
        ) {
          return r;
        }
        return { ...r, isRead: true };
      })
    );
  };

  const handleCreateFollowUp = (payload: {
    targetRole: ReminderTargetRole | 'both';
    targetPersonName: string;
    patientIds: string[];
    maxReminderCount: number;
    actionType: FollowUpActionType;
    escalatedTo: string;
    triggerReason: string;
    instructionNote: string;
    dueHours: number;
  }) => {
    if (!currentUser || !getRolePermissions(currentUser.role).canManageFollowUp) {
      showToast('Hanya Manajemen yang dapat membuat tindak lanjut.');
      return;
    }

    const now = new Date();
    const createdAtIso = now.toISOString();
    const createdAt = formatAuditTimestamp(now);
    const dueDate = new Date(now.getTime() + payload.dueHours * 3600 * 1000);

    const matchedPatients = patients.filter((p) =>
      payload.patientIds.includes(p.id)
    );
    const uniqueWards = Array.from(
      new Set(matchedPatients.map((p) => p.roomWard))
    );

    const targetRoles: ReminderTargetRole[] =
      payload.targetRole === 'both' ? ['dokter', 'bidan'] : [payload.targetRole];

    const newEscalations: FollowUpEscalation[] = targetRoles.map((role) => {
      const resolvedPersonName =
        payload.targetRole === 'both'
          ? role === 'bidan'
            ? matchedPatients[0]
              ? getAssignedMidwifeName(matchedPatients[0])
              : 'Bidan Penanggung Jawab'
            : matchedPatients[0]?.dpjpName || 'Dokter DPJP'
          : payload.targetPersonName;

      return {
        id: `esc-${Date.now()}-${role}-${Math.random().toString(36).slice(2, 6)}`,
        targetRole: role,
        targetPersonName: resolvedPersonName,
        patientIds: payload.patientIds,
        rmNumbers: matchedPatients.map((p) => p.rmNumber),
        patientNames: matchedPatients.map((p) => p.patientName),
        roomWards: uniqueWards,
        maxReminderCount: payload.maxReminderCount,
        incompleteFilesCount: payload.patientIds.length,
        actionType: payload.actionType,
        escalatedTo: payload.escalatedTo,
        triggerReason: payload.triggerReason,
        instructionNote: payload.instructionNote,
        createdAt,
        createdAtIso,
        createdBy: currentUser.name,
        dueAt: formatAuditTimestamp(dueDate),
        dueAtIso: dueDate.toISOString(),
        status: 'Menunggu Respons',
        isReadByTarget: false,
        isAutoTriggered: false,
      };
    });

    updateFollowUpEscalations((prev) => [...newEscalations, ...prev]);

    newEscalations.forEach((esc) => {
      appendAuditLog(currentUser, {
        actionType: 'tindak_lanjut',
        actionLabel: 'Buat Tindak Lanjut',
        targetType: 'tindak_lanjut',
        targetId: esc.id,
        targetLabel: `${esc.targetPersonName} (${payload.patientIds.length} berkas)`,
        details: `${FOLLOW_UP_ACTION_LABELS[payload.actionType]} · Eskalasi ke ${payload.escalatedTo}`,
      });
    });

    if (newEscalations.length === 2) {
      showToast(
        `Tindak lanjut untuk Dokter & Bidan (${payload.patientIds.length} berkas) berhasil dikirim.`
      );
    } else {
      showToast(
        `Tindak lanjut untuk ${newEscalations[0].targetPersonName} (${payload.patientIds.length} berkas) berhasil dibuat.`
      );
    }
  };

  const handleUpdateFollowUpStatus = (id: string, status: FollowUpStatus) => {
    if (!currentUser || !getRolePermissions(currentUser.role).canManageFollowUp) {
      showToast('Hanya Manajemen yang dapat mengubah status tindak lanjut.');
      return;
    }
    const target = followUpEscalations.find((e) => e.id === id);
    const nowFormatted = formatAuditTimestamp();

    updateFollowUpEscalations((prev) =>
      prev.map((esc) =>
        esc.id === id
          ? {
              ...esc,
              status,
              resolvedAt: status === 'Selesai' ? nowFormatted : undefined,
              resolvedBy: status === 'Selesai' ? currentUser.name : undefined,
            }
          : esc
      )
    );

    if (target) {
      appendAuditLog(currentUser, {
        actionType: 'tindak_lanjut',
        actionLabel: 'Status Tindak Lanjut',
        targetType: 'tindak_lanjut',
        targetId: target.id,
        targetLabel: target.targetPersonName,
        details: `Status tindak lanjut diubah menjadi ${status}`,
      });
    }

    showToast(`Status tindak lanjut diperbarui: ${status}.`);
  };

  const handleSubmitFollowUpResponse = (id: string, responseNote: string) => {
    if (!currentUser) return;
    const target = followUpEscalations.find((e) => e.id === id);
    const nowFormatted = formatAuditTimestamp();

    updateFollowUpEscalations((prev) =>
      prev.map((esc) =>
        esc.id === id
          ? {
              ...esc,
              responseNote,
              respondedBy: currentUser.name,
              respondedAt: nowFormatted,
              status:
                esc.status === 'Menunggu Respons'
                  ? 'Dalam Tindak Lanjut'
                  : esc.status,
              isReadByTarget: true,
            }
          : esc
      )
    );

    if (target) {
      appendAuditLog(currentUser, {
        actionType: 'tindak_lanjut',
        actionLabel: 'Tanggapan Tindak Lanjut',
        targetType: 'tindak_lanjut',
        targetId: target.id,
        targetLabel: target.targetPersonName,
        details: `Tanggapan dikirim: "${responseNote}"`,
      });
    }

    showToast('Tanggapan tindak lanjut berhasil dikirim.');
  };

  const handleMarkFollowUpRead = (id: string) => {
    updateFollowUpEscalations((prev) =>
      prev.map((esc) =>
        esc.id === id ? { ...esc, isReadByTarget: true } : esc
      )
    );
  };

  const handleSendFollowUpChannel = (payload: {
    escalationId?: string;
    targetRole: ReminderTargetRole;
    targetPersonName: string;
    channel: 'whatsapp' | 'email';
    recipientContact: string;
    subject?: string;
    message: string;
    rmNumbers: string[];
    attachSkPolicy?: boolean;
  }) => {
    if (!currentUser || !getRolePermissions(currentUser.role).canManageFollowUp) {
      showToast('Hanya Manajemen yang dapat mengirim undangan tindak lanjut.');
      return;
    }

    const nowFormatted = formatAuditTimestamp();
    const channelLabel = payload.channel === 'whatsapp' ? 'WhatsApp' : 'Email';
    const withSk = payload.attachSkPolicy !== false;

    if (payload.escalationId) {
      updateFollowUpEscalations((prev) =>
        prev.map((esc) =>
          esc.id === payload.escalationId
            ? {
                ...esc,
                lastNotifiedChannel: payload.channel,
                lastNotifiedAt: nowFormatted,
                lastNotifiedWithSk: withSk,
                status:
                  esc.status === 'Menunggu Respons'
                    ? 'Dalam Tindak Lanjut'
                    : esc.status,
              }
            : esc
        )
      );
    }

    appendAuditLog(currentUser, {
      actionType: 'tindak_lanjut',
      actionLabel: `Kirim ${channelLabel} Tindak Lanjut`,
      targetType: 'tindak_lanjut',
      targetId: payload.escalationId || payload.rmNumbers[0],
      targetLabel: `${payload.targetPersonName} (${payload.rmNumbers.length} berkas)`,
      details: `Pesan otomatis ${channelLabel} (>2x reminder)${
        withSk ? ' + Lampiran SK Kebijakan RME (045/SK-DIR/RSIA-KI/XI/2026)' : ''
      } dikirim ke ${payload.recipientContact} untuk RM: ${payload.rmNumbers.join(', ')}`,
    });

    showToast(
      `Pesan ${channelLabel} tindak lanjut${
        withSk ? ' beserta lampiran SK Kebijakan RME' : ''
      } berhasil dikirim ke ${payload.targetPersonName}.`
    );
  };

  const handleAddRisk = (newRiskData: Omit<RiskRegisterItem, 'id'>) => {
    if (!currentUser || !getRolePermissions(currentUser.role).canEditRiskRegister) {
      showToast('Mode lihat saja: tidak bisa tambah risiko.');
      return;
    }
    const newRisk: RiskRegisterItem = {
      ...newRiskData,
      id: `risk-0${risks.length + 1}`,
    };
    setRisks([newRisk, ...risks]);

    appendAuditLog(currentUser, {
      actionType: 'risiko',
      actionLabel: 'Tambah Risiko',
      targetType: 'risiko',
      targetId: newRisk.id,
      targetLabel: `${newRisk.starkesStandard} · ${newRisk.unit}`,
      details: `${newRisk.riskLevel}: ${newRisk.riskDescription}`,
    });

    showToast(`Risiko ${newRisk.starkesStandard} ditambahkan.`);
  };

  const handleUpdateRiskStatus = (
    id: string,
    newStatus: 'Open' | 'In Progress' | 'Resolved'
  ) => {
    if (!currentUser || !getRolePermissions(currentUser.role).canEditRiskRegister) {
      showToast('Mode lihat saja: tidak bisa ubah status.');
      return;
    }
    const targetRisk = risks.find((r) => r.id === id);
    setRisks((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: newStatus } : r))
    );

    if (targetRisk) {
      appendAuditLog(currentUser, {
        actionType: 'risiko',
        actionLabel: 'Ubah Status Risiko',
        targetType: 'risiko',
        targetId: targetRisk.id,
        targetLabel: `${targetRisk.starkesStandard} · ${targetRisk.unit}`,
        details: `Status diperbarui`,
      });
    }

    showToast('Status risiko diperbarui.');
  };

  const handleOpenIncompleteRecords = () => {
    setIsUrgentFilterActive(false);
    setStatusFilter('all');
    setAuditInitialFilter('incomplete_only');
    setCurrentTab('audit-kuantitatif');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!currentUser) {
    return (
      <LoginScreen
        onLogin={(user, meta) => {
          setCurrentUser(user);
          setCurrentTab('beranda');
          appendAuditLog(user, {
            actionType: 'masuk',
            actionLabel: meta?.isNewRegistration ? 'Daftar Akun' : 'Masuk',
            targetType: 'sistem',
            targetLabel: 'MedInsight',
            details: meta?.isNewRegistration
              ? `Daftar akun (${meta.username}) sebagai ${getShortRoleLabel(user.role)}`
              : `Masuk sebagai ${getShortRoleLabel(user.role)}`,
          });
          showToast(
            meta?.isNewRegistration
              ? `Akun terdaftar. Selamat datang, ${user.name}`
              : `Selamat datang, ${user.name}`
          );
        }}
      />
    );
  }

  const permissions = getRolePermissions(currentUser.role);
  const displayedPatients = isUrgentFilterActive
    ? scopedPatients.filter((p) => p.isApproachingDeadline)
    : scopedPatients;

  const reviewingPatient = reviewingPatientId
    ? patients.find((p) => p.id === reviewingPatientId) ?? null
    : null;

  const isClinicianUser =
    currentUser.role === 'dokter' || currentUser.role === 'bidan';

  const scopedReminders = isClinicianUser
    ? doctorReminders.filter((r) =>
        isClinicianTargetForUser(currentUser, r.targetRole, r.targetName)
      )
    : doctorReminders;

  const activeDoctorReminders = scopedReminders.filter((r) => {
    const match = patients.find((p) => p.id === r.patientId);
    return !isReminderCompleteForPatient(r, match);
  });
  const unreadDoctorRemindersCount = activeDoctorReminders.filter(
    (r) => !r.isRead
  ).length;

  const scopedActiveEscalations = followUpEscalations.filter((esc) => {
    if (esc.status === 'Selesai') return false;
    if (isClinicianUser) {
      return isClinicianTargetForUser(
        currentUser,
        esc.targetRole,
        esc.targetPersonName
      );
    }
    return true;
  });

  const unreadEscalationsCount = isClinicianUser
    ? scopedActiveEscalations.filter((esc) => !esc.isReadByTarget).length
    : 0;

  const totalBellBadgeCount =
    unreadDoctorRemindersCount + unreadEscalationsCount;

  const overLimitIncompleteCount = activeDoctorReminders.filter(
    (r) => r.reminderCount > MAX_REMINDER_LIMIT
  ).length;

  const followUpBadgeCount = isClinicianUser
    ? scopedActiveEscalations.length
    : scopedActiveEscalations.length > 0
    ? scopedActiveEscalations.length
    : overLimitIncompleteCount;

  const currentPageTitle =
    currentUser.role === 'dokter' && currentTab === 'audit-kuantitatif'
      ? 'Lengkapi Berkas'
      : currentUser.role === 'bidan' && currentTab === 'audit-kuantitatif'
      ? 'Berkas Kebidanan & Bayi Baru Lahir'
      : TAB_TITLES[currentTab];

  const currentPageSubtitle =
    currentTab === 'audit-kuantitatif'
      ? currentUser.role === 'bidan'
        ? 'Tambahkan dan edit asesmen awal kebidanan, laporan kelahiran, identifikasi bayi baru lahir, serta lembar observasi pasca persalinan.'
        : currentUser.role === 'dokter'
        ? 'Pantau dan lengkapi berkas rekam medis atas nama Anda sebelum melewati batas waktu.'
        : 'Pemantauan kelengkapan berkas RME bulanan, harian, dan tindak lanjut.'
      : currentTab === 'validasi-coding'
      ? 'Cari kode ICD-10 berdasarkan kode atau nama penyakit, serta kode ICD-9 berdasarkan kode atau nama tindakan.'
      : currentTab === 'analisis-geospasial'
      ? 'Pemantauan sebaran geografis kasus berdasarkan wilayah asal pasien dan periode waktu.'
      : currentTab === 'manajemen-risiko'
      ? permissions.canEditRiskRegister
        ? 'Catat dan pantau tindak lanjut temuan mutu pelayanan.'
        : 'Mode lihat saja: pantau daftar risiko dan status perbaikannya.'
      : currentTab === 'kebijakan-rme'
      ? 'No. 045/SK-DIR/RSIA-KI/XI/2026 · 1 November 2026 · dr. Ratna Kusumawati, MARS'
      : currentTab === 'audit-trail'
      ? permissions.isReadOnly
        ? 'Mode lihat saja: pantau siapa saja yang masuk, melihat, upload, dan mengedit data.'
        : 'Catatan lengkap siapa saja yang masuk, melihat, upload, dan mengedit data.'
      : null;

  return (
    <div className="relative min-h-screen bg-dashboard-canvas flex antialiased font-sans">
      {/* Multi-Tone Clinical Liquid Glass Backdrop */}
      <div
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
        aria-hidden="true"
      >
        {/* Precision Micro-Dot & Architectural Hairline Pattern */}
        <div className="absolute inset-0 bg-dashboard-pattern" />

        {/* Harmonized Sapphire, Teal, Periwinkle & Aqua Mesh Blobs */}
        <div className="animate-aura-slow absolute -top-36 left-40 w-[560px] h-[560px] rounded-full bg-blue-400/22 blur-3xl" />
        <div className="animate-aura-reverse absolute -top-20 -right-24 w-[500px] h-[500px] rounded-full bg-teal-300/24 blur-3xl" />
        <div className="animate-aura-slow absolute top-1/3 right-1/4 w-[420px] h-[420px] rounded-full bg-sky-300/20 blur-3xl" />
        <div className="animate-aura-reverse absolute -bottom-32 left-1/3 w-[540px] h-[540px] rounded-full bg-cyan-300/24 blur-3xl" />
        <div className="animate-aura-slow absolute bottom-8 right-12 w-[400px] h-[400px] rounded-full bg-indigo-300/20 blur-3xl" />

        {/* Subtle Translucent Orbital Light Rings & Top Prism Sheen */}
        <div className="animate-spin-ultra-slow absolute -top-56 right-1/5 w-[720px] h-[720px] rounded-full border border-dashed border-blue-300/35" />
        <div className="animate-spin-ultra-slow absolute -bottom-64 left-1/4 w-[780px] h-[780px] rounded-full border border-teal-300/30" />
        <div className="absolute inset-0 bg-gradient-to-br from-white/35 via-transparent to-teal-100/25" />

        {/* Airy Moving Clinical & Geospatial Decorative Elements */}
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 1440 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
        >
          {/* Sweeping Soft Clinical Wave */}
          <path
            d="M140 760 C 360 720, 520 790, 740 745 C 940 705, 1140 650, 1460 675"
            stroke="url(#dashWaveGrad)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M180 785 C 420 745, 580 815, 810 770 C 1010 730, 1190 680, 1460 705"
            stroke="#0D9488"
            strokeOpacity="0.18"
            strokeWidth="1.2"
            strokeDasharray="8 12"
            className="animate-dash-flow"
          />

          {/* Top-Right Geospatial Contour & Pulsing Node Cluster */}
          <path
            d="M1110 -20 C 1135 120, 1255 215, 1465 238"
            stroke="#3B82F6"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <path
            d="M1200 -20 C 1220 95, 1315 165, 1465 182"
            stroke="#14B8A6"
            strokeOpacity="0.24"
            strokeWidth="1.2"
            strokeDasharray="6 10"
            className="animate-dash-flow"
          />
          <circle cx="1256" cy="144" r="4" fill="#3B82F6" fillOpacity="0.3" />
          <circle
            cx="1256"
            cy="144"
            r="11"
            stroke="#3B82F6"
            strokeOpacity="0.32"
            strokeWidth="1.2"
            className="animate-pulse-ring origin-[1256px_144px]"
          />
          <circle cx="1348" cy="198" r="3" fill="#0D9488" fillOpacity="0.35" />
          <line x1="1256" y1="144" x2="1348" y2="198" stroke="#60A5FA" strokeOpacity="0.2" strokeWidth="1" />

          {/* Subtle Bottom-Left Telemetry Mini-Arc */}
          <circle cx="315" cy="810" r="3.5" fill="#6366F1" fillOpacity="0.3" />
          <circle
            cx="315"
            cy="810"
            r="10"
            stroke="#6366F1"
            strokeOpacity="0.28"
            strokeWidth="1"
            className="animate-pulse-ring origin-[315px_810px]"
          />
          <circle cx="395" cy="770" r="2.5" fill="#0EA5E9" fillOpacity="0.3" />
          <line x1="315" y1="810" x2="395" y2="770" stroke="#818CF8" strokeOpacity="0.18" strokeWidth="1" />

          <defs>
            <linearGradient id="dashWaveGrad" x1="140" y1="760" x2="1460" y2="675" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0" />
              <stop offset="35%" stopColor="#3B82F6" stopOpacity="0.18" />
              <stop offset="70%" stopColor="#14B8A6" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>

        {/* Simple Drifting Frosted Glass Facets, Rings & Floating Dots */}
        <div className="animate-float-gentle absolute top-24 right-[6%] w-14 h-14 rounded-2xl border border-white/80 bg-white/30 backdrop-blur-sm shadow-[inset_0_1px_1px_rgba(255,255,255,0.85)]" />
        <div className="animate-float-alt absolute bottom-20 right-[10%] w-11 h-11 rounded-xl border border-teal-300/60 bg-teal-100/25" />
        <div className="animate-float-gentle absolute top-[46%] left-[275px] w-9 h-9 rounded-xl border border-blue-200/60 bg-white/25" />
        <div className="animate-float-alt absolute top-[22%] left-[29%] w-8 h-8 rounded-full border border-sky-300/45" />
        <div className="animate-float-gentle absolute bottom-[18%] left-[48%] w-6 h-6 rounded-full border border-teal-300/45" />
        <div className="animate-float-gentle absolute top-32 left-[32%] text-blue-500/30 text-sm font-medium select-none">+</div>
        <div className="animate-float-alt absolute bottom-28 right-[26%] text-teal-600/30 text-sm font-medium select-none">+</div>
        <div className="animate-float-alt absolute top-[28%] right-[14%] w-2 h-2 rounded-full bg-teal-500/35" />
        <div className="animate-float-gentle absolute bottom-[34%] left-[38%] w-2 h-2 rounded-full bg-blue-500/30" />
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 bg-[#0A1931]/90 backdrop-blur-xl text-white px-4 py-3 rounded-xl shadow-[0_12px_32px_rgba(10,25,49,0.35),inset_0_1px_0_rgba(255,255,255,0.2)] border border-sky-300/30 flex items-center gap-2.5 z-50 text-xs">
          <CheckCircle className="w-4 h-4 text-sky-300 shrink-0" />
          <span className="font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Sidebar */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={handleSelectTab}
        currentUser={currentUser}
        followUpBadgeCount={followUpBadgeCount}
        onChangePassword={(newPassword) => {
          updateAccountPassword(currentUser, newPassword);
          appendAuditLog(currentUser, {
            actionType: 'mengedit',
            actionLabel: 'Ubah Kata Sandi',
            targetType: 'sistem',
            targetLabel: currentUser.name,
            details: `Memperbarui kata sandi akun (${getShortRoleLabel(
              currentUser.role
            )})`,
          });
          showToast('Kata sandi berhasil diperbarui.');
        }}
        onLogout={() => {
          appendAuditLog(currentUser, {
            actionType: 'keluar',
            actionLabel: 'Keluar',
            targetType: 'sistem',
            targetLabel: 'MedInsight',
            details: `Keluar dari sesi ${getShortRoleLabel(currentUser.role)}`,
          });
          setCurrentUser(null);
          setShowNotificationDropdown(false);
          setShowRoleDropdown(false);
          setCurrentTab('beranda');
          showToast('Anda telah keluar.');
        }}
      />

      {/* Main Viewport */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0 min-h-screen overflow-x-clip">
        {/* Clean Liquid Glass Top Bar */}
        <header className="min-h-16 py-2.5 glass-header px-6 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-40">
          <div className="min-w-0">
            <h2 className="text-[15px] font-bold text-slate-900 tracking-tight leading-snug truncate">
              {currentPageTitle}
            </h2>
            {currentPageSubtitle && (
              <p className="text-[11px] text-slate-600 leading-snug truncate mt-0.5 hidden sm:block">
                {currentPageSubtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {permissions.canUploadNewRecord && currentTab !== 'upload-berkas' && (
              <button
                type="button"
                onClick={() => handleSelectTab('upload-berkas')}
                className="flex items-center gap-1.5 px-3.5 py-2 glass-btn-primary text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5" />
                <span>Upload Berkas</span>
              </button>
            )}

            {/* Doctor & Bidan Notification Bell */}
            {isClinicianUser && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowNotificationDropdown((prev) => !prev);
                    setShowRoleDropdown(false);
                  }}
                  className="relative flex items-center gap-1.5 px-3 py-1.5 glass-btn-secondary text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                  title="Notifikasi reminder & tindak lanjut kelengkapan berkas"
                  aria-label="Notifikasi reminder"
                >
                  <BellRing
                    className={`w-3.5 h-3.5 ${
                      totalBellBadgeCount > 0
                        ? 'text-amber-600'
                        : 'text-slate-600'
                    }`}
                  />
                  <span className="font-semibold text-slate-800">Notifikasi</span>
                  {totalBellBadgeCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[10px] font-bold font-mono-numbers leading-tight">
                      {totalBellBadgeCount}
                    </span>
                  )}
                </button>

                {showNotificationDropdown && (
                  <div className="absolute right-0 mt-2.5 w-[360px] sm:w-[400px] bg-white/95 backdrop-blur-2xl border border-blue-200/85 rounded-2xl shadow-[0_18px_42px_-10px_rgba(10,25,49,0.28)] p-4 z-50 text-xs space-y-3">
                    <div className="pb-3 border-b border-slate-100 flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="font-bold text-slate-900 text-[13px]">
                          Notifikasi{' '}
                          {currentUser.role === 'bidan' ? 'Bidan' : 'Dokter'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {activeDoctorReminders.length > 0 ||
                          scopedActiveEscalations.length > 0
                            ? `${activeDoctorReminders.length} reminder · ${scopedActiveEscalations.length} tindak lanjut`
                            : 'Tidak ada reminder aktif'}
                        </div>
                      </div>
                      {unreadDoctorRemindersCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRemindersRead}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[11px] font-semibold text-blue-700 cursor-pointer shrink-0 transition"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span>Tandai dibaca</span>
                        </button>
                      )}
                    </div>

                    {scopedActiveEscalations.length > 0 && (
                      <div className="px-3 py-2.5 rounded-xl bg-red-50/90 border border-red-200/80 flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-2 font-semibold text-red-800 text-[11px] min-w-0 truncate">
                          <AlertOctagon className="w-4 h-4 text-red-600 shrink-0" />
                          <span className="truncate">
                            {scopedActiveEscalations.length} Berkas Terlambat (&gt;2x Pengingat)
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setShowNotificationDropdown(false);
                            handleSelectTab('audit-kuantitatif');
                          }}
                          className="text-[11px] font-bold text-red-700 hover:underline cursor-pointer shrink-0"
                        >
                          Lengkapi
                        </button>
                      </div>
                    )}

                    <div className="max-h-80 overflow-y-auto space-y-2 pr-0.5">
                      {activeDoctorReminders.length === 0 ? (
                        <div className="py-8 text-center text-slate-500 text-xs">
                          Belum ada reminder dari Rekam Medis.
                        </div>
                      ) : (
                        activeDoctorReminders.map((reminder) => {
                          const countdown = formatDeadlineCountdown(
                            reminder.deadlineAtIso
                          );
                          const overTwo =
                            reminder.reminderCount > MAX_REMINDER_LIMIT;
                          const missingSummary =
                            reminder.missingItems.length > 2
                              ? `${reminder.missingItems.slice(0, 2).join(', ')} +${
                                  reminder.missingItems.length - 2
                                } lainnya`
                              : reminder.missingItems.join(', ');
                          return (
                            <button
                              key={reminder.id}
                              type="button"
                              onClick={() => {
                                handleMarkReminderRead(reminder.id);
                                setShowNotificationDropdown(false);
                                handleOpenPatientById(reminder.patientId);
                              }}
                              className={`w-full text-left p-3 rounded-xl border transition cursor-pointer space-y-1.5 ${
                                !reminder.isRead
                                  ? 'bg-amber-50/75 border-amber-200/80 hover:bg-amber-50'
                                  : 'bg-slate-50/60 border-slate-100 hover:bg-blue-50/70 hover:border-blue-200/70'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2.5">
                                <div className="flex items-center gap-2 min-w-0">
                                  {!reminder.isRead && (
                                    <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
                                  )}
                                  <span className="font-mono-numbers font-bold text-slate-900 shrink-0">
                                    {reminder.rmNumber}
                                  </span>
                                  <span className="font-semibold text-slate-800 truncate">
                                    {reminder.patientName}
                                  </span>
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0 font-mono-numbers ${
                                    overTwo
                                      ? 'bg-red-100/80 text-red-700'
                                      : 'bg-amber-100/80 text-amber-800'
                                  }`}
                                >
                                  Ke-{reminder.reminderCount}
                                  {overTwo ? ' (>2x)' : ''}
                                </span>
                              </div>

                              <div className="flex items-center justify-between gap-3 text-[11px]">
                                <span className="text-slate-600 truncate">
                                  {missingSummary
                                    ? `Kurang: ${missingSummary}`
                                    : getStatusLabel(reminder.patientStatus)}
                                </span>
                                <span
                                  className={`font-mono-numbers shrink-0 ${
                                    countdown.isOverdue
                                      ? 'text-red-700 font-semibold'
                                      : 'text-blue-700 font-semibold'
                                  }`}
                                >
                                  {reminder.deadlineAt}
                                </span>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Single Clean Role Indicator (Locked while logged in) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowRoleDropdown(!showRoleDropdown);
                  setShowNotificationDropdown(false);
                }}
                className="flex items-center gap-2 px-3 py-1.5 glass-btn-secondary text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                title="Peran aktif sesuai akun yang login"
              >
                {currentUser.role === 'dokter' && (
                  <Stethoscope className="w-3.5 h-3.5 text-emerald-600" />
                )}
                {currentUser.role === 'bidan' && (
                  <Baby className="w-3.5 h-3.5 text-rose-600" />
                )}
                {currentUser.role === 'rekam_medis' && (
                  <ClipboardCheck className="w-3.5 h-3.5 text-blue-600" />
                )}
                {currentUser.role === 'manajemen' && (
                  <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                )}
                <span className="font-semibold text-slate-800">
                  {getShortRoleLabel(currentUser.role)}
                </span>
                <Lock className="w-3 h-3 text-slate-400" />
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {showRoleDropdown && (
                <div className="absolute right-0 mt-2.5 w-72 bg-white/95 backdrop-blur-2xl border border-blue-200/85 rounded-2xl shadow-[0_18px_42px_-10px_rgba(10,25,49,0.28)] p-4 z-50 text-xs space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {currentUser.role === 'dokter' && (
                        <Stethoscope className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                      {currentUser.role === 'bidan' && (
                        <Baby className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                      {currentUser.role === 'rekam_medis' && (
                        <ClipboardCheck className="w-4 h-4 text-blue-600 shrink-0" />
                      )}
                      {currentUser.role === 'manajemen' && (
                        <Building2 className="w-4 h-4 text-indigo-600 shrink-0" />
                      )}
                      <span className="font-bold text-slate-900 text-[13px] truncate">
                        {getShortRoleLabel(currentUser.role)}
                      </span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10.5px] font-semibold shrink-0">
                      Aktif
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50/90 border border-slate-100 space-y-1">
                    <div className="font-semibold text-slate-900 truncate">
                      {currentUser.name}
                    </div>
                    <div className="text-[11px] text-slate-600 truncate">
                      {currentUser.roleTitle}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono-numbers pt-0.5">
                      NIP {currentUser.nip}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Peran terkunci sesuai akun aktif.</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="p-6 flex-1 max-w-[1440px] w-full mx-auto">
          {currentTab === 'beranda' && (
            <div className="space-y-5">
              {/* Role Access Bar (Dokter & Manajemen) */}
              {currentUser.role === 'manajemen' && (
                <div className="px-4 py-2.5 rounded-2xl bg-indigo-500/10 backdrop-blur-xl border border-indigo-300/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] text-indigo-950 text-xs flex items-center gap-2">
                  <Eye className="w-4 h-4 text-indigo-700 shrink-0" />
                  <span>
                    <strong>Mode Lihat Saja:</strong> Anda hanya bisa melihat data, tidak bisa edit atau upload.
                  </span>
                </div>
              )}

              {currentUser.role === 'dokter' && (
                <div className="px-4 py-2.5 rounded-2xl bg-blue-500/12 backdrop-blur-xl border border-blue-300/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] text-blue-950 text-xs flex items-center gap-2">
                  <PenTool className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>
                    <strong>Tugas Dokter ({currentUser.name}):</strong> Lengkapi berkas yang masih kurang atas nama Anda di bawah ini.
                  </span>
                </div>
              )}

              {currentUser.role === 'bidan' && (
                <div className="px-4 py-2.5 rounded-2xl bg-rose-500/10 backdrop-blur-xl border border-rose-300/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] text-rose-950 text-xs flex items-center gap-2">
                  <Baby className="w-4 h-4 text-rose-700 shrink-0" />
                  <span>
                    <strong>Tugas Bidan ({currentUser.name}):</strong> Tambahkan dan edit Asesmen Awal Kebidanan Rawat Inap, Laporan Kelahiran, Identifikasi Bayi Baru Lahir, dan Lembar Observasi Pasca Persalinan.
                  </span>
                </div>
              )}

              <TopAlertBanner
                urgentRecords={urgentRecords}
                onFilterUrgent={handleOpenIncompleteRecords}
                isFiltered={false}
              />

              <KPICards
                patients={scopedPatients}
                activeFilter={statusFilter}
                onFilterStatus={(st) => {
                  setIsUrgentFilterActive(false);
                  setStatusFilter(st);
                }}
                onOpenIncompleteRecords={handleOpenIncompleteRecords}
              />

              {currentUser.role === 'dokter' ? (
                <DoctorPendingQueue
                  patients={displayedPatients}
                  onReviewPatient={openPatientReview}
                  reminders={scopedReminders}
                  doctorName={currentUser.name}
                  onMarkReminderRead={handleMarkReminderRead}
                  onMarkAllRemindersRead={handleMarkAllRemindersRead}
                />
              ) : currentUser.role === 'bidan' ? (
                <div className="space-y-4">
                  {scopedActiveEscalations.length > 0 && (
                    <div className="glass-panel p-4 border-red-300/80 bg-red-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-red-500/15 border border-red-300/60 flex items-center justify-center shrink-0">
                          <AlertOctagon className="w-4 h-4 text-red-600" />
                        </div>
                        <div className="space-y-0.5">
                          <div className="text-xs font-bold text-red-900">
                            {scopedActiveEscalations.length} Tindak Lanjut Aktif dari Manajemen untuk Bidan
                          </div>
                          <p className="text-[11px] text-red-800 line-clamp-2">
                            {scopedActiveEscalations[0].instructionNote} (
                            {new Set(scopedActiveEscalations.flatMap((e) => e.patientIds)).size}{' '}
                            berkas terkait · Batas {scopedActiveEscalations[0].dueAt})
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                        <button
                          type="button"
                          onClick={() => handleSelectTab('tindak-lanjut')}
                          className="px-3 py-2 glass-btn-secondary text-xs font-semibold text-red-800 cursor-pointer whitespace-nowrap"
                        >
                          Lihat Tindak Lanjut
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectTab('audit-kuantitatif')}
                          className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Lengkapi Berkas
                        </button>
                      </div>
                    </div>
                  )}

                  {activeDoctorReminders.length > 0 && (
                    <div className="glass-panel p-4 border-amber-300/80 bg-amber-50/65 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-300/60 flex items-center justify-center shrink-0">
                          <BellRing className="w-4 h-4 text-amber-700" />
                        </div>
                        <div className="space-y-0.5">
                          <div className="text-xs font-bold text-amber-950">
                            {activeDoctorReminders.length} Reminder Pengisian Berkas Kebidanan
                          </div>
                          <p className="text-[11px] text-amber-900">
                            Terbaru: {activeDoctorReminders[0].rmNumber} · {activeDoctorReminders[0].patientName} — {activeDoctorReminders[0].note}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const targetPt = patients.find(
                            (p) => p.id === activeDoctorReminders[0].patientId
                          );
                          handleMarkReminderRead(activeDoctorReminders[0].id);
                          if (targetPt) openPatientReview(targetPt);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
                      >
                        Buka Berkas
                      </button>
                    </div>
                  )}

                  <div className="glass-panel overflow-hidden">
                    <div className="p-4 border-b border-blue-200/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Daftar Berkas Kebidanan &amp; Perinatal
                        </h3>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          Klik Kelola Berkas untuk menambahkan atau mengedit 4 formulir dan lampiran kebidanan.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectTab('audit-kuantitatif')}
                        className="px-3.5 py-1.5 glass-btn-secondary text-xs font-semibold text-blue-700 cursor-pointer whitespace-nowrap self-start sm:self-auto"
                      >
                        Lihat Semua ({scopedPatients.length})
                      </button>
                    </div>
                    <div className="hidden md:grid md:grid-cols-[minmax(0,1.4fr)_minmax(0,0.85fr)_minmax(0,1.75fr)_minmax(0,1fr)_108px] gap-4 px-4 py-2.5 bg-blue-500/[0.04] border-b border-blue-200/50 text-[11px] font-semibold text-slate-500 items-center">
                      <span>Pasien &amp; No. RM</span>
                      <span>Ruangan</span>
                      <span>Diagnosis Utama</span>
                      <span>Berkas Kebidanan</span>
                      <span className="text-center">Aksi</span>
                    </div>
                    <div className="divide-y divide-blue-100/70">
                      {scopedPatients
                        .filter(
                          (p) =>
                            p.category === 'kebidanan' ||
                            p.category === 'perinatal' ||
                            activeDoctorReminders.some(
                              (r) => r.patientId === p.id && r.targetRole === 'bidan'
                            ) ||
                            scopedActiveEscalations.some((esc) =>
                              esc.patientIds.includes(p.id)
                            )
                        )
                        .slice(0, 8)
                        .map((patient) => {
                          const filledCount = Math.min(
                            4,
                            Math.max(
                              0,
                              countFilledMidwiferyForms(patient.midwiferyRecords)
                            )
                          );
                          const progressWidthClass = [
                            'w-0',
                            'w-1/4',
                            'w-2/4',
                            'w-3/4',
                            'w-full',
                          ][filledCount];
                          const bidanReminder = activeDoctorReminders.find(
                            (r) =>
                              r.patientId === patient.id &&
                              r.targetRole === 'bidan'
                          );
                          return (
                            <div
                              key={patient.id}
                              className="px-4 py-3.5 grid grid-cols-1 md:grid-cols-[minmax(0,1.4fr)_minmax(0,0.85fr)_minmax(0,1.75fr)_minmax(0,1fr)_108px] gap-2.5 md:gap-4 items-start md:items-center hover:bg-blue-500/[0.06] transition"
                            >
                              {/* Pasien & No. RM */}
                              <div className="min-w-0 space-y-0.5">
                                <div className="font-semibold text-slate-900 text-xs truncate">
                                  {patient.patientName}
                                </div>
                                <div className="text-[11px] font-medium text-slate-500 font-mono-numbers truncate">
                                  {patient.rmNumber}
                                </div>
                              </div>

                              {/* Ruangan */}
                              <div className="min-w-0 space-y-1">
                                <div className="text-xs font-medium text-slate-700 truncate">
                                  {patient.roomWard}
                                </div>
                                {bidanReminder && (
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold font-mono-numbers border ${
                                      bidanReminder.reminderCount >
                                      MAX_REMINDER_LIMIT
                                        ? 'bg-red-100 text-red-700 border-red-200'
                                        : 'bg-amber-100 text-amber-800 border-amber-200'
                                    }`}
                                  >
                                    Reminder ke-{bidanReminder.reminderCount}
                                    {bidanReminder.reminderCount >
                                    MAX_REMINDER_LIMIT
                                      ? ' · Tindak Lanjut'
                                      : ''}
                                  </span>
                                )}
                              </div>

                              {/* Diagnosis Utama */}
                              <div
                                className="min-w-0 text-xs text-slate-700 truncate"
                                title={`${patient.primaryICD10.code} - ${patient.primaryICD10.description}`}
                              >
                                <span className="font-mono-numbers font-bold text-blue-700 mr-1.5">
                                  {patient.primaryICD10.code}
                                </span>
                                <span>{patient.primaryICD10.description}</span>
                              </div>

                              {/* Berkas Kebidanan */}
                              <div className="min-w-0 space-y-1.5">
                                <div
                                  className={`text-[11px] font-semibold font-mono-numbers ${
                                    filledCount >= 4
                                      ? 'text-emerald-700'
                                      : 'text-rose-700'
                                  }`}
                                >
                                  {filledCount}/4 terisi
                                </div>
                                <div className="w-full max-w-[110px] h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all duration-300 ${
                                      filledCount >= 4
                                        ? 'bg-emerald-500'
                                        : 'bg-rose-500'
                                    } ${progressWidthClass}`}
                                  />
                                </div>
                              </div>

                              {/* Aksi */}
                              <button
                                type="button"
                                onClick={() => openPatientReview(patient)}
                                className="w-fit md:w-full px-3.5 py-2 glass-btn-primary text-xs font-semibold flex items-center justify-center cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <span>Kelola Berkas</span>
                              </button>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <AnalyticsRow patients={patients} />

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    <div
                      className={
                        permissions.allowedTabs.includes('manajemen-risiko')
                          ? 'lg:col-span-8 min-w-0'
                          : 'lg:col-span-12 min-w-0'
                      }
                    >
                      <GeospatialMap
                        patients={patients}
                        onReviewPatient={openPatientReview}
                        onExpandView={() => handleSelectTab('analisis-geospasial')}
                        compact
                        userRole={currentUser.role}
                      />
                    </div>

                    {permissions.allowedTabs.includes('manajemen-risiko') && (() => {
                      const unresolvedRisks = risks.filter(
                        (r) => r.status !== 'Resolved'
                      );
                      const resolvedCount = risks.length - unresolvedRisks.length;
                      const previewRisks = (
                        unresolvedRisks.length > 0 ? unresolvedRisks : risks
                      ).slice(0, 3);
                      const goToRiskRegister = () => {
                        handleSelectTab('manajemen-risiko');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      };

                      return (
                        <div className="lg:col-span-4 min-w-0">
                          <div className="glass-panel p-4 space-y-3 h-full flex flex-col">
                            <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-blue-200/50">
                              <div className="min-w-0">
                                <h2 className="text-base font-bold text-slate-900 tracking-tight">
                                  Register Risiko
                                </h2>
                                <p className="text-[11px] text-slate-600 mt-0.5">
                                  {permissions.canEditRiskRegister
                                    ? 'Catat dan pantau tindak lanjut temuan mutu pelayanan.'
                                    : 'Mode lihat saja: pantau daftar risiko dan status perbaikannya.'}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={goToRiskRegister}
                                className="text-[11px] font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer pt-0.5"
                              >
                                Kelola →
                              </button>
                            </div>

                            <div className="grid grid-cols-2 gap-2.5">
                              <button
                                type="button"
                                onClick={goToRiskRegister}
                                className="col-span-2 glass-panel-interactive px-3.5 py-2.5 text-left cursor-pointer flex items-center justify-between gap-3"
                              >
                                <span className="text-xs text-slate-600 font-medium">
                                  Total Risiko
                                </span>
                                <span className="text-xl font-bold text-slate-900 font-mono-numbers">
                                  {risks.length}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={goToRiskRegister}
                                className="glass-panel-interactive px-3.5 py-2.5 text-left cursor-pointer hover:border-amber-300/80"
                              >
                                <div className="text-[11px] text-slate-600 font-medium">
                                  Belum Selesai
                                </div>
                                <div className="text-xl font-bold text-amber-700 font-mono-numbers mt-0.5 text-center">
                                  {unresolvedRisks.length}
                                </div>
                              </button>

                              <button
                                type="button"
                                onClick={goToRiskRegister}
                                className="glass-panel-interactive px-3.5 py-2.5 text-left cursor-pointer hover:border-emerald-300/80"
                              >
                                <div className="text-[11px] text-slate-600 font-medium">
                                  Sudah Selesai
                                </div>
                                <div className="text-xl font-bold text-emerald-700 font-mono-numbers mt-0.5 text-center">
                                  {resolvedCount}
                                </div>
                              </button>
                            </div>

                            <div className="pt-1 flex-1 flex flex-col gap-2">
                              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                                <span>
                                  {unresolvedRisks.length > 0
                                    ? 'Temuan Belum Selesai'
                                    : 'Daftar Risiko Terbaru'}
                                </span>
                                <span className="font-mono-numbers text-slate-700">
                                  {unresolvedRisks.length} aktif
                                </span>
                              </div>

                              <div className="space-y-2 flex-1 flex flex-col justify-between">
                                {previewRisks.map((item) => (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={goToRiskRegister}
                                    className="w-full text-left px-3 py-2 rounded-xl bg-white/55 hover:bg-white/85 border border-blue-100/80 hover:border-blue-300/70 transition cursor-pointer space-y-1"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="font-mono-numbers font-bold text-[10.5px] text-blue-700 shrink-0">
                                          {item.starkesStandard}
                                        </span>
                                        <span
                                          aria-hidden="true"
                                          className="text-slate-300"
                                        >
                                          ·
                                        </span>
                                        <span className="text-[10.5px] text-slate-500 truncate">
                                          {item.unit}
                                        </span>
                                      </div>
                                      <span
                                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold shrink-0 ${
                                          item.riskLevel === 'Tinggi'
                                            ? 'bg-red-50 text-red-700 border border-red-200/80'
                                            : item.riskLevel === 'Sedang'
                                            ? 'bg-amber-50 text-amber-800 border border-amber-200/80'
                                            : 'bg-slate-100 text-slate-700 border border-slate-200/80'
                                        }`}
                                      >
                                        {item.riskLevel}
                                      </span>
                                    </div>
                                    <p
                                      className="text-[11.5px] font-medium text-slate-800 line-clamp-1"
                                      title={item.riskDescription}
                                    >
                                      {item.riskDescription}
                                    </p>
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  <RecentActivityStrip
                    entries={auditTrail}
                    onViewAll={() => handleSelectTab('audit-trail')}
                    onOpenPatientById={handleOpenPatientById}
                  />
                </>
              )}
            </div>
          )}

          {currentTab === 'upload-berkas' && permissions.canUploadNewRecord && (
            <UploadMedicalRecordView
              patients={currentUser.role === 'dokter' ? scopedPatients : patients}
              currentUser={currentUser}
              onAddPatientRecord={handleAddPatientRecord}
              onUploadFilesToPatient={handleUploadFilesToPatient}
              onUpdatePatientFile={handleUpdatePatientFile}
              onDeletePatientFile={handleDeletePatientFile}
              onReviewPatient={openPatientReview}
              onPreviewFile={handlePreviewFileAudit}
            />
          )}

          {currentTab === 'audit-kuantitatif' && (
            <QuantitativeAuditView
              patients={scopedPatients}
              onReviewPatient={openPatientReview}
              currentUser={currentUser}
              initialFilterStatus={auditInitialFilter}
              onOpenUploadView={
                permissions.canUploadNewRecord
                  ? () => handleSelectTab('upload-berkas')
                  : undefined
              }
              onOpenFollowUpTab={
                permissions.allowedTabs.includes('tindak-lanjut')
                  ? () => handleSelectTab('tindak-lanjut')
                  : undefined
              }
              reminders={scopedReminders}
              onSendReminder={
                currentUser.role === 'rekam_medis'
                  ? handleSendReminder
                  : undefined
              }
            />
          )}

          {currentTab === 'tindak-lanjut' &&
            permissions.allowedTabs.includes('tindak-lanjut') && (
              <EscalationFollowUpView
                patients={scopedPatients}
                reminders={scopedReminders}
                escalations={followUpEscalations}
                currentUser={currentUser}
                canManageFollowUp={permissions.canManageFollowUp}
                onOpenPatient={openPatientReview}
                onCreateFollowUp={handleCreateFollowUp}
                onUpdateFollowUpStatus={handleUpdateFollowUpStatus}
                onSubmitFollowUpResponse={handleSubmitFollowUpResponse}
                onMarkFollowUpRead={handleMarkFollowUpRead}
                onSendFollowUpChannel={handleSendFollowUpChannel}
              />
            )}

          {currentTab === 'validasi-coding' && permissions.canEditCoding && (
            <CodingValidationView />
          )}

          {currentTab === 'manajemen-risiko' &&
            permissions.allowedTabs.includes('manajemen-risiko') && (
              <StarkesRiskView
                risks={risks}
                onAddRisk={handleAddRisk}
                onUpdateRiskStatus={handleUpdateRiskStatus}
                onViewRisk={handleViewRiskAudit}
                canEdit={permissions.canEditRiskRegister}
              />
            )}

          {currentTab === 'analisis-geospasial' &&
            permissions.allowedTabs.includes('analisis-geospasial') && (
              <GeospatialFullView
                patients={patients}
                onReviewPatient={openPatientReview}
                userRole={currentUser.role}
              />
            )}

          {currentTab === 'audit-trail' &&
            permissions.allowedTabs.includes('audit-trail') && (
              <AuditTrailView
                entries={auditTrail}
                onOpenPatientById={handleOpenPatientById}
                isReadOnly={permissions.isReadOnly}
              />
            )}

          {currentTab === 'kebijakan-rme' &&
            permissions.allowedTabs.includes('kebijakan-rme') && (
              <SkKebijakanRmeView currentUser={currentUser} />
            )}
        </main>
      </div>

      {/* Patient Modal */}
      {reviewingPatient && (
        <PatientReviewModal
          patient={reviewingPatient}
          onClose={() => setReviewingPatientId(null)}
          onSave={handleSaveReviewedPatient}
          onUploadFiles={handleUploadFilesToPatient}
          onUpdateFile={handleUpdatePatientFile}
          onDeleteFile={handleDeletePatientFile}
          onPreviewFile={handlePreviewFileAudit}
          auditTrail={auditTrail}
          currentUser={currentUser}
        />
      )}
    </div>
  );
}
