import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  LeadRecord,
  ProductProfile,
  WorkspaceDoc,
  WorkspaceInvite,
  WorkspaceMember,
} from './types';
import { extractMobile } from './constants';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firebase connection offline. Check configuration.');
    }
  }
}

void testFirestoreConnection();

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function makeWorkspaceId(uid: string): string {
  const cleanUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  return `ws_${cleanUid}_${Date.now().toString(36)}`;
}

export async function ensureUserAndWorkspace(
  user: User,
): Promise<{ workspace: WorkspaceDoc; role: 'owner' | 'sales' }> {
  const userPath = `users/${user.uid}`;
  let workspaceId = '';

  try {
    const userSnap = await getDoc(doc(db, 'users', user.uid));
    if (userSnap.exists()) {
      workspaceId = String(userSnap.data().defaultWorkspaceId || '');
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  if (workspaceId) {
    const wsPath = `workspaces/${workspaceId}`;
    try {
      const wsSnap = await getDoc(doc(db, 'workspaces', workspaceId));
      if (wsSnap.exists()) {
        const d = wsSnap.data();
        const role: 'owner' | 'sales' = d.ownerId === user.uid ? 'owner' : 'sales';
        return {
          workspace: {
            id: wsSnap.id,
            ownerId: String(d.ownerId),
            name: String(d.name || 'فضای کار فروش'),
            plan: Number(d.plan || 0),
            product: (d.product as ProductProfile) || {},
            market: typeof d.market === 'string' ? d.market : undefined,
            tpl: typeof d.tpl === 'string' ? d.tpl : undefined,
            usage: (d.usage as Record<string, string[]>) || {},
          },
          role,
        };
      }
    } catch {
      // Membership may have changed; create a fresh personal workspace below
    }
  }

  const newWsId = makeWorkspaceId(user.uid);
  const wsName = user.displayName ? `کسب‌وکار ${user.displayName}`.slice(0, 100) : 'کسب‌وکار من';
  const batch = writeBatch(db);

  batch.set(doc(db, 'workspaces', newWsId), {
    ownerId: user.uid,
    name: wsName,
    plan: 0,
    product: {},
    usage: {},
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'workspaces', newWsId, 'members', user.uid), {
    uid: user.uid,
    email: (user.email || '').slice(0, 200),
    displayName: (user.displayName || '').slice(0, 120),
    role: 'owner',
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', user.uid), {
    uid: user.uid,
    email: (user.email || '').slice(0, 200),
    displayName: (user.displayName || '').slice(0, 120),
    defaultWorkspaceId: newWsId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${newWsId}`);
  }

  return {
    workspace: {
      id: newWsId,
      ownerId: user.uid,
      name: wsName,
      plan: 0,
      product: {},
      usage: {},
    },
    role: 'owner',
  };
}

export async function loadWorkspaceLeads(workspaceId: string): Promise<LeadRecord[]> {
  const leadsPath = `workspaces/${workspaceId}/leads`;
  try {
    const q = query(
      collection(db, 'workspaces', workspaceId, 'leads'),
      where('workspaceId', '==', workspaceId),
      limit(500),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        workspaceId: String(data.workspaceId || workspaceId),
        ownerId: String(data.ownerId || ''),
        name: String(data.name || ''),
        kind: (data.kind as LeadRecord['kind']) || 'company',
        industry: String(data.industry || ''),
        city: String(data.city || ''),
        contact: String(data.contact || ''),
        family: String(data.family || ''),
        phone: String(data.phone || ''),
        telegram: String(data.telegram || ''),
        instagram: String(data.instagram || ''),
        need: String(data.need || ''),
        size: (data.size as LeadRecord['size']) || 'mid',
        stage: (data.stage as LeadRecord['stage']) || 'new',
        follow: String(data.follow || ''),
        amount: Number(data.amount || 0),
        end: String(data.end || ''),
        optout: Boolean(data.optout),
        sentAt: String(data.sentAt || ''),
        notes: Array.isArray(data.notes) ? data.notes : [],
        ai: data.ai as LeadRecord['ai'],
        reply: typeof data.reply === 'string' ? data.reply : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, leadsPath);
  }
}

export async function saveLeadToFirestore(
  workspaceId: string,
  uid: string,
  lead: LeadRecord,
  isExisting: boolean,
): Promise<void> {
  const leadPath = `workspaces/${workspaceId}/leads/${lead.id}`;
  const cleanPayload: Record<string, unknown> = {
    name: lead.name.trim().slice(0, 140),
    kind: lead.kind || 'company',
    industry: (lead.industry || '').trim().slice(0, 100),
    city: (lead.city || '').trim().slice(0, 60),
    contact: (lead.contact || '').trim().slice(0, 80),
    family: (lead.family || '').trim().slice(0, 80),
    phone: (lead.phone || '').trim().slice(0, 30),
    telegram: (lead.telegram || '').trim().slice(0, 80),
    instagram: (lead.instagram || '').trim().slice(0, 80),
    need: (lead.need || '').trim().slice(0, 1500),
    size: lead.size || 'mid',
    stage: lead.stage || 'new',
    follow: (lead.follow || '').slice(0, 20),
    amount: Math.max(0, Number(lead.amount || 0)),
    end: (lead.end || '').slice(0, 20),
    optout: Boolean(lead.optout),
    sentAt: (lead.sentAt || '').slice(0, 20),
    notes: (lead.notes || []).slice(0, 100),
    updatedAt: serverTimestamp(),
  };

  if (lead.ai) cleanPayload.ai = lead.ai;
  if (typeof lead.reply === 'string' && lead.reply) {
    cleanPayload.reply = lead.reply.slice(0, 4000);
  }

  try {
    if (isExisting) {
      await updateDoc(doc(db, 'workspaces', workspaceId, 'leads', lead.id), cleanPayload);
    } else {
      await setDoc(doc(db, 'workspaces', workspaceId, 'leads', lead.id), {
        ...cleanPayload,
        workspaceId,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }

    const mob = extractMobile(lead.phone);
    if (lead.optout && mob) {
      await setDoc(doc(db, 'workspaces', workspaceId, 'suppress', mob), {
        workspaceId,
        phone: mob,
        reason: 'درخواست عدم تماس',
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isExisting ? OperationType.UPDATE : OperationType.CREATE, leadPath);
  }
}

export async function deleteLeadFromFirestore(workspaceId: string, leadId: string): Promise<void> {
  const leadPath = `workspaces/${workspaceId}/leads/${leadId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'leads', leadId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, leadPath);
  }
}

export async function updateWorkspaceSettings(
  workspaceId: string,
  fields: Partial<Pick<WorkspaceDoc, 'name' | 'product' | 'market' | 'tpl' | 'usage'>>,
): Promise<void> {
  const wsPath = `workspaces/${workspaceId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (fields.name !== undefined) payload.name = fields.name.trim().slice(0, 120);
  if (fields.product !== undefined) payload.product = fields.product;
  if (fields.market !== undefined) payload.market = fields.market.slice(0, 12000);
  if (fields.tpl !== undefined) payload.tpl = fields.tpl.slice(0, 800);
  if (fields.usage !== undefined) payload.usage = fields.usage;

  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, wsPath);
  }
}

export async function listWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
  const path = `workspaces/${workspaceId}/members`;
  try {
    const snap = await getDocs(query(collection(db, 'workspaces', workspaceId, 'members'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        email: typeof data.email === 'string' ? data.email : undefined,
        displayName: typeof data.displayName === 'string' ? data.displayName : undefined,
        role: data.role === 'owner' ? 'owner' : 'sales',
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listMyIncomingInvites(email: string): Promise<WorkspaceInvite[]> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'invites'), where('email', '==', cleanEmail), limit(20)),
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        workspaceId: String(data.workspaceId),
        workspaceName: String(data.workspaceName || 'فضای کار'),
        email: String(data.email),
        role: 'sales',
        createdBy: String(data.createdBy),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'invites');
  }
}

export async function listSentInvites(uid: string): Promise<WorkspaceInvite[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'invites'), where('createdBy', '==', uid), limit(30)),
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        workspaceId: String(data.workspaceId),
        workspaceName: String(data.workspaceName || 'فضای کار'),
        email: String(data.email),
        role: 'sales',
        createdBy: String(data.createdBy),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'invites');
  }
}

export async function createWorkspaceInvite(
  workspace: WorkspaceDoc,
  inviterUid: string,
  colleagueEmail: string,
): Promise<WorkspaceInvite> {
  const inviteId = `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const cleanEmail = colleagueEmail.trim().toLowerCase().slice(0, 200);
  try {
    await setDoc(doc(db, 'invites', inviteId), {
      workspaceId: workspace.id,
      workspaceName: workspace.name.slice(0, 120),
      email: cleanEmail,
      role: 'sales',
      createdBy: inviterUid,
      createdAt: serverTimestamp(),
    });
    return {
      id: inviteId,
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      email: cleanEmail,
      role: 'sales',
      createdBy: inviterUid,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `invites/${inviteId}`);
  }
}

export async function cancelWorkspaceInvite(inviteId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'invites', inviteId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `invites/${inviteId}`);
  }
}

export async function acceptWorkspaceInvite(user: User, invite: WorkspaceInvite): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'workspaces', invite.workspaceId, 'members', user.uid), {
    uid: user.uid,
    email: (user.email || '').toLowerCase().slice(0, 200),
    displayName: (user.displayName || '').slice(0, 120),
    role: 'sales',
    inviteId: invite.id,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', user.uid), {
    defaultWorkspaceId: invite.workspaceId,
    updatedAt: serverTimestamp(),
  });
  batch.delete(doc(db, 'invites', invite.id));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${invite.workspaceId}/members/${user.uid}`);
  }
}

export async function removeWorkspaceMember(workspaceId: string, memberUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'members', memberUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workspaces/${workspaceId}/members/${memberUid}`);
  }
}
