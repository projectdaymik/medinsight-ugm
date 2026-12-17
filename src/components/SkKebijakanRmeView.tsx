/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  ScrollText,
  Download,
  Clock,
  ShieldCheck,
  FileCheck2,
  Archive,
} from 'lucide-react';
import { UserProfile, UserRole } from '../types/medinsight';

const SK_PDF_PATH =
 const SK_PDF_PATH =
  `${import.meta.env.BASE_URL}assets/aistudio/SK_Direktur_-_Kebijakan_Pengisian___Batas_Waktu_RME__RSIA_Kasih_Ibu__aa89...pdf`;

interface SkKebijakanRmeViewProps {
  currentUser: UserProfile;
}

const ROLE_GUIDANCE: Record<UserRole, { label: string; detail: string }> = {
  dokter: {
    label: 'Kewajiban Dokter (DPJP)',
    detail:
      'Lengkapi asesmen awal medis, CPPT, Laporan Operasi, Resume Medis, serta TTE paling lambat 1×24 jam setelah pelayanan/pasien pulang.',
  },
  bidan: {
    label: 'Kewajiban Bidan',
    detail:
      'Isi asesmen awal kebidanan ≤1×24 jam sejak masuk serta lengkapi laporan kelahiran, identifikasi bayi, dan observasi pasca persalinan lewat akun pribadi.',
  },
  rekam_medis: {
    label: 'Tugas Rekam Medis',
    detail:
      'Pantau batas waktu 1×24 jam setiap hari, lakukan analisis kelengkapan berkas, kirim reminder PPA, dan laporkan angka KLPCM bulanan ke Direktur.',
  },
  manajemen: {
    label: 'Pengawasan Manajemen',
    detail:
      'Evaluasi laporan KLPCM bulanan, tindak lanjuti eskalasi keterlambatan (>2x reminder), dan pastikan kepatuhan Permenkes No. 24/2022.',
  },
};

const DIKTUM_ITEMS = [
  {
    diktum: 'KESATU',
    text: 'Memberlakukan Kebijakan Pengisian dan Batas Waktu Kelengkapan RME di lingkungan RSIA Kasih Ibu sesuai Lampiran.',
  },
  {
    diktum: 'KEDUA',
    text: 'Seluruh PPA wajib mengisi informasi klinis segera setelah layanan dan melengkapi berkas maksimal 1×24 jam setelah pasien pulang/selesai layanan.',
  },
  {
    diktum: 'KETIGA',
    text: 'Kepala Instalasi Rekam Medis memantau, menganalisis kelengkapan kuantitatif & kualitatif, serta melaporkan angka KLPCM tiap bulan ke Direktur.',
  },
  {
    diktum: 'KEEMPAT',
    text: 'Keputusan berlaku sejak 1 November 2026 dan akan diperbaiki sebagaimana mestinya apabila terdapat kekeliruan.',
  },
];

const POLICY_POINTS = [
  {
    number: '1',
    title: 'Batas Waktu 1×24 Jam',
    body: 'Rawat Jalan/IGD lengkap di hari yang sama (≤1×24 jam); Rawat Inap asesmen awal ≤1×24 jam sejak masuk dan seluruh berkas lengkap ≤1×24 jam setelah pulang.',
  },
  {
    number: '2',
    title: 'Autentikasi & TTE',
    body: 'Setiap PPA wajib memakai akun pribadi dan membubuhkan TTE/verifikasi sistem; dilarang meminjamkan akun kepada pihak lain.',
  },
  {
    number: '3',
    title: 'Koreksi & Audit Trail',
    body: 'Perbaikan data hanya oleh PPA bersangkutan dengan jejak audit terekam; penghapusan riwayat catatan medis dilarang.',
  },
  {
    number: '4',
    title: 'Prosedur Downtime',
    body: 'Saat gangguan sistem, catat sementara pada formulir manual dan input kembali ke RME maksimal 1×24 jam setelah sistem pulih.',
  },
  {
    number: '5',
    title: 'Masa Penyimpanan',
    body: 'Data RME disimpan paling singkat 25 tahun sejak tanggal kunjungan terakhir pasien.',
  },
];

