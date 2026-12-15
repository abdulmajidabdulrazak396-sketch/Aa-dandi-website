import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  ALL_STAFF_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  type EmployeeRole,
  type StaffPermission,
  type UserRole,
} from '../src/types/store.ts';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PRIMARY_SUPER_ADMIN_EMAIL = 'kamalyawale44@gmail.com';

function loadFirebaseConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  const parsed = JSON.parse(raw) as Partial<FirebaseAppletConfig>;

  if (
    !parsed.projectId ||
    parsed.projectId === 'remixed-project-id' ||
    !parsed.firestoreDatabaseId ||
    parsed.firestoreDatabaseId === 'remixed-firestore-database-id'
  ) {
    throw new Error(
      'Firebase project is not provisioned. Check firebase-applet-config.json.'
    );
  }

  return {
    projectId: parsed.projectId,
    firestoreDatabaseId: parsed.firestoreDatabaseId,
  };
}

const firebaseConfig = loadFirebaseConfig();

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });

export function getDesignatedOwnerEmails(): string[] {
  return [PRIMARY_SUPER_ADMIN_EMAIL];
}

function timingSafeEmailEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a.trim().toLowerCase(), 'utf8');
  const bufB = Buffer.from(b.trim().toLowerCase(), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isPrimarySuperAdminEmail(candidateEmail: string): boolean {
  const normalized = candidateEmail.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalized)) return false;
  return timingSafeEmailEqual(normalized, PRIMARY_SUPER_ADMIN_EMAIL);
}

export function isDesignatedOwnerEmail(candidateEmail: string): boolean {
  return isPrimarySuperAdminEmail(candidateEmail);
}

export async function verifyOwnerInitializationRequest(
  email: string,
  bearerHeader?: string
): Promise<{ authorized: boolean; error?: string }> {
  const normalized = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalized)) {
    return { authorized: false, error: 'Please enter a valid email address.' };
  }

  if (bearerHeader && bearerHeader.startsWith('Bearer ')) {
    const idToken = bearerHeader.slice('Bearer '.length).trim();
    if (!idToken) {
      return { authorized: false, error: 'Invalid authentication token.' };
    }
    try {
      const decoded = await getAuth(adminApp).verifyIdToken(idToken);
      const tokenEmail = (decoded.email ?? '').trim().toLowerCase();
      if (
        !decoded.email_verified ||
        !tokenEmail ||
        !timingSafeEmailEqual(tokenEmail, normalized)
      ) {
        return {
          authorized: false,
          error:
            'A verified Firebase account matching the Primary Super Admin email is required.',
        };
      }
    } catch {
      return { authorized: false, error: 'Invalid or expired Firebase ID token.' };
    }
  }

  if (!isPrimarySuperAdminEmail(normalized)) {
    return {
      authorized: false,
      error:
        'Public registration is disabled. Only the designated A.A Dandi Nigerian Limited Primary Super Admin email can initialize the administrator account.',
    };
  }

  return { authorized: true };
}

export interface AdminSessionClaims {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  isPrimarySuperAdmin: boolean;
  permissions: StaffPermission[];
}

export interface AuthenticatedRequest extends Request {
  adminSession?: AdminSessionClaims;
}

interface FirestoreDocumentResponse {
  fields?: {
    role?: { stringValue?: string };
    status?: { stringValue?: string };
    fullName?: { stringValue?: string };
    email?: { stringValue?: string };
    permissions?: {
      arrayValue?: {
        values?: Array<{ stringValue?: string }>;
      };
    };
  };
}

