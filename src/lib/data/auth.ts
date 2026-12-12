import { FirebaseError } from 'firebase/app';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  clearIndexedDbPersistence,
  doc,
  onSnapshot,
  terminate,
  waitForPendingWrites,
} from 'firebase/firestore';
import { getServices } from './firebase';

export type Session =
  | { status: 'loading' }
  | { status: 'signedOut'; refused: boolean }
  | { status: 'checking' }
  | { status: 'allowed'; uid: string; email: string }
  | { status: 'error' };

// Lets the app open offline once the server has accepted this account.
const VERIFIED_KEY = 'forge.verifiedUser';

export function watchSession(onChange: (session: Session) => void): () => void {
  const { auth, db } = getServices();
  let stopAccessCheck = () => {};
  let refused = false;

  const stopAuth = onAuthStateChanged(auth, (user) => {
    stopAccessCheck();
    if (!user) {
      onChange({ status: 'signedOut', refused });
      return;
    }
    refused = false;
    const allowed: Session = { status: 'allowed', uid: user.uid, email: user.email ?? '' };
    onChange(localStorage.getItem(VERIFIED_KEY) === user.uid ? allowed : { status: 'checking' });

    // The security rules decide who may use the app; this read asks them.
    stopAccessCheck = onSnapshot(
      doc(db, 'users', user.uid, 'settings', 'profile'),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.metadata.fromCache) return;
        stopAccessCheck();
        localStorage.setItem(VERIFIED_KEY, user.uid);
        onChange(allowed);
      },
      (error) => {
        if (error.code !== 'permission-denied') {
          onChange({ status: 'error' });
          return;
        }
        refused = true;
        localStorage.removeItem(VERIFIED_KEY);
        void signOut(auth);
      },
    );
  });

  return () => {
    stopAccessCheck();
    stopAuth();
  };
}

/** Resolves to an error message, or an empty string when there is nothing to report. */
export async function signInWithGoogle(): Promise<string> {
  const { auth } = getServices();
  // No extra scopes: Google shares only name, email and picture.
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, provider);
    return '';
  } catch (error) {
    const code = error instanceof FirebaseError ? error.code : 'unknown';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return '';
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider);
      return '';
    }
    if (code === 'auth/network-request-failed') {
      return 'No connection. Connect to the internet and sign in again.';
    }
    return `Google sign-in did not finish (${code}). Try again.`;
  }
}

export async function hasUnsyncedChanges(): Promise<boolean> {
  const { db } = getServices();
  const synced = waitForPendingWrites(db).then(() => false);
  const timedOut = new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 3000));
  return Promise.race([synced, timedOut]);
}

export async function signOutAndClear(): Promise<void> {
  const { auth, db } = getServices();
  // The cache can only be cleared after Firestore has shut down.
  await terminate(db);
  await clearIndexedDbPersistence(db);
  await signOut(auth);
  localStorage.clear();
  sessionStorage.clear();
  window.location.reload();
}
