/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { UserProfile } from '../types/medinsight';
import { DOCTOR_PROFILES, MOCK_USERS } from '../data/mockData';

export interface StoredAccount {
  username: string;
  password: string;
  profile: UserProfile;
}

const STORAGE_KEY = 'medinsight_registered_accounts_v1';
let memoryAccounts: StoredAccount[] | null = null;

export const DEFAULT_ACCOUNTS: StoredAccount[] = [
  {
    username: 'nurul.rmik',
    password: 'password123',
    profile: MOCK_USERS.rekam_medis,
  },
  {
    username: 'darmawan.mars',
    password: 'password123',
    profile: MOCK_USERS.manajemen,
  },
  {
    username: 'bidan.siti',
    password: 'password123',
    profile: MOCK_USERS.bidan,
  },
  ...DOCTOR_PROFILES.map((doc) => ({
    username: doc.username || doc.id,
    password: 'password123',
    profile: doc,
  })),
];

export function normalizeDoctorName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\bdrg?\./g, '')
    .split(',')[0]
    .replace(/\bsp\.[a-z0-9\-()]+/gi, '')
    .replace(/\(k\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSameDoctor(
  doctorUser: UserProfile | null | undefined,
  dpjpName: string
): boolean {
  if (!doctorUser || doctorUser.role !== 'dokter') return false;
  const userNorm = normalizeDoctorName(doctorUser.name);
  const dpjpNorm = normalizeDoctorName(dpjpName);
  if (!userNorm || !dpjpNorm) return false;
  return (
    userNorm === dpjpNorm ||
    dpjpNorm.includes(userNorm) ||
    userNorm.includes(dpjpNorm)
  );
}

export function normalizeMidwifeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\bbdn\.?/gi, '')
    .split(',')[0]
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSameMidwife(
  midwifeUser: UserProfile | null | undefined,
  targetName: string
): boolean {
  if (!midwifeUser || midwifeUser.role !== 'bidan') return false;
  const userNorm = normalizeMidwifeName(midwifeUser.name);
  const targetNorm = normalizeMidwifeName(targetName);
  if (!userNorm || !targetNorm) return false;
  return (
    userNorm === targetNorm ||
    targetNorm.includes(userNorm) ||
    userNorm.includes(targetNorm)
  );
}

export function isClinicianTargetForUser(
  user: UserProfile | null | undefined,
  targetRole: 'dokter' | 'bidan',
  targetName: string
): boolean {
  if (!user) return false;
  if (targetRole === 'dokter') return isSameDoctor(user, targetName);
  return isSameMidwife(user, targetName);
}

export function readStoredAccounts(): StoredAccount[] {
  if (memoryAccounts !== null) {
    return memoryAccounts;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      memoryAccounts = parsed;
      return parsed;
    }
    return [];
  } catch {
    return [];
  }
}

function writeStoredAccounts(accounts: StoredAccount[]): void {
  memoryAccounts = accounts;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function getAllAccounts(): StoredAccount[] {
  const stored = readStoredAccounts();
  const byUsername = new Map<string, StoredAccount>();

  DEFAULT_ACCOUNTS.forEach((acc) => {
    byUsername.set(acc.username.toLowerCase(), acc);
  });

  stored.forEach((acc) => {
    const key = acc.username.toLowerCase();
    // Skip obsolete previous default management account
    if (key === 'hendra.mars') return;
    const defaultMatch = byUsername.get(key);
    if (defaultMatch) {
      // Preserve custom password changes while keeping updated default profile
      byUsername.set(key, {
        username: defaultMatch.username,
        password: acc.password,
        profile: defaultMatch.profile,
      });
    } else {
      byUsername.set(key, acc);
    }
  });

  return Array.from(byUsername.values());
}

export function registerNewAccount(account: StoredAccount): void {
  const stored = readStoredAccounts().filter(
    (acc) => acc.username.toLowerCase() !== account.username.toLowerCase()
  );
  writeStoredAccounts([account, ...stored]);
}

export function updateAccountPassword(
  user: UserProfile,
  newPassword: string
): boolean {
  const targetUsername = getUsernameForUser(user).toLowerCase();
  const stored = readStoredAccounts();
  const existingStored = stored.find(
    (acc) => acc.username.toLowerCase() === targetUsername
  );

  if (existingStored) {
    const updated = stored.map((acc) =>
      acc.username.toLowerCase() === targetUsername
        ? { ...acc, password: newPassword }
        : acc
    );
    writeStoredAccounts(updated);
    return true;
  }

  const defaultAccount = DEFAULT_ACCOUNTS.find(
    (acc) => acc.username.toLowerCase() === targetUsername
  );
  const newEntry: StoredAccount = {
    username: targetUsername,
    password: newPassword,
    profile: defaultAccount?.profile ?? { ...user, username: targetUsername },
  };
  writeStoredAccounts([newEntry, ...stored]);
  return true;
}

export function getUsernameForUser(user: UserProfile): string {
  if (user.username && user.username.trim()) {
    return user.username.trim();
  }
  const byId = DEFAULT_ACCOUNTS.find((acc) => acc.profile.id === user.id);
  if (byId) return byId.username;
  return user.email.split('@')[0] || 'pengguna';
}

export function getPasswordForUser(user: UserProfile): string {
  const targetUsername = getUsernameForUser(user).toLowerCase();
  const match = getAllAccounts().find(
    (acc) => acc.username.toLowerCase() === targetUsername
  );
  return match?.password ?? 'password123';
}

export function getNameInitial(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed) return '?';
  const withoutTitle = trimmed.replace(
    /^(drg?\.|ns\.|bdn\.|prof\.|drs\.|dra\.|h\.|hj\.)\s+/i,
    ''
  );
  const target = withoutTitle.trim() || trimmed;
  return target.charAt(0).toUpperCase();
}