function parseFirestorePermissions(
  role: EmployeeRole,
  docFields: NonNullable<FirestoreDocumentResponse['fields']>
): StaffPermission[] {
  const rawValues = docFields.permissions?.arrayValue?.values;
  if (!Array.isArray(rawValues)) {
    return [...DEFAULT_ROLE_PERMISSIONS[role]];
  }
  const allowedSet = new Set<string>(ALL_STAFF_PERMISSIONS);
  const parsed: StaffPermission[] = [];
  for (const entry of rawValues) {
    const val = entry?.stringValue;
    if (val && allowedSet.has(val) && !parsed.includes(val as StaffPermission)) {
      parsed.push(val as StaffPermission);
    }
  }
  return parsed;
}

async function fetchAuthorizedFirestoreRole(
  uid: string,
  idToken: string,
  tokenEmail: string
): Promise<AdminSessionClaims | null> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
    return null;
  }

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(
    firebaseConfig.firestoreDatabaseId
  )}/documents/admin_users/${encodeURIComponent(uid)}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (!response.ok) {
    return null;
  }

  const docData = (await response.json()) as FirestoreDocumentResponse;
  const fields = docData?.fields;
  if (!fields) {
    return null;
  }

  const status = fields.status?.stringValue;
  const role = fields.role?.stringValue;
  const docEmail = (fields.email?.stringValue ?? '').trim().toLowerCase();
  const fullName = fields.fullName?.stringValue ?? 'Store Staff';

  if (status !== 'Active') {
    return null;
  }

  if (!docEmail || !timingSafeEmailEqual(docEmail, tokenEmail)) {
    return null;
  }

  // Sole Primary Super Admin enforcement: only kamalyawale44@gmail.com may ever hold Admin role
  if (role === 'Admin') {
    if (!isPrimarySuperAdminEmail(tokenEmail) || !isPrimarySuperAdminEmail(docEmail)) {
      return null;
    }
    return {
      userId: uid,
      email: PRIMARY_SUPER_ADMIN_EMAIL,
      fullName,
      role: 'Admin',
      isPrimarySuperAdmin: true,
      permissions: [...ALL_STAFF_PERMISSIONS],
    };
  }

  if (role !== 'Manager' && role !== 'Staff') {
    return null;
  }

  return {
    userId: uid,
    email: docEmail,
    fullName,
    role,
    isPrimarySuperAdmin: false,
    permissions: parseFirestorePermissions(role, fields),
  };
}

export async function requireAdminAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication required. Please sign in with an authorized account.',
    });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({
      error: 'Authentication required. Please sign in with an authorized account.',
    });
    return;
  }

  try {
    const decoded = await getAuth(adminApp).verifyIdToken(idToken);
    if (!decoded.email_verified || typeof decoded.email !== 'string') {
      res.status(403).json({
        error: 'Email verification is required before accessing the Admin Portal.',
      });
      return;
    }

    const tokenEmail = decoded.email.trim().toLowerCase();
    const session = await fetchAuthorizedFirestoreRole(decoded.uid, idToken, tokenEmail);
    if (!session) {
      res.status(403).json({
        error:
          'Access denied. Only the Primary Super Admin or explicitly authorized A.A Dandi staff can access this portal.',
      });
      return;
    }

    req.adminSession = session;
    next();
  } catch {
    res.status(401).json({
      error: 'Invalid or expired authentication session. Please sign in again.',
    });
  }
}

export function requireSuperAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const session = req.adminSession;
  if (!session) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (
    !session.isPrimarySuperAdmin ||
    session.role !== 'Admin' ||
    !isPrimarySuperAdminEmail(session.email)
  ) {
    res.status(403).json({
      error:
        'Forbidden. Only the Primary Super Admin (kamalyawale44@gmail.com) can access administrative settings and role management.',
    });
    return;
  }
  next();
}

export function requirePermission(permission: StaffPermission) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const session = req.adminSession;
    if (!session) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (session.isPrimarySuperAdmin) {
      next();
      return;
    }
    if (!session.permissions.includes(permission)) {
      res.status(403).json({
        error: `Forbidden. You do not have the "${permission}" permission granted by the Primary Super Admin.`,
      });
      return;
    }
    next();
  };
}
