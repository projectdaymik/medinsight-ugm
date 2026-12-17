/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  AuditChecklist,
  PatientAuditRecord,
} from '../types/medinsight';

interface AnalyticsRowProps {
  patients: PatientAuditRecord[];
}

const GAP_ITEMS: Array<{
  key: keyof AuditChecklist;
  label: string;
}> = [
  { key: 'ttdDPJP', label: 'Dokter belum tanda tangan' },
  { key: 'laporanOperasiAnestesi', label: 'Laporan operasi/anestesi kosong' },
  { key: 'resumeMedisLengkap', label: 'Resume pulang belum diisi' },
  { key: 'kodingAkurat', label: 'Kode penyakit belum dicek' },
  { key: 'informedConsentLengkap', label: 'Persetujuan tindakan belum lengkap' },
  { key: 'asesmenAwalMedis24Jam', label: 'Pemeriksaan awal belum diisi' },
  { key: 'ringkasanMasukKeluar', label: 'Ringkasan masuk-keluar kosong' },
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function createPieSlicePath(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M',
    cx,
    cy,
    'L',
    start.x,
    start.y,
    'A',
    r,
    r,
    0,
    largeArcFlag,
    0,
    end.x,
    end.y,
    'Z',
  ].join(' ');
}

export const AnalyticsRow: React.FC<AnalyticsRowProps> = ({ patients }) => {
  const [hoveredSlice, setHoveredSlice] = useState<'lengkap' | 'incomplete' | null>(
    null
  );

  const total = patients.length;
  const lengkapCount = patients.filter((p) => p.status === 'lengkap').length;
  const belumDiisiCount = patients.filter((p) => p.status === 'belum_diisi').length;
  const perbaikanCount = patients.filter((p) => p.status === 'perlu_perbaikan').length;
  const incompleteCount = belumDiisiCount + perbaikanCount;

  const pctLengkap = total > 0 ? Math.round((lengkapCount / total) * 100) : 0;
  const pctIncomplete = total > 0 ? 100 - pctLengkap : 0;

  const lengkapAngle = total > 0 ? (lengkapCount / total) * 360 : 0;

  const lengkapLabelPos = polarToCartesian(84, 84, 44, lengkapAngle / 2);
  const incompleteLabelPos = polarToCartesian(
    84,
    84,
    44,
    lengkapAngle + (360 - lengkapAngle) / 2
  );

  const missingReasons = GAP_ITEMS.map((item) => {
    const count = patients.filter((p) => !p.auditChecklist[item.key]).length;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return { ...item, count, pct };
  })
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Pie Chart Kelengkapan Berkas */}
      <div className="lg:col-span-5 glass-panel p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-blue-200/50">
            <h3 className="font-bold text-sm text-slate-900">
              Status Kelengkapan Berkas
            </h3>
            <span className="text-xs font-medium text-slate-600 tabular-nums">
              Total {total} berkas
            </span>
          </div>

          {total === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Belum ada data berkas.
            </div>
          ) : (
            <div className="mt-4 flex flex-col sm:flex-row items-center gap-5">
              <div className="relative shrink-0">
                <svg
                  width="168"
                  height="168"
                  viewBox="0 0 168 168"
                  role="img"
                  aria-label={`Pie chart kelengkapan berkas: ${pctLengkap}% sudah lengkap, ${pctIncomplete}% belum lengkap`}
                  className="overflow-visible drop-shadow-[0_8px_16px_rgba(37,99,235,0.18)]"
                >
                  {lengkapCount === total ? (
                    <circle
                      cx={84}
                      cy={84}
                      r={70}
                      fill="#2563EB"
                      className="transition-transform duration-200 cursor-pointer"
                      style={{
                        transform:
                          hoveredSlice === 'lengkap' ? 'scale(1.03)' : 'scale(1)',
                        transformOrigin: '84px 84px',
                      }}
                      onMouseEnter={() => setHoveredSlice('lengkap')}
                      onMouseLeave={() => setHoveredSlice(null)}
                    />
                  ) : incompleteCount === total ? (
                    <circle
                      cx={84}
                      cy={84}
                      r={70}
                      fill="#EF4444"
                      className="transition-transform duration-200 cursor-pointer"
                      style={{
                        transform:
                          hoveredSlice === 'incomplete' ? 'scale(1.03)' : 'scale(1)',
                        transformOrigin: '84px 84px',
                      }}
                      onMouseEnter={() => setHoveredSlice('incomplete')}
                      onMouseLeave={() => setHoveredSlice(null)}
                    />
                  ) : (
                    <>
                      <path
                        d={createPieSlicePath(84, 84, 70, 0, lengkapAngle)}
                        fill="#2563EB"
                        stroke="rgba(255,255,255,0.85)"
                        strokeWidth={2}
                        className="transition-all duration-200 cursor-pointer"
                        style={{
                          transform:
                            hoveredSlice === 'lengkap' ? 'scale(1.04)' : 'scale(1)',
                          transformOrigin: '84px 84px',
                          opacity:
                            hoveredSlice && hoveredSlice !== 'lengkap' ? 0.72 : 1,
                        }}
                        onMouseEnter={() => setHoveredSlice('lengkap')}
                        onMouseLeave={() => setHoveredSlice(null)}
                      />
                      <path
                        d={createPieSlicePath(84, 84, 70, lengkapAngle, 360)}
                        fill="#EF4444"
                        stroke="rgba(255,255,255,0.85)"
                        strokeWidth={2}
                        className="transition-all duration-200 cursor-pointer"
                        style={{
                          transform:
                            hoveredSlice === 'incomplete'
                              ? 'scale(1.04)'
                              : 'scale(1)',
                          transformOrigin: '84px 84px',
                          opacity:
                            hoveredSlice && hoveredSlice !== 'incomplete' ? 0.72 : 1,
                        }}
                        onMouseEnter={() => setHoveredSlice('incomplete')}
                        onMouseLeave={() => setHoveredSlice(null)}
                      />
                    </>
                  )}

                  {pctLengkap >= 12 && (
                    <text
                      x={lengkapCount === total ? 84 : lengkapLabelPos.x}
                      y={lengkapCount === total ? 84 : lengkapLabelPos.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#FFFFFF"
                      fontSize="12"
                      fontWeight="700"
                      className="pointer-events-none font-mono-numbers"
                    >
                      {pctLengkap}%
                    </text>
                  )}

                  {pctIncomplete >= 12 && (
                    <text
                      x={incompleteCount === total ? 84 : incompleteLabelPos.x}
                      y={incompleteCount === total ? 84 : incompleteLabelPos.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#FFFFFF"
                      fontSize="12"
                      fontWeight="700"
                      className="pointer-events-none font-mono-numbers"
                    >
                      {pctIncomplete}%
                    </text>
                  )}
                </svg>
              </div>

              <div className="flex-1 w-full space-y-3">
                <div
                  onMouseEnter={() => setHoveredSlice('lengkap')}
                  onMouseLeave={() => setHoveredSlice(null)}
                  className={`px-3.5 py-2.5 rounded-xl backdrop-blur-md border transition cursor-default ${
                    hoveredSlice === 'lengkap'
                      ? 'bg-blue-500/12 border-blue-400/60'
                      : 'glass-subsurface'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0" />
                      Sudah Lengkap
                    </span>
                    <span className="font-mono-numbers font-bold text-blue-700">
                      {pctLengkap}%
                    </span>
                  </div>
                </div>

                <div
                  onMouseEnter={() => setHoveredSlice('incomplete')}
                  onMouseLeave={() => setHoveredSlice(null)}
                  className={`px-3.5 py-2.5 rounded-xl backdrop-blur-md border transition cursor-default ${
                    hoveredSlice === 'incomplete'
                      ? 'bg-red-500/12 border-red-300/70'
                      : 'glass-subsurface'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" />
                      Belum Lengkap
                    </span>
                    <span className="font-mono-numbers font-bold text-red-700">
                      {pctIncomplete}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-blue-200/50 text-[11px] text-slate-600">
          {hoveredSlice === 'lengkap'
            ? `${lengkapCount} dari ${total} berkas telah memenuhi seluruh poin kelengkapan.`
            : hoveredSlice === 'incomplete'
            ? `${incompleteCount} dari ${total} berkas masih membutuhkan kelengkapan atau perbaikan.`
            : `Rasio kelengkapan saat ini: ${pctLengkap}% sudah lengkap dan ${pctIncomplete}% belum lengkap.`}
        </div>
      </div>

      {/* Penyebab Berkas Belum Lengkap */}
      <div className="lg:col-span-7 glass-panel p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-blue-200/50">
            <h3 className="font-bold text-sm text-slate-900">
              Penyebab Berkas Belum Lengkap
            </h3>
            <span className="text-xs text-slate-600 font-mono-numbers">
              Dari {total} berkas
            </span>
          </div>

          {missingReasons.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Semua berkas sudah lengkap.
            </div>
          ) : (
            <div className="space-y-3.5 mt-4">
              {missingReasons.map((item, idx) => {
                const barColorClass = [
                  'bg-gradient-to-r from-blue-800 to-blue-600',
                  'bg-gradient-to-r from-blue-700 to-sky-500',
                  'bg-gradient-to-r from-blue-600 to-sky-400',
                  'bg-gradient-to-r from-sky-500 to-cyan-400',
                  'bg-gradient-to-r from-sky-400 to-blue-300',
                ][idx] ?? 'bg-sky-400';

                return (
                  <div key={item.key} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-800 font-medium">
                        {idx + 1}. {item.label}
                      </span>
                      <span className="font-mono-numbers text-slate-700 shrink-0">
                        <strong className="text-slate-900">{item.count}</strong>{' '}
                        <span className="text-slate-500">({item.pct}%)</span>
                      </span>
                    </div>
                    <div className="w-full bg-blue-900/10 rounded-full h-2.5 overflow-hidden border border-white/60">
                      <div
                        className={`h-full rounded-full transition-all duration-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] ${barColorClass}`}
                        style={{ width: `${Math.min(100, item.pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
