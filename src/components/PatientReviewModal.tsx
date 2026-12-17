/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Save,
  ShieldCheck,
  Lock,
  Eye,
  FileText,
  Image as ImageIcon,
  PenTool,
  History,
  Pencil,
  Baby,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  PatientAuditRecord,
  AuditStatus,
  AuditChecklist,
  UserProfile,
  MedicalRecordFile,
  MedicalDocumentCategory,
  AuditTrailEntry,
  MidwiferyDocumentCategory,
  MidwiferyRecords,
  CaseCategory,
} from '../types/medinsight';
import {
  canUserEditFile,
  canUserEditPatientRecord,
  canUserUploadToPatientRecord,
  DOCUMENT_CATEGORIES,
  formatAuditTimestamp,
  formatFileSize,
  getDocumentCategoryLabel,
  getStatusLabel,
  getStatusTextClass,
  MIDWIFERY_DOCUMENT_CATEGORIES,
} from '../utils/permissions';
import {
  getCompletenessSummary,
  isMidwiferyItemApplicable,
  isRecordFullyComplete,
  MIDWIFERY_TEMPLATES,
  PicRole,
} from '../utils/midwiferyTemplates';
import { DocumentUploadZone } from './DocumentUploadZone';
import { FilePreviewModal } from './FilePreviewModal';
import {
  IcdReferenceItem,
  searchIcd10References,
} from '../utils/icdReference';

interface PatientReviewModalProps {
  patient: PatientAuditRecord;
  onClose: () => void;
  onSave: (updatedRecord: PatientAuditRecord) => void;
  onUploadFiles: (
    patientId: string,
    newFiles: MedicalRecordFile[],
    checklistUpdates?: Partial<AuditChecklist>
  ) => void;
  onUpdateFile?: (patientId: string, updatedFile: MedicalRecordFile) => void;
  onDeleteFile: (patientId: string, fileId: string) => void;
  onPreviewFile?: (file: MedicalRecordFile, patient: PatientAuditRecord) => void;
  auditTrail: AuditTrailEntry[];
  currentUser: UserProfile;
}

const CASE_CATEGORY_OPTIONS: Array<{ value: CaseCategory; label: string }> = [
  { value: 'kehamilan', label: 'Kehamilan' },
  { value: 'kebidanan', label: 'Kebidanan/Persalinan' },
  { value: 'perinatal', label: 'Perinatal' },
  { value: 'kongenital', label: 'Kongenital' },
];

