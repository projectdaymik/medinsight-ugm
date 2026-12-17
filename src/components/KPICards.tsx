/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  CheckCircle2,
  AlertCircle,
  Calendar,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { AuditStatus, PatientAuditRecord } from '../types/medinsight';

type PeriodMode = 'harian' | '7_hari' | 'bulan' | 'semua';

const MONTH_NAMES_FULL_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MONTH_NAMES_SHORT_ID = [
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

const WEEKDAY_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const WEEKDAY_FULL_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

function getDateKey(admissionDate: string): string {
  const match = admissionDate.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

function getMonthKey(admissionDate: string): string {
  const match = admissionDate.trim().match(/^(\d{4}-\d{2})/);
  return match ? match[1] : '';
}

function toLocalDateKey(dt: Date): string {
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  if (!year || monthIdx < 0 || monthIdx > 11) return monthKey;
  return `${MONTH_NAMES_FULL_ID[monthIdx]} ${year}`;
}

function formatShortDateLabel(dateKey: string): string {
  const [yStr, mStr, dStr] = dateKey.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const day = Number(dStr);
  if (!year || monthIdx < 0 || monthIdx > 11 || !day) return dateKey;
  return `${String(day).padStart(2, '0')} ${MONTH_NAMES_SHORT_ID[monthIdx]} ${year}`;
}

function formatFullHeaderDate(dateKey: string): string {
  const [yStr, mStr, dStr] = dateKey.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const day = Number(dStr);
  if (!year || monthIdx < 0 || monthIdx > 11 || !day) return dateKey;
  const dt = new Date(year, monthIdx, day);
  return `${WEEKDAY_FULL_ID[dt.getDay()]}, ${String(day).padStart(2, '0')} ${MONTH_NAMES_FULL_ID[monthIdx]}`;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [yStr, mStr, dStr] = dateKey.split('-');
  const dt = new Date(Number(yStr), Number(mStr) - 1, Number(dStr));
  if (Number.isNaN(dt.getTime())) return dateKey;
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateKey(dt);
}

function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  if (!year || monthIdx < 0 || monthIdx > 11) return monthKey;
  const dt = new Date(year, monthIdx + deltaMonths, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

function buildCalendarCells(year: number, monthIndex: number) {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startOffset = firstOfMonth.getDay();
  const startDate = new Date(year, monthIndex, 1 - startOffset);
  const cells: Array<{
    dateKey: string;
    monthKey: string;
    day: number;
    inCurrentMonth: boolean;
  }> = [];

  for (let i = 0; i < 42; i++) {
    const dt = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate() + i
    );
    const dk = toLocalDateKey(dt);
    cells.push({
      dateKey: dk,
      monthKey: dk.slice(0, 7),
      day: dt.getDate(),
      inCurrentMonth:
        dt.getFullYear() === year && dt.getMonth() === monthIndex,
    });
  }
  return cells;
}

function formatPercentage(part: number, total: number): string {
  if (total <= 0) return '0%';
  const pct = (part / total) * 100;
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
}

interface KPICardsProps {
  patients: PatientAuditRecord[];
  activeFilter: 'all' | AuditStatus;
  onFilterStatus: (status: 'all' | AuditStatus) => void;
  onOpenIncompleteRecords?: () => void;
}

export const KPICards: React.FC<KPICardsProps> = ({
  patients,
  activeFilter,
  onFilterStatus,
  onOpenIncompleteRecords,
}) => {
  const availableDates = useMemo(() => {
    const set = new Set<string>();
    patients.forEach((p) => {
      const dk = getDateKey(p.admissionDate);
      if (dk) set.add(dk);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [patients]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    patients.forEach((p) => {
      const mk = getMonthKey(p.admissionDate);
      if (mk) set.add(mk);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [patients]);

  const availableDatesSet = useMemo(() => new Set(availableDates), [availableDates]);
  const availableMonthsSet = useMemo(() => new Set(availableMonths), [availableMonths]);

  const todayKey = useMemo(() => toLocalDateKey(new Date()), []);
  const latestDateKey = availableDates[0] ?? todayKey;
  const earliestDateKey = availableDates[availableDates.length - 1] ?? '';
  const latestMonthKey = availableMonths[0] ?? todayKey.slice(0, 7);

  const [periodMode, setPeriodMode] = useState<PeriodMode>('bulan');
  const [selectedMonth, setSelectedMonth] = useState<string>(latestMonthKey);
  const [selectedDate, setSelectedDate] = useState<string>(latestDateKey);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [calendarLevel, setCalendarLevel] = useState<'days' | 'months'>('days');
  const [viewMonthKey, setViewMonthKey] = useState<string>(latestMonthKey);
  const calendarPopoverRef = useRef<HTMLDivElement>(null);

  const effectiveMonth = selectedMonth || latestMonthKey;
  const effectiveDate = selectedDate || latestDateKey;

  useEffect(() => {
    if (!isCalendarOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        calendarPopoverRef.current &&
        !calendarPopoverRef.current.contains(event.target as Node)
      ) {
        setIsCalendarOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsCalendarOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isCalendarOpen]);

  const [viewYear, viewMonthNum] = useMemo(() => {
    const parts = (viewMonthKey || latestMonthKey).split('-');
    const y = Number(parts[0]) || new Date().getFullYear();
    const m = Number(parts[1]) || new Date().getMonth() + 1;
    return [y, m];
  }, [viewMonthKey, latestMonthKey]);

  const calendarCells = useMemo(
    () => buildCalendarCells(viewYear, viewMonthNum - 1),
    [viewYear, viewMonthNum]
  );

  const handleToggleCalendar = () => {
    if (!isCalendarOpen) {
      const targetMonth =
        periodMode === 'harian'
          ? effectiveDate.slice(0, 7) || latestMonthKey
          : effectiveMonth || latestMonthKey;
      setViewMonthKey(targetMonth);
      setCalendarLevel('days');
    }
    setIsCalendarOpen((prev) => !prev);
  };

  const handlePrevPeriod = () => {
    if (calendarLevel === 'months') {
      const nextMonth = `${viewYear - 1}-${String(viewMonthNum).padStart(2, '0')}`;
      setViewMonthKey(nextMonth);
      if (periodMode === 'bulan') setSelectedMonth(nextMonth);
      return;
    }
    const prevMonth = shiftMonthKey(viewMonthKey, -1);
    setViewMonthKey(prevMonth);
    if (periodMode === 'bulan') {
      setSelectedMonth(prevMonth);
    }
  };

  const handleNextPeriod = () => {
    if (calendarLevel === 'months') {
      const nextMonth = `${viewYear + 1}-${String(viewMonthNum).padStart(2, '0')}`;
      setViewMonthKey(nextMonth);
      if (periodMode === 'bulan') setSelectedMonth(nextMonth);
      return;
    }
    const nextMonth = shiftMonthKey(viewMonthKey, 1);
    setViewMonthKey(nextMonth);
    if (periodMode === 'bulan') {
      setSelectedMonth(nextMonth);
    }
  };

  const handleSelectCalendarDay = (dateKey: string) => {
    const mk = dateKey.slice(0, 7);
    setSelectedDate(dateKey);
    setSelectedMonth(mk);
    setViewMonthKey(mk);
    setIsCalendarOpen(false);
  };

  const handleSelectCalendarMonth = (monthIndex: number) => {
    const mk = `${viewYear}-${String(monthIndex + 1).padStart(2, '0')}`;
    setViewMonthKey(mk);
    if (periodMode === 'bulan') {
      setSelectedMonth(mk);
      setIsCalendarOpen(false);
    } else {
      setCalendarLevel('days');
    }
  };

  const handleJumpToLatest = () => {
    setSelectedDate(latestDateKey);
    setSelectedMonth(latestMonthKey);
    setViewMonthKey(
      periodMode === 'harian' ? latestDateKey.slice(0, 7) : latestMonthKey
    );
    setCalendarLevel('days');
  };

  const sevenDayStartKey = useMemo(
    () => (latestDateKey ? shiftDateKey(latestDateKey, -6) : ''),
    [latestDateKey]
  );

  const periodPatients = useMemo(() => {
    if (periodMode === 'semua') return patients;
    if (periodMode === 'bulan') {
      if (!effectiveMonth) return patients;
      return patients.filter((p) => getMonthKey(p.admissionDate) === effectiveMonth);
    }
    if (periodMode === 'harian') {
      if (!effectiveDate) return patients;
      return patients.filter((p) => getDateKey(p.admissionDate) === effectiveDate);
    }
    // 7_hari anchored to the latest record date
    if (!latestDateKey || !sevenDayStartKey) return patients;
    return patients.filter((p) => {
      const dk = getDateKey(p.admissionDate);
      return dk >= sevenDayStartKey && dk <= latestDateKey;
    });
  }, [
    patients,
    periodMode,
    effectiveMonth,
    effectiveDate,
    latestDateKey,
    sevenDayStartKey,
  ]);

  const periodRangeLabel = useMemo(() => {
    if (patients.length === 0) return 'Belum ada berkas';
    if (periodMode === 'harian') {
      return effectiveDate ? formatShortDateLabel(effectiveDate) : '-';
    }
    if (periodMode === '7_hari') {
      return sevenDayStartKey && latestDateKey
        ? `${formatShortDateLabel(sevenDayStartKey)} – ${formatShortDateLabel(latestDateKey)}`
        : '7 Hari Terakhir';
    }
    if (periodMode === 'bulan') {
      return effectiveMonth ? formatMonthLabel(effectiveMonth) : 'Bulan Aktif';
    }
    if (earliestDateKey && latestDateKey) {
      return earliestDateKey === latestDateKey
        ? formatShortDateLabel(latestDateKey)
        : `${formatShortDateLabel(earliestDateKey)} – ${formatShortDateLabel(latestDateKey)}`;
    }
    return 'Semua Periode';
  }, [
    patients.length,
    periodMode,
    effectiveDate,
    sevenDayStartKey,
    latestDateKey,
    effectiveMonth,
    earliestDateKey,
  ]);

  const total = periodPatients.length;
  const lengkapCount = periodPatients.filter((p) => p.status === 'lengkap').length;
  const belumDiisiCount = periodPatients.filter((p) => p.status === 'belum_diisi').length;
  const perbaikanCount = periodPatients.filter(
    (p) => p.status === 'perlu_perbaikan'
  ).length;
  const incompleteCount = belumDiisiCount + perbaikanCount;
  const lengkapPct = formatPercentage(lengkapCount, total);
  const incompletePct = formatPercentage(incompleteCount, total);

  return (
    <div className="space-y-3">
      {/* Period Selector Bar */}
      <div
        className={`glass-panel px-4 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 relative ${
          isCalendarOpen ? 'z-30' : 'z-10'
        }`}
      >
        <div className="flex items-center gap-2.5 text-xs min-w-0">
          <span className="w-7 h-7 rounded-xl bg-blue-500/12 border border-blue-300/50 flex items-center justify-center shrink-0">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
          </span>
          <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 min-w-0">
            <span className="font-semibold text-slate-900">Periode Berkas</span>
            <span className="text-slate-300">·</span>
            <span className="text-slate-600 font-medium">{periodRangeLabel}</span>
            <span className="text-slate-400 font-mono-numbers">
              ({total} berkas)
            </span>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <div className="glass-segmented flex items-center gap-1">
            {(
              [
                { id: 'harian', label: 'Harian' },
                { id: '7_hari', label: '7 Hari' },
                { id: 'bulan', label: 'Bulanan' },
                { id: 'semua', label: 'Semua' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setPeriodMode(opt.id);
                  setIsCalendarOpen(false);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition ${
                  periodMode === opt.id
                    ? 'bg-white/95 text-blue-950 font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {(periodMode === 'bulan' || periodMode === 'harian') && (
            <div className="relative" ref={calendarPopoverRef}>
              <button
                type="button"
                onClick={handleToggleCalendar}
                aria-expanded={isCalendarOpen}
                aria-haspopup="dialog"
                aria-label={
                  periodMode === 'bulan'
                    ? 'Pilih bulan ringkasan'
                    : 'Pilih tanggal ringkasan'
                }
                className="px-3 py-1.5 glass-input text-xs font-semibold text-slate-800 cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span className={periodMode === 'harian' ? 'font-mono-numbers' : ''}>
                  {periodMode === 'bulan'
                    ? formatMonthLabel(effectiveMonth)
                    : formatShortDateLabel(effectiveDate)}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${
                    isCalendarOpen ? 'rotate-180 text-blue-600' : ''
                  }`}
                />
              </button>

              {isCalendarOpen && (
                <div
                  role="dialog"
                  aria-label="Kalender pemilihan periode berkas"
                  className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-[304px] max-w-[calc(100vw-3rem)] bg-white/95 backdrop-blur-2xl border border-blue-200/85 rounded-2xl shadow-[0_20px_48px_-12px_rgba(15,40,90,0.28),inset_0_1px_1px_rgba(255,255,255,0.95)] overflow-hidden z-50"
                >
                  {/* Top Header (matching Windows-style calendar header in Medinsight theme) */}
                  <div className="px-4 py-2.5 bg-gradient-to-r from-blue-50/90 via-sky-50/75 to-white/90 border-b border-blue-100/90 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800 truncate">
                      {periodMode === 'harian'
                        ? formatFullHeaderDate(effectiveDate)
                        : formatMonthLabel(effectiveMonth)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsCalendarOpen(false)}
                      aria-label="Tutup kalender"
                      className="w-7 h-7 rounded-lg bg-white/85 hover:bg-blue-50 border border-blue-200/80 text-slate-600 hover:text-blue-700 flex items-center justify-center shrink-0 transition cursor-pointer"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Month / Year Navigation Row */}
                  <div className="px-4 pt-3 pb-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setCalendarLevel((prev) =>
                          prev === 'days' ? 'months' : 'days'
                        )
                      }
                      className="text-[13px] font-bold text-slate-900 hover:text-blue-700 transition cursor-pointer"
                    >
                      {calendarLevel === 'days'
                        ? formatMonthLabel(viewMonthKey)
                        : String(viewYear)}
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handlePrevPeriod}
                        aria-label={
                          calendarLevel === 'days'
                            ? 'Bulan sebelumnya'
                            : 'Tahun sebelumnya'
                        }
                        className="w-7 h-7 rounded-lg hover:bg-blue-50 text-slate-500 hover:text-blue-700 flex items-center justify-center transition cursor-pointer"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleNextPeriod}
                        aria-label={
                          calendarLevel === 'days'
                            ? 'Bulan berikutnya'
                            : 'Tahun berikutnya'
                        }
                        className="w-7 h-7 rounded-lg hover:bg-blue-50 text-slate-500 hover:text-blue-700 flex items-center justify-center transition cursor-pointer"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {calendarLevel === 'days' ? (
                    <>
                      {/* Weekday Labels */}
                      <div className="grid grid-cols-7 px-3 py-1 text-center">
                        {WEEKDAY_SHORT_ID.map((dayName) => (
                          <span
                            key={dayName}
                            className="text-[11px] font-semibold text-slate-500"
                          >
                            {dayName}
                          </span>
                        ))}
                      </div>

                      {/* 6x7 Calendar Days Grid */}
                      <div className="grid grid-cols-7 gap-y-0.5 px-3 pb-2.5">
                        {calendarCells.map((cell) => {
                          const isSelectedDay =
                            periodMode === 'harian' &&
                            cell.dateKey === effectiveDate;
                          const isInSelectedMonth =
                            periodMode === 'bulan' &&
                            cell.monthKey === effectiveMonth &&
                            cell.inCurrentMonth;
                          const isToday = cell.dateKey === todayKey;
                          const hasRecords = availableDatesSet.has(cell.dateKey);

                          return (
                            <button
                              key={cell.dateKey}
                              type="button"
                              onClick={() => handleSelectCalendarDay(cell.dateKey)}
                              className={`w-9 h-9 mx-auto rounded-full flex flex-col items-center justify-center text-xs font-mono-numbers transition cursor-pointer ${
                                isSelectedDay
                                  ? 'bg-blue-600 text-white font-bold shadow-[0_4px_12px_-2px_rgba(37,99,235,0.45)]'
                                  : isToday
                                  ? 'bg-blue-50 text-blue-700 font-bold ring-1 ring-blue-400/80'
                                  : isInSelectedMonth
                                  ? 'text-slate-900 hover:bg-blue-50 hover:text-blue-700 font-semibold'
                                  : cell.inCurrentMonth
                                  ? 'text-slate-800 hover:bg-blue-50 hover:text-blue-700 font-medium'
                                  : 'text-slate-400 hover:bg-blue-50/60 hover:text-slate-600'
                              }`}
                            >
                              <span className="leading-none">{cell.day}</span>
                              {hasRecords && (
                                <span
                                  aria-hidden="true"
                                  className={`w-1 h-1 rounded-full mt-0.5 ${
                                    isSelectedDay ? 'bg-white/95' : 'bg-blue-500'
                                  }`}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    /* 3x4 Month Grid */
                    <div className="grid grid-cols-3 gap-2 px-3.5 pb-3 pt-1">
                      {MONTH_NAMES_SHORT_ID.map((mLabel, idx) => {
                        const mk = `${viewYear}-${String(idx + 1).padStart(2, '0')}`;
                        const isSelectedMonthCell = mk === effectiveMonth;
                        const hasMonthRecords = availableMonthsSet.has(mk);

                        return (
                          <button
                            key={mk}
                            type="button"
                            onClick={() => handleSelectCalendarMonth(idx)}
                            className={`py-2 px-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                              isSelectedMonthCell
                                ? 'bg-blue-600 text-white shadow-[0_4px_12px_-2px_rgba(37,99,235,0.4)]'
                                : 'bg-blue-50/50 hover:bg-blue-100/80 text-slate-700 hover:text-blue-800 border border-blue-100/80'
                            }`}
                          >
                            <span>{mLabel}</span>
                            {hasMonthRecords && (
                              <span
                                aria-hidden="true"
                                className={`w-1.5 h-1.5 rounded-full ${
                                  isSelectedMonthCell ? 'bg-white' : 'bg-blue-500'
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Compact Footer */}
                  <div className="px-3.5 py-2 border-t border-blue-100/90 bg-blue-50/45 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-600 font-medium font-mono-numbers">
                      {total} berkas pada periode ini
                    </span>
                    <button
                      type="button"
                      onClick={handleJumpToLatest}
                      className="text-blue-700 hover:text-blue-800 font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Data Terbaru
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 3 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Berkas */}
        <button
          type="button"
          onClick={() => onFilterStatus('all')}
          className={`glass-panel-interactive p-4 text-left cursor-pointer ${
            activeFilter === 'all'
              ? 'ring-2 ring-blue-500/75 border-blue-300'
              : ''
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium">Total Berkas</span>
            <span className="w-7 h-7 rounded-xl bg-blue-500/12 border border-blue-300/50 flex items-center justify-center shrink-0">
              <FileText className="w-3.5 h-3.5 text-blue-600" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono-numbers">
              {total}
            </span>
            <span className="text-xs text-slate-500">Berkas</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 truncate">
            {periodRangeLabel}
          </div>
        </button>

        {/* Sudah Lengkap */}
        <button
          type="button"
          onClick={() =>
            onFilterStatus(activeFilter === 'lengkap' ? 'all' : 'lengkap')
          }
          className={`glass-panel-interactive p-4 text-left cursor-pointer ${
            activeFilter === 'lengkap'
              ? 'ring-2 ring-emerald-500/75 bg-white/82 border-emerald-300'
              : ''
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium">Sudah Lengkap</span>
            <span className="w-7 h-7 rounded-xl bg-emerald-500/12 border border-emerald-300/50 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono-numbers">
              {lengkapCount}
            </span>
            <span className="text-xs font-semibold text-emerald-700 font-mono-numbers">
              ({lengkapPct})
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 truncate">
            {lengkapPct} dari berkas periode ini
          </div>
        </button>

        {/* Belum Lengkap */}
        <button
          type="button"
          onClick={() =>
            onOpenIncompleteRecords
              ? onOpenIncompleteRecords()
              : onFilterStatus(
                  activeFilter === 'belum_diisi' ? 'all' : 'belum_diisi'
                )
          }
          className={`glass-panel-interactive p-4 text-left cursor-pointer ${
            activeFilter === 'belum_diisi' || activeFilter === 'perlu_perbaikan'
              ? 'ring-2 ring-amber-500/75 bg-white/82 border-amber-300'
              : ''
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium">Belum Lengkap</span>
            <span className="w-7 h-7 rounded-xl bg-amber-500/12 border border-amber-300/50 flex items-center justify-center shrink-0">
              <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono-numbers">
              {incompleteCount}
            </span>
            <span className="text-xs font-semibold text-amber-700 font-mono-numbers">
              ({incompletePct})
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 truncate">
            {incompleteCount} berkas berstatus belum lengkap
          </div>
        </button>

      </div>
    </div>
  );
};
