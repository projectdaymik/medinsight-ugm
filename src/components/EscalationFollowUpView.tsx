/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  Baby,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Mail,
  MessageCircle,
  MessageSquare,
  Paperclip,
  PenTool,
  Plus,
  Search,
  Send,
  Stethoscope,
  X,
} from 'lucide-react';
import {
  DoctorReminder,
  FollowUpActionType,
  FollowUpEscalation,
  FollowUpStatus,
  PatientAuditRecord,
  ReminderTargetRole,
  UserProfile,
} from '../types/medinsight';
import { isClinicianTargetForUser } from '../utils/authStorage';
import { countFilledMidwiferyForms } from '../utils/midwiferyTemplates';
import {
  FOLLOW_UP_ACTION_LABELS,
  formatDeadlineCountdown,
  getAssignedMidwifeName,
  getClinicianContact,
  isReminderCompleteForPatient,
  MAX_REMINDER_LIMIT,
} from '../utils/reminderStorage';

export const SK_KEBIJAKAN_RME_ATTACHMENT = {
  title: 'SK Direktur — Kebijakan Pengisian & Batas Waktu RME',
  docNumber: '045/SK-DIR/RSIA-KI/XI/2026',
  fileName:
    'SK_Direktur_Kebijakan_Pengisian_Batas_Waktu_RME_RSIA_Kasih_Ibu.pdf',
  filePath:
    '/assets/aistudio/SK_Direktur_-_Kebijakan_Pengisian___Batas_Waktu_RME__RSIA_Kasih_Ibu__aa891a1b.pdf',
};

export interface FollowUpChannelPayload {
  escalationId?: string;
  targetRole: ReminderTargetRole;
  targetPersonName: string;
  channel: 'whatsapp' | 'email';
  recipientContact: string;
  subject?: string;
  message: string;
  rmNumbers: string[];
  attachSkPolicy?: boolean;
}

interface EscalationFollowUpViewProps {
  patients: PatientAuditRecord[];
  reminders: DoctorReminder[];
  escalations: FollowUpEscalation[];
  currentUser: UserProfile;
  canManageFollowUp: boolean;
  onOpenPatient: (patient: PatientAuditRecord) => void;
  onCreateFollowUp: (payload: {
    targetRole: ReminderTargetRole | 'both';
    targetPersonName: string;
    patientIds: string[];
    maxReminderCount: number;
    actionType: FollowUpActionType;
    escalatedTo: string;
    triggerReason: string;
    instructionNote: string;
    dueHours: number;
  }) => void;
  onUpdateFollowUpStatus: (id: string, status: FollowUpStatus) => void;
  onSubmitFollowUpResponse: (id: string, responseNote: string) => void;
  onMarkFollowUpRead: (id: string) => void;
  onSendFollowUpChannel?: (payload: FollowUpChannelPayload) => void;
}

interface PendingOverLimitGroup {
  key: string;
  targetRole: ReminderTargetRole;
  targetPersonName: string;
  items: Array<{
    patient: PatientAuditRecord;
    reminder: DoctorReminder;
  }>;
  maxReminderCount: number;
}

const DEFAULT_ESCALATION_TARGET: Record<
  ReminderTargetRole | 'both',
  Record<FollowUpActionType, string>
> = {
  dokter: {
    pembinaan_langsung: 'Kepala Instalasi Rekam Medis & KSM Terkait',
    eskalasi_komite: 'Komite Medis & Direktur Pelayanan',
    surat_peringatan: 'Direksi RS & Subkomite Mutu Profesi Medis',
    audit_khusus: 'Komite Mutu & Keselamatan Pasien (KMKP)',
  },
  bidan: {
    pembinaan_langsung: 'Kepala Ruang VK & Koordinator Kebidanan',
    eskalasi_komite: 'Komite Keperawatan-Kebidanan & Manajer Pelayanan',
    surat_peringatan: 'Direksi RS & Kepala Bidang Keperawatan-Kebidanan',
    audit_khusus: 'Tim Audit Maternal Perinatal (AMP) & KMKP',
  },
  both: {
    pembinaan_langsung: 'Kepala Instalasi RM, KSM Terkait & Kepala Ruang VK',
    eskalasi_komite: 'Komite Medis, Komite Kebidanan & Direktur Pelayanan',
    surat_peringatan: 'Direksi RS, Komite Medis & Bidang Kebidanan',
    audit_khusus: 'Tim Audit Maternal Perinatal (AMP) & KMKP',
  },
};

interface AutoComposeDraft {
  escalationId?: string;
  targetRole: ReminderTargetRole;
  targetPersonName: string;
  channel: 'whatsapp' | 'email';
  emailAddress: string;
  whatsappNumber: string;
  subject: string;
  message: string;
  rmNumbers: string[];
  patientLines: Array<{ rmNumber: string; patientName: string; note?: string }>;
  maxReminderCount: number;
  dueLabel?: string;
  actionLabel?: string;
  attachSkPolicy: boolean;
}

