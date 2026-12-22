import { Injectable, signal } from '@angular/core';
import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  ConfirmationResult,
  RecaptchaVerifier,
  User,
  getAuth,
  inMemoryPersistence,
  initializeAuth,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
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
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ADMIN_EMAIL, FIREBASE_CONFIG, isFirebaseConfigured } from './firebase.config';
import { slotId } from './schedule';

export interface BookingRequest {
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  name: string;
  phone: string; // E.164 (+18605550123), verified by SMS
  service: string;
  email?: string;
  notes?: string;
}

export interface Appointment extends BookingRequest {
  id: string;
  uid?: string;
  createdAt?: Timestamp;
}

export class SlotTakenError extends Error {}

/**
 * Data model (Firestore):
 *  - slots/{YYYY-MM-DDTHH:mm}         { date, time }               public, no personal info
 *  - appointments/{YYYY-MM-DDTHH:mm}  { date, time, name, phone,… } admin-only
 * Both are written together in one batch, so a slot can only ever be booked once.
 * Booking requires the customer to be signed in with the phone number they verified by SMS.
 */
@Injectable({ providedIn: 'root' })
export class BookingService {
  readonly configured = isFirebaseConfigured;
  // undefined = still loading. equal:false so a reload (e.g. email just verified) re-renders.
  readonly user = signal<User | null | undefined>(undefined, { equal: () => false });

  private app?: FirebaseApp;
  private _db?: Firestore;
  private recaptcha?: RecaptchaVerifier;

  /*
   * Customers verify their phone on a SEPARATE Firebase app instance ("customer") whose
   * sign-in lives only in memory. Firebase allows one signed-in user per app instance, so
   * sharing the main one would replace (sign out) an admin using the same browser.
   * Booking writes go through this instance so the rules see the phone user.
   */
  private customerApp?: FirebaseApp;
  private _customerAuth?: Auth;
  private _customerDb?: Firestore;

  private get customerAuth(): Auth {
    this.initCustomer();
    return this._customerAuth!;
  }

  private get customerDb(): Firestore {
    this.initCustomer();
    return this._customerDb!;
  }

  private initCustomer() {
    if (this.customerApp) return;
    this.customerApp = getApps().find((a) => a.name === 'customer') ?? initializeApp(FIREBASE_CONFIG, 'customer');
    this._customerAuth = initializeAuth(this.customerApp, { persistence: inMemoryPersistence });
    this._customerDb = getFirestore(this.customerApp);
  }

  private get db(): Firestore {
    this.init();
    return this._db!;
  }

  private init() {
    if (this.app || !this.configured) return;
    this.app = getApps().find((a) => a.name === '[DEFAULT]') ?? initializeApp(FIREBASE_CONFIG);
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

  /* ---------------- customer phone verification ---------------- */

  /**
   * Texts a 6-digit code to `phoneE164`. `containerId` is an empty element for the
   * invisible reCAPTCHA Firebase uses to block bots.
   */
  async sendPhoneCode(phoneE164: string, containerId: string): Promise<ConfirmationResult> {
    const auth = this.customerAuth;
    auth.useDeviceLanguage();
    this.recaptcha?.clear();
    this.recaptcha = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
    try {
      return await signInWithPhoneNumber(auth, phoneE164, this.recaptcha);
    } catch (e) {
      this.recaptcha.clear();
      this.recaptcha = undefined;
      throw e;
    }
  }

  /** The phone number the current visitor has verified, if any. */
  verifiedPhone(): string | null {
    return this._customerAuth?.currentUser?.phoneNumber ?? null;
  }

  /** Ends the customer's phone session. The admin's session is never touched. */
  async signOutCustomer() {
    this.recaptcha?.clear();
    this.recaptcha = undefined;
    if (this._customerAuth?.currentUser) await signOut(this._customerAuth);
  }

  async book(req: BookingRequest): Promise<void> {
    const id = slotId(req.date, req.time);
    const db = this.customerDb;
    const uid = this.customerAuth.currentUser?.uid;
    if (!uid) throw new Error('Phone not verified');
    const batch = writeBatch(db);
    batch.set(doc(db, 'slots', id), { date: req.date, time: req.time });
    const appt: Record<string, unknown> = {
      date: req.date,
      time: req.time,
      name: req.name.trim(),
      phone: req.phone,
      service: req.service,
      uid,
      createdAt: serverTimestamp(),
    };
    if (req.email?.trim()) appt['email'] = req.email.trim();
    if (req.notes?.trim()) appt['notes'] = req.notes.trim();
    batch.set(doc(db, 'appointments', id), appt);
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
