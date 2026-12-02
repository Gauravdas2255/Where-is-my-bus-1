
import {
  initializeApp,
  applicationDefault,
  getApps,
} from 'firebase-admin/app';

import { getAuth } from 'firebase-admin/auth';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const app = getApps()[0] || initializeApp({
  credential: applicationDefault(),
});

const auth = getAuth(app);
const rl = createInterface({ input: stdin, output: stdout });

try {
  const email = (
    await rl.question('Enter your Admin email: ')
  ).trim().toLowerCase();

  const user = await auth.getUserByEmail(email);

  if (user.emailVerified) {
    console.log('This email is already verified.');
  } else {
    const link = await auth.generateEmailVerificationLink(email);

    console.log('\nVerification link generated successfully.');
    console.log('Open this link privately in your browser:');
    console.log(link);
    console.log('\nDo not share this link with anyone.');
  }
} catch (error) {
  console.error('Verification link generation failed:', error.message);
  process.exitCode = 1;
} finally {
  rl.close();
}