function buildAutoFollowUpContent(params: {
  targetRole: ReminderTargetRole;
  targetPersonName: string;
  patientLines: Array<{ rmNumber: string; patientName: string; note?: string }>;
  maxReminderCount: number;
  channel: 'whatsapp' | 'email';
  dueLabel?: string;
  actionLabel?: string;
  attachSkPolicy?: boolean;
}): { subject: string; message: string } {
  const {
    targetRole,
    targetPersonName,
    patientLines,
    maxReminderCount,
    channel,
    dueLabel,
    actionLabel,
    attachSkPolicy = true,
  } = params;
  const roleTitle = targetRole === 'bidan' ? 'Bidan' : 'Dokter (DPJP)';
  const berkasTerm =
    targetRole === 'bidan'
      ? 'berkas asuhan kebidanan & bayi baru lahir'
      : 'berkas rekam medis & TTD DPJP';

  const listText = patientLines
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.rmNumber} - ${item.patientName}${
          item.note ? ` (${item.note})` : ''
        }`
    )
    .join('\n');

  const deadlineLine = dueLabel
    ? `\nBatas waktu tindak lanjut: ${dueLabel}.`
    : '';
  const actionLine = actionLabel ? `\nStatus tindak lanjut: ${actionLabel}.` : '';
  const skAttachmentLine = attachSkPolicy
    ? `\nLampiran: SK Direktur No. ${SK_KEBIJAKAN_RME_ATTACHMENT.docNumber} (Kebijakan Pengisian & Batas Waktu Kelengkapan RME ≤1×24 jam).`
    : '';

  const subject = `[Undangan Rapat Tindak Lanjut >2x Reminder] Keterlambatan Pengisian Berkas ${
    targetRole === 'bidan' ? 'Kebidanan' : 'Rekam Medis'
  } - ${targetPersonName}`;

  if (channel === 'whatsapp') {
    const message =
      `Yth. ${targetPersonName} (${roleTitle}),\n\n` +
      `Sehubungan dengan keterlambatan pengisian ${patientLines.length} ${berkasTerm} yang telah melewati batas ${MAX_REMINDER_LIMIT}x reminder (reminder ke-${maxReminderCount}), kami mengundang ${
        targetRole === 'bidan' ? 'Ibu Bidan' : 'Dokter'
      } untuk menghadiri rapat rencana tindak lanjut pada:\n\n` +
      `Agenda: Rapat Rencana Tindak Lanjut Keterlambatan Pengisian Berkas\n` +
      `Hari/Tanggal: Besok (Hari Kerja Berikutnya)\n` +
      `Waktu: 09.00 WIB - selesai\n` +
      `Tempat: Ruang Rapat Komite Mutu & Instalasi Rekam Medis\n\n` +
      `Daftar berkas terkait:\n` +
      `${listText}\n` +
      `${actionLine}${deadlineLine}${skAttachmentLine}\n\n` +
      `Mohon kehadiran dan tindak lanjut pengisian berkas melalui aplikasi MedInsight sesuai ketentuan SK Kebijakan RME sebelum rapat berlangsung. Terima kasih.`;

    return { subject, message };
  }

  const message =
    `Yth. ${targetPersonName},\n\n` +
    `Dengan hormat,\n` +
    `Sehubungan dengan adanya keterlambatan pengisian pada ${patientLines.length} ${berkasTerm} yang telah melewati batas ${MAX_REMINDER_LIMIT}x reminder (mencapai reminder ke-${maxReminderCount}), bersama ini kami mengundang ${
      targetRole === 'bidan' ? 'Ibu Bidan' : 'Dokter'
    } untuk menghadiri rapat rencana tindak lanjut:\n\n` +
    `Agenda: Rapat Rencana Tindak Lanjut Keterlambatan Pengisian Berkas\n` +
    `Hari/Tanggal: Besok (Hari Kerja Berikutnya)\n` +
    `Waktu: 09.00 WIB - selesai\n` +
    `Tempat: Ruang Rapat Komite Mutu & Instalasi Rekam Medis\n\n` +
    `Daftar berkas yang belum lengkap:\n` +
    `${listText}\n` +
    `${actionLine}${deadlineLine}${skAttachmentLine}\n\n` +
    `Mohon kesediaan untuk hadir serta segera melengkapi berkas tersebut melalui sistem MedInsight sesuai SK Direktur No. ${SK_KEBIJAKAN_RME_ATTACHMENT.docNumber} sebelum rapat dilaksanakan.\n\n` +
    `Hormat kami,\nInstalasi Rekam Medis & Komite Mutu RS`;

  return { subject, message };
}

export const EscalationFollowUpView: React.FC<EscalationFollowUpViewProps> = ({
  patients,
  reminders,
  escalations,
  currentUser,
  canManageFollowUp,
  onOpenPatient,
  onCreateFollowUp,
  onUpdateFollowUpStatus,
  onSubmitFollowUpResponse,
  onMarkFollowUpRead,
  onSendFollowUpChannel,
}) => {
  const isClinician =
    currentUser.role === 'dokter' || currentUser.role === 'bidan';

  const [roleFilter, setRoleFilter] = useState<'all' | ReminderTargetRole>(
    currentUser.role === 'dokter'
      ? 'dokter'
      : currentUser.role === 'bidan'
      ? 'bidan'
      : 'all'
  );
  const [statusFilter, setStatusFilter] = useState<'active' | 'done'>('active');
  const [search, setSearch] = useState('');

  // Simple create modal (from >2x reminder group)
  const [creatingGroup, setCreatingGroup] =
    useState<PendingOverLimitGroup | null>(null);
  const [creatingTargetRole, setCreatingTargetRole] = useState<
    ReminderTargetRole | 'both'
  >('dokter');
  const [actionType, setActionType] =
    useState<FollowUpActionType>('eskalasi_komite');
  const [escalatedTo, setEscalatedTo] = useState('');
  const [dueHours, setDueHours] = useState(24);
  const [instructionNote, setInstructionNote] = useState('');

  // Proactive direct follow-up modal (for Manajemen to send to Dokter, Bidan, or Both)
  const [isDirectModalOpen, setIsDirectModalOpen] = useState(false);
  const [directTargetRole, setDirectTargetRole] = useState<
    ReminderTargetRole | 'both'
  >('bidan');
  const [directSelectedPatientIds, setDirectSelectedPatientIds] = useState<
    string[]
  >([]);
  const [directActionType, setDirectActionType] =
    useState<FollowUpActionType>('pembinaan_langsung');
  const [directEscalatedTo, setDirectEscalatedTo] = useState(
    DEFAULT_ESCALATION_TARGET.bidan.pembinaan_langsung
  );
  const [directDueHours, setDirectDueHours] = useState(24);
  const [directInstructionNote, setDirectInstructionNote] = useState('');
  const [directSearch, setDirectSearch] = useState('');

  // Instant automatic Email / WhatsApp modal
  const [composeDraft, setComposeDraft] = useState<AutoComposeDraft | null>(
    null
  );

  // Inline response box for Dokter / Bidan
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [responseDraft, setResponseDraft] = useState('');

  const patientsById = useMemo(() => {
    const map = new Map<string, PatientAuditRecord>();
    patients.forEach((p) => map.set(p.id, p));
    return map;
  }, [patients]);

  // Reminders >2x that aren't already covered by an active escalation
  const unescalatedGroups = useMemo(() => {
    const map = new Map<string, PendingOverLimitGroup>();

    reminders.forEach((rem) => {
      if (rem.reminderCount <= MAX_REMINDER_LIMIT) return;
      const pt = patientsById.get(rem.patientId);
      if (!pt || isReminderCompleteForPatient(rem, pt)) return;

      if (
        isClinician &&
        !isClinicianTargetForUser(currentUser, rem.targetRole, rem.targetName)
      ) {
        return;
      }

      const alreadyCovered = escalations.some(
        (esc) =>
          esc.status !== 'Selesai' &&
          esc.targetRole === rem.targetRole &&
          esc.targetPersonName.toLowerCase() === rem.targetName.toLowerCase() &&
          esc.patientIds.includes(rem.patientId)
      );
      if (alreadyCovered) return;

      const key = `${rem.targetRole}::${rem.targetName.toLowerCase()}`;
      const existing = map.get(key);
      if (existing) {
        existing.items.push({ patient: pt, reminder: rem });
        existing.maxReminderCount = Math.max(
          existing.maxReminderCount,
          rem.reminderCount
        );
      } else {
        map.set(key, {
          key,
          targetRole: rem.targetRole,
          targetPersonName: rem.targetName,
          items: [{ patient: pt, reminder: rem }],
          maxReminderCount: rem.reminderCount,
        });
      }
    });

    return Array.from(map.values()).filter((g) => {
      const matchRole = roleFilter === 'all' || g.targetRole === roleFilter;
      const q = search.toLowerCase().trim();
      const matchSearch =
        !q ||
        g.targetPersonName.toLowerCase().includes(q) ||
        g.items.some(
          (i) =>
            i.patient.patientName.toLowerCase().includes(q) ||
            i.patient.rmNumber.toLowerCase().includes(q)
        );
      return matchRole && matchSearch;
    });
  }, [
    reminders,
    patientsById,
    escalations,
    isClinician,
    currentUser,
    roleFilter,
    search,
  ]);

  const scopedEscalations = useMemo(() => {
    const q = search.toLowerCase().trim();
    return escalations.filter((esc) => {
      if (isClinician) {
        if (
          !isClinicianTargetForUser(
            currentUser,
            esc.targetRole,
            esc.targetPersonName
          )
        ) {
          return false;
        }
      } else if (roleFilter !== 'all' && esc.targetRole !== roleFilter) {
        return false;
      }

      if (statusFilter === 'active' && esc.status === 'Selesai') return false;
      if (statusFilter === 'done' && esc.status !== 'Selesai') return false;

      if (!q) return true;
      return (
        esc.targetPersonName.toLowerCase().includes(q) ||
        esc.rmNumbers.some((rm) => rm.toLowerCase().includes(q)) ||
        esc.patientNames.some((n) => n.toLowerCase().includes(q))
      );
    });
  }, [escalations, isClinician, currentUser, roleFilter, statusFilter, search]);

  const summaryCounts = useMemo(() => {
    const visibleEsc = isClinician
      ? escalations.filter((esc) =>
          isClinicianTargetForUser(
            currentUser,
            esc.targetRole,
            esc.targetPersonName
          )
        )
      : escalations;

    const activeList = visibleEsc.filter((e) => e.status !== 'Selesai');
    const doneList = visibleEsc.filter((e) => e.status === 'Selesai');
    const needFollowUpCount = activeList.length + unescalatedGroups.length;
    const totalFilesPending = new Set([
      ...activeList.flatMap((e) => e.patientIds),
      ...unescalatedGroups.flatMap((g) => g.items.map((i) => i.patient.id)),
    ]).size;

    return {
      needFollowUpCount,
      totalFilesPending,
      doneCount: doneList.length,
    };
  }, [escalations, unescalatedGroups, isClinician, currentUser]);

  const getDefaultInstructionForRole = (
    role: ReminderTargetRole | 'both',
    count: number
  ) => {
    if (role === 'bidan') {
      return `Mohon segera melengkapi ${count} berkas kebidanan yang melewati batas 2x reminder.`;
    }
    if (role === 'both') {
      return `Mohon koordinasi Dokter DPJP dan Bidan untuk segera melengkapi ${count} berkas rekam medis & kebidanan terkait.`;
    }
    return `Mohon segera melengkapi ${count} berkas rekam medis & TTD DPJP yang melewati batas 2x reminder.`;
  };

  const openCreateModal = (group: PendingOverLimitGroup) => {
    const defaultAction: FollowUpActionType =
      group.items.length >= 2 || group.maxReminderCount >= 4
        ? 'eskalasi_komite'
        : 'pembinaan_langsung';
    setCreatingGroup(group);
    setCreatingTargetRole(group.targetRole);
    setActionType(defaultAction);
    setEscalatedTo(DEFAULT_ESCALATION_TARGET[group.targetRole][defaultAction]);
    setDueHours(24);
    setInstructionNote(
      getDefaultInstructionForRole(group.targetRole, group.items.length)
    );
  };

  const handleSubmitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!creatingGroup) return;

    const firstPatient = creatingGroup.items[0]?.patient;
    const personName =
      creatingTargetRole === 'both' && firstPatient
        ? `${firstPatient.dpjpName} & ${getAssignedMidwifeName(firstPatient)}`
        : creatingGroup.targetPersonName;

    onCreateFollowUp({
      targetRole: creatingTargetRole,
      targetPersonName: personName,
      patientIds: creatingGroup.items.map((i) => i.patient.id),
      maxReminderCount: creatingGroup.maxReminderCount,
      actionType,
      escalatedTo:
        escalatedTo.trim() ||
        DEFAULT_ESCALATION_TARGET[creatingTargetRole][actionType],
      triggerReason: `${creatingGroup.items.length} berkas belum lengkap melewati batas 2x reminder (maks ${creatingGroup.maxReminderCount}x).`,
      instructionNote: instructionNote.trim(),
      dueHours,
    });
    setCreatingGroup(null);
  };

  const getEligiblePatientsForRole = (role: ReminderTargetRole | 'both') => {
    return patients.filter((p) => {
      const doctorIncomplete = p.status !== 'lengkap';
      const bidanIncomplete =
        countFilledMidwiferyForms(p.midwiferyRecords) < 4;
      if (role === 'dokter') return doctorIncomplete;
      if (role === 'bidan') return bidanIncomplete;
      return doctorIncomplete || bidanIncomplete;
    });
  };

  const openDirectCreateModal = (
    initialRole: ReminderTargetRole | 'both' = 'bidan'
  ) => {
    const eligible = getEligiblePatientsForRole(initialRole);
    const defaultAction: FollowUpActionType = 'pembinaan_langsung';
    setDirectTargetRole(initialRole);
    setDirectSelectedPatientIds(eligible.length > 0 ? [eligible[0].id] : []);
    setDirectActionType(defaultAction);
    setDirectEscalatedTo(DEFAULT_ESCALATION_TARGET[initialRole][defaultAction]);
    setDirectDueHours(24);
    setDirectSearch('');
    setDirectInstructionNote(
      initialRole === 'bidan'
        ? 'Mohon Bidan segera melengkapi 4 formulir asuhan kebidanan & identifikasi bayi baru lahir sesuai batas waktu.'
        : initialRole === 'both'
        ? 'Mohon Dokter DPJP dan Bidan segera berkoordinasi melengkapi berkas rekam medis & asuhan kebidanan pasien terkait.'
        : 'Mohon Dokter DPJP segera melengkapi berkas rekam medis dan pengesahan TTD elektronik.'
    );
    setIsDirectModalOpen(true);
  };

  const handleDirectRoleChange = (nextRole: ReminderTargetRole | 'both') => {
    const eligible = getEligiblePatientsForRole(nextRole);
    const eligibleIds = new Set(eligible.map((p) => p.id));
    const keptIds = directSelectedPatientIds.filter((id) =>
      eligibleIds.has(id)
    );
    setDirectTargetRole(nextRole);
    setDirectSelectedPatientIds(
      keptIds.length > 0 ? keptIds : eligible.length > 0 ? [eligible[0].id] : []
    );
    setDirectEscalatedTo(
      DEFAULT_ESCALATION_TARGET[nextRole][directActionType]
    );
    setDirectInstructionNote(
      nextRole === 'bidan'
        ? 'Mohon Bidan segera melengkapi 4 formulir asuhan kebidanan & identifikasi bayi baru lahir sesuai batas waktu.'
        : nextRole === 'both'
        ? 'Mohon Dokter DPJP dan Bidan segera berkoordinasi melengkapi berkas rekam medis & asuhan kebidanan pasien terkait.'
        : 'Mohon Dokter DPJP segera melengkapi berkas rekam medis dan pengesahan TTD elektronik.'
    );
  };

  const handleSubmitDirectCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (directSelectedPatientIds.length === 0) return;
    const selectedPatients = patients.filter((p) =>
      directSelectedPatientIds.includes(p.id)
    );
    if (selectedPatients.length === 0) return;

    const firstPt = selectedPatients[0];
    const targetPersonName =
      directTargetRole === 'bidan'
        ? getAssignedMidwifeName(firstPt)
        : directTargetRole === 'dokter'
        ? firstPt.dpjpName
        : `${firstPt.dpjpName} & ${getAssignedMidwifeName(firstPt)}`;

    const maxRem = selectedPatients.reduce((acc, pt) => {
      const matching = reminders.filter(
        (r) =>
          r.patientId === pt.id &&
          (directTargetRole === 'both' || r.targetRole === directTargetRole)
      );
      const localMax = matching.reduce(
        (m, r) => Math.max(m, r.reminderCount),
        0
      );
      return Math.max(acc, localMax);
    }, 0);

    onCreateFollowUp({
      targetRole: directTargetRole,
      targetPersonName,
      patientIds: selectedPatients.map((p) => p.id),
      maxReminderCount: maxRem,
      actionType: directActionType,
      escalatedTo:
        directEscalatedTo.trim() ||
        DEFAULT_ESCALATION_TARGET[directTargetRole][directActionType],
      triggerReason: `Tindak lanjut langsung dari Manajemen untuk ${selectedPatients.length} berkas belum lengkap.`,
      instructionNote: directInstructionNote.trim(),
      dueHours: directDueHours,
    });
    setIsDirectModalOpen(false);
  };

  const isPatientDoneForRole = (
    patient: PatientAuditRecord | undefined,
    role: ReminderTargetRole
  ) => {
    if (!patient) return true;
    return role === 'bidan'
      ? countFilledMidwiferyForms(patient.midwiferyRecords) >= 4
      : patient.status === 'lengkap';
  };

  const openChannelComposeForGroup = (
    group: PendingOverLimitGroup,
    channel: 'whatsapp' | 'email'
  ) => {
    const contact = getClinicianContact(
      group.targetRole,
      group.targetPersonName
    );
    const patientLines = group.items.map(({ patient, reminder }) => ({
      rmNumber: patient.rmNumber,
      patientName: patient.patientName,
      note: `${reminder.reminderCount}x reminder`,
    }));
    const generated = buildAutoFollowUpContent({
      targetRole: group.targetRole,
      targetPersonName: group.targetPersonName,
      patientLines,
      maxReminderCount: group.maxReminderCount,
      channel,
      attachSkPolicy: true,
    });
    setComposeDraft({
      targetRole: group.targetRole,
      targetPersonName: group.targetPersonName,
      channel,
      emailAddress: contact.email,
      whatsappNumber: contact.whatsapp,
      subject: generated.subject,
      message: generated.message,
      rmNumbers: patientLines.map((p) => p.rmNumber),
      patientLines,
      maxReminderCount: group.maxReminderCount,
      attachSkPolicy: true,
    });
  };

  const openChannelComposeForEscalation = (
    esc: FollowUpEscalation,
    channel: 'whatsapp' | 'email'
  ) => {
    const contact = getClinicianContact(esc.targetRole, esc.targetPersonName);
    const patientLines = esc.patientIds
      .map((pid, idx) => {
        const pt = patientsById.get(pid);
        const done = isPatientDoneForRole(pt, esc.targetRole);
        if (done) return null;
        return {
          rmNumber: pt?.rmNumber || esc.rmNumbers[idx] || pid,
          patientName: pt?.patientName || esc.patientNames[idx] || '-',
          note: `${esc.maxReminderCount}x reminder`,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const effectiveLines =
      patientLines.length > 0
        ? patientLines
        : esc.rmNumbers.map((rm, idx) => ({
            rmNumber: rm,
            patientName: esc.patientNames[idx] || '-',
            note: `${esc.maxReminderCount}x reminder`,
          }));

    const generated = buildAutoFollowUpContent({
      targetRole: esc.targetRole,
      targetPersonName: esc.targetPersonName,
      patientLines: effectiveLines,
      maxReminderCount: esc.maxReminderCount,
      channel,
      dueLabel: esc.dueAt,
      actionLabel: FOLLOW_UP_ACTION_LABELS[esc.actionType],
      attachSkPolicy: true,
    });

    setComposeDraft({
      escalationId: esc.id,
      targetRole: esc.targetRole,
      targetPersonName: esc.targetPersonName,
      channel,
      emailAddress: contact.email,
      whatsappNumber: contact.whatsapp,
      subject: generated.subject,
      message: generated.message,
      rmNumbers: effectiveLines.map((p) => p.rmNumber),
      patientLines: effectiveLines,
      maxReminderCount: esc.maxReminderCount,
      dueLabel: esc.dueAt,
      actionLabel: FOLLOW_UP_ACTION_LABELS[esc.actionType],
      attachSkPolicy: true,
    });
  };

  const handleSwitchComposeChannel = (nextChannel: 'whatsapp' | 'email') => {
    if (!composeDraft || composeDraft.channel === nextChannel) return;
    const generated = buildAutoFollowUpContent({
      targetRole: composeDraft.targetRole,
      targetPersonName: composeDraft.targetPersonName,
      patientLines: composeDraft.patientLines,
      maxReminderCount: composeDraft.maxReminderCount,
      channel: nextChannel,
      dueLabel: composeDraft.dueLabel,
      actionLabel: composeDraft.actionLabel,
      attachSkPolicy: composeDraft.attachSkPolicy,
    });
    setComposeDraft({
      ...composeDraft,
      channel: nextChannel,
      subject: generated.subject,
      message: generated.message,
    });
  };

  const handleToggleComposeSkAttachment = (checked: boolean) => {
    if (!composeDraft) return;
    const generated = buildAutoFollowUpContent({
      targetRole: composeDraft.targetRole,
      targetPersonName: composeDraft.targetPersonName,
      patientLines: composeDraft.patientLines,
      maxReminderCount: composeDraft.maxReminderCount,
      channel: composeDraft.channel,
      dueLabel: composeDraft.dueLabel,
      actionLabel: composeDraft.actionLabel,
      attachSkPolicy: checked,
    });
    setComposeDraft({
      ...composeDraft,
      attachSkPolicy: checked,
      message: generated.message,
    });
  };

  const handleSendComposeMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeDraft || !onSendFollowUpChannel) return;
    const recipientContact =
      composeDraft.channel === 'whatsapp'
        ? composeDraft.whatsappNumber
        : composeDraft.emailAddress;
    onSendFollowUpChannel({
      escalationId: composeDraft.escalationId,
      targetRole: composeDraft.targetRole,
      targetPersonName: composeDraft.targetPersonName,
      channel: composeDraft.channel,
      recipientContact,
      subject:
        composeDraft.channel === 'email' ? composeDraft.subject : undefined,
      message: composeDraft.message,
      rmNumbers: composeDraft.rmNumbers,
      attachSkPolicy: composeDraft.attachSkPolicy,
    });
    setComposeDraft(null);
  };

  return (
    <div className="space-y-5">
      {/* Simple Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-blue-200/60 gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Tindak Lanjut Berkas (&gt;2x Reminder)
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            {isClinician
              ? 'Daftar berkas Anda yang melewati 2x reminder. Klik berkas untuk langsung melengkapi.'
              : 'Pantau dan tindak lanjuti Dokter maupun Bidan yang memiliki berkas belum lengkap setelah >2x reminder.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {canManageFollowUp && (
            <button
              type="button"
              onClick={() => openDirectCreateModal('bidan')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 glass-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Kirim Tindak Lanjut</span>
            </button>
          )}
          <div className="flex items-center gap-1 glass-segmented">
            <button
              type="button"
              onClick={() => setStatusFilter('active')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition whitespace-nowrap ${
                statusFilter === 'active'
                  ? 'bg-white/95 text-blue-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Perlu Tindak Lanjut ({summaryCounts.needFollowUpCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('done')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition whitespace-nowrap ${
                statusFilter === 'done'
                  ? 'bg-white/95 text-blue-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Selesai ({summaryCounts.doneCount})
            </button>
          </div>
        </div>
      </div>

      {/* 3 Simple Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-panel p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-600">
              {isClinician ? 'Tindak Lanjut Aktif' : 'Dokter & Bidan Aktif'}
            </div>
            <div className="text-2xl font-bold text-slate-900 font-mono-numbers mt-1">
              {summaryCounts.needFollowUpCount}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-red-500/12 border border-red-300/50 flex items-center justify-center shrink-0">
            <AlertOctagon className="w-4 h-4 text-red-600" />
          </div>
        </div>

        <div className="glass-panel p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-600">
              Berkas Belum Lengkap
            </div>
            <div className="text-2xl font-bold text-amber-700 font-mono-numbers mt-1">
              {summaryCounts.totalFilesPending}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-500/12 border border-amber-300/50 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
        </div>

        <div className="glass-panel p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-600">
              Tindak Lanjut Selesai
            </div>
            <div className="text-2xl font-bold text-emerald-700 font-mono-numbers mt-1">
              {summaryCounts.doneCount}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/12 border border-emerald-300/50 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
        </div>
      </div>

      {/* Simple Search & Role Filter */}
      <div className="glass-panel p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama dokter, bidan, atau No RM..."
            className="w-full pl-9 pr-3 py-1.5 text-xs glass-input"
          />
        </div>

        {!isClinician && (
          <div className="flex items-center gap-1 glass-segmented self-start sm:self-auto">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'dokter', label: 'Dokter' },
                { id: 'bidan', label: 'Bidan' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRoleFilter(opt.id)}
                className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition whitespace-nowrap ${
                  roleFilter === opt.id
                    ? 'bg-white/95 text-blue-950 font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Unified Clean List */}
      <div className="space-y-3">
        {/* Pending >2x Reminder Groups Not Yet Escalated */}
        {statusFilter === 'active' &&
          unescalatedGroups.map((group) => {
            const isDokter = group.targetRole === 'dokter';
            return (
              <div
                key={group.key}
                className="glass-panel p-4 sm:p-5 border-amber-300/75 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                        isDokter
                          ? 'bg-emerald-500/12 border-emerald-300/60 text-emerald-700'
                          : 'bg-rose-500/12 border-rose-300/60 text-rose-700'
                      }`}
                    >
                      {isDokter ? (
                        <Stethoscope className="w-4 h-4" />
                      ) : (
                        <Baby className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-900">
                          {group.targetPersonName}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-red-100 text-red-700 border border-red-200 text-[10.5px] font-bold font-mono-numbers">
                          {group.items.length} Berkas · {group.maxReminderCount}x
                          Reminder
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        {isDokter ? 'Dokter (DPJP)' : 'Bidan'} · Melebihi batas 2x
                        reminder, siap dibuatkan tindak lanjut resmi.
                      </p>
                    </div>
                  </div>

                  {!isClinician && (
                    <div className="flex items-center flex-wrap gap-1.5 justify-end shrink-0 self-end sm:self-start">
                      <button
                        type="button"
                        onClick={() =>
                          openChannelComposeForGroup(group, 'email')
                        }
                        title={`Kirim Email tindak lanjut ke ${group.targetPersonName}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-blue-200/90 bg-white/90 hover:bg-blue-50 text-blue-700 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Email</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openChannelComposeForGroup(group, 'whatsapp')
                        }
                        title={`Kirim WhatsApp tindak lanjut ke ${group.targetPersonName}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-emerald-300/80 bg-emerald-50/90 hover:bg-emerald-600 hover:text-white text-emerald-700 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </button>
                      {canManageFollowUp && (
                        <button
                          type="button"
                          onClick={() => openCreateModal(group)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 glass-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Buat Tindak Lanjut</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {group.items.map(({ patient, reminder }) => (
                    <button
                      key={reminder.id}
                      type="button"
                      onClick={() => onOpenPatient(patient)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-subsurface hover:border-blue-400 text-xs font-medium text-slate-800 cursor-pointer transition"
                    >
                      <span className="font-mono-numbers font-bold text-slate-900">
                        {patient.rmNumber}
                      </span>
                      <span className="text-slate-600">· {patient.patientName}</span>
                      <span className="text-[10.5px] font-bold text-red-700 font-mono-numbers">
                        ({reminder.reminderCount}x)
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}

        {/* Formal Tindak Lanjut Cards */}
        {scopedEscalations.map((esc) => {
          const isDokter = esc.targetRole === 'dokter';
          const isDone = esc.status === 'Selesai';
          const countdown = formatDeadlineCountdown(esc.dueAtIso);
          const isTargetUser =
            isClinician &&
            isClinicianTargetForUser(
              currentUser,
              esc.targetRole,
              esc.targetPersonName
            );

          const firstIncompletePatient = esc.patientIds
            .map((id) => patientsById.get(id))
            .find((pt) => pt && !isPatientDoneForRole(pt, esc.targetRole));

          return (
            <div key={esc.id} className="glass-panel p-4 sm:p-5 space-y-3.5">
              {/* Top Row: Person + Simple Status + Top-Right Email/WhatsApp & CTA */}
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border mt-0.5 ${
                      isDokter
                        ? 'bg-emerald-500/12 border-emerald-300/60 text-emerald-700'
                        : 'bg-rose-500/12 border-rose-300/60 text-rose-700'
                    }`}
                  >
                    {isDokter ? (
                      <Stethoscope className="w-4 h-4" />
                    ) : (
                      <Baby className="w-4 h-4" />
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-slate-900">
                        {esc.targetPersonName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${
                          isDone
                            ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                            : esc.status === 'Dalam Tindak Lanjut'
                            ? 'bg-amber-100 text-amber-800 border-amber-200'
                            : 'bg-red-100 text-red-700 border-red-200'
                        }`}
                      >
                        {esc.status}
                      </span>
                      {esc.lastNotifiedChannel && esc.lastNotifiedAt && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                          Terkirim via{' '}
                          {esc.lastNotifiedChannel === 'whatsapp'
                            ? 'WhatsApp'
                            : 'Email'}
                          {esc.lastNotifiedWithSk ? ' (+ SK Kebijakan RME)' : ''}{' '}
                          · {esc.lastNotifiedAt}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-600 flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-blue-800">
                        {FOLLOW_UP_ACTION_LABELS[esc.actionType]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Ke {esc.escalatedTo}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono-numbers font-semibold ${
                          isDone
                            ? 'text-emerald-700'
                            : countdown.isOverdue
                            ? 'text-red-700'
                            : 'text-slate-700'
                        }`}
                      >
                        {isDone
                          ? `Selesai ${esc.resolvedAt || ''}`
                          : countdown.label}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Top-Right Email, WhatsApp & Role Action Buttons */}
                <div className="flex items-center flex-wrap gap-1.5 justify-end shrink-0 self-end md:self-start">
                  {!isClinician && !isDone && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          openChannelComposeForEscalation(esc, 'email')
                        }
                        title={`Kirim Email tindak lanjut ke ${esc.targetPersonName}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-blue-200/90 bg-white/90 hover:bg-blue-50 text-blue-700 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Email</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openChannelComposeForEscalation(esc, 'whatsapp')
                        }
                        title={`Kirim WhatsApp tindak lanjut ke ${esc.targetPersonName}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-emerald-300/80 bg-emerald-50/90 hover:bg-emerald-600 hover:text-white text-emerald-700 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </button>
                    </>
                  )}

                  {isTargetUser && !isDone && (
                    <>
                      {firstIncompletePatient && (
                        <button
                          type="button"
                          onClick={() => {
                            onMarkFollowUpRead(esc.id);
                            onOpenPatient(firstIncompletePatient);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 glass-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          <PenTool className="w-3.5 h-3.5" />
                          <span>Lengkapi Berkas</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onMarkFollowUpRead(esc.id);
                          setRespondingId(
                            respondingId === esc.id ? null : esc.id
                          );
                          setResponseDraft(esc.responseNote || '');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 glass-btn-secondary text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>
                          {esc.responseNote ? 'Edit Tanggapan' : 'Tanggapi'}
                        </span>
                      </button>
                    </>
                  )}

                  {canManageFollowUp &&
                    (!isDone ? (
                      <button
                        type="button"
                        onClick={() => onUpdateFollowUpStatus(esc.id, 'Selesai')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Tandai Selesai</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateFollowUpStatus(esc.id, 'Dalam Tindak Lanjut')
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 glass-btn-secondary text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
                      >
                        <span>Buka Kembali</span>
                      </button>
                    ))}
                </div>
              </div>

              {/* Patient File Chips */}
              <div className="flex flex-wrap gap-2">
                {esc.patientIds.map((pid, idx) => {
                  const pt = patientsById.get(pid);
                  const rmNum = pt?.rmNumber || esc.rmNumbers[idx] || pid;
                  const ptName = pt?.patientName || esc.patientNames[idx] || '-';
                  const done = isPatientDoneForRole(pt, esc.targetRole);

                  return (
                    <button
                      key={pid}
                      type="button"
                      disabled={!pt}
                      onClick={() => pt && onOpenPatient(pt)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
                        done
                          ? 'bg-emerald-50/90 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                          : 'bg-white/85 border-blue-200/80 text-slate-800 hover:border-blue-500 hover:text-blue-700'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          done ? 'bg-emerald-500' : 'bg-red-500'
                        }`}
                      />
                      <span className="font-mono-numbers font-bold">
                        {rmNum}
                      </span>
                      <span>· {ptName}</span>
                    </button>
                  );
                })}
              </div>

              {/* Response Note */}
              {esc.responseNote && (
                <div className="px-3.5 py-2.5 rounded-xl bg-blue-500/[0.06] border border-blue-200/70 text-xs text-slate-700">
                  <span className="font-semibold text-blue-900">
                    Tanggapan {isDokter ? 'Dokter' : 'Bidan'}:{' '}
                  </span>
                  {esc.responseNote}
                </div>
              )}

              {/* Simple Inline Response Box */}
              {respondingId === esc.id && isTargetUser && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!responseDraft.trim()) return;
                    onSubmitFollowUpResponse(esc.id, responseDraft.trim());
                    setRespondingId(null);
                  }}
                  className="flex flex-col sm:flex-row gap-2 pt-1"
                >
                  <input
                    type="text"
                    required
                    value={responseDraft}
                    onChange={(e) => setResponseDraft(e.target.value)}
                    placeholder="Tulis tanggapan atau estimasi waktu selesai..."
                    className="flex-1 px-3 py-2 glass-input text-xs"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setRespondingId(null)}
                      className="px-3 py-2 glass-btn-secondary text-xs font-medium cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-3.5 py-2 glass-btn-primary text-xs font-semibold cursor-pointer"
                    >
                      Kirim
                    </button>
                  </div>
                </form>
              )}
            </div>
          );
        })}

        {/* Empty State */}
        {((statusFilter === 'active' &&
          unescalatedGroups.length === 0 &&
          scopedEscalations.length === 0) ||
          (statusFilter === 'done' && scopedEscalations.length === 0)) && (
          <div className="glass-panel p-10 text-center space-y-1.5">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
            <div className="text-sm font-bold text-slate-900">
              {statusFilter === 'active'
                ? 'Tidak Ada Tindak Lanjut Aktif'
                : 'Belum Ada Tindak Lanjut Selesai'}
            </div>
            <p className="text-xs text-slate-500">
              {statusFilter === 'active'
                ? 'Semua berkas dengan >2x reminder sudah ditangani dengan baik.'
                : 'Riwayat tindak lanjut yang telah diselesaikan akan muncul di sini.'}
            </p>
          </div>
        )}
      </div>

      {/* Simple Create Tindak Lanjut Modal */}
      {creatingGroup && (
        <div className="fixed inset-0 bg-[#0A1931]/45 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="glass-modal max-w-md w-full overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-blue-200/50 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Buat Tindak Lanjut
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {creatingGroup.targetPersonName} · {creatingGroup.items.length}{' '}
                  berkas
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreatingGroup(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-blue-500/10 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitCreate} className="p-5 space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                  Sasaran Tindak Lanjut
                </label>
                <div className="grid grid-cols-2 gap-1.5 glass-segmented p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCreatingTargetRole(creatingGroup.targetRole);
                      setEscalatedTo(
                        DEFAULT_ESCALATION_TARGET[creatingGroup.targetRole][
                          actionType
                        ]
                      );
                      setInstructionNote(
                        getDefaultInstructionForRole(
                          creatingGroup.targetRole,
                          creatingGroup.items.length
                        )
                      );
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition flex items-center justify-center gap-1.5 ${
                      creatingTargetRole === creatingGroup.targetRole
                        ? 'bg-white text-blue-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {creatingGroup.targetRole === 'bidan' ? (
                      <Baby className="w-3.5 h-3.5 text-rose-600" />
                    ) : (
                      <Stethoscope className="w-3.5 h-3.5 text-emerald-600" />
                    )}
                    <span>
                      Hanya{' '}
                      {creatingGroup.targetRole === 'bidan'
                        ? 'Bidan'
                        : 'Dokter'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreatingTargetRole('both');
                      setEscalatedTo(
                        DEFAULT_ESCALATION_TARGET.both[actionType]
                      );
                      setInstructionNote(
                        getDefaultInstructionForRole(
                          'both',
                          creatingGroup.items.length
                        )
                      );
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition flex items-center justify-center gap-1.5 ${
                      creatingTargetRole === 'both'
                        ? 'bg-white text-blue-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5 text-blue-600" />
                    <span>Dokter &amp; Bidan</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Jenis Tindak Lanjut
                </label>
                <select
                  value={actionType}
                  onChange={(e) => {
                    const nextType = e.target.value as FollowUpActionType;
                    setActionType(nextType);
                    setEscalatedTo(
                      DEFAULT_ESCALATION_TARGET[creatingTargetRole][nextType]
                    );
                  }}
                  className="w-full px-3 py-2 glass-input text-xs font-medium"
                >
                  {(
                    Object.keys(FOLLOW_UP_ACTION_LABELS) as FollowUpActionType[]
                  ).map((k) => (
                    <option key={k} value={k}>
                      {FOLLOW_UP_ACTION_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Diteruskan Ke
                  </label>
                  <input
                    type="text"
                    required
                    value={escalatedTo}
                    onChange={(e) => setEscalatedTo(e.target.value)}
                    className="w-full px-3 py-2 glass-input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Batas Waktu
                  </label>
                  <select
                    value={dueHours}
                    onChange={(e) => setDueHours(Number(e.target.value))}
                    className="w-full px-3 py-2 glass-input text-xs font-medium"
                  >
                    <option value={12}>12 Jam</option>
                    <option value={24}>24 Jam</option>
                    <option value={48}>48 Jam</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Catatan / Arahan
                </label>
                <textarea
                  rows={3}
                  required
                  value={instructionNote}
                  onChange={(e) => setInstructionNote(e.target.value)}
                  className="w-full px-3 py-2 glass-input text-xs"
                />
              </div>

              <div className="pt-2 border-t border-blue-200/50 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreatingGroup(null)}
                  className="px-3.5 py-2 glass-btn-secondary text-xs font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 glass-btn-primary text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Kirim</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Proactive Send Tindak Lanjut Modal (Dokter, Bidan, or Both) */}
      {isDirectModalOpen && (
        <div className="fixed inset-0 bg-[#0A1931]/45 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="glass-modal max-w-lg w-full overflow-hidden text-xs max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-blue-200/50 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Kirim Tindak Lanjut Manajemen
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Pilih sasaran Dokter, Bidan, atau keduanya untuk berkas yang belum lengkap.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDirectModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-blue-500/10 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitDirectCreate}
              className="p-5 space-y-3.5 overflow-y-auto"
            >
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                  Sasaran Tindak Lanjut
                </label>
                <div className="grid grid-cols-3 gap-1.5 glass-segmented p-1">
                  <button
                    type="button"
                    onClick={() => handleDirectRoleChange('dokter')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition flex items-center justify-center gap-1.5 ${
                      directTargetRole === 'dokter'
                        ? 'bg-white text-blue-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Stethoscope className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Dokter</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDirectRoleChange('bidan')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition flex items-center justify-center gap-1.5 ${
                      directTargetRole === 'bidan'
                        ? 'bg-white text-blue-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Baby className="w-3.5 h-3.5 text-rose-600" />
                    <span>Bidan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDirectRoleChange('both')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition flex items-center justify-center gap-1.5 ${
                      directTargetRole === 'both'
                        ? 'bg-white text-blue-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5 text-blue-600" />
                    <span>Keduanya</span>
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-[11px] font-semibold text-slate-700">
                    Pilih Berkas Pasien ({directSelectedPatientIds.length} dipilih)
                  </label>
                  <input
                    type="text"
                    value={directSearch}
                    onChange={(e) => setDirectSearch(e.target.value)}
                    placeholder="Cari No. RM / pasien..."
                    className="w-40 px-2.5 py-1 glass-input text-[11px]"
                  />
                </div>
                <div className="max-h-40 overflow-y-auto rounded-xl border border-blue-200/70 bg-white/70 divide-y divide-blue-100/70">
                  {(() => {
                    const q = directSearch.toLowerCase().trim();
                    const list = getEligiblePatientsForRole(
                      directTargetRole
                    ).filter(
                      (p) =>
                        !q ||
                        p.rmNumber.toLowerCase().includes(q) ||
                        p.patientName.toLowerCase().includes(q) ||
                        p.dpjpName.toLowerCase().includes(q) ||
                        getAssignedMidwifeName(p).toLowerCase().includes(q)
                    );
                    if (list.length === 0) {
                      return (
                        <div className="p-3 text-center text-[11px] text-slate-500">
                          Tidak ada berkas belum lengkap untuk sasaran ini.
                        </div>
                      );
                    }
                    return list.map((pt) => {
                      const isChecked = directSelectedPatientIds.includes(
                        pt.id
                      );
                      const filledMid = countFilledMidwiferyForms(
                        pt.midwiferyRecords
                      );
                      return (
                        <label
                          key={pt.id}
                          className="flex items-start gap-2.5 p-2.5 hover:bg-blue-50/70 cursor-pointer transition"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              setDirectSelectedPatientIds((prev) =>
                                e.target.checked
                                  ? [...prev, pt.id]
                                  : prev.filter((id) => id !== pt.id)
                              );
                            }}
                            className="mt-0.5 w-3.5 h-3.5 rounded border-blue-300 text-blue-600 focus:ring-blue-500 shrink-0 cursor-pointer"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900 truncate">
                                <span className="font-mono-numbers">
                                  {pt.rmNumber}
                                </span>{' '}
                                · {pt.patientName}
                              </span>
                              <span className="text-[10px] font-mono-numbers text-rose-700 font-semibold shrink-0">
                                Kebidanan {filledMid}/4
                              </span>
                            </div>
                            <div className="text-[10.5px] text-slate-500 truncate mt-0.5">
                              {directTargetRole === 'bidan'
                                ? getAssignedMidwifeName(pt)
                                : directTargetRole === 'dokter'
                                ? pt.dpjpName
                                : `${pt.dpjpName} · ${getAssignedMidwifeName(pt)}`}
                            </div>
                          </div>
                        </label>
                      );
                    });
                  })()}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Jenis Tindak Lanjut
                </label>
                <select
                  value={directActionType}
                  onChange={(e) => {
                    const nextType = e.target.value as FollowUpActionType;
                    setDirectActionType(nextType);
                    setDirectEscalatedTo(
                      DEFAULT_ESCALATION_TARGET[directTargetRole][nextType]
                    );
                  }}
                  className="w-full px-3 py-2 glass-input text-xs font-medium"
                >
                  {(
                    Object.keys(FOLLOW_UP_ACTION_LABELS) as FollowUpActionType[]
                  ).map((k) => (
                    <option key={k} value={k}>
                      {FOLLOW_UP_ACTION_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Diteruskan Ke
                  </label>
                  <input
                    type="text"
                    required
                    value={directEscalatedTo}
                    onChange={(e) => setDirectEscalatedTo(e.target.value)}
                    className="w-full px-3 py-2 glass-input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Batas Waktu
                  </label>
                  <select
                    value={directDueHours}
                    onChange={(e) => setDirectDueHours(Number(e.target.value))}
                    className="w-full px-3 py-2 glass-input text-xs font-medium"
                  >
                    <option value={12}>12 Jam</option>
                    <option value={24}>24 Jam</option>
                    <option value={48}>48 Jam</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Catatan / Arahan Manajemen
                </label>
                <textarea
                  rows={3}
                  required
                  value={directInstructionNote}
                  onChange={(e) => setDirectInstructionNote(e.target.value)}
                  className="w-full px-3 py-2 glass-input text-xs"
                />
              </div>

              <div className="pt-2 border-t border-blue-200/50 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsDirectModalOpen(false)}
                  className="px-3.5 py-2 glass-btn-secondary text-xs font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={directSelectedPatientIds.length === 0}
                  className="px-4 py-2 glass-btn-primary text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Kirim Tindak Lanjut</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Simple Automatic Email / WhatsApp Message Modal */}
      {composeDraft && (
        <div className="fixed inset-0 bg-[#0A1931]/45 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="glass-modal max-w-lg w-full overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-blue-200/50 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                    composeDraft.channel === 'whatsapp'
                      ? 'bg-emerald-500/15 border-emerald-300/70 text-emerald-700'
                      : 'bg-blue-500/15 border-blue-300/70 text-blue-700'
                  }`}
                >
                  {composeDraft.channel === 'whatsapp' ? (
                    <MessageCircle className="w-4 h-4" />
                  ) : (
                    <Mail className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 truncate">
                    Pesan Otomatis {composeDraft.channel === 'whatsapp' ? 'WhatsApp' : 'Email'}
                  </h3>
                  <p className="text-[11px] text-slate-600 truncate">
                    Kepada: {composeDraft.targetPersonName} (
                    {composeDraft.targetRole === 'bidan' ? 'Bidan' : 'Dokter'})
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setComposeDraft(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-blue-500/10 cursor-pointer shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSendComposeMessage}
              className="p-5 space-y-3.5"
            >
              {/* Channel Quick Switch & Contact Info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="inline-flex items-center gap-1 glass-segmented self-start">
                  <button
                    type="button"
                    onClick={() => handleSwitchComposeChannel('whatsapp')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition ${
                      composeDraft.channel === 'whatsapp'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchComposeChannel('email')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition ${
                      composeDraft.channel === 'email'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email</span>
                  </button>
                </div>

                <div className="px-3 py-1.5 rounded-xl bg-white/75 border border-blue-200/70 font-mono-numbers text-[11px] font-semibold text-slate-700">
                  {composeDraft.channel === 'whatsapp'
                    ? `WA: ${composeDraft.whatsappNumber}`
                    : `Email: ${composeDraft.emailAddress}`}
                </div>
              </div>

              {composeDraft.channel === 'email' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Subjek Email
                  </label>
                  <input
                    type="text"
                    required
                    value={composeDraft.subject}
                    onChange={(e) =>
                      setComposeDraft({
                        ...composeDraft,
                        subject: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 glass-input text-xs font-medium"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-slate-700">
                    Isi Pesan Otomatis (&gt;2x Reminder)
                  </label>
                  <span className="text-[10.5px] text-slate-500">
                    Dapat langsung dikirim atau diedit
                  </span>
                </div>
                <textarea
                  rows={7}
                  required
                  value={composeDraft.message}
                  onChange={(e) =>
                    setComposeDraft({
                      ...composeDraft,
                      message: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2.5 glass-input text-xs leading-relaxed"
                />
              </div>

              {/* SK Kebijakan RME Attachment Card */}
              <div className="p-3 rounded-xl bg-blue-500/[0.06] border border-blue-200/80 flex items-center justify-between gap-2.5">
                <label className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={composeDraft.attachSkPolicy}
                    onChange={(e) =>
                      handleToggleComposeSkAttachment(e.target.checked)
                    }
                    className="w-4 h-4 rounded border-blue-300 text-blue-600 focus:ring-blue-500 shrink-0 cursor-pointer"
                  />
                  <div className="w-7 h-7 rounded-lg bg-blue-600/12 border border-blue-300/60 flex items-center justify-center shrink-0">
                    <FileText className="w-3.5 h-3.5 text-blue-700" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-900 flex items-center gap-1 truncate">
                      <Paperclip className="w-3 h-3 text-blue-600 shrink-0" />
                      <span className="truncate">
                        Lampirkan SK Kebijakan RME (PDF)
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-600 font-mono-numbers truncate">
                      No. {SK_KEBIJAKAN_RME_ATTACHMENT.docNumber} · Batas 1×24 Jam
                    </div>
                  </div>
                </label>

                <a
                  href={SK_KEBIJAKAN_RME_ATTACHMENT.filePath}
                  download={SK_KEBIJAKAN_RME_ATTACHMENT.fileName}
                  title="Unduh file SK Kebijakan RME (PDF)"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/90 hover:bg-blue-50 border border-blue-200 text-[11px] font-semibold text-blue-700 shrink-0 cursor-pointer transition"
                >
                  <Download className="w-3 h-3" />
                  <span>Unduh</span>
                </a>
              </div>

              <div className="pt-2 border-t border-blue-200/50 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="submit"
                  className={`px-4 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition ${
                    composeDraft.channel === 'whatsapp'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Kirim</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setComposeDraft(null)}
                    className="px-3.5 py-2 glass-btn-secondary text-xs font-medium cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
