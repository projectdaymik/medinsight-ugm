/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  FileUp,
  FolderOpen,
  FileText,
  Image as ImageIcon,
  Eye,
  Trash2,
  AlertCircle,
  Search,
  Plus,
  X,
  Upload,
  ChevronDown,
  Pencil,
} from 'lucide-react';
import {
  AuditChecklist,
  CaseCategory,
  MedicalDocumentCategory,
  MedicalRecordFile,
  MidwiferyDocumentCategory,
  PatientAuditRecord,
  UserProfile,
} from '../types/medinsight';
import {
  canUserEditFile,
  DISTRICT_OPTIONS,
  DOCUMENT_CATEGORIES,
  formatAuditTimestamp,
  formatFileSize,
  getDocumentCategoryLabel,
  getStatusLabel,
  getStatusTextClass,
  MIDWIFERY_DOCUMENT_CATEGORIES,
} from '../utils/permissions';
import { DocumentUploadZone } from './DocumentUploadZone';
import { FilePreviewModal } from './FilePreviewModal';

interface UploadMedicalRecordViewProps {
  patients: PatientAuditRecord[];
  currentUser: UserProfile;
  onAddPatientRecord: (newRecord: PatientAuditRecord) => void;
  onUploadFilesToPatient: (
    patientId: string,
    newFiles: MedicalRecordFile[],
    checklistUpdates?: Partial<AuditChecklist>
  ) => void;
  onUpdatePatientFile?: (patientId: string, updatedFile: MedicalRecordFile) => void;
  onDeletePatientFile: (patientId: string, fileId: string) => void;
  onReviewPatient: (patient: PatientAuditRecord) => void;
  onPreviewFile?: (file: MedicalRecordFile, patient: PatientAuditRecord) => void;
}

function formatRmInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return digits.match(/.{1,2}/g)?.join('-') ?? digits;
}

interface DiagnosisPreset {
  code: string;
  description: string;
  keywords: string;
  category: CaseCategory;
}

const DIAGNOSIS_PRESETS: DiagnosisPreset[] = [
  {
    code: 'O14.1',
    description: 'Severe pre-eclampsia',
    keywords: 'preeklampsia berat hipertensi kehamilan kebidanan',
    category: 'kebidanan',
  },
  {
    code: 'O80.0',
    description: 'Spontaneous vertex delivery',
    keywords: 'persalinan normal spontan kebidanan',
    category: 'kebidanan',
  },
  {
    code: 'O72.1',
    description: 'Other immediate postpartum haemorrhage',
    keywords: 'perdarahan postpartum atonia uteri kebidanan',
    category: 'kebidanan',
  },
  {
    code: 'O00.1',
    description: 'Tubal pregnancy',
    keywords: 'kehamilan ektopik terganggu ket tuba kebidanan',
    category: 'kebidanan',
  },
  {
    code: 'O24.4',
    description: 'Diabetes mellitus arising in pregnancy',
    keywords: 'diabetes melitus gestasional kehamilan kebidanan',
    category: 'kebidanan',
  },
  {
    code: 'O42.9',
    description: 'Premature rupture of membranes, unspecified',
    keywords: 'ketuban pecah dini kpd kebidanan',
    category: 'kebidanan',
  },
  {
    code: 'P21.0',
    description: 'Severe birth asphyxia',
    keywords: 'asfiksia lahir berat bayi baru lahir perinatal',
    category: 'perinatal',
  },
  {
    code: 'P36.9',
    description: 'Bacterial sepsis of newborn, unspecified',
    keywords: 'sepsis neonatorum bakteri bayi perinatal',
    category: 'perinatal',
  },
  {
    code: 'P07.2',
    description: 'Extreme immaturity',
    keywords: 'imaturitas ekstrem prematur bblr perinatal',
    category: 'perinatal',
  },
  {
    code: 'P07.3',
    description: 'Other preterm infants',
    keywords: 'bayi prematur bblr perinatal',
    category: 'perinatal',
  },
  {
    code: 'P22.0',
    description: 'Respiratory distress syndrome of newborn',
    keywords: 'rds sesak napas neonatus bayi perinatal',
    category: 'perinatal',
  },
  {
    code: 'P59.9',
    description: 'Neonatal jaundice, unspecified',
    keywords: 'ikterus hiperbilirubinemia bayi kuning perinatal',
    category: 'perinatal',
  },
  {
    code: 'Q21.1',
    description: 'Atrial septal defect',
    keywords: 'asd kelainan jantung bawaan kongenital',
    category: 'kongenital',
  },
  {
    code: 'Q21.0',
    description: 'Ventricular septal defect',
    keywords: 'vsd kelainan jantung bawaan kongenital',
    category: 'kongenital',
  },
  {
    code: 'Q37.9',
    description: 'Unspecified cleft palate with unilateral cleft lip',
    keywords: 'labioschisis palatoschisis bibir sumbing celah kongenital',
    category: 'kongenital',
  },
  {
    code: 'Q03.9',
    description: 'Congenital hydrocephalus, unspecified',
    keywords: 'hidrosefalus bawaan kongenital',
    category: 'kongenital',
  },
  {
    code: 'Z00.0',
    description: 'General medical examination',
    keywords: 'pemeriksaan umum kontrol',
    category: 'umum',
  },
];

