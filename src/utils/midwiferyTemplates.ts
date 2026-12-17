/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AuditChecklist,
  CaseCategory,
  MidwiferyDocumentCategory,
  MidwiferyRecords,
} from '../types/medinsight';

export type PicRole = 'rekam_medis' | 'dokter' | 'bidan' | 'bidan_dokter';

export const PIC_ROLE_LABELS: Record<PicRole, string> = {
  rekam_medis: 'PIC: Perekam Medis',
  dokter: 'PIC: Dokter',
  bidan: 'PIC: Bidan',
  bidan_dokter: 'PIC: Bidan & Dokter',
};

export interface MidwiferyFieldSchema {
  key: string;
  label: string;
  placeholder: string;
  multiline?: boolean;
}

export interface MidwiferyTemplate {
  id: MidwiferyDocumentCategory;
  title: string;
  shortLabel: string;
  pic: PicRole;
  description: string;
  fields: MidwiferyFieldSchema[];
}

export const MIDWIFERY_TEMPLATES: MidwiferyTemplate[] = [
  {
    id: 'asesmen_awal_kebidanan',
    title: 'Asesmen Awal Kebidanan Rawat Inap',
    shortLabel: 'Asesmen Kebidanan',
    pic: 'bidan',
    description:
      'Pengkajian awal pasien obstetri saat masuk rawat inap/VK meliputi riwayat kehamilan, tanda vital, dan pemeriksaan Leopold/DJJ.',
    fields: [
      {
        key: 'statusObstetri',
        label: 'Status Obstetri (GPA) & Usia Kehamilan',
        placeholder: 'Contoh: G2P1A0 · Usia kehamilan 38 minggu',
      },
      {
        key: 'hphtTaksiran',
        label: 'HPHT / Taksiran Persalinan',
        placeholder: 'Contoh: HPHT 18-02-2026 · HPL 25-11-2026',
      },
      {
        key: 'keluhanUtama',
        label: 'Keluhan Utama & Riwayat Kontraksi',
        placeholder: 'Contoh: Kenceng-kenceng teratur sejak 4 jam SMRS, keluar lendir darah',
        multiline: true,
      },
      {
        key: 'tandaVital',
        label: 'Tanda Vital (TD, Nadi, Suhu, RR)',
        placeholder: 'Contoh: TD 120/80 mmHg, Nadi 84x/mnt, Suhu 36.7°C, RR 20x/mnt',
      },
      {
        key: 'pemeriksaanKebidanan',
        label: 'Pemeriksaan Kebidanan (TFU, DJJ, Presentasi, VT)',
        placeholder: 'Contoh: TFU 32 cm, DJJ 144x/mnt reguler, kepala, pembukaan 4 cm',
        multiline: true,
      },
    ],
  },
  {
    id: 'laporan_kelahiran',
    title: 'Laporan Kelahiran',
    shortLabel: 'Laporan Kelahiran',
    pic: 'bidan_dokter',
    description:
      'Dokumentasi proses persalinan, waktu lahir, jenis persalinan, kondisi plasenta, dan skor APGAR.',
    fields: [
      {
        key: 'waktuLahir',
        label: 'Tanggal & Jam Kelahiran',
        placeholder: 'Contoh: 03-11-2026 pukul 13:45 WIB',
      },
      {
        key: 'jenisPersalinan',
        label: 'Jenis Persalinan',
        placeholder: 'Contoh: Persalinan Spontan / Sectio Caesarea / Ekstraksi Vakum',
      },
      {
        key: 'penolongPersalinan',
        label: 'Penolong Persalinan',
        placeholder: 'Contoh: Bdn. Siti Aminah, S.Tr.Keb & dr. Farhan Alamsyah, Sp.OG',
      },
      {
        key: 'apgarScore',
        label: 'Skor APGAR (Menit 1 / 5 / 10)',
        placeholder: 'Contoh: 8 / 9 / 10',
      },
      {
        key: 'kondisiPlasentaPerdarahan',
        label: 'Kondisi Plasenta, Perdarahan & Jahitan Perineum',
        placeholder: 'Contoh: Plasenta lahir lengkap, perdarahan ±200 ml, hecting derajat II',
        multiline: true,
      },
    ],
  },
  {
    id: 'identifikasi_bayi_baru_lahir',
    title: 'Identifikasi Bayi Baru Lahir',
    shortLabel: 'Identifikasi Bayi',
    pic: 'bidan',
    description:
      'Pencatatan identitas neonatus, antropometri lahir, nomor gelang identitas, serta profilaksis awal bayi.',
    fields: [
      {
        key: 'namaBayi',
        label: 'Nama Bayi / Nama Ibu',
        placeholder: 'Contoh: By. Ny. Siti Rahmawati',
      },
      {
        key: 'jenisKelamin',
        label: 'Jenis Kelamin & Nomor Gelang Identitas',
        placeholder: 'Contoh: Perempuan · Gelang Pink #BBL-2026-084',
      },
      {
        key: 'antropometri',
        label: 'Berat Badan, Panjang Badan & Lingkar Kepala',
        placeholder: 'Contoh: BB 3.150 gr · PB 49 cm · LK 33 cm · LD 32 cm',
      },
      {
        key: 'capKakiSidikJari',
        label: 'Verifikasi Cap Kaki Bayi & Sidik Jempol Ibu',
        placeholder: 'Contoh: Terverifikasi lengkap di lembar identitas neonatus',
      },
      {
        key: 'tatalaksanaAwal',
        label: 'IMD, Injeksi Vit K1, Salep Mata & Imunisasi HB-0',
        placeholder: 'Contoh: IMD 60 menit, Vit K1 1 mg IM, Salep mata gentamisin, HB-0 diberikan',
        multiline: true,
      },
    ],
  },
  {
    id: 'lembar_observasi_pasca_persalinan',
    title: 'Lembar Observasi Pasca Persalinan',
    shortLabel: 'Observasi Pasca Persalinan',
    pic: 'bidan',
    description:
      'Pemantauan kala IV dan nifas meliputi tanda vital, tinggi fundus uteri, kontraksi uterus, lochia, dan kandung kemih.',
    fields: [
      {
        key: 'periodeObservasi',
        label: 'Waktu / Periode Observasi (Kala IV / Nifas)',
        placeholder: 'Contoh: Pemantauan Kala IV (2 jam post partum)',
      },
      {
        key: 'tandaVitalNifas',
        label: 'Tekanan Darah, Nadi & Suhu Ibu',
        placeholder: 'Contoh: TD 118/76 mmHg, Nadi 80x/mnt, Suhu 36.6°C',
      },
      {
        key: 'tfuKontraksi',
        label: 'Tinggi Fundus Uteri & Kontraksi Uterus',
        placeholder: 'Contoh: TFU 2 jari di bawah pusat, kontraksi uterus keras/baik',
      },
      {
        key: 'perdarahanLochia',
        label: 'Perdarahan / Lochia & Kandung Kemih',
        placeholder: 'Contoh: Lochia rubra normal ±50 cc, kandung kemih kosong',
      },
      {
        key: 'catatanAsuhan',
        label: 'Asuhan Kebidanan & Rencana Tindak Lanjut',
        placeholder: 'Contoh: Edukasi mobilisasi dini, teknik menyusui, tanda bahaya nifas',
        multiline: true,
      },
    ],
  },
];

