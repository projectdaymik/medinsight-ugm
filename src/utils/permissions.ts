/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AuditChecklist,
  AuditStatus,
  MedicalDocumentCategory,
  MedicalRecordFile,
  MidwiferyDocumentCategory,
  RiskRegisterItem,
  UserRole,
} from '../types/medinsight';

export type NavTabId =
  | 'beranda'
  | 'upload-berkas'
  | 'audit-kuantitatif'
  | 'tindak-lanjut'
  | 'validasi-coding'
  | 'manajemen-risiko'
  | 'analisis-geospasial'
  | 'audit-trail'
  | 'kebijakan-rme';

export const MIDWIFERY_DOCUMENT_CATEGORIES: MidwiferyDocumentCategory[] = [
  'asesmen_awal_kebidanan',
  'laporan_kelahiran',
  'identifikasi_bayi_baru_lahir',
  'lembar_observasi_pasca_persalinan',
];

export function isMidwiferyDocumentCategory(
  category: MedicalDocumentCategory
): category is MidwiferyDocumentCategory {
  return (MIDWIFERY_DOCUMENT_CATEGORIES as string[]).includes(category);
}

export interface RolePermissions {
  role: UserRole;
  label: string;
  accessSummary: string;
  allowedTabs: NavTabId[];
  canAccessAllTabs: boolean;
  canUploadNewRecord: boolean;
  canUploadAttachmentToAny: boolean;
  canUploadAttachmentToIncompleteOnly: boolean;
  canManageMidwiferyRecords: boolean;
  canManageFollowUp: boolean;
  canDeleteAttachment: boolean;
  canEditCompletedRecord: boolean;
  canCompleteIncompleteRecord: boolean;
  canEditCoding: boolean;
  canEditRiskRegister: boolean;
  isReadOnly: boolean;
}

export function getRolePermissions(role: UserRole): RolePermissions {
  switch (role) {
    case 'rekam_medis':
      return {
        role: 'rekam_medis',
        label: 'Rekam Medis',
        accessSummary: 'Audit kelengkapan, validasi koding, & manajemen risiko',
        allowedTabs: [
          'beranda',
          'audit-kuantitatif',
          'validasi-coding',
          'manajemen-risiko',
          'analisis-geospasial',
          'audit-trail',
          'kebijakan-rme',
        ],
        canAccessAllTabs: false,
        canUploadNewRecord: false,
        canUploadAttachmentToAny: false,
        canUploadAttachmentToIncompleteOnly: false,
        canManageMidwiferyRecords: false,
        canManageFollowUp: false,
        canDeleteAttachment: false,
        canEditCompletedRecord: true,
        canCompleteIncompleteRecord: true,
        canEditCoding: true,
        canEditRiskRegister: true,
        isReadOnly: false,
      };

    case 'dokter':
      return {
        role: 'dokter',
        label: 'Dokter',
        accessSummary: 'Upload berkas pasien & melengkapi berkas yang belum lengkap',
        allowedTabs: [
          'beranda',
          'upload-berkas',
          'audit-kuantitatif',
          'kebijakan-rme',
        ],
        canAccessAllTabs: false,
        canUploadNewRecord: true,
        canUploadAttachmentToAny: false,
        canUploadAttachmentToIncompleteOnly: true,
        canManageMidwiferyRecords: false,
        canManageFollowUp: false,
        canDeleteAttachment: false,
        canEditCompletedRecord: false,
        canCompleteIncompleteRecord: true,
        canEditCoding: false,
        canEditRiskRegister: false,
        isReadOnly: false,
      };

    case 'bidan':
      return {
        role: 'bidan',
        label: 'Bidan',
        accessSummary:
          'Menambahkan & mengedit berkas kebidanan dan identifikasi bayi baru lahir',
        allowedTabs: [
          'beranda',
          'upload-berkas',
          'audit-kuantitatif',
          'kebijakan-rme',
        ],
        canAccessAllTabs: false,
        canUploadNewRecord: true,
        canUploadAttachmentToAny: false,
        canUploadAttachmentToIncompleteOnly: false,
        canManageMidwiferyRecords: true,
        canManageFollowUp: false,
        canDeleteAttachment: false,
        canEditCompletedRecord: false,
        canCompleteIncompleteRecord: false,
        canEditCoding: false,
        canEditRiskRegister: false,
        isReadOnly: false,
      };

    case 'manajemen':
      return {
        role: 'manajemen',
        label: 'Manajemen',
        accessSummary: 'Hanya lihat data dan kelola tindak lanjut (tanpa edit berkas)',
        allowedTabs: [
          'beranda',
          'audit-kuantitatif',
          'tindak-lanjut',
          'manajemen-risiko',
          'analisis-geospasial',
          'audit-trail',
          'kebijakan-rme',
        ],
        canAccessAllTabs: false,
        canUploadNewRecord: false,
        canUploadAttachmentToAny: false,
        canUploadAttachmentToIncompleteOnly: false,
        canManageMidwiferyRecords: false,
        canManageFollowUp: true,
        canDeleteAttachment: false,
        canEditCompletedRecord: false,
        canCompleteIncompleteRecord: false,
        canEditCoding: false,
        canEditRiskRegister: false,
        isReadOnly: true,
      };
  }
}

