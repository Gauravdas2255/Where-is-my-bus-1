import express from 'express';
import { initializeApp, cert, applicationDefault, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const app = express();
const PORT = Number(process.env.PORT) || 10000;

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Allow only configured frontend origins and local development.
const allowedOrigins = new Set([
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  ...(process.env.FRONTEND_URL || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
]);

app.use((req, res, next) => {
  const origin = req.headers.origin;

  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  }

  if (req.method === 'OPTIONS') {
    return res.sendStatus(origin && !allowedOrigins.has(origin) ? 403 : 204);
  }

  next();
});

// Firebase Admin is initialized only on the backend.
let adminAuth = null;
let adminDb = null;

const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const credentialsFile = process.env.GOOGLE_APPLICATION_CREDENTIALS;

if (serviceAccountJson || credentialsFile) {
  try {
    const firebaseApp = getApps().length
      ? getApps()[0]
      : initializeApp({
          credential: serviceAccountJson
            ? cert(JSON.parse(serviceAccountJson))
            : applicationDefault(),
        });

    adminAuth = getAuth(firebaseApp);
    adminDb = getFirestore(firebaseApp);

    console.log('Firebase Admin initialized successfully.');
  } catch (error) {
    console.error('Firebase Admin initialization failed:', error.message);
    process.exit(1);
  }
} else {
  console.warn('Firebase Admin credentials are not configured yet.');
}

// Public health check for Render.
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'where-is-my-bus-api',
    firebaseAdminReady: Boolean(adminAuth && adminDb),
    timestamp: new Date().toISOString(),
  });
});

// Verify Firebase ID tokens and load the trusted user profile.
async function requireFirebaseUser(req, res, next) {
  if (!adminAuth || !adminDb) {
    return res.status(503).json({
      error: 'Firebase Admin is not configured on the server.',
    });
  }

  const authorization = req.headers.authorization || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    return res.status(401).json({ error: 'Authentication token required.' });
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(match[1]);
    const userSnapshot = await adminDb
      .collection('users')
      .doc(decodedToken.uid)
      .get();

    if (!userSnapshot.exists) {
      return res.status(403).json({ error: 'User profile not found.' });
    }

    const profile = userSnapshot.data();

    const allowedRoles = ['Passenger', 'Driver', 'Operator', 'Admin'];

    if (
      profile.status !== 'active' ||
      !allowedRoles.includes(profile.role)
    ) {
      return res.status(403).json({ error: 'Account is inactive or unauthorized.' });
    }

    if (
      profile.email &&
      decodedToken.email &&
      profile.email.toLowerCase() !== decodedToken.email.toLowerCase()
    ) {
      return res.status(403).json({ error: 'Account email does not match.' });
    }

    req.authUser = {
      uid: decodedToken.uid,
      email: decodedToken.email || profile.email || null,
      role: profile.role,
      name: profile.name || '',
      companyId: profile.companyId || null,
      assignedBusId: profile.assignedBusId || null,
    };

    next();
  } catch (error) {
    console.error('Authentication verification failed:', error.message);
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

// Protected identity endpoint.
app.get('/api/auth/me', requireFirebaseUser, (req, res) => {
  res.json({ user: req.authUser });
});

// Unknown API routes.
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Safe generic error response.
app.use((error, req, res, next) => {
  console.error('Server error:', error);
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Where Is My Bus API running on port ${PORT}`);
});

