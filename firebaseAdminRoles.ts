import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ALL_STAFF_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  type AdminUserPublic,
  type EmployeeRole,
  type StaffPermission,
  type UserStatus,
} from '../types/store';

export const PRIMARY_SUPER_ADMIN_EMAIL = 'kamalyawale44@gmail.com';

export function isPrimarySuperAdminEmail(email: string | null | undefined): boolean {
  return (email ?? '').trim().toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL;
}

export function sanitizeStaffPermissions(raw: unknown): StaffPermission[] {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set<string>(ALL_STAFF_PERMISSIONS);
  const out: StaffPermission[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && allowed.has(item) && !out.includes(item as StaffPermission)) {
      out.push(item as StaffPermission);
    }
  }
  return out;
}

export async function verifyOwnerInitializationEmail(
  email: string,
  idToken?: string
): Promise<{ authorized: boolean; error?: string }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }

  try {
    const response = await fetch('/api/auth/verify-owner-init', {
      method: 'POST',
      headers,
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      authorized?: boolean;
      error?: string;
    };
    const authorized = response.ok && Boolean(data?.authorized);
    return {
      authorized,
      error: authorized
        ? undefined
        : data?.error ||
          'Unable to verify designated store owner authorization. Please try again.',
    };
  } catch {
    return {
      authorized: false,
      error: 'Network error while verifying designated store owner authorization.',
    };
  }
}

export interface AdminInviteRecord {
  inviteId: string;
  email: string;
  fullName: string;
  role: EmployeeRole;
  permissions: StaffPermission[];
  status: 'Pending' | 'Accepted' | 'Revoked';
  invitedByUid: string;
  createdAt: string;
  updatedAt: string;
}

export type AuthResolutionResult =
  | { status: 'authorized'; user: AdminUserPublic }
  | { status: 'unverified'; email: string }
  | { status: 'unauthorized'; reason: string };

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') {
    return val;
  }
  return new Date().toISOString();
}

