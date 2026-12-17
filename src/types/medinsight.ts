/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'dokter' | 'rekam_medis' | 'manajemen' | 'bidan';

export interface UserProfile {
  id: string;
  name: string;
  username?: string;
  role: UserRole;
  roleTitle: string;
  department: string;
  email: string;
  nip: string;
  sip?: string;
}

export type AuditStatus = 'lengkap' | 'perlu_perbaikan' | 'belum_diisi';
export type CaseCategory =
  | 'kehamilan'
  | 'kebidanan'
  | 'perinatal'
  | 'kongenital'
  | 'umum';

export interface AuditChecklist {
  ringkasanMasukKeluar: boolean;
  asesmenAwalMedis24Jam: boolean;
  informedConsentLengkap: boolean;
  laporanOperasiAnestesi: boolean;
  resumeMedisLengkap: boolean;
  ttdDPJP: boolean;
  kodingAkurat: boolean;
}

export type MidwiferyDocumentCategory =
  | 'asesmen_awal_kebidanan'
  | 'laporan_kelahiran'
  | 'identifikasi_bayi_baru_lahir'
  | 'lembar_observasi_pasca_persalinan';

export type MedicalDocumentCategory =
  | 'bundel_rm'
  | 'ringkasan_masuk_keluar'
  | 'asesmen_awal_medis'
  | 'informed_consent'
  | 'laporan_operasi_anestesi'
  | 'resume_medis'
  | 'hasil_penunjang'
  | MidwiferyDocumentCategory;

export interface MidwiferyFormEntry {
  filled: boolean;
  updatedAt: string;
  updatedBy: string;
  fields: Record<string, string>;
}

export type MidwiferyRecords = Partial<
  Record<MidwiferyDocumentCategory, MidwiferyFormEntry>
>;

export interface MedicalRecordFile {
  id: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  category: MedicalDocumentCategory;
  categoryLabel: string;
  uploadedAt: string;
  uploadedBy: string;
  uploadedByRole: UserRole;
  previewUrl?: string;
  isMockSample?: boolean;
  notes?: string;
  doctorSignature?: {
    signedBy: string;
    signedAt: string;
    signatureDataUrl?: string;
  };
}

export interface PatientAuditRecord {
  id: string;
  rmNumber: string;
  patientName: string;
  age: number;
  gender: 'L' | 'P';
  admissionDate: string;
  dischargeDate?: string;
  dpjpName: string;
  roomWard: string;
  primaryICD10: {
    code: string;
    description: string;
  };
  secondaryICD10: Array<{
    code: string;
    description: string;
  }>;
  proceduresICD9: Array<{
    code: string;
    description: string;
  }>;
  status: AuditStatus;
  deadlineHoursLeft: number;
  isApproachingDeadline: boolean;
  category: CaseCategory;
  clinicalDetails?: string;
  auditChecklist: AuditChecklist;
  auditChecklistNA?: Partial<Record<keyof AuditChecklist, boolean>>;
  reviewerNotes?: string;
  coordinates: [number, number]; // [lat, lng]
  districtName: string;
  subDistrict: string;
  referralOrigin: string; // e.g. Puskesmas Mlati II, RS Pratama, Rujukan Mandiri
  uploadedFiles: MedicalRecordFile[];
  midwiferyRecords?: MidwiferyRecords;
}

export interface RiskRegisterItem {
  id: string;
  unit: string;
  starkesStandard: string; // e.g. "MRMIK 5", "SKP 1", "PAB 7"
  standardDescription: string;
  riskDescription: string;
  potentialImpact: string;
  riskLevel: 'Tinggi' | 'Sedang' | 'Rendah';
  mitigationPlan: string;
  pic: string;
  targetCompletion: string;
  status: 'Open' | 'In Progress' | 'Resolved';
}

export interface KPIData {
  totalAudited: number;
  totalAuditedChange: string;
  completenessRate: number; // e.g. 91.8%
  completenessTarget: number; // e.g. 95%
  codingAccuracy: number; // e.g. 94.2%
  codingTarget: number; // e.g. 90%
  bor: number; // Bed Occupancy Rate, e.g. 74.6%
  borIdealRange: string; // "60% - 85%"
  alos: number; // Average Length of Stay, e.g. 3.8 hari
  alosIdealRange: string; // "3 - 5 Hari"
  toi: number; // Turn Over Interval (Hari)
  bto: number; // Bed Turn Over (Kali)
}

export interface IncompletenessReason {
  id: string;
  reason: string;
  count: number;
  percentage: number;
  unitAssociated: string;
}

export interface AuditStatusSummary {
  lengkap: number;
  perluPerbaikan: number;
  belumDiisi: number;
  total: number;
}

export type AuditTrailActionType =
  | 'masuk'
  | 'ganti_peran'
  | 'keluar'
  | 'melihat'
  | 'mengedit'
  | 'melengkapi'
  | 'mengunggah'
  | 'menghapus'
  | 'risiko'
  | 'reminder'
  | 'tindak_lanjut';

export interface AuditTrailEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  actorRoleLabel: string;
  actionType: AuditTrailActionType;
  actionLabel: string;
  targetType: 'sistem' | 'berkas_rm' | 'dokumen' | 'risiko' | 'tindak_lanjut';
  targetId?: string;
  targetLabel: string;
  details: string;
}

export interface ReminderLogEntry {
  id: string;
  attempt: number;
  sentAt: string;
  sentAtIso: string;
  sentBy: string;
  deadlineAt: string;
  deadlineAtIso: string;
  triggerType: 'manual' | 'auto_overdue';
  note?: string;
}

export type ReminderTargetRole = 'dokter' | 'bidan';

export interface DoctorReminder {
  id: string;
  patientId: string;
  rmNumber: string;
  patientName: string;
  roomWard: string;
  dpjpName: string;
  targetRole: ReminderTargetRole;
  targetName: string;
  patientStatus: AuditStatus;
  missingItems: string[];
  note: string;
  sentBy: string;
  sentByRoleLabel: string;
  sentAt: string;
  sentAtIso: string;
  deadlineAt: string;
  deadlineAtIso: string;
  reminderCount: number;
  history: ReminderLogEntry[];
  completedAt?: string;
  completedBy?: string;
  isRead: boolean;
}

export type FollowUpActionType =
  | 'pembinaan_langsung'
  | 'eskalasi_komite'
  | 'surat_peringatan'
  | 'audit_khusus';

export type FollowUpStatus =
  | 'Menunggu Respons'
  | 'Dalam Tindak Lanjut'
  | 'Selesai';

export interface FollowUpEscalation {
  id: string;
  targetRole: ReminderTargetRole;
  targetPersonName: string;
  patientIds: string[];
  rmNumbers: string[];
  patientNames: string[];
  roomWards: string[];
  maxReminderCount: number;
  incompleteFilesCount: number;
  actionType: FollowUpActionType;
  escalatedTo: string;
  triggerReason: string;
  instructionNote: string;
  responseNote?: string;
  respondedBy?: string;
  respondedAt?: string;
  createdAt: string;
  createdAtIso: string;
  createdBy: string;
  dueAt: string;
  dueAtIso: string;
  status: FollowUpStatus;
  resolvedAt?: string;
  resolvedBy?: string;
  lastNotifiedChannel?: 'whatsapp' | 'email';
  lastNotifiedAt?: string;
  lastNotifiedWithSk?: boolean;
  isReadByTarget: boolean;
  isAutoTriggered?: boolean;
}
