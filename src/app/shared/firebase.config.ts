/**
 * Firebase web config (Firebase console → Project settings → General → Your apps → Web app).
 *
 * These values are not secret (they ship to every visitor's browser).
 * Security comes from firestore.rules, which limit what anyone can read or write.
 */
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDs0_69SaXlblOJfeCosGZeLmHrLYaHaPU',
  authDomain: 'akdmvservices.firebaseapp.com',
  projectId: 'akdmvservices',
  storageBucket: 'akdmvservices.firebasestorage.app',
  messagingSenderId: '267224788110',
  appId: '1:267224788110:web:224c50dfbb5fd984602ddf',
  measurementId: 'G-6JNJK83FW3',
};

/**
 * The only account that can open the admin page (Firebase Email/Password sign-in).
 * Must match isAdmin() in firestore.rules.
 */
export const ADMIN_EMAIL = 'ctrtsinfo@gmail.com';

export const isFirebaseConfigured = !FIREBASE_CONFIG.apiKey.startsWith('REPLACE_ME');
