/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  X,
  Download,
  FileText,
  Image as ImageIcon,
  ShieldCheck,
  User,
  Calendar,
  FileCheck2,
} from 'lucide-react';
import { MedicalRecordFile, PatientAuditRecord } from '../types/medinsight';
import {
  formatFileSize,
  isMidwiferyDocumentCategory,
} from '../utils/permissions';
import { MIDWIFERY_TEMPLATES } from '../utils/midwiferyTemplates';
import { TteQrBarcode, getTteCode } from './TteQrBarcode';

interface FilePreviewModalProps {
  file: MedicalRecordFile | null;
  patient: PatientAuditRecord | null;
  onClose: () => void;
}

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({
  file,
  patient,
  onClose,
}) => {
  if (!file || !patient) return null;

  const isImage = file.mimeType.startsWith('image/') && Boolean(file.previewUrl);
  const isPdf = file.mimeType === 'application/pdf' && Boolean(file.previewUrl);

  const handleDownloadSampleSummary = () => {
    const content = [
      'MEDINSIGHT - DOKUMEN ARSIP REKAM MEDIS ELEKTRONIK',
      '====================================================',
      `Nama Berkas   : ${file.fileName}`,
      `Kategori      : ${file.categoryLabel}`,
      `No. Rekam Medis: ${patient.rmNumber}`,
      `Nama Pasien   : ${patient.patientName}`,
      `Ruang/Bangsal : ${patient.roomWard}`,
      `DPJP          : ${patient.dpjpName}`,
      `Diagnosis ICD10: ${patient.primaryICD10.code} - ${patient.primaryICD10.description}`,
      `Prosedur ICD9 : ${patient.proceduresICD9.map((p) => `${p.code} (${p.description})`).join('; ') || '-'}`,
      `Diunggah Oleh : ${file.uploadedBy} (${file.uploadedByRole})`,
      `Waktu Unggah  : ${file.uploadedAt}`,
      `Detail Klinis : ${patient.clinicalDetails || '-'}`,
      `Catatan Audit : ${patient.reviewerNotes || '-'}`,
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${file.fileName.replace(/\.[^.]+$/, '')}_ringkasan.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 bg-[#0A1931]/65 backdrop-blur-md flex items-center justify-center p-4 z-[60]">
      <div className="glass-modal max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden text-xs">
        {/* Top bar */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-[#0A1931]/95 via-[#0E2447]/95 to-[#123266]/95 backdrop-blur-xl border-b border-white/15 text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] flex items-center justify-center shrink-0 text-sky-300">
              {file.mimeType.startsWith('image/') ? (
                <ImageIcon className="w-4 h-4" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sm text-white truncate">
                {file.fileName}
              </div>
              <div className="text-[11px] text-slate-300 flex items-center gap-2 flex-wrap">
                <span>{file.categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-numbers">{formatFileSize(file.fileSize)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-numbers">{patient.rmNumber}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {file.previewUrl ? (
              <a
                href={file.previewUrl}
                download={file.fileName}
                className="px-3.5 py-1.5 glass-btn-primary font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh File</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={handleDownloadSampleSummary}
                className="px-3.5 py-1.5 glass-btn-primary font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Ringkasan</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Viewer Body */}
        <div className="flex-1 overflow-y-auto bg-gradient-to-br from-[#DCEBFF]/80 to-[#EEF5FF]/85 p-5">
          {isImage && (
            <div className="bg-white/90 border border-white rounded-xl p-3 flex flex-col items-center shadow-sm">
              <img
                src={file.previewUrl}
                alt={file.fileName}
                referrerPolicy="no-referrer"
                className="max-h-[62vh] w-auto object-contain rounded"
              />
            </div>
          )}

          {isPdf && (
            <div className="bg-white/90 border border-white rounded-xl overflow-hidden h-[64vh] shadow-sm">
              <iframe
                src={file.previewUrl}
                title={file.fileName}
                className="w-full h-full border-0"
              />
            </div>
          )}

          {!isImage && !isPdf && (
            /* Clean Hospital Document Sheet Preview for Mock/Text/Docx files */
            <div className="bg-white/95 backdrop-blur-md border border-white rounded-xl shadow-sm max-w-2xl mx-auto p-6 sm:p-8 space-y-5 text-slate-800">
              <div className="flex items-start justify-between pb-4 border-b border-slate-200">
                <div>
                  <div className="text-[11px] font-semibold text-blue-700 tracking-wide">
                    REKAM MEDIS ELEKTRONIK
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                    {file.categoryLabel}
                  </h3>
                  <div className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                    <span>File: {file.fileName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-numbers">{formatFileSize(file.fileSize)}</span>
                  </div>
                </div>
                <div className="text-right font-mono-numbers">
                  <div className="text-[11px] text-slate-500">No RM</div>
                  <div className="text-sm font-bold text-slate-900">{patient.rmNumber}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 bg-blue-500/[0.05] p-4 rounded-xl border border-blue-200/60">
                <div>
                  <div className="text-[11px] text-slate-500">Pasien</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    {patient.patientName}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {patient.age === 0 ? 'Bayi' : `${patient.age} th`} ·{' '}
                    {patient.gender === 'P' ? 'Perempuan' : 'Laki-laki'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Dokter & Ruangan</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    {patient.dpjpName}
                  </div>
                  <div className="text-[11px] text-slate-600">{patient.roomWard}</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Tanggal Masuk</div>
                  <div className="font-mono-numbers font-medium text-slate-800 mt-0.5">
                    {patient.admissionDate}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Asal Rujukan</div>
                  <div className="font-medium text-slate-800 mt-0.5">
                    {patient.referralOrigin}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 mb-1">
                    Diagnosis & Tindakan
                  </h4>
                  <div className="p-3 bg-white/85 border border-blue-200/70 rounded-xl space-y-1.5">
                    <div>
                      <span className="font-mono-numbers font-bold text-blue-700 mr-1.5">
                        {patient.primaryICD10.code}
                      </span>
                      <span className="text-slate-800 font-medium">
                        {patient.primaryICD10.description}
                      </span>
                    </div>
                    {patient.proceduresICD9.length > 0 && (
                      <div className="text-[11px] text-slate-600 pt-1 border-t border-slate-100">
                        Tindakan:{' '}
                        {patient.proceduresICD9
                          .map((p) => `${p.code} (${p.description})`)
                          .join(', ')}
                      </div>
                    )}
                  </div>
                </div>

                {patient.clinicalDetails && (
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 mb-1">
                      Ringkasan Klinis
                    </h4>
                    <p className="p-3 bg-blue-500/[0.05] border border-blue-200/60 rounded-xl text-slate-700 leading-relaxed">
                      {patient.clinicalDetails}
                    </p>
                  </div>
                )}

                {isMidwiferyDocumentCategory(file.category) &&
                  (() => {
                    const midwiferyCat = file.category;
                    const entry = patient.midwiferyRecords?.[midwiferyCat];
                    if (!entry?.filled) return null;
                    const tpl = MIDWIFERY_TEMPLATES.find(
                      (t) => t.id === midwiferyCat
                    );
                    if (!tpl) return null;
                    return (
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 mb-1">
                          Data Formulir {file.categoryLabel}
                        </h4>
                        <div className="p-3 bg-rose-50/70 border border-rose-200/70 rounded-xl space-y-2">
                          {tpl.fields.map((f) => {
                            const val = entry.fields?.[f.key];
                            if (!val) return null;
                            return (
                              <div key={f.key} className="text-xs">
                                <span className="font-semibold text-slate-800">
                                  {f.label}:{' '}
                                </span>
                                <span className="text-slate-700">{val}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                {file.notes && (
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 mb-1">
                      Catatan File
                    </h4>
                    <p className="p-3 bg-blue-50/60 border border-blue-200 rounded-lg text-slate-700">
                      {file.notes}
                    </p>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
                <div className="flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    Upload oleh <strong className="text-slate-700">{file.uploadedBy}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 font-mono-numbers">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>{file.uploadedAt}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium font-sans">
                    <FileCheck2 className="w-3.5 h-3.5" />
                    {file.isMockSample ? 'Contoh Arsip' : 'File Terupload'}
                  </span>
                </div>
              </div>

              {/* Tempat Tanda Tangan Elektronik (TTE) Dokter di Bagian Bawah Berkas */}
              <div className="pt-4 border-t border-slate-200 flex justify-end">
                {(() => {
                  const isSigned = Boolean(
                    file.doctorSignature || patient.auditChecklist.ttdDPJP
                  );
                  const signerName =
                    file.doctorSignature?.signedBy || patient.dpjpName;
                  const signedAt =
                    file.doctorSignature?.signedAt || file.uploadedAt;
                  const tteSeed = `${patient.id}-${file.id}-${signerName}`;
                  const tteCode = getTteCode(tteSeed);

                  return (
                    <div
                      className={`rounded-lg border p-3 flex items-center gap-3 min-w-[280px] max-w-sm ${
                        isSigned
                          ? 'border-slate-200 bg-slate-50/70'
                          : 'border-dashed border-slate-300 bg-slate-50/50'
                      }`}
                    >
                      <TteQrBarcode seed={tteSeed} size={68} muted={!isSigned} />
                      <div className="min-w-0 flex-1 text-left">
                        <div className="flex items-center gap-1 text-[10.5px] font-bold text-slate-700">
                          <ShieldCheck
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isSigned ? 'text-blue-600' : 'text-slate-400'
                            }`}
                          />
                          <span>Tanda Tangan Elektronik (TTE)</span>
                        </div>
                        {isSigned ? (
                          <>
                            <div className="text-[10.5px] font-semibold text-emerald-700 mt-0.5">
                              Terverifikasi · {tteCode}
                            </div>
                            <div className="text-xs font-bold text-slate-900 mt-1 truncate">
                              {signerName}
                            </div>
                            <div className="text-[10px] text-slate-500 font-mono-numbers">
                              {signedAt}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="text-[10.5px] font-medium text-amber-700 mt-0.5">
                              Menunggu TTE Dokter
                            </div>
                            <div className="text-xs font-semibold text-slate-800 mt-1 truncate">
                              {signerName}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Barcode TTE aktif setelah ditandatangani
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