export const PatientReviewModal: React.FC<PatientReviewModalProps> = ({
  patient,
  onClose,
  onSave,
  onUploadFiles,
  onUpdateFile,
  onDeleteFile,
  onPreviewFile,
  auditTrail,
  currentUser,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<CaseCategory>(
    patient.category
  );

  const effectiveRole = currentUser.role;
  const isRekamMedis = effectiveRole === 'rekam_medis';
  const isDokter = effectiveRole === 'dokter';
  const isBidan = effectiveRole === 'bidan';
  const isManajemen = effectiveRole === 'manajemen';

  const canEdit = canUserEditPatientRecord(effectiveRole, patient.status);
  const canUpload = canUserUploadToPatientRecord(effectiveRole, patient.status);
  const isReadOnly = !canEdit;

  const [checklist, setChecklist] = useState<AuditChecklist>({
    ...patient.auditChecklist,
  });
  const [auditChecklistNA, setAuditChecklistNA] = useState<
    Partial<Record<keyof AuditChecklist, boolean>>
  >({ ...(patient.auditChecklistNA ?? {}) });
  const [midwiferyRecords, setMidwiferyRecords] = useState<MidwiferyRecords>(
    patient.midwiferyRecords ? { ...patient.midwiferyRecords } : {}
  );
  const [localUploadedFiles, setLocalUploadedFiles] = useState<
    MedicalRecordFile[]
  >(patient.uploadedFiles);
  const [status, setStatus] = useState<AuditStatus>(() =>
    patient.status === 'lengkap' &&
    !isRecordFullyComplete(
      patient.auditChecklist,
      patient.midwiferyRecords,
      patient.category,
      patient.auditChecklistNA
    )
      ? 'belum_diisi'
      : patient.status
  );
  const [notes, setNotes] = useState<string>(patient.reviewerNotes || '');
  const [icdCode, setIcdCode] = useState<string>(patient.primaryICD10.code);
  const [icdDesc, setIcdDesc] = useState<string>(patient.primaryICD10.description);
  const [showIcdDropdown, setShowIcdDropdown] = useState<boolean>(false);
  const [activeIcdIndex, setActiveIcdIndex] = useState<number>(0);
  const icdBoxRef = useRef<HTMLDivElement | null>(null);
  const [previewFile, setPreviewFile] = useState<MedicalRecordFile | null>(null);
  const [modalTab, setModalTab] = useState<'form' | 'trail'>('form');

  // File attachment inline editor state
  const [editingFileId, setEditingFileId] = useState<string | null>(null);
  const [editingFileSource, setEditingFileSource] = useState<
    'archive' | 'midwifery' | null
  >(null);
  const [editFileName, setEditFileName] = useState('');
  const [editFileCategory, setEditFileCategory] =
    useState<MedicalDocumentCategory>('asesmen_awal_kebidanan');
  const [editFileNotes, setEditFileNotes] = useState('');
  const [replacementFile, setReplacementFile] = useState<File | null>(null);

  const patientTrail = auditTrail.filter((entry) => entry.targetId === patient.id);

  useEffect(() => {
    setSelectedCategory(patient.category);
    setChecklist({ ...patient.auditChecklist });
    setAuditChecklistNA({ ...(patient.auditChecklistNA ?? {}) });
    setMidwiferyRecords(
      patient.midwiferyRecords ? { ...patient.midwiferyRecords } : {}
    );
    setLocalUploadedFiles(patient.uploadedFiles);
    setStatus(
      patient.status === 'lengkap' &&
        !isRecordFullyComplete(
          patient.auditChecklist,
          patient.midwiferyRecords,
          patient.category,
          patient.auditChecklistNA
        )
        ? 'belum_diisi'
        : patient.status
    );
    setNotes(patient.reviewerNotes || '');
    setIcdCode(patient.primaryICD10.code);
    setIcdDesc(patient.primaryICD10.description);
    setShowIcdDropdown(false);
    setActiveIcdIndex(0);
    setModalTab('form');
    setEditingFileId(null);
    setEditingFileSource(null);
  }, [patient.id, currentUser.role]);

  useEffect(() => {
    setLocalUploadedFiles(patient.uploadedFiles);
  }, [patient.uploadedFiles]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        icdBoxRef.current &&
        !icdBoxRef.current.contains(event.target as Node)
      ) {
        setShowIcdDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const icdSuggestions = searchIcd10References(icdCode, 8);

  const handleSelectIcdReference = (item: IcdReferenceItem) => {
    setIcdCode(item.code);
    setIcdDesc(item.description);
    setShowIcdDropdown(false);
    setActiveIcdIndex(0);
  };

  const checklistItems: Array<{
    key: keyof AuditChecklist;
    label: string;
    pic: PicRole;
    supportsNA?: boolean;
  }> = [
    {
      key: 'ringkasanMasukKeluar',
      label: 'Ringkasan Masuk & Keluar',
      pic: 'rekam_medis',
    },
    {
      key: 'asesmenAwalMedis24Jam',
      label: 'Asesmen Awal (<24 Jam)',
      pic: 'dokter',
    },
    {
      key: 'informedConsentLengkap',
      label: 'Informed Consent',
      pic: 'dokter',
    },
    {
      key: 'laporanOperasiAnestesi',
      label: 'Laporan Operasi & Anestesi',
      pic: 'dokter',
      supportsNA: true,
    },
    {
      key: 'resumeMedisLengkap',
      label: 'Resume Medis Pulang',
      pic: 'dokter',
    },
    {
      key: 'ttdDPJP',
      label: 'Tanda Tangan DPJP',
      pic: 'dokter',
    },
    {
      key: 'kodingAkurat',
      label: 'Validasi Kode ICD',
      pic: 'rekam_medis',
    },
  ];

  const isChecklistItemEditable = (
    key: keyof AuditChecklist,
    pic: PicRole
  ): boolean => {
    if (isReadOnly || isManajemen || isBidan) return false;
    if (auditChecklistNA[key]) return false;
    if (isRekamMedis) return true;
    if (isDokter) {
      return pic === 'dokter';
    }
    return false;
  };

  const canManageMidwiferyItem = (
    itemId: MidwiferyDocumentCategory,
    pic: PicRole
  ): boolean => {
    if (isReadOnly || isManajemen) return false;
    if (!isMidwiferyItemApplicable(selectedCategory, itemId)) return false;
    if (isRekamMedis || isBidan) return true;
    if (isDokter) {
      return pic === 'bidan_dokter';
    }
    return false;
  };

  const recomputeRecommendedStatus = (
    updatedChecklist: AuditChecklist,
    updatedMidwifery: MidwiferyRecords = midwiferyRecords,
    nextCategory: CaseCategory = selectedCategory,
    nextNA: Partial<Record<keyof AuditChecklist, boolean>> = auditChecklistNA
  ): AuditStatus => {
    return isRecordFullyComplete(
      updatedChecklist,
      updatedMidwifery,
      nextCategory,
      nextNA
    )
      ? 'lengkap'
      : 'belum_diisi';
  };

  const handleCategoryChange = (nextCategory: CaseCategory) => {
    setSelectedCategory(nextCategory);
    setStatus(
      recomputeRecommendedStatus(
        checklist,
        midwiferyRecords,
        nextCategory,
        auditChecklistNA
      )
    );
  };

  const handleToggle = (key: keyof AuditChecklist, pic: PicRole) => {
    if (!isChecklistItemEditable(key, pic)) return;
    const updated = { ...checklist, [key]: !checklist[key] };
    setChecklist(updated);
    setStatus(
      recomputeRecommendedStatus(
        updated,
        midwiferyRecords,
        selectedCategory,
        auditChecklistNA
      )
    );
  };

  const handleToggleChecklistNA = (key: keyof AuditChecklist) => {
    if (!isRekamMedis || isReadOnly) return;
    const nextValue = !auditChecklistNA[key];
    const nextNA = { ...auditChecklistNA, [key]: nextValue };
    const nextChecklist = nextValue ? { ...checklist, [key]: false } : checklist;
    setAuditChecklistNA(nextNA);
    setChecklist(nextChecklist);
    setStatus(
      recomputeRecommendedStatus(
        nextChecklist,
        midwiferyRecords,
        selectedCategory,
        nextNA
      )
    );
  };

  const handleDoctorSign = () => {
    if (!canEdit || isManajemen || isBidan) return;
    const updatedChecklist = {
      ...checklist,
      ttdDPJP: true,
      resumeMedisLengkap: true,
    };
    setChecklist(updatedChecklist);
    setStatus(
      recomputeRecommendedStatus(
        updatedChecklist,
        midwiferyRecords,
        selectedCategory,
        auditChecklistNA
      )
    );
  };

  const handleModalFilesUploaded = (newFiles: MedicalRecordFile[]) => {
    if (!canUpload) return;

    const updatedChecklist = { ...checklist };
    if (!isBidan) {
      newFiles.forEach((f) => {
        const catMeta = DOCUMENT_CATEGORIES.find((d) => d.id === f.category);
        if (
          catMeta?.checklistKey &&
          !auditChecklistNA[catMeta.checklistKey] &&
          !updatedChecklist[catMeta.checklistKey]
        ) {
          updatedChecklist[catMeta.checklistKey] = true;
        }
      });
      setChecklist(updatedChecklist);
    }

    const updatedMidwifery: MidwiferyRecords = { ...midwiferyRecords };
    let midwiferyChanged = false;
    newFiles.forEach((f) => {
      if (
        MIDWIFERY_DOCUMENT_CATEGORIES.includes(
          f.category as MidwiferyDocumentCategory
        )
      ) {
        const midCat = f.category as MidwiferyDocumentCategory;
        if (isMidwiferyItemApplicable(selectedCategory, midCat)) {
          const prevEntry = updatedMidwifery[midCat];
          updatedMidwifery[midCat] = {
            filled: true,
            updatedAt: formatAuditTimestamp(),
            updatedBy: currentUser.name,
            fields: prevEntry?.fields ?? {},
          };
          midwiferyChanged = true;
        }
      }
    });

    if (midwiferyChanged) {
      setMidwiferyRecords(updatedMidwifery);
    }

    setStatus(
      recomputeRecommendedStatus(
        updatedChecklist,
        midwiferyChanged ? updatedMidwifery : midwiferyRecords,
        selectedCategory,
        auditChecklistNA
      )
    );

    setLocalUploadedFiles((prev) => [...newFiles, ...prev]);
    if (canUserUploadToPatientRecord(currentUser.role, patient.status)) {
      onUploadFiles(patient.id, newFiles);
    }
  };

  const handleToggleMidwiferyVerified = (
    itemId: MidwiferyDocumentCategory,
    pic: PicRole
  ) => {
    if (!canManageMidwiferyItem(itemId, pic)) return;
    const existing = midwiferyRecords[itemId];
    const nextFilled = !existing?.filled;
    const nextMidwifery: MidwiferyRecords = {
      ...midwiferyRecords,
      [itemId]: {
        filled: nextFilled,
        updatedAt: formatAuditTimestamp(),
        updatedBy: isRekamMedis
          ? currentUser.name
          : existing?.updatedBy || currentUser.name,
        fields: existing?.fields ?? {},
      },
    };
    setMidwiferyRecords(nextMidwifery);
    setStatus(
      recomputeRecommendedStatus(
        checklist,
        nextMidwifery,
        selectedCategory,
        auditChecklistNA
      )
    );
  };

  const handleQuickAttachMidwiferyFile = (
    categoryId: MidwiferyDocumentCategory,
    fileList: FileList | null
  ) => {
    if (!fileList || fileList.length === 0) return;
    const isBabyIdScanByRm =
      isRekamMedis &&
      categoryId === 'identifikasi_bayi_baru_lahir' &&
      !isReadOnly &&
      isMidwiferyItemApplicable(selectedCategory, categoryId);
    const template = MIDWIFERY_TEMPLATES.find((t) => t.id === categoryId);
    const canAttachAsClinician =
      template &&
      canManageMidwiferyItem(categoryId, template.pic) &&
      (isBidan || isDokter);

    if (!isBabyIdScanByRm && !canAttachAsClinician) return;

    const now = formatAuditTimestamp().slice(0, 16);
    const created: MedicalRecordFile[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      if (f.size > 15 * 1024 * 1024) continue;
      created.push({
        id: `doc-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        fileName: f.name,
        fileSize: f.size,
        mimeType: f.type || 'application/octet-stream',
        category: categoryId,
        categoryLabel: getDocumentCategoryLabel(categoryId),
        uploadedAt: now,
        uploadedBy: currentUser.name,
        uploadedByRole: effectiveRole,
        previewUrl: URL.createObjectURL(f),
        isMockSample: false,
      });
    }

    if (created.length > 0) {
      setLocalUploadedFiles((prev) => [...created, ...prev]);

      const prevEntry = midwiferyRecords[categoryId];
      const nextMidwifery: MidwiferyRecords = {
        ...midwiferyRecords,
        [categoryId]: {
          filled: true,
          updatedAt: formatAuditTimestamp(),
          updatedBy: currentUser.name,
          fields:
            prevEntry?.fields && Object.keys(prevEntry.fields).length > 0
              ? prevEntry.fields
              : isBabyIdScanByRm
              ? {
                  namaBayi: patient.patientName.startsWith('By.')
                    ? patient.patientName
                    : `By. ${patient.patientName}`,
                  capKakiSidikJari: `Lampiran scan diunggah (${created
                    .map((f) => f.fileName)
                    .join(', ')})`,
                }
              : {},
        },
      };
      setMidwiferyRecords(nextMidwifery);
      setStatus(
        recomputeRecommendedStatus(
          checklist,
          nextMidwifery,
          selectedCategory,
          auditChecklistNA
        )
      );

      if (
        canUserUploadToPatientRecord(currentUser.role, patient.status) ||
        (currentUser.role === 'rekam_medis' &&
          categoryId === 'identifikasi_bayi_baru_lahir')
      ) {
        onUploadFiles(patient.id, created);
      }
    }
  };

  const startEditingFile = (
    file: MedicalRecordFile,
    source: 'archive' | 'midwifery' = 'archive'
  ) => {
    if (!canUserEditFile(currentUser.role, file)) return;
    setEditingFileId(file.id);
    setEditingFileSource(source);
    setEditFileName(file.fileName);
    setEditFileCategory(file.category);
    setEditFileNotes(file.notes || '');
    setReplacementFile(null);
  };

  const handleSaveEditedFile = (originalFile: MedicalRecordFile) => {
    if (!canUserEditFile(currentUser.role, originalFile) || !onUpdateFile) return;

    const nextCategory = isBidan
      ? MIDWIFERY_DOCUMENT_CATEGORIES.includes(
          editFileCategory as MidwiferyDocumentCategory
        )
        ? editFileCategory
        : originalFile.category
      : editFileCategory;

    const updatedFile: MedicalRecordFile = {
      ...originalFile,
      fileName: replacementFile
        ? replacementFile.name
        : editFileName.trim() || originalFile.fileName,
      fileSize: replacementFile ? replacementFile.size : originalFile.fileSize,
      mimeType: replacementFile
        ? replacementFile.type || originalFile.mimeType
        : originalFile.mimeType,
      category: nextCategory,
      categoryLabel: getDocumentCategoryLabel(nextCategory),
      notes: editFileNotes.trim() || undefined,
      uploadedAt: formatAuditTimestamp().slice(0, 16),
      uploadedBy: currentUser.name,
      uploadedByRole: currentUser.role,
      previewUrl: replacementFile
        ? URL.createObjectURL(replacementFile)
        : originalFile.previewUrl,
      isMockSample: replacementFile ? false : originalFile.isMockSample,
    };

    onUpdateFile(patient.id, updatedFile);
    setEditingFileId(null);
    setEditingFileSource(null);
    setReplacementFile(null);
  };

  const doctorAllowedCategories: MedicalDocumentCategory[] = [
    'resume_medis',
    'laporan_operasi_anestesi',
    'informed_consent',
    'asesmen_awal_medis',
    'hasil_penunjang',
  ];

  const bidanAllowedCategories: MedicalDocumentCategory[] =
    MIDWIFERY_DOCUMENT_CATEGORIES;

  const editableFileCategories = isBidan
    ? DOCUMENT_CATEGORIES.filter((c) =>
        MIDWIFERY_DOCUMENT_CATEGORIES.includes(
          c.id as MidwiferyDocumentCategory
        )
      )
    : DOCUMENT_CATEGORIES;

  const completeness = getCompletenessSummary(
    checklist,
    midwiferyRecords,
    selectedCategory,
    auditChecklistNA
  );

  const handleSave = () => {
    if (isReadOnly || isManajemen) return;

    const finalMidwiferyRecords = midwiferyRecords;
    const effectiveChecklist = isBidan ? patient.auditChecklist : checklist;
    const allComponentsComplete = isRecordFullyComplete(
      effectiveChecklist,
      finalMidwiferyRecords,
      selectedCategory,
      auditChecklistNA
    );
    const finalStatus: AuditStatus = allComponentsComplete
      ? isDokter || isBidan
        ? 'lengkap'
        : status
      : status === 'lengkap' || isDokter
      ? 'belum_diisi'
      : isBidan && patient.status === 'lengkap'
      ? 'belum_diisi'
      : status;

    const updatedRecord: PatientAuditRecord = {
      ...patient,
      category: selectedCategory,
      primaryICD10: isRekamMedis
        ? {
            code: icdCode.trim() || patient.primaryICD10.code,
            description: icdDesc.trim() || patient.primaryICD10.description,
          }
        : patient.primaryICD10,
      auditChecklist: effectiveChecklist,
      auditChecklistNA,
      status: finalStatus,
      reviewerNotes: isBidan ? patient.reviewerNotes : notes,
      isApproachingDeadline:
        finalStatus !== 'lengkap' && patient.deadlineHoursLeft <= 12,
      midwiferyRecords: finalMidwiferyRecords,
    };

    onSave(updatedRecord);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-[#0A1931]/45 backdrop-blur-md flex items-center justify-center p-4 z-50">
      <div className="glass-modal max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden text-xs">
        {/* Clean Header */}
        <div className="px-5 py-4 border-b border-blue-200/50 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono-numbers font-bold text-slate-900">
                {patient.rmNumber}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className={`font-semibold ${getStatusTextClass(status)}`}>
                {getStatusLabel(status)}
              </span>
              {completeness.part2Visible && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700">
                    <Baby className="w-3.5 h-3.5" />
                    Kebidanan {completeness.part2Completed}/{completeness.part2Total}
                  </span>
                </>
              )}
            </div>
            <h2 className="text-base font-bold text-slate-900 mt-0.5 truncate">
              {patient.patientName}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-blue-500/10 transition cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Role Notice (Single clean bar) */}
        {(isManajemen || isDokter || isBidan) && (
          <div
            className={`px-5 py-2 border-b text-xs flex items-center gap-2 ${
              isManajemen
                ? 'bg-indigo-500/10 border-indigo-200/60 text-indigo-950'
                : isBidan
                ? 'bg-rose-500/10 border-rose-200/60 text-rose-950'
                : isReadOnly
                ? 'bg-blue-500/[0.05] border-blue-200/50 text-slate-700'
                : 'bg-blue-500/10 border-blue-200/60 text-blue-950'
            }`}
          >
            {isManajemen ? (
              <>
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span>Mode lihat saja: tidak dapat mengubah atau upload berkas.</span>
              </>
            ) : isBidan ? (
              <>
                <Baby className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                <span>
                  Peran Bidan: unggah file dan lengkapi Asesmen Kebidanan,
                  Laporan Kelahiran, Identifikasi Bayi, dan Observasi Pasca
                  Persalinan.
                </span>
              </>
            ) : isReadOnly ? (
              <>
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Berkas sudah lengkap dan terkunci.</span>
              </>
            ) : (
              <>
                <PenTool className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Lengkapi item yang kurang atau upload dokumen, lalu klik Simpan.
                </span>
              </>
            )}
          </div>
        )}

        {/* Section Tabs (Berkas Kebidanan terintegrasi di Berkas & Ceklis) */}
        <div className="px-5 py-2.5 bg-blue-500/[0.05] border-b border-blue-200/50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 glass-segmented overflow-x-auto">
            <button
              type="button"
              onClick={() => setModalTab('form')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                modalTab === 'form'
                  ? 'bg-white/95 text-blue-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Berkas &amp; Ceklis
            </button>
            <button
              type="button"
              onClick={() => setModalTab('trail')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                modalTab === 'trail'
                  ? 'bg-white/95 text-blue-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Riwayat ({patientTrail.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 font-mono-numbers text-xs text-slate-600">
            {completeness.part2Visible && (
              <>
                <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                  <Baby className="w-3.5 h-3.5" />
                  Kebidanan {completeness.part2Completed}/{completeness.part2Total}
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
              </>
            )}
            <span>
              Medis &amp; Adm:{' '}
              <strong className="text-slate-900">
                {completeness.part1Completed}/{completeness.part1Total}
              </strong>
            </span>
          </div>
        </div>

        {/* Compact Top Bar: Kategori Kasus, Simulasi Role, & Persentase Kelengkapan */}
        {modalTab === 'form' && (
          <div className="px-5 py-2.5 bg-white/60 border-b border-blue-200/50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                  Kategori Kasus
                </span>
                <select
                  value={selectedCategory}
                  onChange={(e) =>
                    handleCategoryChange(e.target.value as CaseCategory)
                  }
                  className="px-2.5 py-1 glass-input text-xs font-semibold text-slate-800 cursor-pointer"
                >
                  {selectedCategory === 'umum' && (
                    <option value="umum">Umum</option>
                  )}
                  {CASE_CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-medium text-slate-500">
                Kelengkapan
              </span>
              <div className="w-20 h-1.5 rounded-full bg-blue-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    completeness.percentage === 100
                      ? 'bg-emerald-500'
                      : completeness.percentage >= 70
                      ? 'bg-blue-600'
                      : 'bg-amber-500'
                  }`}
                  style={{ width: `${completeness.percentage}%` }}
                />
              </div>
              <span
                className={`font-mono-numbers text-xs font-bold ${
                  completeness.percentage === 100
                    ? 'text-emerald-700'
                    : completeness.percentage >= 70
                    ? 'text-blue-700'
                    : 'text-amber-700'
                }`}
              >
                {completeness.percentage}%
              </span>
              <span className="font-mono-numbers text-[11px] text-slate-500">
                ({completeness.totalCompleted}/{completeness.totalActive})
              </span>
            </div>
          </div>
        )}

        {/* Body */}
        {modalTab === 'trail' ? (
          <div className="p-5 overflow-y-auto flex-1">
            {patientTrail.length === 0 ? (
              <p className="py-10 text-center text-slate-500 text-xs">
                Belum ada riwayat aktivitas untuk berkas ini.
              </p>
            ) : (
              <div className="divide-y divide-blue-100/70">
                {patientTrail.map((item) => (
                  <div key={item.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-slate-900">
                          {item.actorName}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-600">{item.actorRoleLabel}</span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-semibold text-blue-700">
                          {item.actionLabel}
                        </span>
                      </div>
                      <span className="font-mono-numbers text-[11px] text-slate-500">
                        {item.timestamp}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">{item.details}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="p-5 overflow-y-auto space-y-5 flex-1">
            {/* Patient Info Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-4 border-b border-blue-200/50">
              <div>
                <div className="text-[11px] text-slate-500">Ruangan</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {patient.roomWard}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Dokter (DPJP)</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {patient.dpjpName}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Diagnosis Utama</div>
                {isRekamMedis ? (
                  <div
                    ref={icdBoxRef}
                    className="relative flex items-center gap-1.5 mt-0.5"
                  >
                    <input
                      type="text"
                      value={icdCode}
                      placeholder="Kode"
                      autoComplete="off"
                      aria-label="Kode ICD-10"
                      aria-expanded={showIcdDropdown}
                      onFocus={() => {
                        setShowIcdDropdown(true);
                        setActiveIcdIndex(0);
                      }}
                      onChange={(e) => {
                        setIcdCode(e.target.value.toUpperCase());
                        setShowIcdDropdown(true);
                        setActiveIcdIndex(0);
                      }}
                      onKeyDown={(e) => {
                        if (!showIcdDropdown || icdSuggestions.length === 0) {
                          return;
                        }
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          setActiveIcdIndex((prev) =>
                            prev + 1 < icdSuggestions.length ? prev + 1 : 0
                          );
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          setActiveIcdIndex((prev) =>
                            prev - 1 >= 0 ? prev - 1 : icdSuggestions.length - 1
                          );
                        } else if (e.key === 'Enter') {
                          e.preventDefault();
                          const picked = icdSuggestions[activeIcdIndex];
                          if (picked) handleSelectIcdReference(picked);
                        } else if (e.key === 'Escape') {
                          setShowIcdDropdown(false);
                        }
                      }}
                      className="w-[72px] shrink-0 font-mono-numbers px-2 py-1 glass-input text-blue-700 font-bold text-xs uppercase"
                    />
                    <input
                      type="text"
                      value={icdDesc}
                      placeholder="Nama diagnosis..."
                      onChange={(e) => setIcdDesc(e.target.value)}
                      className="flex-1 min-w-0 px-2 py-1 glass-input text-xs"
                    />

                    {showIcdDropdown && (
                      <div
                        role="listbox"
                        aria-label="Referensi kode ICD-10"
                        className="absolute right-0 top-full mt-1.5 w-80 max-w-[calc(100vw-3rem)] bg-white/95 backdrop-blur-2xl border border-blue-200/90 rounded-xl shadow-[0_16px_40px_-10px_rgba(10,25,49,0.28)] py-1.5 z-50 overflow-hidden"
                      >
                        <div className="px-3 py-1 border-b border-blue-100/80 flex items-center justify-between text-[10.5px] font-semibold text-slate-500">
                          <span>Referensi Kode ICD-10</span>
                          <span>Klik untuk pilih</span>
                        </div>
                        {icdSuggestions.length === 0 ? (
                          <div className="px-3 py-3 text-[11px] text-slate-500 text-center">
                            Kode &ldquo;{icdCode}&rdquo; tidak ada di daftar referensi — isi diagnosis manual di sebelah kanan.
                          </div>
                        ) : (
                          <div className="max-h-52 overflow-y-auto divide-y divide-blue-50">
                            {icdSuggestions.map((item, idx) => {
                              const isHighlighted = idx === activeIcdIndex;
                              const isExact =
                                item.code.toUpperCase() ===
                                icdCode.trim().toUpperCase();
                              return (
                                <button
                                  key={item.code}
                                  type="button"
                                  role="option"
                                  aria-selected={isExact}
                                  onMouseDown={(e) => e.preventDefault()}
                                  onMouseEnter={() => setActiveIcdIndex(idx)}
                                  onClick={() => handleSelectIcdReference(item)}
                                  className={`w-full text-left px-3 py-2 flex items-start justify-between gap-2.5 transition cursor-pointer ${
                                    isHighlighted
                                      ? 'bg-blue-500/12'
                                      : 'hover:bg-blue-500/[0.06]'
                                  }`}
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono-numbers font-bold text-blue-700 text-xs shrink-0">
                                        {item.code}
                                      </span>
                                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium shrink-0">
                                        {item.category}
                                      </span>
                                    </div>
                                    <div className="text-[11.5px] font-medium text-slate-800 mt-0.5 leading-snug">
                                      {item.description}
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="font-semibold text-slate-900 mt-0.5">
                    <span className="font-mono-numbers text-blue-700 mr-1">
                      {patient.primaryICD10.code}
                    </span>
                    {patient.primaryICD10.description}
                  </div>
                )}
              </div>
            </div>

            {/* Files Section */}
            <div className="space-y-3 pb-4 border-b border-blue-200/50">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900">
                  File Lampiran ({localUploadedFiles.length})
                </h3>
              </div>

              {canUpload && (
                <DocumentUploadZone
                  currentUser={{ ...currentUser, role: effectiveRole }}
                  compact
                  defaultCategory={
                    isBidan
                      ? 'asesmen_awal_kebidanan'
                      : isDokter
                      ? 'resume_medis'
                      : 'bundel_rm'
                  }
                  allowedCategories={
                    isBidan
                      ? bidanAllowedCategories
                      : isDokter
                      ? doctorAllowedCategories
                      : undefined
                  }
                  onFilesUploaded={handleModalFilesUploaded}
                />
              )}

              {localUploadedFiles.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  Belum ada file diunggah.
                </p>
              ) : (
                <div className="divide-y divide-blue-100/70">
                  {localUploadedFiles.map((file) => {
                    const canEditThisFile =
                      canUserEditFile(effectiveRole, file) && Boolean(onUpdateFile);
                    const isEditingFile =
                      editingFileId === file.id && editingFileSource === 'archive';

                    return (
                      <div key={file.id} className="py-2 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {file.mimeType.startsWith('image/') ? (
                              <ImageIcon className="w-4 h-4 text-blue-600 shrink-0" />
                            ) : (
                              <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="font-medium text-slate-900 truncate">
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
                                setPreviewFile(file);
                                onPreviewFile?.(file, patient);
                              }}
                              className="px-2.5 py-1 glass-btn-secondary font-medium text-[11px] flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Lihat</span>
                            </button>
                            {canEditThisFile && (
                              <button
                                type="button"
                                onClick={() =>
                                  isEditingFile
                                    ? (setEditingFileId(null),
                                      setEditingFileSource(null))
                                    : startEditingFile(file, 'archive')
                                }
                                className="px-2.5 py-1 glass-btn-secondary font-medium text-[11px] text-blue-700 flex items-center gap-1 cursor-pointer"
                                title="Edit lampiran berkas"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {isEditingFile && (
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
                                  {editableFileCategories.map((cat) => (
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
                                placeholder="Tambahkan catatan revisi atau keterangan..."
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
                                    setEditingFileSource(null);
                                    setReplacementFile(null);
                                  }}
                                  className="px-2.5 py-1 glass-btn-secondary text-[11px] font-medium cursor-pointer"
                                >
                                  Batal
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveEditedFile(file)}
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

            {/* Bagian 1: Kelengkapan Berkas Medis & Administrasi */}
            <div className="space-y-3 pb-4 border-b border-blue-200/50">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-slate-900">
                    Kelengkapan Berkas Medis &amp; Administrasi
                  </h3>
                  <span className="font-mono-numbers text-[11px] font-semibold text-slate-600">
                    ({completeness.part1Completed}/{completeness.part1Total}
                    {completeness.part1NaCount > 0
                      ? ` · ${completeness.part1NaCount} N/A`
                      : ''}
                    )
                  </span>
                </div>
                {isDokter && !isReadOnly && !checklist.ttdDPJP && (
                  <button
                    type="button"
                    onClick={handleDoctorSign}
                    className="px-3 py-1.5 glass-btn-secondary text-blue-700 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Tanda Tangan DPJP</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {checklistItems.map((item) => {
                  const isNA = Boolean(auditChecklistNA[item.key]);
                  const isChecked = !isNA && checklist[item.key];
                  const editable = isChecklistItemEditable(item.key, item.pic);
                  const statusText = isNA
                    ? 'Tidak Berlaku / N/A'
                    : isChecked
                    ? 'Sudah diisi'
                    : 'Belum diisi';

                  return (
                    <div
                      key={item.key}
                      className={`min-h-[56px] rounded-xl backdrop-blur-md border px-3 py-2.5 transition-all duration-200 flex items-center justify-between gap-2.5 ${
                        isNA
                          ? 'bg-slate-100/80 border-slate-200/80 text-slate-400'
                          : isChecked
                          ? 'bg-emerald-500/10 border-emerald-300/65 text-emerald-950'
                          : 'glass-subsurface text-slate-700'
                      }`}
                    >
                      <label
                        className={`flex items-start gap-2.5 select-none min-w-0 flex-1 ${
                          editable ? 'cursor-pointer' : 'cursor-default'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={!editable}
                          onChange={() => handleToggle(item.key, item.pic)}
                          className="mt-0.5 w-4 h-4 text-blue-600 rounded border-blue-300 shrink-0 disabled:opacity-50"
                        />
                        <div className="min-w-0">
                          <div
                            className={`font-medium text-xs leading-snug truncate ${
                              isNA ? 'line-through text-slate-400' : ''
                            }`}
                          >
                            {item.label}
                          </div>
                          <div
                            className={`text-[10.5px] mt-0.5 ${
                              isNA
                                ? 'text-slate-400'
                                : isChecked
                                ? 'text-emerald-700 font-medium'
                                : 'text-slate-500'
                            }`}
                          >
                            {statusText}
                          </div>
                        </div>
                      </label>

                      {item.supportsNA && isRekamMedis && !isReadOnly && (
                        <button
                          type="button"
                          onClick={() => handleToggleChecklistNA(item.key)}
                          title="Tandai Tidak Berlaku / N/A untuk kasus non-operasi"
                          className={`px-2 py-0.5 rounded-lg text-[10.5px] font-semibold border transition shrink-0 cursor-pointer ${
                            isNA
                              ? 'bg-slate-700 text-white border-slate-700'
                              : 'bg-white/80 text-slate-600 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          N/A
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bagian 2: Berkas Kebidanan & Bayi Baru Lahir (Otomatis sembunyi untuk Kongenital / Perinatal) */}
            <AnimatePresence initial={false}>
              {completeness.part2Visible && (
                <motion.div
                  key="midwifery-section"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <div className="space-y-3 pb-4 border-b border-blue-200/50">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Baby className="w-4 h-4 text-rose-600 shrink-0" />
                        <h3 className="font-bold text-slate-900">
                          Berkas Kebidanan &amp; Bayi Baru Lahir
                        </h3>
                        <span className="font-mono-numbers text-[11px] font-semibold text-slate-600">
                          ({completeness.part2Completed}/{completeness.part2Total}
                          {completeness.part2NaCount > 0
                            ? ` · ${completeness.part2NaCount} N/A`
                            : ''}
                          )
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {MIDWIFERY_TEMPLATES.map((template) => {
                        const isApplicable = isMidwiferyItemApplicable(
                          selectedCategory,
                          template.id
                        );
                        const isFilled =
                          isApplicable &&
                          Boolean(midwiferyRecords[template.id]?.filled);
                        const fileCount = localUploadedFiles.filter(
                          (f) => f.category === template.id
                        ).length;
                        const canEditItem = canManageMidwiferyItem(
                          template.id,
                          template.pic
                        );
                        const isIdentifikasiBayi =
                          template.id === 'identifikasi_bayi_baru_lahir';
                        const canRmUploadScan =
                          isIdentifikasiBayi &&
                          isApplicable &&
                          isRekamMedis &&
                          !isReadOnly;
                        const canClinicianUpload =
                          isApplicable &&
                          !isReadOnly &&
                          ((isBidan && canEditItem) ||
                            (isDokter && canEditItem));
                        const statusText = !isApplicable
                          ? 'Tidak Berlaku / N/A'
                          : isFilled
                          ? `Sudah diisi${fileCount > 0 ? ` · ${fileCount} file` : ''}`
                          : `Belum diisi${fileCount > 0 ? ` · ${fileCount} file` : ''}`;

                        return (
                          <div
                            key={template.id}
                            className={`min-h-[56px] px-3 py-2.5 rounded-xl backdrop-blur-md border transition-all duration-200 flex items-center justify-between gap-2.5 ${
                              !isApplicable
                                ? 'bg-slate-100/80 border-slate-200/80 text-slate-400'
                                : isFilled
                                ? 'bg-emerald-500/10 border-emerald-300/65 text-emerald-950'
                                : 'glass-subsurface text-slate-700'
                            }`}
                          >
                            <label
                              className={`flex items-start gap-2.5 select-none min-w-0 flex-1 ${
                                canEditItem ? 'cursor-pointer' : 'cursor-default'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isFilled}
                                disabled={!canEditItem}
                                onChange={() =>
                                  handleToggleMidwiferyVerified(
                                    template.id,
                                    template.pic
                                  )
                                }
                                className="mt-0.5 w-4 h-4 text-blue-600 rounded border-blue-300 shrink-0 disabled:opacity-50"
                              />
                              <div className="min-w-0">
                                <div
                                  className={`font-medium text-xs leading-snug truncate ${
                                    !isApplicable
                                      ? 'line-through text-slate-400'
                                      : ''
                                  }`}
                                >
                                  {template.shortLabel}
                                </div>
                                <div
                                  className={`text-[10.5px] mt-0.5 ${
                                    !isApplicable
                                      ? 'text-slate-400'
                                      : isFilled
                                      ? 'text-emerald-700 font-medium'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  {statusText}
                                </div>
                              </div>
                            </label>

                            {isApplicable &&
                              (canRmUploadScan ? (
                                <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100/80 text-[10.5px] font-semibold cursor-pointer transition shrink-0 whitespace-nowrap">
                                  <Upload className="w-2.5 h-2.5" />
                                  <span>Upload Scan</span>
                                  <input
                                    type="file"
                                    multiple
                                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                                    onChange={(e) => {
                                      handleQuickAttachMidwiferyFile(
                                        template.id,
                                        e.target.files
                                      );
                                      e.target.value = '';
                                    }}
                                    className="hidden"
                                  />
                                </label>
                              ) : canClinicianUpload ? (
                                <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100/80 text-[10.5px] font-semibold cursor-pointer transition shrink-0 whitespace-nowrap">
                                  <Upload className="w-2.5 h-2.5" />
                                  <span>Upload</span>
                                  <input
                                    type="file"
                                    multiple
                                    accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                                    onChange={(e) => {
                                      handleQuickAttachMidwiferyFile(
                                        template.id,
                                        e.target.files
                                      );
                                      e.target.value = '';
                                    }}
                                    className="hidden"
                                  />
                                </label>
                              ) : isIdentifikasiBayi ? (
                                <span
                                  title="Hanya aktif untuk role Perekam Medis atau Bidan"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-400 border border-slate-200 text-[10.5px] font-medium cursor-not-allowed shrink-0 whitespace-nowrap"
                                >
                                  <Upload className="w-2.5 h-2.5" />
                                  <span>Upload Scan</span>
                                </span>
                              ) : null)}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Status & Notes */}
            <div className="space-y-3">
              {isRekamMedis && (
                <div>
                  <label className="block font-semibold text-slate-800 mb-1.5">
                    Status Berkas
                  </label>
                  {(() => {
                    const isAllComponentsComplete = completeness.isFullyComplete;
                    return (
                      <>
                        <div className="flex items-center gap-1 glass-segmented w-fit">
                          {(
                            [
                              { id: 'lengkap' as const, label: 'Lengkap' },
                              { id: 'belum_diisi' as const, label: 'Belum Lengkap' },
                            ] as const
                          ).map((opt) => {
                            const isDisabled =
                              opt.id === 'lengkap' && !isAllComponentsComplete;
                            const isActive =
                              opt.id === 'lengkap'
                                ? status === 'lengkap' && isAllComponentsComplete
                                : status !== 'lengkap' || !isAllComponentsComplete;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={isDisabled}
                                title={
                                  isDisabled
                                    ? 'Lengkapi seluruh komponen wajib pada Kategori Kasus ini terlebih dahulu'
                                    : undefined
                                }
                                onClick={() => {
                                  if (!isDisabled) setStatus(opt.id);
                                }}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                                  isDisabled
                                    ? 'opacity-45 cursor-not-allowed text-slate-400'
                                    : isActive
                                    ? 'bg-white/95 text-blue-950 shadow-xs cursor-pointer'
                                    : 'text-slate-600 hover:text-slate-900 cursor-pointer'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                        {!isAllComponentsComplete && (
                          <p className="text-[11px] text-amber-700 mt-1.5">
                            Status <strong>Lengkap</strong> hanya aktif jika seluruh komponen aktif ({completeness.totalCompleted}/{completeness.totalActive}) telah lengkap.
                          </p>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-800 mb-1.5">
                  Catatan
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  readOnly={isReadOnly || isBidan}
                  onChange={(e) =>
                    !isReadOnly && !isBidan && setNotes(e.target.value)
                  }
                  placeholder={
                    isReadOnly || isBidan
                      ? 'Tidak ada catatan.'
                      : 'Tulis catatan singkat...'
                  }
                  className={`w-full p-2.5 glass-input text-xs ${
                    isReadOnly || isBidan ? 'opacity-75' : ''
                  }`}
                />
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3.5 bg-blue-500/[0.05] border-t border-blue-200/50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 glass-btn-secondary text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            {isReadOnly ? 'Tutup' : 'Batal'}
          </button>
          {!isReadOnly && (
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 glass-btn-primary font-semibold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan</span>
            </button>
          )}
        </div>
      </div>

      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          patient={{
            ...patient,
            category: selectedCategory,
            auditChecklist: checklist,
            auditChecklistNA,
            midwiferyRecords,
            uploadedFiles: localUploadedFiles,
          }}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </div>
  );
};