export function isMidwiferySectionVisible(category: CaseCategory): boolean {
  return category === 'kebidanan' || category === 'kehamilan';
}

export function isMidwiferyItemApplicable(
  category: CaseCategory,
  itemId: MidwiferyDocumentCategory
): boolean {
  if (!isMidwiferySectionVisible(category)) return false;
  if (category === 'kehamilan') {
    return itemId === 'asesmen_awal_kebidanan';
  }
  return true;
}

export function countFilledMidwiferyForms(
  midwiferyRecords?: MidwiferyRecords
): number {
  if (!midwiferyRecords) return 0;
  return MIDWIFERY_TEMPLATES.filter((t) => midwiferyRecords[t.id]?.filled).length;
}

export interface RecordCompletenessSummary {
  part1Completed: number;
  part1Total: number;
  part1NaCount: number;
  part2Visible: boolean;
  part2Completed: number;
  part2Total: number;
  part2NaCount: number;
  totalCompleted: number;
  totalActive: number;
  percentage: number;
  isFullyComplete: boolean;
}

export function getCompletenessSummary(
  auditChecklist: AuditChecklist,
  midwiferyRecords?: MidwiferyRecords,
  category: CaseCategory = 'kebidanan',
  auditChecklistNA?: Partial<Record<keyof AuditChecklist, boolean>>
): RecordCompletenessSummary {
  const checklistKeys = Object.keys(auditChecklist) as Array<keyof AuditChecklist>;
  let part1Completed = 0;
  let part1Total = 0;
  let part1NaCount = 0;

  checklistKeys.forEach((key) => {
    const isNA = Boolean(auditChecklistNA?.[key]);
    if (isNA) {
      part1NaCount += 1;
    } else {
      part1Total += 1;
      if (auditChecklist[key]) {
        part1Completed += 1;
      }
    }
  });

  const part2Visible = isMidwiferySectionVisible(category);
  let part2Completed = 0;
  let part2Total = 0;
  let part2NaCount = 0;

  if (part2Visible) {
    MIDWIFERY_TEMPLATES.forEach((tpl) => {
      if (isMidwiferyItemApplicable(category, tpl.id)) {
        part2Total += 1;
        if (midwiferyRecords?.[tpl.id]?.filled) {
          part2Completed += 1;
        }
      } else {
        part2NaCount += 1;
      }
    });
  }

  const totalCompleted = part1Completed + part2Completed;
  const totalActive = part1Total + part2Total;
  const percentage =
    totalActive > 0 ? Math.round((totalCompleted / totalActive) * 100) : 100;
  const isFullyComplete =
    part1Completed >= part1Total && (!part2Visible || part2Completed >= part2Total);

  return {
    part1Completed,
    part1Total,
    part1NaCount,
    part2Visible,
    part2Completed,
    part2Total,
    part2NaCount,
    totalCompleted,
    totalActive,
    percentage,
    isFullyComplete,
  };
}

export function isRecordFullyComplete(
  auditChecklist: AuditChecklist,
  midwiferyRecords?: MidwiferyRecords,
  category: CaseCategory = 'kebidanan',
  auditChecklistNA?: Partial<Record<keyof AuditChecklist, boolean>>
): boolean {
  return getCompletenessSummary(
    auditChecklist,
    midwiferyRecords,
    category,
    auditChecklistNA
  ).isFullyComplete;
}