export const SkKebijakanRmeView: React.FC<SkKebijakanRmeViewProps> = ({
  currentUser,
}) => {
  const guidance = ROLE_GUIDANCE[currentUser.role];

  return (
    <div className="space-y-3.5">
      {/* Key Highlights, Unduh PDF & Role Reminder */}
      <div className="glass-panel p-4 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* 4 Slim Inline Highlights */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 flex-1">
          <div className="px-3 py-2 rounded-xl bg-white/55 border border-blue-100/80 flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10.5px] text-slate-500 leading-tight">
                Batas Kelengkapan
              </div>
              <div className="text-xs font-bold text-slate-900 font-mono-numbers">
                ≤ 1×24 Jam
              </div>
            </div>
          </div>

          <div className="px-3 py-2 rounded-xl bg-white/55 border border-blue-100/80 flex items-center gap-2.5">
            <ScrollText className="w-4 h-4 text-blue-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10.5px] text-slate-500 leading-tight">
                Dasar Hukum
              </div>
              <div className="text-xs font-bold text-slate-900">
                PMK No. 24/2022
              </div>
            </div>
          </div>

          <div className="px-3 py-2 rounded-xl bg-white/55 border border-blue-100/80 flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10.5px] text-slate-500 leading-tight">
                Autentikasi
              </div>
              <div className="text-xs font-bold text-slate-900">
                Akun Pribadi &amp; TTE
              </div>
            </div>
          </div>

          <div className="px-3 py-2 rounded-xl bg-white/55 border border-blue-100/80 flex items-center gap-2.5">
            <Archive className="w-4 h-4 text-indigo-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10.5px] text-slate-500 leading-tight">
                Masa Simpan
              </div>
              <div className="text-xs font-bold text-slate-900 font-mono-numbers">
                25 Tahun
              </div>
            </div>
          </div>
          </div>

          <a
            href={SK_PDF_PATH}
            download="SK_Direktur_Kebijakan_Pengisian_Batas_Waktu_RME_RSIA_Kasih_Ibu.pdf"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 glass-btn-primary text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer self-start xl:self-auto"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh PDF</span>
          </a>
        </div>

        {/* Concise Role-Specific Note */}
        <div className="px-3 py-2 rounded-xl bg-blue-500/[0.06] border border-blue-200/70 flex items-start gap-2 text-xs text-slate-700">
          <FileCheck2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <span className="font-semibold text-blue-950">
              {guidance.label}:
            </span>{' '}
            {guidance.detail}
          </p>
        </div>
      </div>

      {/* Ringkasan Diktum & Ketentuan Pokok */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        {/* Diktum Keputusan */}
        <div className="lg:col-span-5 glass-panel p-4 text-xs">
          <div className="pb-2.5 border-b border-blue-100/80">
            <h2 className="text-sm font-bold text-slate-900">
              Diktum Keputusan
            </h2>
            <p className="text-[11px] text-slate-500">
              Keputusan Direktur RSIA Kasih Ibu
            </p>
          </div>

          <div className="divide-y divide-blue-100/70">
            {DIKTUM_ITEMS.map((item) => (
              <div key={item.diktum} className="py-2.5 last:pb-0 space-y-0.5">
                <div className="font-bold text-blue-800 text-[11px] font-mono-numbers">
                  {item.diktum}
                </div>
                <p className="text-slate-700 leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Lampiran Ketentuan Pokok */}
        <div className="lg:col-span-7 glass-panel p-4 text-xs">
          <div className="pb-2.5 border-b border-blue-100/80">
            <h2 className="text-sm font-bold text-slate-900">
              Ketentuan Pokok RME
            </h2>
            <p className="text-[11px] text-slate-500">
              Lampiran Kebijakan Pengisian &amp; Batas Waktu
            </p>
          </div>

          <div className="divide-y divide-blue-100/70">
            {POLICY_POINTS.map((point) => (
              <div
                key={point.number}
                className="py-2.5 last:pb-0 flex items-start gap-2.5"
              >
                <span className="w-5 h-5 rounded-md bg-blue-600/10 text-blue-800 font-mono-numbers font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  {point.number}
                </span>
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-900">{point.title}</div>
                  <p className="text-slate-700 leading-relaxed">{point.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
