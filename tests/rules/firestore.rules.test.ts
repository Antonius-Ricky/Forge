import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const rules = readFileSync('firestore.rules', 'utf8');
// Read the owner from the rules so these tests still pass after the real ID is filled in.
const owner = rules.match(/request\.auth\.uid == '([^']+)'/)?.[1] ?? '';
const stranger = 'second-account';

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-forge', firestore: { rules } });
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), `users/${owner}/days/2026-01-01`), { water: 1 });
  });
});

afterAll(async () => {
  await env.cleanup();
});

const signedIn = (uid: string) => env.authenticatedContext(uid).firestore();
const signedOut = () => env.unauthenticatedContext().firestore();

describe('owner', () => {
  it('reads, lists, writes and deletes their own data', async () => {
    const db = signedIn(owner);
    await assertSucceeds(getDoc(doc(db, `users/${owner}/days/2026-01-01`)));
    await assertSucceeds(getDocs(collection(db, `users/${owner}/days`)));
    await assertSucceeds(setDoc(doc(db, `users/${owner}/foods/egg`), { name: 'Egg' }));
    await assertSucceeds(deleteDoc(doc(db, `users/${owner}/foods/egg`)));
  });

  it('cannot use another user path or a path outside users', async () => {
    const db = signedIn(owner);
    await assertFails(getDoc(doc(db, `users/${stranger}/days/2026-01-01`)));
    await assertFails(setDoc(doc(db, 'shared/note'), { text: 'x' }));
  });
});

describe.each([
  ['a second account', () => signedIn(stranger)],
  ['a signed-out visitor', signedOut],
])('%s', (_label, database) => {
  it("cannot read, list, write or delete the owner's data", async () => {
    const db = database();
    await assertFails(getDoc(doc(db, `users/${owner}/days/2026-01-01`)));
    await assertFails(getDocs(collection(db, `users/${owner}/days`)));
    await assertFails(setDoc(doc(db, `users/${owner}/days/2026-01-01`), { water: 9 }));
    await assertFails(deleteDoc(doc(db, `users/${owner}/days/2026-01-01`)));
  });

  it('cannot create data under its own path', async () => {
    await assertFails(setDoc(doc(database(), `users/${stranger}/foods/egg`), { name: 'Egg' }));
  });
});
