/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  ClipboardCheck,
  FileCode2,
  ShieldAlert,
  MapPin,
  LogOut,
  History,
  KeyRound,
  Eye,
  EyeOff,
  X,
  CheckCircle2,
  User,
  AlertOctagon,
  ScrollText,
} from 'lucide-react';
import { UserProfile } from '../types/medinsight';
import {
  getRolePermissions,
  getShortRoleLabel,
  NavTabId,
} from '../utils/permissions';
import {
  getNameInitial,
  getPasswordForUser,
  getUsernameForUser,
} from '../utils/authStorage';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tabId: string) => void;
  currentUser: UserProfile;
  onLogout: () => void;
  onChangePassword: (newPassword: string) => void;
  followUpBadgeCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  currentUser,
  onLogout,
  onChangePassword,
  followUpBadgeCount = 0,
}) => {
  const permissions = getRolePermissions(currentUser.role);
  const initialLetter = getNameInitial(currentUser.name);
  const activeUsername = getUsernameForUser(currentUser);
  const currentPassword = getPasswordForUser(currentUser);

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);

  const asideRef = useRef<HTMLElement | null>(null);
  const cursorGlowRef = useRef<HTMLDivElement | null>(null);
  const pointerPosRef = useRef({
    targetX: 0,
    targetY: 0,
    currentX: 0,
    currentY: 0,
    active: false,
    initialized: false,
  });

  useEffect(() => {
    let rafId = 0;

    const tick = () => {
      const state = pointerPosRef.current;
      const glowEl = cursorGlowRef.current;
      if (state.active && glowEl) {
        state.currentX += (state.targetX - state.currentX) * 0.18;
        state.currentY += (state.targetY - state.currentY) * 0.18;
        glowEl.style.transform = `translate3d(${state.currentX}px, ${state.currentY}px, 0)`;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleAsideMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const aside = asideRef.current;
    const glowEl = cursorGlowRef.current;
    if (!aside || !glowEl) return;

    const rect = aside.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top + aside.scrollTop;
    const state = pointerPosRef.current;

    state.targetX = x;
    state.targetY = y;
    if (!state.initialized) {
      state.currentX = x;
      state.currentY = y;
      state.initialized = true;
      glowEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
    state.active = true;
    glowEl.style.opacity = '1';
  };

  const handleAsideMouseLeave = () => {
    pointerPosRef.current.active = false;
    pointerPosRef.current.initialized = false;
    if (cursorGlowRef.current) {
      cursorGlowRef.current.style.opacity = '0';
    }
  };

  // Change password inline state
  const [isEditingPassword, setIsEditingPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  const openProfileModal = () => {
    setShowProfileModal(true);
    setShowCurrentPassword(false);
    setIsEditingPassword(false);
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError(null);
    setPasswordSuccess(false);
  };

  const handleSavePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(false);

    if (newPassword.length < 8) {
      setPasswordError('Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi kata sandi tidak sama.');
      return;
    }

    onChangePassword(newPassword);
    setIsEditingPassword(false);
    setNewPassword('');
    setConfirmPassword('');
    setPasswordSuccess(true);
  };

  const navItems: Array<{
    id: NavTabId;
    label: string;
    doctorLabel?: string;
    bidanLabel?: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'beranda',
      label: 'Beranda',
      icon: LayoutDashboard,
    },
    {
      id: 'audit-kuantitatif',
      label: 'Monitoring Berkas',
      doctorLabel: 'Lengkapi Berkas',
      bidanLabel: 'Berkas Kebidanan',
      icon: ClipboardCheck,
    },
    {
      id: 'tindak-lanjut',
      label: 'Tindak Lanjut',
      icon: AlertOctagon,
    },
    {
      id: 'validasi-coding',
      label: 'Kode ICD',
      icon: FileCode2,
    },
    {
      id: 'analisis-geospasial',
      label: 'Peta Pasien',
      icon: MapPin,
    },
    {
      id: 'manajemen-risiko',
      label: 'Register Risiko',
      icon: ShieldAlert,
    },
    {
      id: 'kebijakan-rme',
      label: 'SK Kebijakan RME',
      icon: ScrollText,
    },
    {
      id: 'audit-trail',
      label: 'Riwayat Aktivitas',
      icon: History,
    },
  ];

  const allowedItems = navItems.filter((item) =>
    permissions.allowedTabs.includes(item.id)
  );

  return (
    <>
      <aside
        ref={asideRef}
        onMouseMove={handleAsideMouseMove}
        onMouseLeave={handleAsideMouseLeave}
        className="relative w-60 bg-sidebar-mesh backdrop-blur-2xl text-slate-100 flex flex-col justify-between shrink-0 sticky top-0 h-screen overflow-y-auto border-r border-sky-200/15 shadow-[inset_-1px_0_0_rgba(255,255,255,0.08)] z-20"
      >
        {/* Multi-Layered Clinical Navy-Teal Liquid Glass Backdrop */}
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          aria-hidden="true"
        >
          {/* Subtle Architectural Micro-Grid */}
          <div className="absolute inset-0 bg-sidebar-grid" />

          {/* Ambient Harmonized Glow Orbs */}
          <div className="animate-aura-slow absolute -top-16 -right-12 w-52 h-52 rounded-full bg-sky-400/22 blur-3xl" />
          <div className="animate-aura-reverse absolute top-[38%] -left-16 w-48 h-48 rounded-full bg-teal-400/16 blur-3xl" />
          <div className="animate-aura-slow absolute bottom-10 -right-10 w-44 h-44 rounded-full bg-indigo-500/22 blur-3xl" />

          {/* Delicate Geometric Light Ring & Prism Sheen */}
          <div className="absolute -top-24 -left-24 w-64 h-64 rounded-full border border-sky-300/12" />
          <div className="absolute bottom-24 -right-28 w-72 h-72 rounded-full border border-teal-300/10" />
          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-sky-200/[0.02] to-teal-200/[0.06]" />
          <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-sky-300/40 to-transparent" />
          <div className="absolute inset-y-0 right-0 w-px bg-gradient-to-b from-sky-300/30 via-teal-300/20 to-indigo-300/25" />

          {/* Subtle Clinical Pulse & Coordinate Arcs */}
          <svg
            className="absolute inset-0 w-full h-full"
            viewBox="0 0 240 800"
            fill="none"
            preserveAspectRatio="none"
          >
            <path
              d="M-10 470 C 45 470, 75 458, 105 458 L 120 458 L 130 436 L 140 478 L 150 448 L 158 458 L 250 458"
              stroke="url(#sidebarPulseGrad)"
              strokeWidth="1.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M150 -10 C 165 90, 200 165, 250 185"
              stroke="#5EEAD4"
              strokeOpacity="0.16"
              strokeWidth="1"
              strokeDasharray="3 5"
            />
            <circle cx="130" cy="436" r="2.2" fill="#38BDF8" fillOpacity="0.55" />
            <circle cx="198" cy="128" r="2.5" fill="#5EEAD4" fillOpacity="0.45" />
            <circle cx="42" cy="635" r="2" fill="#818CF8" fillOpacity="0.45" />
            <circle cx="94" cy="665" r="1.8" fill="#38BDF8" fillOpacity="0.4" />
            <line x1="42" y1="635" x2="94" y2="665" stroke="#93C5FD" strokeOpacity="0.16" strokeWidth="1" />

            <defs>
              <linearGradient id="sidebarPulseGrad" x1="0" y1="460" x2="240" y2="458" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
                <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.22" />
                <stop offset="75%" stopColor="#2DD4BF" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#818CF8" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>

          {/* Sparse Translucent Glass Facets & Crosshairs */}
          <div className="animate-float-gentle absolute top-24 right-4 w-7 h-7 rounded-lg border border-sky-200/15 bg-sky-300/[0.04] rotate-12" />
          <div className="animate-aura-reverse absolute bottom-44 left-4 w-6 h-6 rounded-lg border border-teal-200/15 bg-teal-300/[0.04] -rotate-12" />
          <div className="absolute top-[28%] right-5 text-sky-200/20 text-xs font-light select-none">+</div>
          <div className="absolute bottom-[28%] left-5 text-teal-200/20 text-xs font-light select-none">+</div>

          {/* Interactive Cursor Light Glow */}
          <div
            ref={cursorGlowRef}
            className="pointer-events-none absolute top-0 left-0 opacity-0 transition-opacity duration-300 will-change-transform"
          >
            <div className="w-[300px] h-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-400/22 blur-3xl" />
            <div className="absolute top-0 left-0 w-[140px] h-[140px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal-200/22 blur-2xl" />
          </div>
        </div>

        {/* Brand */}
        <div className="relative z-10">
          <div className="h-16 px-4 border-b border-white/10 flex items-center gap-2.5">
            <div className="w-12 h-12 flex items-center justify-center shrink-0">
              <img
                src={`${import.meta.env.BASE_URL}assets/aistudio/Logo_a14e807e.png`}
                alt="Logo MedInsight"
                className="w-12 h-12 object-contain scale-115 drop-shadow-[0_2px_8px_rgba(56,189,248,0.28)]"
              />
            </div>
            <span className="text-[15px] font-['Orbitron',sans-serif] font-extrabold tracking-[0.04em] text-white leading-none whitespace-nowrap select-none">
              MEDINSIGHT
            </span>
          </div>

          {/* Navigation Menu */}
          <nav className="p-3 space-y-2">
            {allowedItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              const label =
                currentUser.role === 'dokter' && item.doctorLabel
                  ? item.doctorLabel
                  : currentUser.role === 'bidan' && item.bidanLabel
                  ? item.bidanLabel
                  : item.label;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`group w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-left text-xs backdrop-blur-md transition-all duration-200 cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-gradient-to-r from-blue-600/50 via-sky-500/25 to-white/[0.08] border border-sky-300/45 text-white font-semibold shadow-[inset_0_1px_1px_rgba(255,255,255,0.32),0_6px_18px_-4px_rgba(14,165,233,0.28)]'
                      : 'bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.12] hover:border-white/25 text-slate-200 hover:text-white font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive
                        ? 'text-sky-100'
                        : 'text-slate-300 group-hover:text-white'
                    }`}
                  />
                  <span className="truncate flex-1">{label}</span>
                  {item.id === 'tindak-lanjut' && followUpBadgeCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold font-mono-numbers leading-none shrink-0 shadow-xs">
                      {followUpBadgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Logged-in User Profile Card & Actions */}
        <div className="relative z-10 p-3.5 border-t border-white/10 space-y-2.5">
          <button
            type="button"
            onClick={openProfileModal}
            className="w-full p-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] backdrop-blur-md border border-white/[0.14] hover:border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-all duration-200 flex items-center gap-2.5 text-left cursor-pointer"
            title="Lihat info profil"
          >
            <div
              className="w-9 h-9 rounded-full bg-gradient-to-br from-sky-400/90 to-blue-600/90 border border-white/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)] text-white font-bold text-sm flex items-center justify-center shrink-0 select-none"
              aria-hidden="true"
            >
              {initialLetter}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">
                {currentUser.name}
              </div>
              <div className="text-[11px] text-slate-300 truncate">
                {getShortRoleLabel(currentUser.role)}
              </div>
              <div className="text-[10px] text-slate-400 font-mono-numbers truncate">
                @{activeUsername}
              </div>
            </div>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={openProfileModal}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.13] backdrop-blur-md border border-white/[0.14] hover:border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] text-slate-100 text-xs font-medium transition-all duration-200 cursor-pointer whitespace-nowrap"
            >
              <User className="w-3.5 h-3.5 text-sky-300" />
              <span>Profil</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.11] backdrop-blur-md border border-white/[0.12] hover:border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] text-slate-200 hover:text-white text-xs font-medium transition-all duration-200 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5 text-slate-300" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Info Profil Modal */}
      {showProfileModal && (
        <div className="fixed inset-0 bg-[#0A1931]/45 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="glass-modal max-w-md w-full p-5 text-xs">
            {/* Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-blue-200/50">
              <h3 className="font-bold text-sm text-slate-900">Info Profil</h3>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-blue-500/10 transition cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Avatar Initial & Identity */}
            <div className="py-4 flex items-center gap-3.5 border-b border-blue-200/50">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-sky-400 to-blue-600 border border-white/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_4px_12px_rgba(37,99,235,0.28)] text-white font-bold text-xl flex items-center justify-center shrink-0 select-none">
                {initialLetter}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 leading-snug">
                  {currentUser.name}
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  {currentUser.roleTitle}
                </div>
              </div>
            </div>

            {/* Profile Details */}
            <div className="divide-y divide-blue-100/80">
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-slate-500 shrink-0">Nama Lengkap</span>
                <span className="font-medium text-slate-900 text-right">
                  {currentUser.name}
                </span>
              </div>

              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-slate-500 shrink-0">Username</span>
                <span className="font-mono-numbers font-semibold text-slate-900 text-right">
                  {activeUsername}
                </span>
              </div>

              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-slate-500 shrink-0">Peran Pengguna</span>
                <span className="font-medium text-slate-900 text-right">
                  {currentUser.roleTitle}
                </span>
              </div>

              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-slate-500 shrink-0">NIP</span>
                <span className="font-mono-numbers font-medium text-slate-900 text-right">
                  {currentUser.nip}
                </span>
              </div>

              {/* Kata Sandi + Ubah Kata Sandi Button */}
              <div className="py-3 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-slate-500">Kata Sandi</div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="font-mono-numbers font-semibold text-slate-900">
                        {showCurrentPassword ? currentPassword : '••••••••'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword((prev) => !prev)}
                        className="text-slate-400 hover:text-blue-700 cursor-pointer"
                        aria-label={
                          showCurrentPassword
                            ? 'Sembunyikan sandi'
                            : 'Lihat sandi'
                        }
                      >
                        {showCurrentPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {!isEditingPassword && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingPassword(true);
                        setPasswordError(null);
                        setPasswordSuccess(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 glass-btn-secondary text-blue-700 font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Ubah Kata Sandi</span>
                    </button>
                  )}
                </div>

                {passwordSuccess && !isEditingPassword && (
                  <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-300/60 text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Kata sandi berhasil diperbarui.</span>
                  </div>
                )}

                {isEditingPassword && (
                  <form
                    onSubmit={handleSavePassword}
                    className="p-3 rounded-xl glass-subsurface space-y-2.5"
                  >
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Kata Sandi Baru
                      </label>
                      <div className="relative">
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Minimal 8 karakter"
                          minLength={8}
                          required
                          className="w-full pl-3 pr-9 py-2 glass-input text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-700 cursor-pointer"
                        >
                          {showNewPassword ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Konfirmasi Kata Sandi
                      </label>
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi kata sandi baru"
                        minLength={8}
                        required
                        className="w-full px-3 py-2 glass-input text-xs"
                      />
                    </div>

                    {passwordError && (
                      <div className="text-[11px] text-red-700 font-medium">
                        {passwordError}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditingPassword(false);
                          setNewPassword('');
                          setConfirmPassword('');
                          setPasswordError(null);
                        }}
                        className="px-3 py-1.5 glass-btn-secondary text-xs font-medium cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1.5 glass-btn-primary text-xs font-semibold cursor-pointer"
                      >
                        Simpan
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-blue-200/50 flex justify-end">
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="px-4 py-1.5 glass-btn-primary text-xs font-semibold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
