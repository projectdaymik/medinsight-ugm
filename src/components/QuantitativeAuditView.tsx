/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Eye,
  FileSpreadsheet,
  FileUp,
  PenTool,
  Lock,
  FileText,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  BellRing,
  Check,
  Clock,
  Calendar,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Baby,
  AlertOctagon,
  Stethoscope,
} from 'lucide-react';
import {
  PatientAuditRecord,
  AuditStatus,
  UserProfile,
  DoctorReminder,
  ReminderTargetRole,
} from '../types/medinsight';
import { getStatusLabel, getStatusTextClass } from '../utils/permissions';
import {
  formatDeadlineCountdown,
  getAssignedMidwifeName,
  isReminderCompleteForPatient,
  MAX_REMINDER_LIMIT,
} from '../utils/reminderStorage';
import { countFilledMidwiferyForms } from '../utils/midwiferyTemplates';
import { ReminderProgressModal } from './ReminderProgressModal';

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

const WEEKDAY_LABELS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function formatRmNumber(rm: string): string {
  const digits = rm.replace(/\D/g, '');
  if (!digits) return rm;
  return digits.match(/.{1,2}/g)?.join('-') ?? digits;
}

function getMonthKey(admissionDate: string): string {
  const match = admissionDate.trim().match(/^(\d{4}-\d{2})/);
  return match ? match[1] : '';
}

function getDateKey(admissionDate: string): string {
  const match = admissionDate.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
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

function formatAdmissionDisplay(admissionDate: string): string {
  const dateKey = getDateKey(admissionDate);
  if (!dateKey) return admissionDate;
  const timeMatch = admissionDate.trim().match(/\d{2}:\d{2}/);
  const shortDate = formatShortDateLabel(dateKey);
  return timeMatch ? `${shortDate} · ${timeMatch[0]}` : shortDate;
}

function formatPercentage(part: number, total: number): string {
  if (total <= 0) return '0%';
  const pct = (part / total) * 100;
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
}

function getDaysDivisorForMonth(monthKey: string): number {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!year || !month) return 30;

  const now = new Date();
  if (now.getFullYear() === year && now.getMonth() + 1 === month) {
    return Math.max(now.getDate(), 1);
  }
  return new Date(year, month, 0).getDate();
}

interface QuantitativeAuditViewProps {
  patients: PatientAuditRecord[];
  onReviewPatient: (patient: PatientAuditRecord) => void;
  currentUser: UserProfile;
  onOpenUploadView?: () => void;
  onOpenFollowUpTab?: () => void;
  initialFilterStatus?: 'all' | 'incomplete_only' | 'lengkap';
  reminders?: DoctorReminder[];
  onSendReminder?: (
    patient: PatientAuditRecord,
    options?: {
      deadlineAtIso?: string;
      note?: string;
      targetRole?: ReminderTargetRole | 'both';
    }
  ) => void;
}

