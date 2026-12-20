import { Injectable, signal } from '@angular/core';
import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  User,
  getAuth,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  Firestore,
  Timestamp,
  collection,
  doc,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ADMIN_EMAIL, FIREBASE_CONFIG, isFirebaseConfigured } from './firebase.config';
import { slotId } from './schedule';

export interface BookingRequest {
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  name: string;
  phone: string;
  service: string;
  email?: string;
  notes?: string;
}

export interface Appointment extends BookingRequest {
  id: string;
  createdAt?: Timestamp;
}

export class SlotTakenError extends Error {}

/**
 * Data model (Firestore):
 *  - slots/{YYYY-MM-DDTHH:mm}         { date, time }               public, no personal info
 *  - appointments/{YYYY-MM-DDTHH:mm}  { date, time, name, phone,… } admin-only
 * Both are written together in one batch, so a slot can only ever be booked once.
 */
@Injectable({ providedIn: 'root' })
export class BookingService {
  readonly configured = isFirebaseConfigured;
  // undefined = still loading. equal:false so a reload (e.g. email just verified) re-renders.
  readonly user = signal<User | null | undefined>(undefined, { equal: () => false });

  private app?: FirebaseApp;
  private _db?: Firestore;

  private get db(): Firestore {
    this.init();
    return this._db!;
  }

  private init() {
    if (this.app || !this.configured) return;
    this.app = getApps()[0] ?? initializeApp(FIREBASE_CONFIG);
    this._db = getFirestore(this.app);
  }

  /** Live list of taken slot times ('HH:mm') for a date. Returns an unsubscribe fn. */
  watchTakenSlots(date: string, cb: (times: Set<string>) => void, onError: (e: unknown) => void) {
    const q = query(collection(this.db, 'slots'), where('date', '==', date));
    return onSnapshot(
      q,
      (snap) => cb(new Set(snap.docs.map((d) => d.get('time') as string))),
      onError,
    );
  }

  async book(req: BookingRequest): Promise<void> {
    const id = slotId(req.date, req.time);
    const batch = writeBatch(this.db);
    batch.set(doc(this.db, 'slots', id), { date: req.date, time: req.time });
    const appt: Record<string, unknown> = {
      date: req.date,
      time: req.time,
      name: req.name.trim(),
      phone: req.phone.trim(),
      service: req.service,
      createdAt: serverTimestamp(),
    };
    if (req.email?.trim()) appt['email'] = req.email.trim();
    if (req.notes?.trim()) appt['notes'] = req.notes.trim();
    batch.set(doc(this.db, 'appointments', id), appt);
    try {
      await batch.commit();
    } catch (e: any) {
      // Rules reject the write when the slot document already exists.
      if (e?.code === 'permission-denied') throw new SlotTakenError('That time was just booked.');
      throw e;
    }
  }

  /* ---------------- admin ---------------- */

  watchAuth() {
    if (!this.configured) {
      this.user.set(null);
      return () => {};
    }
    this.init();
    return onAuthStateChanged(getAuth(this.app), (u) => this.user.set(u));
  }

  /** The admin account, before email verification is checked. */
  isAdminEmail(u: User | null | undefined): boolean {
    return u?.email?.toLowerCase() === ADMIN_EMAIL;
  }

  isAdmin(u: User | null | undefined): boolean {
    return this.isAdminEmail(u) && !!u?.emailVerified;
  }

  signIn(email: string, password: string) {
    this.init();
    return signInWithEmailAndPassword(getAuth(this.app), email.trim(), password);
  }

  resetPassword(email: string) {
    this.init();
    return sendPasswordResetEmail(getAuth(this.app), email.trim());
  }

  sendVerification() {
    const u = getAuth(this.app).currentUser;
    return u ? sendEmailVerification(u) : Promise.resolve();
  }

  /** Re-check verification after the user clicks the link in their inbox. */
  async refreshUser() {
    const u = getAuth(this.app).currentUser;
    if (!u) return;
    await u.reload();
    await u.getIdToken(true); // new token so Firestore rules see email_verified
    this.user.set(getAuth(this.app).currentUser);
  }

  signOut() {
    return signOut(getAuth(this.app));
  }

  /** Live list of appointments from `fromDate` onward, sorted by date/time. */
  watchAppointments(fromDate: string, cb: (list: Appointment[]) => void, onError: (e: unknown) => void) {
    const q = query(collection(this.db, 'appointments'), where('date', '>=', fromDate), orderBy('date'));
    return onSnapshot(
      q,
      (snap) =>
        cb(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Appointment, 'id'>) }))
            .sort((a, b) => a.id.localeCompare(b.id)),
        ),
      onError,
    );
  }

  /** Cancel: deletes the appointment and frees the slot. */
  async cancel(id: string) {
    const batch = writeBatch(this.db);
    batch.delete(doc(this.db, 'appointments', id));
    batch.delete(doc(this.db, 'slots', id));
    await batch.commit();
  }
}
