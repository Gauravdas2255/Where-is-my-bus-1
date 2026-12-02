
import { initializeApp, applicationDefault, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const app = getApps()[0] || initializeApp({
  credential: applicationDefault(),
  ...(process.env.FIREBASE_DATABASE_URL
    ? { databaseURL: process.env.FIREBASE_DATABASE_URL }
    : {}),
});

const auth = getAuth(app);
const db = getFirestore(app);

const rl = createInterface({ input: stdin, output: stdout });

try {
  const email = (
    await rl.question('Enter your existing Firebase Admin email: ')
  ).trim().toLowerCase();

  if (!email || !email.includes('@')) {
    throw new Error('A valid email address is required.');
  }

  // Find the existing Firebase Authentication account.
  const user = await auth.getUserByEmail(email);

  if (!user.emailVerified) {
    throw new Error(
      'Verify this account email in Firebase Authentication before provisioning Admin.'
    );
  }

  const userRef = db.collection('users').doc(user.uid);
  const existingProfile = await userRef.get();

  // Prevent accidentally creating a second Admin profile.
  const existingAdmins = await db
    .collection('users')
    .where('role', '==', 'Admin')
    .get();

  const anotherAdmin = existingAdmins.docs.find(
    (document) => document.id !== user.uid
  );

  if (anotherAdmin) {
    throw new Error(
      'Another Admin profile already exists. Resolve that account before proceeding.'
    );
  }

  const profile = existingProfile.exists
    ? existingProfile.data()
    : {};

  // Preserve other custom claims.
  await auth.setCustomUserClaims(user.uid, {
    ...(user.customClaims || {}),
    admin: true,
  });

  // Create or update the trusted Admin profile.
  await userRef.set(
    {
      name: profile.name || user.displayName || email.split('@')[0],
      email,
      phone: profile.phone || '',
      phoneDigits: profile.phoneDigits || '',
      role: 'Admin',
      status: 'active',
      ...(!profile.createdAt
        ? { createdAt: FieldValue.serverTimestamp() }
        : {}),
    },
    { merge: true }
  );

  console.log('\nAdmin provisioning successful.');
  console.log('UID:', user.uid);
  console.log('Role: Admin');
  console.log('Status: active');
  console.log('Custom claim: admin = true');
  console.log('\nSign out and sign in again to refresh the Firebase ID token.');
} catch (error) {
  console.error('\nAdmin provisioning failed:', error.message);
  process.exitCode = 1;
} finally {
  rl.close();
}