export function canUserEditPatientRecord(
  role: UserRole,
  status: AuditStatus
): boolean {
  if (role === 'rekam_medis' || role === 'bidan') return true;
  if (role === 'dokter') return status !== 'lengkap';
  return false;
}

export function canUserUploadToPatientRecord(
  role: UserRole,
  status: AuditStatus
): boolean {
  if (role === 'bidan') return true;
  if (role === 'dokter') return status !== 'lengkap';
  return false;
}

export function canUserEditFile(
  role: UserRole,
  file: MedicalRecordFile
): boolean {
  if (role === 'bidan') return isMidwiferyDocumentCategory(file.category);
  if (role === 'dokter') return file.uploadedByRole === 'dokter';
  return false;
}

export function getStatusLabel(status: AuditStatus): string {
  switch (status) {
    case 'lengkap':
      return 'Lengkap';
    case 'perlu_perbaikan':
    case 'belum_diisi':
      return 'Belum Lengkap';
  }
}

export function getStatusTextClass(status: AuditStatus): string {
  switch (status) {
    case 'lengkap':
      return 'text-emerald-700';
    case 'perlu_perbaikan':
    case 'belum_diisi':
      return 'text-red-700';
  }
}

export function getRiskStatusLabel(status: RiskRegisterItem['status']): string {
  switch (status) {
    case 'Open':
      return 'Baru';
    case 'In Progress':
      return 'Diproses';
    case 'Resolved':
      return 'Selesai';
  }
}

export const DOCUMENT_CATEGORIES: Array<{
  id: MedicalDocumentCategory;
  label: string;
  checklistKey?: keyof AuditChecklist;
}> = [
  {
    id: 'asesmen_awal_kebidanan',
    label: 'Asesmen Awal Kebidanan Rawat Inap',
  },
  {
    id: 'laporan_kelahiran',
    label: 'Laporan Kelahiran',
  },
  {
    id: 'identifikasi_bayi_baru_lahir',
    label: 'Identifikasi Bayi Baru Lahir',
  },
  {
    id: 'lembar_observasi_pasca_persalinan',
    label: 'Lembar Observasi Pasca Persalinan',
  },
  {
    id: 'resume_medis',
    label: 'Resume Medis',
    checklistKey: 'resumeMedisLengkap',
  },
  {
    id: 'laporan_operasi_anestesi',
    label: 'Laporan Operasi',
    checklistKey: 'laporanOperasiAnestesi',
  },
  {
    id: 'informed_consent',
    label: 'Informed Consent',
    checklistKey: 'informedConsentLengkap',
  },
  {
    id: 'asesmen_awal_medis',
    label: 'Asesmen Awal',
    checklistKey: 'asesmenAwalMedis24Jam',
  },
  {
    id: 'ringkasan_masuk_keluar',
    label: 'Ringkasan Masuk-Keluar',
    checklistKey: 'ringkasanMasukKeluar',
  },
  {
    id: 'hasil_penunjang',
    label: 'Hasil Lab / Penunjang',
  },
  {
    id: 'bundel_rm',
    label: 'Bundel RM Lengkap',
  },
];

export const DISTRICT_OPTIONS: Array<{
  districtName: string;
  subDistricts: string[];
  coordinates: [number, number];
}> = [
  {
    districtName: 'Sleman',
    subDistricts: ['Mlati', 'Depok', 'Ngaglik', 'Tempel', 'Gamping'],
    coordinates: [-7.7325, 110.3554],
  },
  {
    districtName: 'Bantul',
    subDistricts: ['Banguntapan', 'Sewon', 'Kasihan', 'Jetis', 'Bantul'],
    coordinates: [-7.8494, 110.3587],
  },
  {
    districtName: 'Kota Yogyakarta',
    subDistricts: ['Danurejan', 'Gondokusuman', 'Umbulharjo', 'Jetis', 'Kotagede'],
    coordinates: [-7.7972, 110.3688],
  },
  {
    districtName: 'Kulon Progo',
    subDistricts: ['Wates', 'Sentolo', 'Pengasih', 'Temon'],
    coordinates: [-7.8576, 110.1604],
  },
  {
    districtName: 'Gunungkidul',
    subDistricts: ['Wonosari', 'Playen', 'Karangmojo', 'Semanu'],
    coordinates: [-7.9631, 110.6022],
  },
];

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getDocumentCategoryLabel(cat: MedicalDocumentCategory): string {
  return DOCUMENT_CATEGORIES.find((d) => d.id === cat)?.label ?? 'Dokumen RM';
}

export function formatAuditTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function getShortRoleLabel(role: UserRole): string {
  switch (role) {
    case 'dokter':
      return 'Dokter';
    case 'rekam_medis':
      return 'Rekam Medis';
    case 'manajemen':
      return 'Manajemen';
    case 'bidan':
      return 'Bidan';
  }
}