export const QuantitativeAuditView: React.FC<QuantitativeAuditViewProps> = ({
  patients,
  onReviewPatient,
  currentUser,
  onOpenUploadView,
  onOpenFollowUpTab,
  initialFilterStatus,
  reminders = [],
  onSendReminder,
}) => {
  const isDokter = currentUser.role === 'dokter';
  const isBidan = currentUser.role === 'bidan';
  const isManajemen = currentUser.role === 'manajemen';

  // Available months from existing records + current calendar month
  const availableMonths = useMemo(() => {
    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, '0')}`;
    const set = new Set<string>([currentMonthKey]);
    patients.forEach((p) => {
      const mk = getMonthKey(p.admissionDate);
      if (mk) set.add(mk);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [patients]);

  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const monthsWithData = patients
      .map((p) => getMonthKey(p.admissionDate))
      .filter(Boolean)
      .sort((a, b) => b.localeCompare(a));
    if (monthsWithData.length > 0) return monthsWithData[0];
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  const [filterDate, setFilterDate] = useState<string>('all');
  const [isDatePopoverOpen, setIsDatePopoverOpen] = useState<boolean>(false);
  const datePopoverRef = useRef<HTMLDivElement | null>(null);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<
    'all' | 'incomplete_only' | 'lengkap'
  >(initialFilterStatus ?? (isDokter ? 'incomplete_only' : 'all'));
  const [filterWard, setFilterWard] = useState<string>('all');
  const [progressPatientId, setProgressPatientId] = useState<string | null>(null);
  const [openReminderMenuPatientId, setOpenReminderMenuPatientId] = useState<
    string | null
  >(null);
  const reminderMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openReminderMenuPatientId) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        reminderMenuRef.current &&
        !reminderMenuRef.current.contains(event.target as Node)
      ) {
        setOpenReminderMenuPatientId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenReminderMenuPatientId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openReminderMenuPatientId]);

  useEffect(() => {
    if (!isDatePopoverOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        datePopoverRef.current &&
        !datePopoverRef.current.contains(event.target as Node)
      ) {
        setIsDatePopoverOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsDatePopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDatePopoverOpen]);

  // Records within the selected month
  const monthPatients = useMemo(
    () => patients.filter((p) => getMonthKey(p.admissionDate) === selectedMonth),
    [patients, selectedMonth]
  );

  // Monthly summary metrics (3 dynamic cards)
  const monthlySummary = useMemo(() => {
    const total = monthPatients.length;
    const completeCount = monthPatients.filter(
      (p) => p.status === 'lengkap'
    ).length;
    const incompleteRecords = monthPatients.filter(
      (p) => p.status !== 'lengkap'
    );
    const incompleteCount = incompleteRecords.length;

    const remindedIds = new Set(reminders.map((r) => r.patientId));
    const remindedIncompleteCount = incompleteRecords.filter((p) =>
      remindedIds.has(p.id)
    ).length;

    const daysDivisor = getDaysDivisorForMonth(selectedMonth);
    const avgPerDay = total > 0 ? (total / daysDivisor).toFixed(1) : '0.0';

    return {
      total,
      daysDivisor,
      avgPerDay,
      completeCount,
      completePct: formatPercentage(completeCount, total),
      incompleteCount,
      incompletePct: formatPercentage(incompleteCount, total),
      remindedIncompleteCount,
    };
  }, [monthPatients, reminders, selectedMonth]);

  // Daily stats map inside selected month for the mini calendar popover
  const dailyStatsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        total: number;
        complete: number;
        belumDiisi: number;
        perluPerbaikan: number;
      }
    >();
    monthPatients.forEach((p) => {
      const dk = getDateKey(p.admissionDate);
      if (!dk) return;
      const current = map.get(dk) ?? {
        total: 0,
        complete: 0,
        belumDiisi: 0,
        perluPerbaikan: 0,
      };
      current.total += 1;
      if (p.status === 'lengkap') current.complete += 1;
      else if (p.status === 'belum_diisi') current.belumDiisi += 1;
      else current.perluPerbaikan += 1;
      map.set(dk, current);
    });
    return map;
  }, [monthPatients]);

  // 7-column calendar cells for selectedMonth (Sunday-first, with leading/trailing overflow days)
  const calendarCells = useMemo(() => {
    const [yStr, mStr] = selectedMonth.split('-');
    const year = Number(yStr);
    const monthIdx = Number(mStr) - 1;
    if (!year || monthIdx < 0 || monthIdx > 11) {
      return [] as Array<{
        day: number;
        dateKey: string;
        inCurrentMonth: boolean;
      }>;
    }

    const firstDayOfWeek = new Date(year, monthIdx, 1).getDay(); // 0=Sun..6=Sat
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
    const prevMonthDays = new Date(year, monthIdx, 0).getDate();

    const cells: Array<{
      day: number;
      dateKey: string;
      inCurrentMonth: boolean;
    }> = [];

    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      cells.push({
        day: prevMonthDays - i,
        dateKey: `prev-${prevMonthDays - i}`,
        inCurrentMonth: false,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({
        day,
        dateKey: `${yStr}-${mStr}-${String(day).padStart(2, '0')}`,
        inCurrentMonth: true,
      });
    }

    const remainder = cells.length % 7;
    const trailingCount = remainder === 0 ? 0 : 7 - remainder;
    for (let d = 1; d <= trailingCount; d++) {
      cells.push({
        day: d,
        dateKey: `next-${d}`,
        inCurrentMonth: false,
      });
    }

    return cells;
  }, [selectedMonth]);

  const currentMonthIndex = availableMonths.indexOf(selectedMonth);
  const canGoNewerMonth = currentMonthIndex > 0;
  const canGoOlderMonth =
    currentMonthIndex !== -1 && currentMonthIndex < availableMonths.length - 1;

  // Wards available in selected month
  const wards = useMemo(
    () => Array.from(new Set(monthPatients.map((p) => p.roomWard))),
    [monthPatients]
  );

  // Records filtered by month + daily date + ward + search (for dynamic tab counters)
  const preStatusFiltered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return monthPatients.filter((p) => {
      const matchDate =
        filterDate === 'all' || getDateKey(p.admissionDate) === filterDate;
      const matchWard = filterWard === 'all' || p.roomWard === filterWard;
      const matchSearch =
        !q ||
        p.patientName.toLowerCase().includes(q) ||
        p.rmNumber.toLowerCase().includes(q) ||
        formatRmNumber(p.rmNumber).toLowerCase().includes(q) ||
        p.dpjpName.toLowerCase().includes(q);
      return matchDate && matchWard && matchSearch;
    });
  }, [monthPatients, filterDate, filterWard, search]);

  // Final filtered rows including status tab
  const filtered = useMemo(() => {
    return preStatusFiltered.filter((p) => {
      if (filterStatus === 'all') return true;
      if (filterStatus === 'incomplete_only') return p.status !== 'lengkap';
      return p.status === 'lengkap';
    });
  }, [preStatusFiltered, filterStatus]);

  const handleMonthChange = (nextMonth: string) => {
    setSelectedMonth(nextMonth);
    setFilterDate('all');
    setFilterWard('all');
    setIsDatePopoverOpen(false);
  };

  const renderStatus = (status: AuditStatus) => {
    const isLengkap = status === 'lengkap';
    const Icon = isLengkap ? CheckCircle2 : XCircle;
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${getStatusTextClass(
          status
        )}`}
      >
        <Icon className="w-3.5 h-3.5 shrink-0" />
        <span>{getStatusLabel(status)}</span>
      </span>
    );
  };

  const handleExportCSV = () => {
    const headers =
      'No RM,Tanggal Masuk,Nama Pasien,Ruangan,Dokter,Diagnosis,Jumlah File,Status\n';
    const rows = filtered
      .map(
        (p) =>
          `"${formatRmNumber(p.rmNumber)}","${p.admissionDate}","${p.patientName}","${p.roomWard}","${p.dpjpName}","${p.primaryICD10.code} - ${p.primaryICD10.description}","${p.uploadedFiles.length}","${getStatusLabel(p.status)}"`
      )
      .join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `MedInsight_Monitoring_Berkas_${selectedMonth}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* 1. Toolbar Periode & Aksi */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="text-xs font-semibold text-slate-700">
          Periode Monitoring:{' '}
          <span className="text-blue-700 font-bold">
            {formatMonthLabel(selectedMonth)}
          </span>
        </div>

        <div className="flex items-center flex-wrap gap-2 self-start sm:self-auto">
          <div className="relative flex items-center">
            <Calendar className="w-3.5 h-3.5 text-blue-600 absolute left-3 z-10 pointer-events-none" />
            <select
              value={selectedMonth}
              onChange={(e) => handleMonthChange(e.target.value)}
              aria-label="Pilih bulan dan tahun"
              className="pl-8 pr-3 py-2 glass-input text-xs font-semibold text-slate-800 cursor-pointer"
            >
              {availableMonths.map((mk) => (
                <option key={mk} value={mk}>
                  {formatMonthLabel(mk)}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2 glass-btn-secondary text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export CSV</span>
          </button>

          {!isDokter && !isManajemen && onOpenUploadView && (
            <button
              type="button"
              onClick={onOpenUploadView}
              className="flex items-center gap-1.5 px-3.5 py-2 glass-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>Upload Berkas</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Ringkasan Monitoring Bulanan (3 Kartu Dinamis) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Kartu 1: Total Berkas (Bulan Ini) */}
        <div className="glass-panel p-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium">Total Berkas (Bulan Ini)</span>
            <span className="w-7 h-7 rounded-xl bg-blue-500/12 border border-blue-300/50 flex items-center justify-center shrink-0">
              <FileText className="w-3.5 h-3.5 text-blue-600" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono-numbers">
              {monthlySummary.total}
            </span>
            <span className="text-xs text-slate-500">Berkas</span>
          </div>
          <div className="mt-1.5 text-[11px] text-slate-600">
            Rata-rata{' '}
            <span className="font-mono-numbers font-semibold text-blue-700">
              {monthlySummary.avgPerDay}
            </span>{' '}
            berkas/hari ({monthlySummary.daysDivisor} hari)
          </div>
        </div>

        {/* Kartu 2: Berkas Lengkap */}
        <div className="glass-panel p-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium">Berkas Lengkap</span>
            <span className="w-7 h-7 rounded-xl bg-emerald-500/12 border border-emerald-300/50 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono-numbers">
              {monthlySummary.completeCount}
            </span>
            <span className="text-xs font-semibold text-emerald-700 font-mono-numbers">
              ({monthlySummary.completePct})
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-slate-600">
            {monthlySummary.completePct} dari total berkas bulan{' '}
            {formatMonthLabel(selectedMonth)}
          </div>
        </div>

        {/* Kartu 3: Belum Lengkap */}
        <div className="glass-panel p-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium">Belum Lengkap</span>
            <span className="w-7 h-7 rounded-xl bg-amber-500/12 border border-amber-300/50 flex items-center justify-center shrink-0">
              <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono-numbers">
              {monthlySummary.incompleteCount}
            </span>
            <span className="text-xs font-semibold text-amber-700 font-mono-numbers">
              ({monthlySummary.incompletePct})
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-slate-600">
            <span className="font-mono-numbers font-semibold text-amber-700">
              {monthlySummary.remindedIncompleteCount}
            </span>{' '}
            berkas sudah diberi reminder / tindak lanjut
          </div>
        </div>
      </div>

      {/* 3. Bar Kontrol & Filter Harian */}
      <div className="glass-panel relative z-20 p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-col md:flex-row md:items-center gap-2.5 flex-1 flex-wrap">
          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari No RM, pasien, atau dokter..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs glass-input"
            />
          </div>

          <div className="relative" ref={datePopoverRef}>
            <button
              type="button"
              onClick={() => setIsDatePopoverOpen((prev) => !prev)}
              aria-label="Filter tanggal harian"
              aria-expanded={isDatePopoverOpen}
              className={`inline-flex items-center gap-2 px-3 py-1.5 glass-input text-xs font-medium cursor-pointer whitespace-nowrap transition ${
                filterDate !== 'all'
                  ? 'border-blue-400 bg-white/95 text-blue-950 font-semibold'
                  : 'text-slate-700 hover:bg-white/90'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>
                {filterDate === 'all'
                  ? 'Semua Tanggal'
                  : `${formatShortDateLabel(filterDate)} (${
                      dailyStatsMap.get(filterDate)?.total ?? 0
                    } Berkas)`}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                  isDatePopoverOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isDatePopoverOpen && (
              <div className="absolute left-0 mt-2 w-72 bg-white/95 backdrop-blur-2xl border border-blue-200/80 rounded-2xl shadow-[0_20px_50px_-12px_rgba(30,64,175,0.28),inset_0_1px_1px_rgba(255,255,255,0.95)] p-4 z-50 text-xs">
                {/* Simple Calendar Header */}
                <div className="flex items-center justify-between mb-3">
                  <span className="font-bold text-sm text-slate-900">
                    {formatMonthLabel(selectedMonth)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={!canGoOlderMonth}
                      onClick={() => {
                        if (canGoOlderMonth) {
                          setSelectedMonth(availableMonths[currentMonthIndex + 1]);
                          setFilterDate('all');
                          setFilterWard('all');
                        }
                      }}
                      className={`p-1 rounded-lg transition ${
                        canGoOlderMonth
                          ? 'text-slate-600 hover:bg-blue-50 hover:text-blue-700 cursor-pointer'
                          : 'text-slate-300 cursor-default'
                      }`}
                      aria-label="Bulan sebelumnya"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!canGoNewerMonth}
                      onClick={() => {
                        if (canGoNewerMonth) {
                          setSelectedMonth(availableMonths[currentMonthIndex - 1]);
                          setFilterDate('all');
                          setFilterWard('all');
                        }
                      }}
                      className={`p-1 rounded-lg transition ${
                        canGoNewerMonth
                          ? 'text-slate-600 hover:bg-blue-50 hover:text-blue-700 cursor-pointer'
                          : 'text-slate-300 cursor-default'
                      }`}
                      aria-label="Bulan berikutnya"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 7-Column Weekday Header */}
                <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-slate-500 mb-1.5">
                  {WEEKDAY_LABELS_ID.map((dayName) => (
                    <div key={dayName} className="py-1">
                      {dayName}
                    </div>
                  ))}
                </div>

                {/* 7-Column Simple Number Grid */}
                <div className="grid grid-cols-7 gap-y-1 text-center">
                  {calendarCells.map(({ day, dateKey, inCurrentMonth }) => {
                    if (!inCurrentMonth) {
                      return (
                        <div
                          key={dateKey}
                          className="h-9 flex items-center justify-center font-mono-numbers text-xs text-slate-300 select-none"
                        >
                          {day}
                        </div>
                      );
                    }

                    const stats = dailyStatsMap.get(dateKey);
                    const hasRecords = Boolean(stats && stats.total > 0);
                    const isSelected = filterDate === dateKey;
                    const dotColor = !stats
                      ? ''
                      : stats.complete === stats.total
                      ? 'bg-emerald-500'
                      : 'bg-red-500';

                    return (
                      <div
                        key={dateKey}
                        className="h-9 flex items-center justify-center"
                      >
                        <button
                          type="button"
                          disabled={!hasRecords}
                          onClick={() => {
                            setFilterDate(dateKey);
                            setIsDatePopoverOpen(false);
                          }}
                          title={
                            hasRecords && stats
                              ? `${formatShortDateLabel(dateKey)}: ${stats.total} Berkas (${stats.complete} lengkap)`
                              : `${formatShortDateLabel(dateKey)}: Tidak ada berkas`
                          }
                          className={`relative w-8 h-8 rounded-full flex flex-col items-center justify-center font-mono-numbers text-xs transition ${
                            isSelected
                              ? 'bg-blue-600 text-white font-bold shadow-[0_4px_12px_rgba(37,99,235,0.35)] cursor-pointer'
                              : hasRecords
                              ? 'text-slate-800 font-semibold hover:bg-blue-100/80 hover:text-blue-700 cursor-pointer'
                              : 'text-slate-300 font-normal cursor-default'
                          }`}
                        >
                          <span className="leading-none">{day}</span>
                          {hasRecords && (
                            <span
                              className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                                isSelected ? 'bg-white' : dotColor
                              }`}
                            />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Reset & Mini Legend */}
                <div className="mt-3 pt-2.5 border-t border-blue-100/80 space-y-2">
                  <div className="flex items-center justify-center gap-4 text-[10px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Lengkap
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                      Belum Lengkap
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setFilterDate('all');
                      setIsDatePopoverOpen(false);
                    }}
                    className={`w-full py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      filterDate === 'all'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'glass-btn-secondary text-blue-700 hover:bg-blue-50'
                    }`}
                  >
                    Tampilkan Semua Tanggal
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 glass-segmented self-start">
            {[
              {
                id: 'all' as const,
                label: `Semua (${preStatusFiltered.length})`,
              },
              {
                id: 'incomplete_only' as const,
                label: `Belum Lengkap (${
                  preStatusFiltered.filter((p) => p.status !== 'lengkap').length
                })`,
              },
              {
                id: 'lengkap' as const,
                label: `Lengkap (${
                  preStatusFiltered.filter((p) => p.status === 'lengkap').length
                })`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterStatus(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition ${
                  filterStatus === tab.id
                    ? 'bg-white/95 text-blue-950 font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <select
          value={filterWard}
          onChange={(e) => setFilterWard(e.target.value)}
          aria-label="Filter ruangan"
          className="px-3 py-1.5 glass-input text-xs font-medium text-slate-700 cursor-pointer self-start xl:self-auto"
        >
          <option value="all">Semua Ruangan</option>
          {wards.map((ward) => (
            <option key={ward} value={ward}>
              {ward}
            </option>
          ))}
        </select>
      </div>

      {/* 4. Tabel Daftar Berkas & Alur Tindak Lanjut */}
      <div className="glass-panel relative z-10 overflow-visible">
        <div className="overflow-x-auto lg:overflow-x-visible">
          <table className="w-full lg:table-fixed text-left text-xs">
            <thead className="bg-blue-500/[0.05] border-b border-blue-200/60 text-slate-600 font-semibold text-[11px] rounded-t-2xl">
              <tr className="divide-x divide-blue-200/50">
                <th className="py-3 px-4 min-w-[180px] rounded-tl-2xl">Pasien</th>
                <th className="py-3 px-3">Ruangan &amp; Dokter</th>
                <th className="py-3 px-3 text-center">Diagnosis</th>
                <th className="py-3 px-3 text-center lg:w-[120px]">Status</th>
                <th className="py-3 px-3 text-center lg:w-[105px]">
                  Aksi
                </th>
                <th
                  className={`py-3 px-2.5 text-center rounded-tr-2xl ${
                    isBidan
                      ? 'lg:w-[165px]'
                      : isManajemen
                      ? 'lg:w-[110px]'
                      : isDokter
                      ? 'lg:w-[155px]'
                      : 'lg:w-[195px]'
                  }`}
                >
                  Reminder
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blue-100/70">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 text-xs">
                    Tidak ada berkas yang sesuai dengan filter pada bulan ini.
                  </td>
                </tr>
              ) : (
                filtered.map((patient, rowIndex) => {
                  const isDoctorLocked = isDokter && patient.status === 'lengkap';
                  const isDoctorComplete = patient.status === 'lengkap';
                  const isMidwiferyComplete =
                    countFilledMidwiferyForms(patient.midwiferyRecords) >= 4;
                  const isMidwiferyApplicable =
                    patient.category === 'kebidanan' ||
                    patient.category === 'kehamilan';
                  const isComplete = isDoctorComplete;
                  const needsAnyReminder =
                    !isDoctorComplete ||
                    (isMidwiferyApplicable && !isMidwiferyComplete);
                  const patientReminders = reminders.filter(
                    (r) => r.patientId === patient.id
                  );
                  const dokterReminder = patientReminders.find(
                    (r) => r.targetRole === 'dokter'
                  );
                  const bidanReminder = patientReminders.find(
                    (r) => r.targetRole === 'bidan'
                  );
                  const rolePreferredReminder = isBidan
                    ? bidanReminder
                    : isDokter
                    ? dokterReminder
                    : patientReminders.find(
                        (r) =>
                          !isReminderCompleteForPatient(r, patient) &&
                          r.reminderCount > MAX_REMINDER_LIMIT
                      ) ||
                      patientReminders.find(
                        (r) => !isReminderCompleteForPatient(r, patient)
                      ) ||
                      patientReminders[0];

                  const latestReminder = rolePreferredReminder;
                  const activeIncompleteReminders = patientReminders.filter(
                    (r) => !isReminderCompleteForPatient(r, patient)
                  );
                  const hasSentReminder = activeIncompleteReminders.length > 0;
                  const maxReminderCount = activeIncompleteReminders.reduce(
                    (max, r) => Math.max(max, r.reminderCount),
                    0
                  );
                  const exceedsTwoReminders = maxReminderCount > MAX_REMINDER_LIMIT;
                  const isLatestTargetComplete = latestReminder
                    ? isReminderCompleteForPatient(latestReminder, patient)
                    : isComplete;
                  const countdown =
                    latestReminder && !isLatestTargetComplete
                      ? formatDeadlineCountdown(latestReminder.deadlineAtIso)
                      : null;
                  const isOverdue =
                    activeIncompleteReminders.some(
                      (r) => formatDeadlineCountdown(r.deadlineAtIso).isOverdue
                    ) || Boolean(countdown?.isOverdue);
                  const isReminderMenuOpen =
                    openReminderMenuPatientId === patient.id;
                  const openUpward =
                    filtered.length > 2 && rowIndex >= filtered.length - 2;
                  const assignedMidwife = getAssignedMidwifeName(patient);

                  return (
                    <tr
                      key={patient.id}
                      className="hover:bg-blue-500/[0.04] transition divide-x divide-blue-100/70"
                    >
                      {/* Pasien & No RM */}
                      <td className="py-3.5 px-4 align-middle">
                        <div className="space-y-0.5">
                          <div className="font-semibold text-slate-900 leading-snug">
                            {patient.patientName}
                          </div>
                          <div className="text-[11px] font-medium text-slate-700 font-mono-numbers">
                            {formatRmNumber(patient.rmNumber)}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono-numbers">
                            {formatAdmissionDisplay(patient.admissionDate)}
                          </div>
                        </div>
                        {isBidan && (
                          <div className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-semibold text-rose-700 font-mono-numbers">
                            <Baby className="w-3 h-3 shrink-0" />
                            <span>
                              Kebidanan {countFilledMidwiferyForms(patient.midwiferyRecords)}/4
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Ruangan & Dokter */}
                      <td className="py-3.5 px-3 align-middle">
                        <div className="font-medium text-slate-800 truncate">
                          {patient.roomWard}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {patient.dpjpName}
                        </div>
                      </td>

                      {/* Diagnosis & File */}
                      <td className="py-3.5 px-3 align-middle">
                        <div
                          className="text-slate-800 truncate"
                          title={`${patient.primaryICD10.code} - ${patient.primaryICD10.description}`}
                        >
                          <span className="font-mono-numbers font-semibold text-blue-700 mr-1.5">
                            {patient.primaryICD10.code}
                          </span>
                          {patient.primaryICD10.description}
                        </div>
                        <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-500 font-mono-numbers">
                          <FileText className="w-3 h-3 text-blue-500 shrink-0" />
                          <span>{patient.uploadedFiles.length} file</span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                        {renderStatus(patient.status)}
                      </td>

                      {/* Aksi */}
                      <td className="py-3.5 px-3 text-center align-middle">
                        <div className="flex items-center justify-center gap-1.5 w-full">
                          {isBidan ? (
                            <button
                              type="button"
                              onClick={() => onReviewPatient(patient)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 glass-btn-primary font-semibold text-[11px] cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <span>Kelola</span>
                            </button>
                          ) : isManajemen ? (
                            <button
                              type="button"
                              onClick={() => onReviewPatient(patient)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 glass-btn-secondary font-semibold text-[11px] cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Lihat</span>
                            </button>
                          ) : isDoctorLocked ? (
                            <button
                              type="button"
                              onClick={() => onReviewPatient(patient)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 glass-btn-secondary text-slate-600 font-medium text-[11px] cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Lock className="w-3.5 h-3.5" />
                              <span>Lihat</span>
                            </button>
                          ) : isDokter ? (
                            <button
                              type="button"
                              onClick={() => onReviewPatient(patient)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 glass-btn-primary font-semibold text-[11px] cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <PenTool className="w-3.5 h-3.5" />
                              <span>Lengkapi</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onReviewPatient(patient)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 glass-btn-secondary text-blue-700 hover:bg-blue-600 hover:text-white hover:border-blue-600 font-semibold text-[11px] cursor-pointer whitespace-nowrap"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Audit</span>
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Reminder */}
                      <td className="py-3.5 px-2.5 text-center align-middle">
                        <div className="flex items-center justify-center gap-1.5 w-full min-w-0">
                          {isBidan ? (
                            latestReminder ? (
                              <button
                                type="button"
                                onClick={() => setProgressPatientId(patient.id)}
                                title="Lihat progress reminder"
                                className={`max-w-full inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                                  isLatestTargetComplete
                                    ? 'border-emerald-300/80 bg-emerald-50/85 text-emerald-700'
                                    : exceedsTwoReminders || isOverdue
                                    ? 'border-red-300/80 bg-red-50/90 text-red-700'
                                    : 'border-amber-300/80 bg-amber-50/85 text-amber-800'
                                }`}
                              >
                                <Clock className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  {isLatestTargetComplete
                                    ? 'Selesai'
                                    : exceedsTwoReminders
                                    ? `${latestReminder.reminderCount}x reminder`
                                    : countdown?.label || 'Progress'}
                                </span>
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">-</span>
                            )
                          ) : isManajemen ? (
                            latestReminder ? (
                              <button
                                type="button"
                                onClick={() => setProgressPatientId(patient.id)}
                                title="Lihat progress reminder Dokter & Bidan"
                                className="shrink-0 inline-flex items-center gap-1 px-2 py-1.5 glass-btn-secondary text-[11px] font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
                              >
                                <Clock className="w-3 h-3" />
                                <span>{latestReminder.reminderCount}x</span>
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">-</span>
                            )
                          ) : isDoctorLocked ? (
                            latestReminder ? (
                              <button
                                type="button"
                                onClick={() => setProgressPatientId(patient.id)}
                                title="Lihat detail reminder"
                                className="shrink-0 inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-emerald-300/80 bg-emerald-50/85 text-emerald-700 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                              >
                                <Clock className="w-3 h-3" />
                                <span>Selesai</span>
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">-</span>
                            )
                          ) : isDokter ? (
                            latestReminder ? (
                              <button
                                type="button"
                                onClick={() => setProgressPatientId(patient.id)}
                                title="Lihat detail reminder"
                                className={`max-w-full inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                                  isOverdue
                                    ? 'border-red-300/80 bg-red-50/90 text-red-700'
                                    : 'border-amber-300/80 bg-amber-50/85 text-amber-800'
                                }`}
                              >
                                <Clock className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  {countdown?.label || 'Progress'}
                                </span>
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">-</span>
                            )
                          ) : (
                            <>
                              {needsAnyReminder && (
                                <div
                                  className="relative inline-block text-left"
                                  ref={isReminderMenuOpen ? reminderMenuRef : undefined}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenReminderMenuPatientId((prev) =>
                                        prev === patient.id ? null : patient.id
                                      )
                                    }
                                    aria-expanded={isReminderMenuOpen}
                                    className={
                                      isOverdue
                                        ? 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-red-300/85 bg-red-50/90 hover:bg-red-600 hover:text-white hover:border-red-600 text-red-700 font-semibold text-[11px] cursor-pointer whitespace-nowrap transition-all duration-200'
                                        : hasSentReminder
                                        ? 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-emerald-300/80 bg-emerald-50/85 hover:bg-emerald-100/90 text-emerald-700 font-semibold text-[11px] cursor-pointer whitespace-nowrap transition-all duration-200'
                                        : 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-amber-300/80 bg-amber-50/85 hover:bg-amber-500 hover:text-white hover:border-amber-500 text-amber-800 font-semibold text-[11px] cursor-pointer whitespace-nowrap transition-all duration-200'
                                    }
                                    title={`Kirim reminder kelengkapan berkas ke Dokter (${patient.dpjpName}) atau Bidan (${assignedMidwife})`}
                                    aria-label={`Kirim reminder ke Dokter atau Bidan untuk ${patient.patientName}`}
                                  >
                                    {isOverdue ? (
                                      <>
                                        <BellRing className="w-3 h-3" />
                                        <span>Ulangi</span>
                                      </>
                                    ) : hasSentReminder ? (
                                      <>
                                        <Check className="w-3 h-3" />
                                        <span>Diingatkan</span>
                                      </>
                                    ) : (
                                      <>
                                        <BellRing className="w-3 h-3" />
                                        <span>Reminder</span>
                                      </>
                                    )}
                                  </button>

                                  {isReminderMenuOpen && (
                                    <div
                                      className={`absolute right-0 ${
                                        openUpward
                                          ? 'bottom-full mb-1.5'
                                          : 'top-full mt-1.5'
                                      } w-64 bg-white/95 backdrop-blur-2xl border border-blue-200/85 rounded-2xl shadow-[0_18px_42px_-10px_rgba(10,25,49,0.28)] p-2 z-50 text-left space-y-1`}
                                    >
                                      <div className="px-2.5 py-1 text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">
                                        Pilih Sasaran Reminder
                                      </div>

                                      <button
                                        type="button"
                                        disabled={isDoctorComplete}
                                        onClick={() => {
                                          onSendReminder?.(patient, {
                                            targetRole: 'dokter',
                                          });
                                          setOpenReminderMenuPatientId(null);
                                        }}
                                        className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-xs transition ${
                                          isDoctorComplete
                                            ? 'opacity-50 cursor-not-allowed bg-slate-50 text-slate-400'
                                            : 'hover:bg-blue-50 text-slate-800 cursor-pointer'
                                        }`}
                                      >
                                        <div className="flex items-center gap-2 min-w-0">
                                          <Stethoscope className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                          <div className="min-w-0">
                                            <div className="font-semibold text-slate-900">
                                              Ingatkan Dokter
                                            </div>
                                            <div className="text-[10.5px] text-slate-500 truncate">
                                              {patient.dpjpName}
                                            </div>
                                          </div>
                                        </div>
                                        <span className="text-[10px] font-mono-numbers font-bold shrink-0 text-blue-700">
                                          {isDoctorComplete
                                            ? 'Lengkap'
                                            : dokterReminder
                                            ? `${dokterReminder.reminderCount}x`
                                            : 'Kirim'}
                                        </span>
                                      </button>

                                      <button
                                        type="button"
                                        disabled={isMidwiferyComplete}
                                        onClick={() => {
                                          onSendReminder?.(patient, {
                                            targetRole: 'bidan',
                                          });
                                          setOpenReminderMenuPatientId(null);
                                        }}
                                        className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-xs transition ${
                                          isMidwiferyComplete
                                            ? 'opacity-50 cursor-not-allowed bg-slate-50 text-slate-400'
                                            : 'hover:bg-rose-50 text-slate-800 cursor-pointer'
                                        }`}
                                      >
                                        <div className="flex items-center gap-2 min-w-0">
                                          <Baby className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                          <div className="min-w-0">
                                            <div className="font-semibold text-slate-900">
                                              Ingatkan Bidan
                                            </div>
                                            <div className="text-[10.5px] text-slate-500 truncate">
                                              {assignedMidwife}
                                            </div>
                                          </div>
                                        </div>
                                        <span className="text-[10px] font-mono-numbers font-bold shrink-0 text-rose-700">
                                          {isMidwiferyComplete
                                            ? 'Lengkap'
                                            : bidanReminder
                                            ? `${bidanReminder.reminderCount}x`
                                            : 'Kirim'}
                                        </span>
                                      </button>

                                      {!isDoctorComplete && !isMidwiferyComplete && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onSendReminder?.(patient, {
                                              targetRole: 'both',
                                            });
                                            setOpenReminderMenuPatientId(null);
                                          }}
                                          className="w-full px-2.5 py-2 rounded-xl bg-blue-500/10 hover:bg-blue-600 hover:text-white text-blue-800 flex items-center justify-between gap-2 text-xs font-semibold transition cursor-pointer"
                                        >
                                          <span className="inline-flex items-center gap-1.5">
                                            <BellRing className="w-3.5 h-3.5" />
                                            <span>Ingatkan Dokter &amp; Bidan</span>
                                          </span>
                                          <span className="text-[10px]">Keduanya</span>
                                        </button>
                                      )}

                                      <div className="pt-1 border-t border-blue-100/80">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenReminderMenuPatientId(null);
                                            setProgressPatientId(patient.id);
                                          }}
                                          className="w-full px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-blue-700 hover:bg-blue-50/70 text-center cursor-pointer transition"
                                        >
                                          Atur Batas Waktu &amp; Catatan...
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={() => setProgressPatientId(patient.id)}
                                className={
                                  latestReminder && isLatestTargetComplete
                                    ? `${needsAnyReminder ? '' : 'mx-auto '}shrink-0 inline-flex items-center gap-1 p-1.5 rounded-xl border border-emerald-300/80 bg-emerald-50/90 hover:bg-emerald-100 text-emerald-700 font-semibold text-[11px] cursor-pointer whitespace-nowrap transition-all duration-200`
                                    : exceedsTwoReminders || isOverdue
                                    ? `${needsAnyReminder ? '' : 'mx-auto '}shrink-0 inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-red-300/80 bg-red-50/85 hover:bg-red-100 text-red-700 font-semibold text-[11px] cursor-pointer whitespace-nowrap transition-all duration-200`
                                    : latestReminder
                                    ? `${needsAnyReminder ? '' : 'mx-auto '}shrink-0 inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-blue-300/80 bg-blue-50/85 hover:bg-blue-100 text-blue-700 font-semibold text-[11px] cursor-pointer whitespace-nowrap transition-all duration-200`
                                    : `${needsAnyReminder ? '' : 'mx-auto '}shrink-0 inline-flex items-center justify-center p-1.5 glass-btn-secondary text-slate-500 hover:text-blue-700 cursor-pointer transition-all duration-200`
                                }
                                title="Lihat riwayat reminder & tindak lanjut Dokter & Bidan"
                                aria-label={`Lihat progress reminder ${patient.patientName}`}
                              >
                                {latestReminder && isLatestTargetComplete ? (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                ) : exceedsTwoReminders ? (
                                  <>
                                    <AlertOctagon className="w-3.5 h-3.5" />
                                    <span className="font-mono-numbers">{maxReminderCount}x</span>
                                  </>
                                ) : isOverdue ? (
                                  <>
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                    <span>Lewat</span>
                                  </>
                                ) : latestReminder ? (
                                  <>
                                    <Clock className="w-3.5 h-3.5" />
                                    <span className="font-mono-numbers">{latestReminder.reminderCount}x</span>
                                  </>
                                ) : (
                                  <Clock className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reminder Progress Modal */}
      {progressPatientId &&
        (() => {
          const targetPatient = patients.find((p) => p.id === progressPatientId);
          if (!targetPatient) return null;
          const matchingReminders = reminders.filter(
            (r) => r.patientId === targetPatient.id
          );
          const targetReminder = isBidan
            ? matchingReminders.find((r) => r.targetRole === 'bidan')
            : isDokter
            ? matchingReminders.find((r) => r.targetRole === 'dokter')
            : matchingReminders.find(
                (r) => !isReminderCompleteForPatient(r, targetPatient)
              ) || matchingReminders[0];
          return (
            <ReminderProgressModal
              patient={targetPatient}
              reminder={targetReminder}
              patientReminders={matchingReminders}
              userRole={currentUser.role}
              onClose={() => setProgressPatientId(null)}
              onSendReminder={(pt, opts) => onSendReminder?.(pt, opts)}
              onOpenFollowUpTab={onOpenFollowUpTab}
            />
          );
        })()}
    </div>
  );
};
