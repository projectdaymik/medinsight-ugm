/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { PatientAuditRecord, UserRole } from '../types/medinsight';
import { GeospatialMap } from './GeospatialMap';

function getPatientDateKey(admissionDate: string): string {
  const match = admissionDate.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

interface GeospatialFullViewProps {
  patients: PatientAuditRecord[];
  onReviewPatient: (patient: PatientAuditRecord) => void;
  userRole?: UserRole;
}

export const GeospatialFullView: React.FC<GeospatialFullViewProps> = ({
  patients,
  onReviewPatient,
  userRole = 'rekam_medis',
}) => {
  const [periodStart, setPeriodStart] = useState<string>('');
  const [periodEnd, setPeriodEnd] = useState<string>('');

  const periodFilteredPatients = useMemo(() => {
    if (!periodStart && !periodEnd) return patients;
    return patients.filter((p) => {
      const dk = getPatientDateKey(p.admissionDate);
      if (!dk) return false;
      if (periodStart && dk < periodStart) return false;
      if (periodEnd && dk > periodEnd) return false;
      return true;
    });
  }, [patients, periodStart, periodEnd]);

  const districts = useMemo(() => {
    const districtMap = new Map<
      string,
      {
        total: number;
        kongenital: number;
        perinatal: number;
        kebidanan: number;
        diagnoses: string[];
      }
    >();

    periodFilteredPatients.forEach((p) => {
      if (
        p.category !== 'kongenital' &&
        p.category !== 'perinatal' &&
        p.category !== 'kebidanan'
      ) {
        return;
      }

      const prev = districtMap.get(p.districtName);
      const diagLabel = `${p.primaryICD10.code} (${p.primaryICD10.description})`;

      if (!prev) {
        districtMap.set(p.districtName, {
          total: 1,
          kongenital: p.category === 'kongenital' ? 1 : 0,
          perinatal: p.category === 'perinatal' ? 1 : 0,
          kebidanan: p.category === 'kebidanan' ? 1 : 0,
          diagnoses: [diagLabel],
        });
      } else {
        districtMap.set(p.districtName, {
          total: prev.total + 1,
          kongenital: prev.kongenital + (p.category === 'kongenital' ? 1 : 0),
          perinatal: prev.perinatal + (p.category === 'perinatal' ? 1 : 0),
          kebidanan: prev.kebidanan + (p.category === 'kebidanan' ? 1 : 0),
          diagnoses: prev.diagnoses.includes(diagLabel)
            ? prev.diagnoses
            : [...prev.diagnoses, diagLabel],
        });
      }
    });

    return Array.from(districtMap.entries()).map(([name, info]) => ({
      name,
      ...info,
    }));
  }, [periodFilteredPatients]);

  return (
    <div className="space-y-5">
      <GeospatialMap
        patients={patients}
        onReviewPatient={onReviewPatient}
        userRole={userRole}
        periodStart={periodStart}
        periodEnd={periodEnd}
        onPeriodChange={(start, end) => {
          setPeriodStart(start);
          setPeriodEnd(end);
        }}
      />

      <div className="glass-panel overflow-hidden">
        <div className="px-4 py-3 border-b border-blue-200/50 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-sm text-slate-900">
            Ringkasan Persebaran Penyakit per Wilayah
          </h3>
          {(periodStart || periodEnd) && (
            <span className="text-[11px] font-medium text-blue-700 font-mono-numbers">
              Menampilkan data sesuai periode terpilih
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-blue-500/[0.06] border-b border-blue-200/50 text-slate-700 font-semibold text-[11px]">
              <tr>
                <th className="py-2.5 px-4">Wilayah</th>
                <th className="py-2.5 px-3">Total Kasus</th>
                <th className="py-2.5 px-3">Kongenital</th>
                <th className="py-2.5 px-3">Perinatal</th>
                <th className="py-2.5 px-3">Kebidanan</th>
                <th className="py-2.5 px-4">Diagnosis Penyakit Tercatat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blue-100/70">
              {districts.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-slate-500 text-xs"
                  >
                    Tidak ada kasus penyakit kongenital, perinatal, atau kebidanan pada periode tanggal ini.
                  </td>
                </tr>
              ) : (
                districts.map((d) => (
                  <tr key={d.name} className="hover:bg-blue-500/[0.06] transition">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      {d.name}
                    </td>
                    <td className="py-2.5 px-3 font-mono-numbers text-slate-800">
                      {d.total} kasus
                    </td>
                    <td className="py-2.5 px-3 font-mono-numbers">
                      <span
                        className={
                          d.kongenital > 0
                            ? 'text-violet-700 font-semibold'
                            : 'text-slate-400'
                        }
                      >
                        {d.kongenital}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono-numbers">
                      <span
                        className={
                          d.perinatal > 0
                            ? 'text-sky-700 font-semibold'
                            : 'text-slate-400'
                        }
                      >
                        {d.perinatal}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono-numbers">
                      <span
                        className={
                          d.kebidanan > 0
                            ? 'text-rose-700 font-semibold'
                            : 'text-slate-400'
                        }
                      >
                        {d.kebidanan}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {d.diagnoses.join(' · ')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
