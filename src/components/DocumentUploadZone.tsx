/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { Upload, AlertCircle } from 'lucide-react';
import {
  MedicalDocumentCategory,
  MedicalRecordFile,
  UserProfile,
} from '../types/medinsight';
import {
  DOCUMENT_CATEGORIES,
  getDocumentCategoryLabel,
} from '../utils/permissions';

interface DocumentUploadZoneProps {
  currentUser: UserProfile;
  defaultCategory?: MedicalDocumentCategory;
  allowedCategories?: MedicalDocumentCategory[];
  onFilesUploaded: (files: MedicalRecordFile[]) => void;
  compact?: boolean;
}

export const DocumentUploadZone: React.FC<DocumentUploadZoneProps> = ({
  currentUser,
  defaultCategory = 'resume_medis',
  allowedCategories,
  onFilesUploaded,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedCategory, setSelectedCategory] =
    useState<MedicalDocumentCategory>(defaultCategory);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const categories = allowedCategories
    ? DOCUMENT_CATEGORIES.filter((c) => allowedCategories.includes(c.id))
    : DOCUMENT_CATEGORIES;

  const processAndUpload = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);

    const maxBytes = 15 * 1024 * 1024;
    const now = new Date();
    const formattedDate = `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(
      now.getHours()
    ).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const uploadedRecords: MedicalRecordFile[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      if (file.size > maxBytes) {
        setErrorMsg(`File "${file.name}" melebihi batas 15 MB.`);
        continue;
      }

      uploadedRecords.push({
        id: `doc-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
        category: selectedCategory,
        categoryLabel: getDocumentCategoryLabel(selectedCategory),
        uploadedAt: formattedDate,
        uploadedBy: currentUser.name,
        uploadedByRole: currentUser.role,
        previewUrl: URL.createObjectURL(file),
        isMockSample: false,
      });
    }

    if (uploadedRecords.length > 0) {
      onFilesUploaded(uploadedRecords);
    }
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <label className="text-xs font-medium text-slate-700 whitespace-nowrap shrink-0">
          Jenis File:
        </label>
        <select
          value={selectedCategory}
          onChange={(e) =>
            setSelectedCategory(e.target.value as MedicalDocumentCategory)
          }
          className="flex-1 px-2.5 py-1.5 glass-input text-xs cursor-pointer"
        >
          {categories.map((cat) => (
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
          processAndUpload(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`border border-dashed rounded-xl backdrop-blur-md transition cursor-pointer flex items-center justify-center gap-3 text-left ${
          compact ? 'px-4 py-3' : 'px-5 py-5'
        } ${
          isDragging
            ? 'border-blue-500 bg-blue-500/15'
            : 'border-blue-300/70 bg-blue-500/[0.06] hover:border-blue-500 hover:bg-blue-500/[0.11]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt"
          onChange={(e) => processAndUpload(e.target.files)}
          className="hidden"
        />
        <Upload className="w-4 h-4 text-blue-600 shrink-0" />
        <div className="text-xs">
          <span className="font-semibold text-blue-700">Pilih file</span>{' '}
          <span className="text-slate-600">
            atau seret ke sini (PDF / Gambar, maks. 15 MB)
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="p-2 rounded-xl bg-red-500/10 border border-red-300/60 text-red-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};