export const UploadMedicalRecordView: React.FC<UploadMedicalRecordViewProps> = ({
  patients,
  currentUser,
  onAddPatientRecord,
  onUploadFilesToPatient,
  onUpdatePatientFile,
  onDeletePatientFile,
  onReviewPatient,
  onPreviewFile,
}) => {
  const isBidan = currentUser.role === 'bidan';
  const isDokter = currentUser.role === 'dokter';
  const isRekamMedis = currentUser.role === 'rekam_medis';
  const availableDocCategories = isBidan
    ? DOCUMENT_CATEGORIES.filter((c) =>
        MIDWIFERY_DOCUMENT_CATEGORIES.includes(
          c.id as MidwiferyDocumentCategory
        )
      )
    : DOCUMENT_CATEGORIES;

  const [activeMode, setActiveMode] = useState<'new_record' | 'existing_archive'>(
    isBidan ? 'existing_archive' : 'new_record'
  );

  // Essential New Record Form State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [docCategory, setDocCategory] = useState<MedicalDocumentCategory>(
    isBidan ? 'asesmen_awal_kebidanan' : 'ringkasan_masuk_keluar'
  );
  const [selectedFiles, setSelectedFiles] = useState<
    Array<{ tempId: string; file: File; previewUrl: string }>
  >([]);

  const [rmNumber, setRmNumber] = useState('08-43-52');
  const [patientName, setPatientName] = useState('');
  const [roomWard, setRoomWard] = useState('Ruang Mawar');
  const [dpjpName, setDpjpName] = useState(
    isDokter ? currentUser.name : 'dr. Farhan Alamsyah, Sp.OG'
  );
  const [diagnosisCode, setDiagnosisCode] = useState('O14.1');
  const [diagnosisDesc, setDiagnosisDesc] = useState('Severe pre-eclampsia');
  const [diagnosisQuery, setDiagnosisQuery] = useState('O14.1');
  const [isDiagnosisDropdownOpen, setIsDiagnosisDropdownOpen] = useState(false);
  const diagnosisBoxRef = useRef<HTMLDivElement>(null);
  const [category, setCategory] = useState<CaseCategory>('kebidanan');
  const [markComplete, setMarkComplete] = useState(false);

  // Optional details (collapsed by default)
  const [age, setAge] = useState('29');
  const [gender, setGender] = useState<'P' | 'L'>('P');
  const [districtName, setDistrictName] = useState('Sleman');
  const [referralOrigin, setReferralOrigin] = useState('Puskesmas Mlati II');
  const [clinicalDetails, setClinicalDetails] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Existing Patient Archive State
  const [archiveSearch, setArchiveSearch] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    patients[0]?.id ?? ''
  );
  const [previewTarget, setPreviewTarget] = useState<{
    file: MedicalRecordFile;
    patient: PatientAuditRecord;
  } | null>(null);

  // Inline File Edit State
  const [editingFileId, setEditingFileId] = useState<string | null>(null);
  const [editFileName, setEditFileName] = useState('');
  const [editFileCategory, setEditFileCategory] =
    useState<MedicalDocumentCategory>('asesmen_awal_kebidanan');
  const [editFileNotes, setEditFileNotes] = useState('');
  const [replacementFile, setReplacementFile] = useState<File | null>(null);

  const selectedPatient =
    patients.find((p) => p.id === selectedPatientId) ?? patients[0] ?? null;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        diagnosisBoxRef.current &&
        !diagnosisBoxRef.current.contains(event.target as Node)
      ) {
        setIsDiagnosisDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredDiagnosisPresets = DIAGNOSIS_PRESETS.filter((item) => {
    const q = diagnosisQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      item.code.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.keywords.toLowerCase().includes(q)
    );
  });

  const handleSelectDiagnosisPreset = (preset: DiagnosisPreset) => {
    setDiagnosisCode(preset.code);
    setDiagnosisDesc(preset.description);
    setDiagnosisQuery(preset.code);
    setCategory(preset.category);
    setIsDiagnosisDropdownOpen(false);
  };

  const filteredArchivePatients = patients.filter((p) => {
    const q = archiveSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      p.patientName.toLowerCase().includes(q) ||
      p.rmNumber.toLowerCase().includes(q) ||
      p.dpjpName.toLowerCase().includes(q)
    );
  });

  const handlePickFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setFormError(null);

    const added: typeof selectedFiles = [];
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      if (f.size > 15 * 1024 * 1024) {
        setFormError(`File "${f.name}" melebihi batas 15 MB.`);
        continue;
      }
      added.push({
        tempId: `new-${Date.now()}-${i}`,
        file: f,
        previewUrl: URL.createObjectURL(f),
      });
    }
    if (added.length > 0) {
      setSelectedFiles((prev) => [...prev, ...added]);
    }
  };

  const handleRemovePickedFile = (tempId: string) => {
    setSelectedFiles((prev) => {
      const target = prev.find((s) => s.tempId === tempId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((s) => s.tempId !== tempId);
    });
  };

  const handleSubmitNewRecord = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!rmNumber.trim() || !patientName.trim()) {
      setFormError('No RM dan Nama Pasien wajib diisi.');
      return;
    }

    if (selectedFiles.length === 0) {
      setFormError('Pilih minimal 1 file dokumen.');
      return;
    }

    const now = new Date();
    const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')} ${String(
      now.getHours()
    ).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const uploadedFiles: MedicalRecordFile[] = selectedFiles.map((item, idx) => ({
      id: `doc-${Date.now()}-${idx}`,
      fileName: item.file.name,
      fileSize: item.file.size,
      mimeType: item.file.type || 'application/octet-stream',
      category: docCategory,
      categoryLabel: getDocumentCategoryLabel(docCategory),
      uploadedAt: timestamp,
      uploadedBy: currentUser.name,
      uploadedByRole: currentUser.role,
      previewUrl: item.previewUrl,
      isMockSample: false,
    }));

    const isComplete = markComplete || docCategory === 'bundel_rm';
    const baseChecklist: AuditChecklist = isComplete
      ? {
          ringkasanMasukKeluar: true,
          asesmenAwalMedis24Jam: true,
          informedConsentLengkap: true,
          laporanOperasiAnestesi: true,
          resumeMedisLengkap: true,
          ttdDPJP: true,
          kodingAkurat: true,
        }
      : {
          ringkasanMasukKeluar: true,
          asesmenAwalMedis24Jam: docCategory === 'asesmen_awal_medis',
          informedConsentLengkap: docCategory === 'informed_consent',
          laporanOperasiAnestesi: docCategory === 'laporan_operasi_anestesi',
          resumeMedisLengkap: docCategory === 'resume_medis',
          ttdDPJP: false,
          kodingAkurat: true,
        };

    const districtMeta =
      DISTRICT_OPTIONS.find((d) => d.districtName === districtName) ??
      DISTRICT_OPTIONS[0];
    const jitterLat = (Math.random() - 0.5) * 0.03;
    const jitterLng = (Math.random() - 0.5) * 0.03;
    const newId = `pt-${Date.now()}`;

    const newRecord: PatientAuditRecord = {
      id: newId,
      rmNumber: rmNumber.trim(),
      patientName: patientName.trim(),
      age: Math.max(0, Number(age) || 0),
      gender,
      admissionDate: timestamp,
      dpjpName: dpjpName.trim() || 'Dokter Jaga',
      roomWard: roomWard.trim() || 'Ruang Rawat',
      primaryICD10: {
        code: diagnosisCode.trim().toUpperCase() || 'Z00.0',
        description: diagnosisDesc.trim() || 'Pemeriksaan Umum',
      },
      secondaryICD10: [],
      proceduresICD9: [],
      status: 'belum_diisi',
      deadlineHoursLeft: 12,
      isApproachingDeadline: true,
      category,
      clinicalDetails: clinicalDetails.trim() || undefined,
      auditChecklist: baseChecklist,
      coordinates: [
        Number((districtMeta.coordinates[0] + jitterLat).toFixed(4)),
        Number((districtMeta.coordinates[1] + jitterLng).toFixed(4)),
      ],
      districtName,
      subDistrict: districtMeta.subDistricts[0],
      referralOrigin: referralOrigin.trim() || 'Rujukan Internal',
      uploadedFiles,
    };

    onAddPatientRecord(newRecord);

    const nextSuffix = Math.floor(360 + Math.random() * 600);
    setRmNumber(formatRmInput(`084${nextSuffix}`));
    setSelectedFiles([]);
    setPatientName('');
    setClinicalDetails('');
    setMarkComplete(false);
    setSelectedPatientId(newId);
    setActiveMode('existing_archive');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-5">
      {/* Header + Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-blue-200/60 gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            {isBidan
              ? 'Upload & Edit Berkas Kebidanan'
              : isDokter
              ? 'Upload Berkas Medis Dokter'
              : 'Upload Berkas Rekam Medis'}
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            {isBidan
              ? 'Tambahkan dan perbarui asesmen awal kebidanan, laporan kelahiran, identifikasi bayi baru lahir, serta observasi pasca persalinan.'
              : isDokter
              ? 'Tambah berkas pasien baru atau unggah dokumen medis ke berkas pasien Anda yang belum lengkap.'
              : 'Tambah berkas pasien baru atau unggah file ke pasien yang sudah ada.'}
          </p>
        </div>

        <div className="flex items-center gap-1 glass-segmented self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveMode('new_record')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              activeMode === 'new_record'
                ? 'bg-white/95 text-blue-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>Pasien Baru</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveMode('existing_archive')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              activeMode === 'existing_archive'
                ? 'bg-white/95 text-blue-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Pasien Terdaftar ({patients.length})</span>
          </button>
        </div>
      </div>

      {activeMode === 'new_record' ? (
        <form
          onSubmit={handleSubmitNewRecord}
          className="glass-panel p-6 w-full space-y-5"
        >
          {formError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-300/60 text-red-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* 1. Data Pokok Pasien */}
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-slate-900">
              1. Data Pasien
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  No RM *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={rmNumber}
                  onChange={(e) => setRmNumber(formatRmInput(e.target.value))}
                  required
                  placeholder="08-43-52"
                  className="w-full px-3 py-2 glass-input text-xs font-mono-numbers"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Pasien *
                </label>
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  required
                  placeholder="Masukkan nama pasien"
                  className="w-full px-3 py-2 glass-input text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ruangan
                </label>
                <input
                  type="text"
                  value={roomWard}
                  onChange={(e) => setRoomWard(e.target.value)}
                  className="w-full px-3 py-2 glass-input text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Dokter (DPJP)
                </label>
                <input
                  type="text"
                  value={dpjpName}
                  onChange={(e) => setDpjpName(e.target.value)}
                  className="w-full px-3 py-2 glass-input text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Diagnosis Utama (Cari Cepat ICD-10)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div ref={diagnosisBoxRef} className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={diagnosisQuery}
                    onFocus={() => setIsDiagnosisDropdownOpen(true)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDiagnosisQuery(val);
                      setDiagnosisCode(val.trim().toUpperCase());
                      setIsDiagnosisDropdownOpen(true);

                      const exactMatch = DIAGNOSIS_PRESETS.find(
                        (p) => p.code.toLowerCase() === val.trim().toLowerCase()
                      );
                      if (exactMatch) {
                        setDiagnosisDesc(exactMatch.description);
                        setCategory(exactMatch.category);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && isDiagnosisDropdownOpen) {
                        if (filteredDiagnosisPresets.length > 0) {
                          e.preventDefault();
                          handleSelectDiagnosisPreset(filteredDiagnosisPresets[0]);
                        }
                      } else if (e.key === 'Escape') {
                        setIsDiagnosisDropdownOpen(false);
                      }
                    }}
                    placeholder="Ketik kode / diagnosis..."
                    className="w-full pl-8 pr-7 py-2 glass-input text-xs font-mono-numbers"
                  />
                  {diagnosisQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setDiagnosisQuery('');
                        setDiagnosisCode('');
                        setDiagnosisDesc('');
                        setIsDiagnosisDropdownOpen(true);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-700 cursor-pointer"
                      aria-label="Hapus pencarian diagnosis"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {isDiagnosisDropdownOpen && (
                    <div className="absolute left-0 right-0 sm:w-[340px] mt-1.5 glass-modal max-h-56 overflow-y-auto z-30 divide-y divide-blue-100/80">
                      {filteredDiagnosisPresets.length === 0 ? (
                        <div className="px-3 py-2.5 text-[11px] text-slate-500">
                          Tidak ada preset yang cocok. Anda tetap dapat mengetik diagnosis manual di samping.
                        </div>
                      ) : (
                        filteredDiagnosisPresets.map((preset) => (
                          <button
                            key={preset.code}
                            type="button"
                            onClick={() => handleSelectDiagnosisPreset(preset)}
                            className={`w-full text-left px-3 py-2 text-xs hover:bg-blue-500/10 transition cursor-pointer flex items-start justify-between gap-2 ${
                              diagnosisCode === preset.code ? 'bg-blue-500/12' : ''
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="font-mono-numbers font-bold text-blue-700 mr-1.5">
                                {preset.code}
                              </span>
                              <span className="text-slate-800 font-medium">
                                {preset.description}
                              </span>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <input
                  type="text"
                  value={diagnosisDesc}
                  onChange={(e) => setDiagnosisDesc(e.target.value)}
                  placeholder="Nama diagnosis ICD-10"
                  className="sm:col-span-2 px-3 py-2 glass-input text-xs"
                />
              </div>
            </div>
          </div>

          <hr className="border-blue-200/50" />

          {/* 2. File Upload */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                2. File Berkas *
              </h2>
              <select
                value={docCategory}
                onChange={(e) =>
                  setDocCategory(e.target.value as MedicalDocumentCategory)
                }
                className="px-2.5 py-1.5 glass-input text-xs cursor-pointer"
              >
                {availableDocCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handlePickFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`border border-dashed rounded-xl backdrop-blur-md p-5 text-center transition cursor-pointer flex flex-col items-center justify-center ${
                isDragging
                  ? 'border-blue-500 bg-blue-500/15'
                  : 'border-blue-300/70 bg-blue-500/[0.06] hover:border-blue-500 hover:bg-blue-500/[0.11]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt"
                onChange={(e) => handlePickFiles(e.target.files)}
                className="hidden"
              />
              <Upload className="w-5 h-5 text-blue-600 mb-1.5" />
              <div className="text-xs font-semibold text-slate-800">
                Pilih atau seret file ke sini
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                PDF, JPG, PNG, atau dokumen (maks. 15 MB)
              </div>
            </div>

            {selectedFiles.length > 0 && (
              <div className="divide-y divide-blue-100/70 glass-subsurface rounded-xl">
                {selectedFiles.map((item) => (
                  <div
                    key={item.tempId}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {item.file.type.startsWith('image/') ? (
                        <ImageIcon className="w-4 h-4 text-blue-600 shrink-0" />
                      ) : (
                        <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                      )}
                      <span className="font-medium text-slate-800 truncate">
                        {item.file.name}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono-numbers shrink-0">
                        {formatFileSize(item.file.size)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemovePickedFile(item.tempId)}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {!isBidan && (
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={markComplete}
                  onChange={(e) => setMarkComplete(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded border-blue-300"
                />
                <span>Tandai ceklis RM sudah lengkap (7/7)</span>
              </label>
            )}
          </div>

          {/* Optional Details Accordion */}
          <details className="border-t border-blue-200/50 pt-3">
            <summary className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer flex items-center gap-1.5 select-none">
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Detail Tambahan (Opsional)</span>
            </summary>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  Usia (th)
                </label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full px-3 py-1.5 glass-input text-xs font-mono-numbers"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  Kelamin
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'P' | 'L')}
                  className="w-full px-3 py-1.5 glass-input text-xs"
                >
                  <option value="P">Perempuan</option>
                  <option value="L">Laki-laki</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  Wilayah Asal
                </label>
                <select
                  value={districtName}
                  onChange={(e) => setDistrictName(e.target.value)}
                  className="w-full px-3 py-1.5 glass-input text-xs"
                >
                  {DISTRICT_OPTIONS.map((d) => (
                    <option key={d.districtName} value={d.districtName}>
                      {d.districtName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  Asal Rujukan
                </label>
                <input
                  type="text"
                  value={referralOrigin}
                  onChange={(e) => setReferralOrigin(e.target.value)}
                  className="w-full px-3 py-1.5 glass-input text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-600 mb-1">
                  Catatan Singkat
                </label>
                <input
                  type="text"
                  value={clinicalDetails}
                  onChange={(e) => setClinicalDetails(e.target.value)}
                  placeholder="Ringkasan kondisi pasien..."
                  className="w-full px-3 py-1.5 glass-input text-xs"
                />
              </div>
            </div>
          </details>

          {/* Submit */}
          <div className="pt-3 border-t border-blue-200/50 flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 glass-btn-primary font-semibold text-xs flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Simpan & Upload</span>
            </button>
          </div>
        </form>
      ) : (
        /* Mode 2: Existing Patient Files */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Patient Selector */}
          <div className="lg:col-span-5 glass-panel p-4 space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={archiveSearch}
                onChange={(e) => setArchiveSearch(e.target.value)}
                placeholder="Cari No RM atau nama pasien..."
                className="w-full pl-9 pr-3 py-2 text-xs glass-input"
              />
            </div>

            <div className="divide-y divide-blue-100/70 max-h-[480px] overflow-y-auto">
              {filteredArchivePatients.map((patient) => {
                const isSelected = selectedPatient?.id === patient.id;
                return (
                  <button
                    type="button"
                    key={patient.id}
                    onClick={() => setSelectedPatientId(patient.id)}
                    className={`w-full text-left py-2.5 px-3 rounded-xl transition cursor-pointer ${
                      isSelected
                        ? 'bg-blue-500/12 border border-blue-300/60'
                        : 'hover:bg-blue-500/[0.06]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono-numbers font-bold text-slate-900">
                        {patient.rmNumber}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${getStatusTextClass(
                          patient.status
                        )}`}
                      >
                        {getStatusLabel(patient.status)}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-slate-800 mt-0.5">
                      {patient.patientName}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex items-center justify-between">
                      <span className="truncate">{patient.roomWard}</span>
                      <span className="font-mono-numbers shrink-0 ml-2">
                        {patient.uploadedFiles.length} file
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Patient Files + Direct Upload */}
          <div className="lg:col-span-7">
            {selectedPatient && (
              <div className="glass-panel p-5 space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-blue-200/50 gap-2">
                  <div>
                    <div className="text-xs text-slate-500 font-mono-numbers">
                      {selectedPatient.rmNumber} · {selectedPatient.roomWard}
                    </div>
                    <h2 className="text-base font-bold text-slate-900">
                      {selectedPatient.patientName}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onReviewPatient(selectedPatient)}
                    className="px-3.5 py-1.5 glass-btn-secondary font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Buka Detail
                  </button>
                </div>

                {/* Upload straight to this patient */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-slate-800">
                    {isBidan ? 'Tambah Berkas Kebidanan' : 'Tambah File Baru'}
                  </h3>
                  {isDokter && selectedPatient.status === 'lengkap' ? (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-200/80 text-xs text-emerald-800">
                      Berkas pasien ini sudah berstatus <strong>Lengkap</strong>. Anda hanya dapat mengunggah file tambahan pada berkas yang belum lengkap.
                    </div>
                  ) : (
                    <DocumentUploadZone
                      currentUser={currentUser}
                      compact
                      defaultCategory={
                        isBidan ? 'asesmen_awal_kebidanan' : 'resume_medis'
                      }
                      allowedCategories={
                        isBidan ? MIDWIFERY_DOCUMENT_CATEGORIES : undefined
                      }
                      onFilesUploaded={(files) => {
                        const checklistUpdates: Partial<AuditChecklist> = {};
                        if (!isBidan) {
                          files.forEach((f) => {
                            const match = DOCUMENT_CATEGORIES.find(
                              (d) => d.id === f.category
                            );
                            if (match?.checklistKey) {
                              checklistUpdates[match.checklistKey] = true;
                            }
                          });
                        }
                        onUploadFilesToPatient(
                          selectedPatient.id,
                          files,
                          checklistUpdates
                        );
                      }}
                    />
                  )}
                </div>

                {/* Existing Files List */}
                <div className="pt-3 border-t border-blue-200/50 space-y-2">
                  <h3 className="text-xs font-bold text-slate-800">
                    File Tersimpan ({selectedPatient.uploadedFiles.length})
                  </h3>

                  {selectedPatient.uploadedFiles.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">
                      Belum ada file.
                    </p>
                  ) : (
                    <div className="divide-y divide-blue-100/70">
                      {selectedPatient.uploadedFiles.map((file) => {
                        const canEditThisFile =
                          canUserEditFile(currentUser.role, file) &&
                          Boolean(onUpdatePatientFile);
                        const isEditing = editingFileId === file.id;

                        return (
                          <div key={file.id} className="py-2.5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                {file.mimeType.startsWith('image/') ? (
                                  <ImageIcon className="w-4 h-4 text-blue-600 shrink-0" />
                                ) : (
                                  <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-slate-900 truncate">
                                    {file.fileName}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {file.categoryLabel} ·{' '}
                                    <span className="font-mono-numbers">
                                      {formatFileSize(file.fileSize)}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPreviewTarget({
                                      file,
                                      patient: selectedPatient,
                                    });
                                    onPreviewFile?.(file, selectedPatient);
                                  }}
                                  className="px-2.5 py-1 glass-btn-secondary text-xs font-medium flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Lihat</span>
                                </button>
                                {canEditThisFile && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isEditing) {
                                        setEditingFileId(null);
                                        setReplacementFile(null);
                                      } else {
                                        setEditingFileId(file.id);
                                        setEditFileName(file.fileName);
                                        setEditFileCategory(file.category);
                                        setEditFileNotes(file.notes || '');
                                        setReplacementFile(null);
                                      }
                                    }}
                                    className="px-2.5 py-1 glass-btn-secondary text-xs font-medium text-blue-700 flex items-center gap-1 cursor-pointer"
                                    title="Edit file ini"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Edit</span>
                                  </button>
                                )}
                                {isRekamMedis && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onDeletePatientFile(selectedPatient.id, file.id)
                                    }
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                                    title="Hapus file"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {isEditing && (
                              <div className="p-3 rounded-xl glass-subsurface space-y-2.5">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                      Nama File
                                    </label>
                                    <input
                                      type="text"
                                      value={editFileName}
                                      onChange={(e) => setEditFileName(e.target.value)}
                                      className="w-full px-2.5 py-1.5 glass-input text-xs"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                      Jenis Berkas
                                    </label>
                                    <select
                                      value={editFileCategory}
                                      onChange={(e) =>
                                        setEditFileCategory(
                                          e.target.value as MedicalDocumentCategory
                                        )
                                      }
                                      className="w-full px-2.5 py-1.5 glass-input text-xs cursor-pointer"
                                    >
                                      {availableDocCategories.map((cat) => (
                                        <option key={cat.id} value={cat.id}>
                                          {cat.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                    Catatan File
                                  </label>
                                  <input
                                    type="text"
                                    value={editFileNotes}
                                    onChange={(e) => setEditFileNotes(e.target.value)}
                                    placeholder="Catatan revisi atau keterangan..."
                                    className="w-full px-2.5 py-1.5 glass-input text-xs"
                                  />
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 glass-btn-secondary text-[11px] font-medium text-slate-700 cursor-pointer">
                                    <Upload className="w-3 h-3 text-blue-600" />
                                    <span>
                                      {replacementFile
                                        ? replacementFile.name
                                        : 'Ganti file (opsional)'}
                                    </span>
                                    <input
                                      type="file"
                                      accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt"
                                      onChange={(e) => {
                                        const picked = e.target.files?.[0] ?? null;
                                        setReplacementFile(picked);
                                        if (picked) setEditFileName(picked.name);
                                      }}
                                      className="hidden"
                                    />
                                  </label>
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingFileId(null);
                                        setReplacementFile(null);
                                      }}
                                      className="px-2.5 py-1 glass-btn-secondary text-[11px] font-medium cursor-pointer"
                                    >
                                      Batal
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (!onUpdatePatientFile) return;
                                        const nextCat = isBidan
                                          ? MIDWIFERY_DOCUMENT_CATEGORIES.includes(
                                              editFileCategory as MidwiferyDocumentCategory
                                            )
                                            ? editFileCategory
                                            : file.category
                                          : editFileCategory;
                                        onUpdatePatientFile(selectedPatient.id, {
                                          ...file,
                                          fileName: replacementFile
                                            ? replacementFile.name
                                            : editFileName.trim() || file.fileName,
                                          fileSize: replacementFile
                                            ? replacementFile.size
                                            : file.fileSize,
                                          mimeType: replacementFile
                                            ? replacementFile.type || file.mimeType
                                            : file.mimeType,
                                          category: nextCat,
                                          categoryLabel:
                                            getDocumentCategoryLabel(nextCat),
                                          notes: editFileNotes.trim() || undefined,
                                          uploadedAt: formatAuditTimestamp().slice(
                                            0,
                                            16
                                          ),
                                          uploadedBy: currentUser.name,
                                          uploadedByRole: currentUser.role,
                                          previewUrl: replacementFile
                                            ? URL.createObjectURL(replacementFile)
                                            : file.previewUrl,
                                          isMockSample: replacementFile
                                            ? false
                                            : file.isMockSample,
                                        });
                                        setEditingFileId(null);
                                        setReplacementFile(null);
                                      }}
                                      className="px-3 py-1 glass-btn-primary text-[11px] font-semibold cursor-pointer"
                                    >
                                      Simpan Perubahan
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <FilePreviewModal
        file={previewTarget?.file ?? null}
        patient={previewTarget?.patient ?? null}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
};
