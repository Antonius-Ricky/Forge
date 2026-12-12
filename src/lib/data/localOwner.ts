import { signInWithCustomToken } from 'firebase/auth';
import rules from '../../../firestore.rules?raw';
import { getServices } from './firebase';

export const LOCAL_OWNER = rules.match(/request\.auth\.uid == '([^']+)'/)?.[1] ?? '';

function base64Url(value: object): string {
  return btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

/** Signs in as the owner named in firestore.rules. Only the Auth emulator accepts unsigned tokens. */
export async function signInAsLocalOwner(): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url({ alg: 'none', typ: 'JWT' });
  const payload = base64Url({
    iss: 'firebase-auth-emulator@example.com',
    sub: 'firebase-auth-emulator@example.com',
    aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    iat: now,
    exp: now + 3600,
    uid: LOCAL_OWNER,
  });
  await signInWithCustomToken(getServices().auth, `${header}.${payload}.`);
}
