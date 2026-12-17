/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  ChevronDown,
  AlertCircle,
  CheckCircle2,
  KeyRound,
} from 'lucide-react';
import { UserProfile, UserRole } from '../types/medinsight';
import {
  getAllAccounts,
  registerNewAccount,
  StoredAccount,
  updateAccountPassword,
} from '../utils/authStorage';

export interface LoginMeta {
  isNewRegistration?: boolean;
  username?: string;
}

interface LoginScreenProps {
  onLogin: (user: UserProfile, meta?: LoginMeta) => void;
}

const ROLE_META: Record<UserRole, { roleTitle: string; department: string }> = {
  rekam_medis: {
    roleTitle: 'Petugas Rekam Medis',
    department: 'Instalasi Rekam Medis',
  },
  dokter: {
    roleTitle: 'Dokter (DPJP)',
    department: 'Pelayanan Medis',
  },
  manajemen: {
    roleTitle: 'Manajemen RS',
    department: 'Direksi & Komite Mutu',
  },
  bidan: {
    roleTitle: 'Bidan Pelaksana',
    department: 'Kebidanan & Kamar Bersalin (VK)',
  },
};

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [activeTab, setActiveTab] = useState<'masuk' | 'daftar'>('masuk');

  // Login form state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register form state
  const [fullName, setFullName] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('dokter');
  const [nip, setNip] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Forgot password state
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [forgotStep, setForgotStep] = useState<'verify' | 'reset'>('verify');
  const [forgotUsername, setForgotUsername] = useState('');
  const [forgotNip, setForgotNip] = useState('');
  const [verifiedAccount, setVerifiedAccount] = useState<StoredAccount | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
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

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    const glowEl = cursorGlowRef.current;
    if (!container || !glowEl) return;

    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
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

  const handleMouseLeave = () => {
    pointerPosRef.current.active = false;
    pointerPosRef.current.initialized = false;
    if (cursorGlowRef.current) {
      cursorGlowRef.current.style.opacity = '0';
    }
  };

  const handleSwitchTab = (tab: 'masuk' | 'daftar') => {
    setActiveTab(tab);
    setIsForgotMode(false);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const openForgotPassword = () => {
    setIsForgotMode(true);
    setForgotStep('verify');
    setForgotUsername(loginUsername.trim());
    setForgotNip('');
    setVerifiedAccount(null);
    setResetPassword('');
    setResetConfirmPassword('');
    setShowResetPassword(false);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleVerifyAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const normalizedUser = forgotUsername.trim().toLowerCase();
    const normalizedNip = forgotNip.replace(/\s+/g, '').trim();

    if (!normalizedUser || !normalizedNip) {
      setErrorMessage('Username dan NIP wajib diisi.');
      return;
    }

    const matched = getAllAccounts().find(
      (acc) =>
        acc.username.toLowerCase() === normalizedUser &&
        acc.profile.nip.replace(/\s+/g, '') === normalizedNip
    );

    if (!matched) {
      setErrorMessage('Username atau NIP tidak cocok dengan akun terdaftar.');
      return;
    }

    setVerifiedAccount(matched);
    setForgotStep('reset');
  };

  const handleResetPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!verifiedAccount) return;

    if (resetPassword.length < 8) {
      setErrorMessage('Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (resetPassword !== resetConfirmPassword) {
      setErrorMessage('Konfirmasi kata sandi baru tidak sama.');
      return;
    }

    updateAccountPassword(verifiedAccount.profile, resetPassword);
    setLoginUsername(verifiedAccount.username);
    setLoginPassword('');
    setIsForgotMode(false);
    setActiveTab('masuk');
    setVerifiedAccount(null);
    setResetPassword('');
    setResetConfirmPassword('');
    setSuccessMessage(
      `Kata sandi untuk @${verifiedAccount.username} berhasil diperbarui. Silakan masuk.`
    );
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const normalizedUsername = loginUsername.trim().toLowerCase();
    const matched = getAllAccounts().find(
      (acc) =>
        acc.username.toLowerCase() === normalizedUsername &&
        acc.password === loginPassword
    );

    if (!matched) {
      setErrorMessage('Username atau kata sandi salah.');
      return;
    }

    onLogin(
      {
        ...matched.profile,
        username: matched.username,
      },
      {
        isNewRegistration: false,
        username: matched.username,
      }
    );
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanName = fullName.trim();
    const cleanNip = nip.trim();
    const cleanUsername = regUsername.trim().toLowerCase();

    if (!cleanName) {
      setErrorMessage('Nama lengkap wajib diisi.');
      return;
    }
    if (!/^\d{5}$/.test(cleanNip)) {
      setErrorMessage('NIP harus terdiri dari 5 angka.');
      return;
    }
    if (cleanUsername.length < 4 || /\s/.test(cleanUsername)) {
      setErrorMessage('Username minimal 4 karakter tanpa spasi.');
      return;
    }
    if (regPassword.length < 8) {
      setErrorMessage('Kata sandi minimal 8 karakter.');
      return;
    }

    const duplicate = getAllAccounts().some(
      (acc) => acc.username.toLowerCase() === cleanUsername
    );
    if (duplicate) {
      setErrorMessage('Username sudah digunakan.');
      return;
    }

    const meta = ROLE_META[regRole];
    const newProfile: UserProfile = {
      id: `user-${Date.now()}`,
      name: cleanName,
      username: cleanUsername,
      role: regRole,
      roleTitle: meta.roleTitle,
      department: meta.department,
      email: `${cleanUsername}@medinsight.hospital.id`,
      nip: cleanNip,
    };

    const nextAccount: StoredAccount = {
      username: cleanUsername,
      password: regPassword,
      profile: newProfile,
    };

    registerNewAccount(nextAccount);
    onLogin(newProfile, {
      isNewRegistration: true,
      username: cleanUsername,
    });
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative min-h-screen bg-login-mesh flex items-center justify-center px-6 py-10 sm:px-10 lg:px-16 antialiased font-sans overflow-hidden"
    >
      {/* Multi-Layered Clinical Atmospheric Backdrop + Cursor Light */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        {/* Subtle Architectural Grid */}
        <div className="absolute inset-0 bg-login-grid" />

        {/* Ambient Harmonized Glow Orbs (Sapphire, Surgical Teal, Royal Indigo) */}
        <div className="animate-aura-slow absolute -top-28 -left-24 w-[480px] h-[480px] rounded-full bg-blue-500/25 blur-3xl" />
        <div className="animate-aura-reverse absolute top-1/4 -right-28 w-[500px] h-[500px] rounded-full bg-teal-400/20 blur-3xl" />
        <div className="animate-aura-slow absolute -bottom-32 left-1/3 w-[460px] h-[460px] rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="animate-aura-reverse absolute -bottom-24 -left-16 w-[380px] h-[380px] rounded-full bg-indigo-500/25 blur-3xl" />

        {/* Delicate Geometric Light Rings & Diagonal Prism Sheen */}
        <div className="animate-spin-ultra-slow absolute -top-44 right-1/4 w-[680px] h-[680px] rounded-full border border-dashed border-sky-300/15" />
        <div className="animate-spin-ultra-slow absolute -bottom-56 -left-32 w-[720px] h-[720px] rounded-full border border-teal-300/12" />
        <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-sky-200/[0.03] to-teal-200/[0.06]" />
        <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-sky-300/35 to-transparent" />

        {/* Subtle Clinical Pulse Wave & Geospatial Constellation SVG */}
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 1440 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
        >
          {/* Soft Sweeping Clinical Vital Wave */}
          <path
            d="M-40 675 C 190 675, 280 655, 420 655 L 485 655 L 512 608 L 538 696 L 564 632 L 586 655 L 820 655 C 1020 655, 1180 615, 1480 615"
            stroke="url(#loginPulseGrad)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Animated Gliding Signal Along Clinical Wave */}
          <path
            d="M-40 675 C 190 675, 280 655, 420 655 L 485 655 L 512 608 L 538 696 L 564 632 L 586 655 L 820 655 C 1020 655, 1180 615, 1480 615"
            stroke="#7DD3FC"
            strokeOpacity="0.45"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="18 102"
            className="animate-dash-flow"
          />
          <circle cx="512" cy="608" r="3" fill="#38BDF8" fillOpacity="0.6" />
          <circle
            cx="512"
            cy="608"
            r="9"
            stroke="#38BDF8"
            strokeOpacity="0.35"
            strokeWidth="1.2"
            className="animate-pulse-ring origin-[512px_608px]"
          />

          {/* Top-Right Geospatial Contour Arcs & Nodes */}
          <path
            d="M1080 -40 C 1110 140, 1240 260, 1470 290"
            stroke="#5EEAD4"
            strokeOpacity="0.22"
            strokeWidth="1.2"
            strokeDasharray="6 10"
            className="animate-dash-flow"
          />
          <path
            d="M1160 -40 C 1185 110, 1290 205, 1470 225"
            stroke="#7DD3FC"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <circle cx="1220" cy="142" r="3.5" fill="#5EEAD4" fillOpacity="0.5" />
          <circle
            cx="1220"
            cy="142"
            r="10"
            stroke="#5EEAD4"
            strokeOpacity="0.35"
            strokeWidth="1"
            className="animate-pulse-ring origin-[1220px_142px]"
          />
          <circle cx="1312" cy="212" r="2.5" fill="#38BDF8" fillOpacity="0.5" />
          <line x1="1220" y1="142" x2="1312" y2="212" stroke="#7DD3FC" strokeOpacity="0.18" strokeWidth="1" />

          {/* Bottom-Left Subtle Network Triangle */}
          <circle cx="128" cy="740" r="3" fill="#818CF8" fillOpacity="0.5" />
          <circle
            cx="128"
            cy="740"
            r="9"
            stroke="#818CF8"
            strokeOpacity="0.3"
            strokeWidth="1"
            className="animate-pulse-ring origin-[128px_740px]"
          />
          <circle cx="218" cy="795" r="2.5" fill="#38BDF8" fillOpacity="0.45" />
          <circle cx="164" cy="840" r="2" fill="#5EEAD4" fillOpacity="0.45" />
          <path
            d="M128 740 L218 795 L164 840 Z"
            stroke="#93C5FD"
            strokeOpacity="0.16"
            strokeWidth="1"
          />

          <defs>
            <linearGradient id="loginPulseGrad" x1="0" y1="650" x2="1440" y2="615" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
              <stop offset="30%" stopColor="#38BDF8" stopOpacity="0.22" />
              <stop offset="55%" stopColor="#2DD4BF" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#818CF8" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>

        {/* Simple Drifting Glass Shapes & Floating Luminous Dots */}
        <div className="animate-float-gentle absolute top-[14%] left-[7%] w-12 h-12 rounded-2xl border border-sky-200/20 bg-sky-300/[0.05]" />
        <div className="animate-float-alt absolute bottom-[16%] right-[8%] w-16 h-16 rounded-2xl border border-teal-200/20 bg-teal-300/[0.05]" />
        <div className="animate-float-alt absolute top-[20%] right-[14%] w-9 h-9 rounded-full border border-sky-200/20" />
        <div className="animate-float-gentle absolute bottom-[26%] left-[18%] w-7 h-7 rounded-lg border border-indigo-200/20 bg-indigo-300/[0.04]" />
        <div className="animate-float-gentle absolute top-[22%] right-[22%] text-sky-200/25 text-base font-light select-none">+</div>
        <div className="animate-float-alt absolute bottom-[24%] left-[11%] text-teal-200/25 text-sm font-light select-none">+</div>
        <div className="animate-float-gentle absolute top-[68%] right-[22%] w-2 h-2 rounded-full bg-sky-300/45" />
        <div className="animate-float-alt absolute top-[18%] left-[44%] w-1.5 h-1.5 rounded-full bg-teal-300/45" />

        {/* Interactive Cursor Glow */}
        <div
          ref={cursorGlowRef}
          className="pointer-events-none absolute top-0 left-0 opacity-0 transition-opacity duration-300 will-change-transform"
        >
          <div className="w-[560px] h-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-400/22 blur-3xl" />
          <div className="absolute top-0 left-0 w-[260px] h-[260px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal-200/20 blur-2xl" />
        </div>
      </div>

      <div className="relative z-10 w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Column: Brand Lockup & App Description */}
        <div className="lg:col-span-6 xl:col-span-7 flex flex-col items-start text-left max-w-xl">
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center shrink-0 bg-transparent">
              <img
                src={`${import.meta.env.BASE_URL}assets/aistudio/Logo_a14e807e.png`}
                alt="Logo MedInsight"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain bg-transparent animate-logo-glow"
              />
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-['Orbitron',sans-serif] font-extrabold tracking-[0.04em] text-brand-shimmer leading-none select-none">
              MEDINSIGHT
            </h1>
          </div>

          <p className="mt-5 text-sm sm:text-base text-blue-100/90 leading-relaxed text-pretty">
            Dashboard manajemen mutu rumah sakit untuk audit kelengkapan rekam
            medis, validasi koding ICD-10 dan ICD-9 CM, pemantauan tindak lanjut
            ketepatan waktu pengisian berkas, serta persebaran kasus maternal,
            kongenital, dan perinatal
          </p>
        </div>

        {/* Right Column: Login & Registration Card */}
        <div className="lg:col-span-6 xl:col-span-5 flex justify-center lg:justify-end w-full">
          <div className="w-full max-w-[440px] bg-white/85 backdrop-blur-[16px] rounded-3xl border border-white/40 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.4)] p-7 sm:p-8">
            {/* Heading */}
            <div className="mb-6 text-center space-y-1">
              <h2 className="text-xl font-bold tracking-tight text-slate-900 leading-snug">
                {isForgotMode ? 'Reset Kata Sandi' : 'Selamat Datang'}
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">
                {isForgotMode
                  ? forgotStep === 'verify'
                    ? 'Verifikasi username dan NIP akun Anda.'
                    : 'Buat kata sandi baru untuk akun Anda.'
                  : 'Masuk atau daftar untuk menggunakan sistem.'}
              </p>
            </div>

        {/* Tab Switcher: Masuk | Daftar (hidden during forgot password flow) */}
        {!isForgotMode && (
          <div className="grid grid-cols-2 glass-segmented mb-5">
            <button
              type="button"
              onClick={() => handleSwitchTab('masuk')}
              className={`py-2 rounded-lg text-xs transition cursor-pointer ${
                activeTab === 'masuk'
                  ? 'bg-white/95 text-blue-950 font-semibold shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 font-medium'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTab('daftar')}
              className={`py-2 rounded-lg text-xs transition cursor-pointer ${
                activeTab === 'daftar'
                  ? 'bg-white/95 text-blue-950 font-semibold shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 font-medium'
              }`}
            >
              Daftar
            </button>
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="mb-4 px-3 py-2.5 rounded-xl bg-emerald-500/12 backdrop-blur-md border border-emerald-300/75 text-emerald-900 text-xs flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mb-4 px-3 py-2.5 rounded-xl bg-red-500/10 backdrop-blur-md border border-red-300/70 text-red-800 text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {isForgotMode ? (
          forgotStep === 'verify' ? (
            <form onSubmit={handleVerifyAccountSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  value={forgotUsername}
                  onChange={(e) => setForgotUsername(e.target.value)}
                  placeholder="nama.pengguna"
                  required
                  className="w-full px-3.5 py-2.5 glass-input text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  NIP / Nomor Registrasi Pegawai
                </label>
                <input
                  type="text"
                  value={forgotNip}
                  onChange={(e) => setForgotNip(e.target.value)}
                  placeholder="Masukkan NIP terdaftar"
                  required
                  className="w-full px-3.5 py-2.5 glass-input text-xs font-mono-numbers"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 glass-btn-primary font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <KeyRound className="w-4 h-4" />
                <span>Verifikasi Akun</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsForgotMode(false);
                  setErrorMessage(null);
                }}
                className="w-full py-2 px-4 glass-btn-secondary font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Masuk</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPasswordSubmit} className="space-y-3.5">
              {verifiedAccount && (
                <div className="p-3 rounded-xl glass-subsurface space-y-0.5 text-xs">
                  <div className="font-semibold text-slate-900">
                    {verifiedAccount.profile.name}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {verifiedAccount.profile.roleTitle} ·{' '}
                    <span className="font-mono-numbers text-blue-700 font-semibold">
                      @{verifiedAccount.username}
                    </span>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Kata Sandi Baru
                </label>
                <div className="relative">
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    minLength={8}
                    required
                    className="w-full pl-3.5 pr-9 py-2.5 glass-input text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-700 cursor-pointer"
                    aria-label={
                      showResetPassword ? 'Sembunyikan sandi' : 'Lihat sandi'
                    }
                  >
                    {showResetPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Konfirmasi Kata Sandi Baru
                </label>
                <input
                  type={showResetPassword ? 'text' : 'password'}
                  value={resetConfirmPassword}
                  onChange={(e) => setResetConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  minLength={8}
                  required
                  className="w-full px-3.5 py-2.5 glass-input text-xs"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 glass-btn-primary font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>Simpan Kata Sandi Baru</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsForgotMode(false);
                  setErrorMessage(null);
                }}
                className="w-full py-2 px-4 glass-btn-secondary font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Masuk</span>
              </button>
            </form>
          )
        ) : activeTab === 'masuk' ? (
          <form onSubmit={handleLoginSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Username
              </label>
              <input
                type="text"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="nama.pengguna"
                required
                className="w-full px-3.5 py-2.5 glass-input text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  required
                  className="w-full pl-3.5 pr-9 py-2.5 glass-input text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-700 cursor-pointer"
                  aria-label={
                    showLoginPassword ? 'Sembunyikan sandi' : 'Lihat sandi'
                  }
                >
                  {showLoginPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              <div className="mt-1.5 flex justify-end">
                <button
                  type="button"
                  onClick={openForgotPassword}
                  className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 hover:underline cursor-pointer transition"
                >
                  Lupa kata sandi?
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 glass-btn-primary font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <span>Masuk</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nama Lengkap & Gelar
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="dr. Contoh Spesialis / Ns. Nama, S.Kep"
                required
                className="w-full px-3.5 py-2.5 glass-input text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Peran Pengguna (Role)
              </label>
              <div className="relative">
                <select
                  value={regRole}
                  onChange={(e) => setRegRole(e.target.value as UserRole)}
                  className="w-full appearance-none pl-3.5 pr-9 py-2.5 glass-input text-xs font-medium cursor-pointer"
                >
                  <option value="dokter">Dokter</option>
                  <option value="bidan">Bidan</option>
                  <option value="rekam_medis">Petugas Rekam Medis</option>
                  <option value="manajemen">Manajemen RS</option>
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                NIP / Nomor Registrasi Pegawai (5 Angka)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={5}
                pattern="\d{5}"
                value={nip}
                onChange={(e) =>
                  setNip(e.target.value.replace(/\D/g, '').slice(0, 5))
                }
                placeholder="12345"
                required
                className="w-full px-3.5 py-2.5 glass-input text-xs font-mono-numbers"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Username Baru
              </label>
              <input
                type="text"
                value={regUsername}
                onChange={(e) => setRegUsername(e.target.value)}
                placeholder="nama.pengguna"
                required
                className="w-full px-3.5 py-2.5 glass-input text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  type={showRegPassword ? 'text' : 'password'}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  minLength={8}
                  required
                  className="w-full pl-3.5 pr-9 py-2.5 glass-input text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-700 cursor-pointer"
                  aria-label={
                    showRegPassword ? 'Sembunyikan sandi' : 'Lihat sandi'
                  }
                >
                  {showRegPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 glass-btn-primary font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <span>Daftar & Masuk</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}
          </div>
        </div>
      </div>
    </div>
  );
};