export async function hashEmailId(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const data = new TextEncoder().encode(normalized);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function mapDocToAdminUser(id: string, data: Record<string, unknown>): AdminUserPublic {
  const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
  const isOwner = isPrimarySuperAdminEmail(email);
  const role: AdminUserPublic['role'] =
    isOwner && data.role === 'Admin'
      ? 'Admin'
      : data.role === 'Manager'
      ? 'Manager'
      : 'Staff';

  const permissions: StaffPermission[] = isOwner
    ? [...ALL_STAFF_PERMISSIONS]
    : Array.isArray(data.permissions)
    ? sanitizeStaffPermissions(data.permissions)
    : [...DEFAULT_ROLE_PERMISSIONS[role === 'Manager' ? 'Manager' : 'Staff']];

  return {
    id,
    fullName: typeof data.fullName === 'string' ? data.fullName : 'Portal User',
    email,
    role,
    status: data.status === 'Disabled' ? 'Disabled' : 'Active',
    isPrimarySuperAdmin: isOwner && role === 'Admin',
    permissions,
    createdAt: timestampToIso(data.createdAt),
    lastLoginAt: data.lastLoginAt ? timestampToIso(data.lastLoginAt) : undefined,
  };
}

function mapDocToAdminInvite(
  id: string,
  data: Record<string, unknown>
): AdminInviteRecord {
  const role: EmployeeRole = data.role === 'Manager' ? 'Manager' : 'Staff';
  const permissions = Array.isArray(data.permissions)
    ? sanitizeStaffPermissions(data.permissions)
    : [...DEFAULT_ROLE_PERMISSIONS[role]];

  return {
    inviteId: id,
    email: typeof data.email === 'string' ? data.email : '',
    fullName: typeof data.fullName === 'string' ? data.fullName : 'Team Member',
    role,
    permissions,
    status:
      data.status === 'Accepted' || data.status === 'Revoked'
        ? data.status
        : 'Pending',
    invitedByUid: typeof data.invitedByUid === 'string' ? data.invitedByUid : '',
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

export async function resolveOrProvisionAdminProfile(
  firebaseUser: User
): Promise<AuthResolutionResult> {
  const normalizedEmail = (firebaseUser.email ?? '').trim().toLowerCase();
  if (!normalizedEmail) {
    return {
      status: 'unauthorized',
      reason: 'An email address is required to access the Admin Portal.',
    };
  }

  if (!firebaseUser.emailVerified) {
    return {
      status: 'unverified',
      email: normalizedEmail,
    };
  }

  const userDocPath = `admin_users/${firebaseUser.uid}`;
  let existingSnap;
  try {
    existingSnap = await getDoc(doc(db, 'admin_users', firebaseUser.uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userDocPath);
  }

  if (existingSnap.exists()) {
    const data = existingSnap.data() as Record<string, unknown>;
    if (data.status === 'Disabled') {
      return {
        status: 'unauthorized',
        reason:
          'This account has been disabled by the Primary Super Admin. Contact the store owner for access.',
      };
    }

    if (data.role === 'Admin' && !isPrimarySuperAdminEmail(normalizedEmail)) {
      return {
        status: 'unauthorized',
        reason:
          'Access denied. Only kamalyawale44@gmail.com may hold Primary Super Admin privileges.',
      };
    }

    try {
      await updateDoc(doc(db, 'admin_users', firebaseUser.uid), {
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userDocPath);
    }

    return {
      status: 'authorized',
      user: mapDocToAdminUser(firebaseUser.uid, {
        ...data,
        lastLoginAt: new Date().toISOString(),
      }),
    };
  }

  // Bootstrap Sole Primary Super Admin profile (kamalyawale44@gmail.com only)
  if (isPrimarySuperAdminEmail(normalizedEmail)) {
    const idToken = await firebaseUser.getIdToken();
    const ownerCheck = await verifyOwnerInitializationEmail(normalizedEmail, idToken);
    if (ownerCheck.authorized) {
      const bootstrapRef = doc(db, 'admin_config', 'bootstrap');
      let bootstrapSnap;
      try {
        bootstrapSnap = await getDoc(bootstrapRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, 'admin_config/bootstrap');
      }

      if (bootstrapSnap.exists()) {
        return {
          status: 'unauthorized',
          reason:
            'Primary Super Admin initialization has already been completed under another account ID.',
        };
      }

      const displayNameRaw = (firebaseUser.displayName ?? '').trim();
      const safeFullName =
        displayNameRaw.length >= 2 && displayNameRaw.length <= 100
          ? displayNameRaw
          : 'Primary Super Admin';

      const batch = writeBatch(db);
      batch.set(doc(db, 'admin_users', firebaseUser.uid), {
        uid: firebaseUser.uid,
        email: PRIMARY_SUPER_ADMIN_EMAIL,
        fullName: safeFullName,
        role: 'Admin',
        status: 'Active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
      batch.set(bootstrapRef, {
        initialized: true,
        ownerUid: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, userDocPath);
      }

      const nowIso = new Date().toISOString();
      return {
        status: 'authorized',
        user: {
          id: firebaseUser.uid,
          fullName: safeFullName,
          email: PRIMARY_SUPER_ADMIN_EMAIL,
          role: 'Admin',
          status: 'Active',
          isPrimarySuperAdmin: true,
          permissions: [...ALL_STAFF_PERMISSIONS],
          createdAt: nowIso,
          lastLoginAt: nowIso,
        },
      };
    }
  }

  // Check for a Pending Staff/Manager invitation created by the Primary Super Admin
  const inviteId = await hashEmailId(normalizedEmail);
  const invitePath = `admin_invites/${inviteId}`;
  let inviteSnap = null;
  try {
    inviteSnap = await getDoc(doc(db, 'admin_invites', inviteId));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (
      msg.toLowerCase().includes('permission') ||
      msg.toLowerCase().includes('insufficient')
    ) {
      inviteSnap = null;
    } else {
      handleFirestoreError(err, OperationType.GET, invitePath);
    }
  }

  if (inviteSnap && inviteSnap.exists()) {
    const inviteData = inviteSnap.data() as Record<string, unknown>;
    if (inviteData.status === 'Pending') {
      if (inviteData.role !== 'Manager' && inviteData.role !== 'Staff') {
        return {
          status: 'unauthorized',
          reason:
            'Invitation denied. Non-owner accounts may only be assigned Staff or Manager permissions.',
        };
      }

      const assignedRole: EmployeeRole = inviteData.role;
      const assignedNameRaw =
        typeof inviteData.fullName === 'string' ? inviteData.fullName.trim() : '';
      const assignedName =
        assignedNameRaw.length >= 2 && assignedNameRaw.length <= 100
          ? assignedNameRaw
          : 'A.A Dandi Staff';

      const hasExplicitPerms = Array.isArray(inviteData.permissions);
      const grantedPermissions = hasExplicitPerms
        ? sanitizeStaffPermissions(inviteData.permissions)
        : [...DEFAULT_ROLE_PERMISSIONS[assignedRole]];

      const userPayload: Record<string, unknown> = {
        uid: firebaseUser.uid,
        email: normalizedEmail,
        fullName: assignedName,
        role: assignedRole,
        status: 'Active',
        inviteId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      };
      if (hasExplicitPerms) {
        userPayload.permissions = grantedPermissions;
      }

      const batch = writeBatch(db);
      batch.set(doc(db, 'admin_users', firebaseUser.uid), userPayload);
      batch.update(doc(db, 'admin_invites', inviteId), {
        status: 'Accepted',
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, userDocPath);
      }

      const nowIso = new Date().toISOString();
      return {
        status: 'authorized',
        user: {
          id: firebaseUser.uid,
          fullName: assignedName,
          email: normalizedEmail,
          role: assignedRole,
          status: 'Active',
          isPrimarySuperAdmin: false,
          permissions: grantedPermissions,
          createdAt: nowIso,
          lastLoginAt: nowIso,
        },
      };
    }
  }

  return {
    status: 'unauthorized',
    reason:
      'Access denied. Only the Primary Super Admin (kamalyawale44@gmail.com) or explicitly invited A.A Dandi staff may access this portal.',
  };
}

export async function listAdminUsersAndInvites(): Promise<{
  users: AdminUserPublic[];
  invites: AdminInviteRecord[];
}> {
  let usersSnap;
  try {
    usersSnap = await getDocs(query(collection(db, 'admin_users'), limit(100)));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_users');
  }

  let invitesSnap;
  try {
    invitesSnap = await getDocs(query(collection(db, 'admin_invites'), limit(100)));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_invites');
  }

  const users = usersSnap.docs.map((d) =>
    mapDocToAdminUser(d.id, d.data() as Record<string, unknown>)
  );
  const invites = invitesSnap.docs.map((d) =>
    mapDocToAdminInvite(d.id, d.data() as Record<string, unknown>)
  );

  users.sort((a, b) => a.fullName.localeCompare(b.fullName));
  invites.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return { users, invites };
}

export async function createOrUpdateAdminInvite(input: {
  fullName: string;
  email: string;
  role: EmployeeRole;
  permissions: StaffPermission[];
  invitedByUid: string;
}): Promise<void> {
  const normalizedEmail = input.email.trim().toLowerCase().slice(0, 160);
  const safeName = input.fullName.trim().slice(0, 100);
  if (safeName.length < 2 || normalizedEmail.length < 5) {
    throw new Error('Valid full name (2+ chars) and email address are required.');
  }
  if (isPrimarySuperAdminEmail(normalizedEmail)) {
    throw new Error('The Primary Super Admin account does not require a staff invitation.');
  }
  if (input.role !== 'Staff' && input.role !== 'Manager') {
    throw new Error('Employees may only be assigned Staff or Manager roles.');
  }

  const safePermissions = sanitizeStaffPermissions(input.permissions);
  const inviteId = await hashEmailId(normalizedEmail);
  const path = `admin_invites/${inviteId}`;

  try {
    const existing = await getDoc(doc(db, 'admin_invites', inviteId));
    if (existing.exists()) {
      await updateDoc(doc(db, 'admin_invites', inviteId), {
        fullName: safeName,
        role: input.role,
        permissions: safePermissions,
        status: 'Pending',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'admin_invites', inviteId), {
        inviteId,
        email: normalizedEmail,
        fullName: safeName,
        role: input.role,
        permissions: safePermissions,
        status: 'Pending',
        invitedByUid: input.invitedByUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateAdminInviteStatus(
  inviteId: string,
  status: 'Pending' | 'Revoked'
): Promise<void> {
  const path = `admin_invites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'admin_invites', inviteId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteAdminInvite(inviteId: string): Promise<void> {
  const path = `admin_invites/${inviteId}`;
  try {
    await deleteDoc(doc(db, 'admin_invites', inviteId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function updateAdminUserDoc(
  userId: string,
  targetEmail: string,
  updates: {
    fullName?: string;
    role?: EmployeeRole;
    status?: UserStatus;
    permissions?: StaffPermission[];
  }
): Promise<void> {
  if (isPrimarySuperAdminEmail(targetEmail)) {
    throw new Error('The Primary Super Admin account is protected and cannot be altered.');
  }

  const path = `admin_users/${userId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.fullName !== undefined) {
    payload.fullName = updates.fullName.trim().slice(0, 100);
  }
  if (updates.role !== undefined) {
    if (updates.role !== 'Staff' && updates.role !== 'Manager') {
      throw new Error('Only Staff or Manager roles may be assigned to employees.');
    }
    payload.role = updates.role;
  }
  if (updates.status !== undefined) {
    payload.status = updates.status;
  }
  if (updates.permissions !== undefined) {
    payload.permissions = sanitizeStaffPermissions(updates.permissions);
  }
  try {
    await updateDoc(doc(db, 'admin_users', userId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteAdminUserDoc(
  userId: string,
  targetEmail: string
): Promise<void> {
  if (isPrimarySuperAdminEmail(targetEmail)) {
    throw new Error('The Primary Super Admin account is protected and cannot be deleted.');
  }
  const path = `admin_users/${userId}`;
  try {
    await deleteDoc(doc(db, 'admin_users', userId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
