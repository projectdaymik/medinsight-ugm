/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Calendar, Clock, MapPin, Maximize2, Plus, RotateCcw } from 'lucide-react';
import { CaseCategory, PatientAuditRecord, UserRole } from '../types/medinsight';

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function getPatientDateKey(admissionDate: string): string {
  const match = admissionDate.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

function formatShortDateId(dateKey: string): string {
  const [yStr, mStr, dStr] = dateKey.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const day = Number(dStr);
  if (!year || monthIdx < 0 || monthIdx > 11 || !day) return dateKey;
  return `${String(day).padStart(2, '0')} ${MONTH_SHORT_ID[monthIdx]} ${year}`;
}

function toDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}`;
}

function formatLastUpdatedId(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${formatShortDateId(toDateKey(date))}, ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

interface GeospatialMapProps {
  patients: PatientAuditRecord[];
  onReviewPatient: (patient: PatientAuditRecord) => void;
  onExpandView?: () => void;
  compact?: boolean;
  userRole?: UserRole;
  periodStart?: string;
  periodEnd?: string;
  onPeriodChange?: (start: string, end: string) => void;
}

type DiseaseCategory = 'kongenital' | 'perinatal' | 'kebidanan';

const DISEASE_CATEGORY_CONFIG: Record<
  DiseaseCategory,
  {
    label: string;
    shortCode: string;
    color: string;
    badgeBg: string;
    badgeText: string;
    dotClass: string;
  }
> = {
  kongenital: {
    label: 'Kongenital',
    shortCode: 'K',
    color: '#7C3AED',
    badgeBg: '#F5F3FF',
    badgeText: '#6D28D9',
    dotClass: 'bg-violet-600',
  },
  perinatal: {
    label: 'Perinatal',
    shortCode: 'P',
    color: '#0284C7',
    badgeBg: '#F0F9FF',
    badgeText: '#0369A1',
    dotClass: 'bg-sky-600',
  },
  kebidanan: {
    label: 'Kebidanan',
    shortCode: 'Kb',
    color: '#E11D48',
    badgeBg: '#FFF1F2',
    badgeText: '#BE123C',
    dotClass: 'bg-rose-600',
  },
};

const isTargetDiseaseCategory = (
  category: CaseCategory
): category is DiseaseCategory =>
  category === 'kongenital' ||
  category === 'perinatal' ||
  category === 'kebidanan';

export const GeospatialMap: React.FC<GeospatialMapProps> = ({
  patients,
  onReviewPatient,
  onExpandView,
  compact = false,
  userRole = 'rekam_medis',
  periodStart,
  periodEnd,
  onPeriodChange,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<'all' | DiseaseCategory>('all');
  const [internalStart, setInternalStart] = useState<string>('');
  const [internalEnd, setInternalEnd] = useState<string>('');
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date>(() => new Date());
  const isInitialMountRef = useRef(true);

  const isControlledPeriod =
    periodStart !== undefined && periodEnd !== undefined && onPeriodChange !== undefined;
  const activeStart = isControlledPeriod ? periodStart : internalStart;
  const activeEnd = isControlledPeriod ? periodEnd : internalEnd;

  const setPeriodRange = (nextStart: string, nextEnd: string) => {
    if (isControlledPeriod) {
      onPeriodChange(nextStart, nextEnd);
    } else {
      setInternalStart(nextStart);
      setInternalEnd(nextEnd);
    }
  };

  const allDiseasePatients = useMemo(
    () => patients.filter((p) => isTargetDiseaseCategory(p.category)),
    [patients]
  );

  const diseasePatients = useMemo(() => {
    if (!activeStart && !activeEnd) return allDiseasePatients;
    return allDiseasePatients.filter((p) => {
      const dk = getPatientDateKey(p.admissionDate);
      if (!dk) return false;
      if (activeStart && dk < activeStart) return false;
      if (activeEnd && dk > activeEnd) return false;
      return true;
    });
  }, [allDiseasePatients, activeStart, activeEnd]);

  const dateBounds = useMemo(() => {
    const keys = allDiseasePatients
      .map((p) => getPatientDateKey(p.admissionDate))
      .filter(Boolean)
      .sort();
    return {
      min: keys[0] ?? '',
      max: keys[keys.length - 1] ?? '',
    };
  }, [allDiseasePatients]);

  const periodSummaryLabel = useMemo(() => {
    if (activeStart && activeEnd) {
      return activeStart === activeEnd
        ? formatShortDateId(activeStart)
        : `${formatShortDateId(activeStart)} – ${formatShortDateId(activeEnd)}`;
    }
    if (activeStart) return `Sejak ${formatShortDateId(activeStart)}`;
    if (activeEnd) return `Hingga ${formatShortDateId(activeEnd)}`;
    if (dateBounds.min && dateBounds.max) {
      return dateBounds.min === dateBounds.max
        ? formatShortDateId(dateBounds.min)
        : `${formatShortDateId(dateBounds.min)} – ${formatShortDateId(dateBounds.max)}`;
    }
    return 'Belum ada data';
  }, [activeStart, activeEnd, dateBounds]);

  const todayKey = toDateKey(new Date());
  const sevenDaysStartKey = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return toDateKey(d);
  })();
  const monthStartKey = (() => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
  })();
  const monthEndKey = (() => {
    const now = new Date();
    return toDateKey(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  })();

  const activePreset: 'all' | 'today' | '7d' | 'month' | 'custom' =
    !activeStart && !activeEnd
      ? 'all'
      : activeStart === todayKey && activeEnd === todayKey
      ? 'today'
      : activeStart === sevenDaysStartKey && activeEnd === todayKey
      ? '7d'
      : activeStart === monthStartKey && activeEnd === monthEndKey
      ? 'month'
      : 'custom';

  const filteredPatients = useMemo(
    () =>
      diseasePatients.filter(
        (p) => selectedCategory === 'all' || p.category === selectedCategory
      ),
    [diseasePatients, selectedCategory]
  );

  const categoryCounts = useMemo(() => {
    return {
      kongenital: diseasePatients.filter((p) => p.category === 'kongenital').length,
      perinatal: diseasePatients.filter((p) => p.category === 'perinatal').length,
      kebidanan: diseasePatients.filter((p) => p.category === 'kebidanan').length,
    };
  }, [diseasePatients]);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const hospitalCoords: [number, number] = [-7.7686, 110.3738];
    const regionCenter: [number, number] = [-7.815, 110.3738];
    const map = L.map(mapContainerRef.current, {
      center: regionCenter,
      zoom: 10,
      scrollWheelZoom: false,
    });

    mapInstanceRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    markersLayerRef.current = markersLayer;

    const hospitalIcon = L.divIcon({
      className: 'custom-hospital-icon',
      html: `
        <div style="background-color: #0F172A; color: white; width: 30px; height: 30px; border-radius: 9999px; display: flex; align-items: center; justify-content: center; border: 2px solid white; box-shadow: 0 2px 6px rgba(15,23,42,0.35);">
          <svg style="width: 15px; height: 15px;" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"></path>
          </svg>
        </div>
      `,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });

    L.marker(hospitalCoords, { icon: hospitalIcon })
      .addTo(map)
      .bindPopup(
        `<div style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 12px;"><strong>RS Rujukan Utama</strong><div style="color: #64748B; font-size: 11px;">Pusat Rujukan Maternal, Perinatal & Kongenital</div></div>`
      );

    setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;
    markersLayerRef.current.clearLayers();

    filteredPatients.forEach((patient) => {
      if (!isTargetDiseaseCategory(patient.category)) return;
      const cfg = DISEASE_CATEGORY_CONFIG[patient.category];

      const spreadCircle = L.circle(patient.coordinates, {
        radius: 1600,
        color: cfg.color,
        fillColor: cfg.color,
        fillOpacity: 0.14,
        weight: 1,
        opacity: 0.35,
      });
      markersLayerRef.current?.addLayer(spreadCircle);

      const customIcon = L.divIcon({
        className: 'custom-disease-marker',
        html: `
          <div style="background-color: ${cfg.color}; color: white; width: 26px; height: 26px; border-radius: 9999px; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 10px; border: 2px solid white; box-shadow: 0 2px 6px rgba(0,0,0,0.28); cursor: pointer;">
            ${cfg.shortCode}
          </div>
        `,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      const marker = L.marker(patient.coordinates, { icon: customIcon });
      const popupContent = document.createElement('div');
      popupContent.style.fontFamily = "'Plus Jakarta Sans', sans-serif";
      popupContent.style.fontSize = '12px';
      popupContent.style.maxWidth = '240px';

      const secondaryText =
        patient.secondaryICD10.length > 0
          ? `<div style="font-size: 10.5px; color: #64748B; margin-top: 3px;">Penyerta: ${patient.secondaryICD10
              .map((s) => `${s.code} (${s.description})`)
              .join(', ')}</div>`
          : '';

      popupContent.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 5px;">
          <span style="background-color: ${cfg.badgeBg}; color: ${cfg.badgeText}; padding: 2px 7px; border-radius: 4px; font-weight: 700; font-size: 10px;">
            ${cfg.label}
          </span>
          <span style="color: #64748B; font-size: 10.5px;">${patient.subDistrict}, ${patient.districtName}</span>
        </div>
        <div style="font-weight: 700; color: #0F172A; font-size: 12px; line-height: 1.35;">
          ${patient.primaryICD10.code} - ${patient.primaryICD10.description}
        </div>
        ${secondaryText}
        <div style="color: #475569; font-size: 11px; margin-top: 6px; padding-top: 5px; border-top: 1px solid #E2E8F0;">
          <strong>${patient.patientName}</strong> · ${patient.rmNumber}
          <div style="color: #64748B; font-size: 10.5px; margin-top: 2px;">Tanggal Masuk: ${
            getPatientDateKey(patient.admissionDate)
              ? formatShortDateId(getPatientDateKey(patient.admissionDate))
              : patient.admissionDate
          }</div>
        </div>
        <div style="margin-top: 8px;">
          <button id="btn-review-${patient.id}" style="width: 100%; background-color: #2563EB; color: white; padding: 5px 8px; border-radius: 6px; font-weight: 600; font-size: 11px; border: none; cursor: pointer;">
            ${userRole === 'manajemen' ? 'Lihat Berkas' : 'Buka Berkas'}
          </button>
        </div>
      `;

      marker.bindPopup(popupContent);
      marker.on('popupopen', () => {
        const btn = document.getElementById(`btn-review-${patient.id}`);
        if (btn) {
          btn.onclick = () => onReviewPatient(patient);
        }
      });

      markersLayerRef.current?.addLayer(marker);
    });
  }, [filteredPatients, onReviewPatient, userRole]);

  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }
    setLastUpdatedAt(new Date());
  }, [patients, selectedCategory, activeStart, activeEnd]);

  return (
    <div className="glass-panel p-4 space-y-3 h-full flex flex-col justify-between">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-blue-200/50">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-blue-500/12 border border-blue-300/50 flex items-center justify-center shrink-0">
              <MapPin className="w-3.5 h-3.5 text-blue-600" />
            </span>
            <div className="min-w-0">
              <h3 className="font-bold text-sm text-slate-900">
                Peta Persebaran Penyakit Kongenital, Perinatal &amp; Kebidanan
              </h3>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-600 mt-0.5 flex-wrap">
                <Calendar className="w-3 h-3 text-blue-600 shrink-0" />
                <span>
                  Periode:{' '}
                  <span className="font-semibold text-slate-800 font-mono-numbers">
                    {periodSummaryLabel}
                  </span>
                </span>
                <span aria-hidden="true" className="text-slate-400">
                  ·
                </span>
                <span className="font-mono-numbers font-semibold text-blue-700">
                  {filteredPatients.length} kasus
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1 glass-segmented text-[11px] overflow-x-auto">
              {(
                [
                  { id: 'all', label: `Semua (${diseasePatients.length})` },
                  {
                    id: 'kongenital',
                    label: `Kongenital (${categoryCounts.kongenital})`,
                  },
                  {
                    id: 'perinatal',
                    label: `Perinatal (${categoryCounts.perinatal})`,
                  },
                  {
                    id: 'kebidanan',
                    label: `Kebidanan (${categoryCounts.kebidanan})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  type="button"
                  key={tab.id}
                  onClick={() => setSelectedCategory(tab.id)}
                  className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap shrink-0 cursor-pointer transition ${
                    selectedCategory === tab.id
                      ? 'bg-white/95 text-blue-950 font-semibold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {onExpandView && (
              <button
                type="button"
                onClick={onExpandView}
                className="p-2 glass-btn-secondary text-blue-900 cursor-pointer shrink-0"
                title="Buka halaman peta"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {!compact && (
          <div className="glass-subsurface rounded-xl px-3 py-2 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>Periode Waktu:</span>
              </span>
              <div className="flex items-center gap-1 glass-segmented text-[11px]">
                {[
                  {
                    id: 'all' as const,
                    label: 'Semua',
                    onClick: () => setPeriodRange('', ''),
                  },
                  {
                    id: 'today' as const,
                    label: 'Hari Ini',
                    onClick: () => setPeriodRange(todayKey, todayKey),
                  },
                  {
                    id: '7d' as const,
                    label: '7 Hari',
                    onClick: () => setPeriodRange(sevenDaysStartKey, todayKey),
                  },
                  {
                    id: 'month' as const,
                    label: 'Bulan Ini',
                    onClick: () => setPeriodRange(monthStartKey, monthEndKey),
                  },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={preset.onClick}
                    className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap cursor-pointer transition ${
                      activePreset === preset.id
                        ? 'bg-white/95 text-blue-950 font-semibold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
                <span>Dari</span>
                <input
                  type="date"
                  value={activeStart}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    if (nextStart && activeEnd && nextStart > activeEnd) {
                      setPeriodRange(nextStart, nextStart);
                    } else {
                      setPeriodRange(nextStart, activeEnd);
                    }
                  }}
                  aria-label="Tanggal mulai periode peta"
                  className="px-2.5 py-1 glass-input text-[11px] font-mono-numbers cursor-pointer"
                />
              </label>

              <span className="text-[11px] text-slate-400">s/d</span>

              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
                <span>Sampai</span>
                <input
                  type="date"
                  value={activeEnd}
                  onChange={(e) => {
                    const nextEnd = e.target.value;
                    if (nextEnd && activeStart && nextEnd < activeStart) {
                      setPeriodRange(nextEnd, nextEnd);
                    } else {
                      setPeriodRange(activeStart, nextEnd);
                    }
                  }}
                  aria-label="Tanggal akhir periode peta"
                  className="px-2.5 py-1 glass-input text-[11px] font-mono-numbers cursor-pointer"
                />
              </label>

              {(activeStart || activeEnd) && (
                <button
                  type="button"
                  onClick={() => setPeriodRange('', '')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 glass-btn-secondary text-[11px] font-semibold text-blue-700 cursor-pointer whitespace-nowrap"
                  title="Tampilkan semua tanggal"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div
          ref={mapContainerRef}
          className={`relative z-0 isolate w-full rounded-xl overflow-hidden border border-white/80 shadow-inner ${
            compact ? 'h-72' : 'h-96'
          }`}
          style={{ minHeight: compact ? '280px' : '340px' }}
        />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-2 text-[11px] text-slate-600 pt-1">
        <div className="flex flex-col items-start gap-2">
          <span className="inline-flex items-center gap-2 whitespace-nowrap">
            <span className="w-5 h-5 rounded-full bg-violet-600 text-white font-bold text-[10px] inline-flex items-center justify-center border border-white shadow-xs shrink-0">
              K
            </span>
            <span>
              Kongenital ·{' '}
              <span className="font-mono-numbers font-semibold text-slate-800">
                {categoryCounts.kongenital}
              </span>
            </span>
          </span>
          <span className="inline-flex items-center gap-2 whitespace-nowrap">
            <span className="w-5 h-5 rounded-full bg-sky-600 text-white font-bold text-[10px] inline-flex items-center justify-center border border-white shadow-xs shrink-0">
              P
            </span>
            <span>
              Perinatal ·{' '}
              <span className="font-mono-numbers font-semibold text-slate-800">
                {categoryCounts.perinatal}
              </span>
            </span>
          </span>
          <span className="inline-flex items-center gap-2 whitespace-nowrap">
            <span className="w-5 h-5 rounded-full bg-rose-600 text-white font-bold text-[10px] inline-flex items-center justify-center border border-white shadow-xs shrink-0">
              Kb
            </span>
            <span>
              Kebidanan ·{' '}
              <span className="font-mono-numbers font-semibold text-slate-800">
                {categoryCounts.kebidanan}
              </span>
            </span>
          </span>
          <span className="inline-flex items-center gap-2 whitespace-nowrap">
            <span className="w-5 h-5 rounded-full bg-slate-900 text-white inline-flex items-center justify-center border border-white shadow-xs shrink-0">
              <Plus className="w-3 h-3 stroke-[2.5]" />
            </span>
            <span>RS Rujukan Utama</span>
          </span>
        </div>
        <div className="flex flex-col items-start sm:items-end gap-1 text-left sm:text-right">
          <span className="inline-flex items-center gap-1 text-slate-500">
            <Clock className="w-3 h-3 text-slate-400 shrink-0" />
            <span>
              Diperbarui{' '}
              <span className="font-mono-numbers font-medium text-slate-700">
                {formatLastUpdatedId(lastUpdatedAt)}
              </span>
            </span>
          </span>
          <span className="text-slate-500">Klik pin untuk detail penyakit</span>
        </div>
      </div>
    </div>
  );
};
