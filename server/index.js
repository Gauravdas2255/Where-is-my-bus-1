import express from 'express';
import { initializeApp, cert, applicationDefault, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getDatabase } from 'firebase-admin/database';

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
let adminRtdb = null;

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
    databaseURL: process.env.FIREBASE_DATABASE_URL,
  });
  adminAuth = getAuth(firebaseApp);
adminDb = getFirestore(firebaseApp);
adminRtdb = getDatabase(firebaseApp);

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
    firebaseAdminReady: Boolean(adminAuth && adminDb && adminRtdb),
    realtimeDatabaseReady: Boolean(adminRtdb),
    timestamp: new Date().toISOString(),
  });
});

 // Public list of active companies for Driver signup.
app.get('/api/companies', async (req, res, next) => {
  if (!adminDb) {
    return res.status(503).json({
      error: 'Company registry is not available.',
    });
  }

  try {
    const snapshot = await adminDb
      .collection('companies')
      .where('status', '==', 'active')
      .get();

    const companies = snapshot.docs
      .map((companyDoc) => {
        const data = companyDoc.data();

        return {
          companyId: companyDoc.id,
          companyName:
            typeof data.companyName === 'string'
              ? data.companyName.trim()
              : '',
        };
      })
      .filter((company) => company.companyName)
      .sort((a, b) => a.companyName.localeCompare(b.companyName));

    res.set('Cache-Control', 'public, max-age=60');
    return res.json({ companies });
  } catch (error) {
    next(error);
  }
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
    return res.status(401).json({
      error: 'Authentication token required.',
    });
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(match[1]);

    const userSnapshot = await adminDb
      .collection('users')
      .doc(decodedToken.uid)
      .get();

    if (!userSnapshot.exists) {
      return res.status(403).json({
        error: 'User profile not found.',
      });
    }

    const profile = userSnapshot.data();
    const allowedRoles = ['Passenger', 'Driver', 'Operator', 'Admin'];

    if (
      profile.status !== 'active' ||
      !allowedRoles.includes(profile.role)
    ) {
      return res.status(403).json({
        error: 'Account is inactive or unauthorized.',
      });
    }

    if (
      profile.email &&
      decodedToken.email &&
      profile.email.toLowerCase() !== decodedToken.email.toLowerCase()
    ) {
      return res.status(403).json({
        error: 'Account email does not match.',
      });
    }

    if (profile.role === 'Admin' && decodedToken.admin !== true) {
      return res.status(403).json({
        error: 'Admin privileges have not been verified.',
      });
    }

    if (decodedToken.admin === true && profile.role !== 'Admin') {
      return res.status(403).json({
        error: 'Admin profile mismatch.',
      });
    }

    req.authUser = {
      uid: decodedToken.uid,
      email: decodedToken.email || profile.email || null,
      role: profile.role,
      name: profile.name || '',
      companyId: profile.companyId || null,
      assignedBusId: profile.assignedBusId || null,
      permissions:
        profile.permissions &&
        typeof profile.permissions === 'object' &&
        !Array.isArray(profile.permissions)
          ? profile.permissions
          : {},
      isAdmin: decodedToken.admin === true,
    };

    next();
  } catch (error) {
    console.error('Authentication verification failed:', error.message);

    return res.status(401).json({
      error: 'Invalid or expired authentication token.',
    });
  }
}

function requireAdmin(req, res, next) {
  if (
    req.authUser?.role !== 'Admin' ||
    req.authUser?.isAdmin !== true
  ) {
    return res.status(403).json({
      error: 'Admin access required.',
    });
  }

  next();
}

// Require an explicitly granted permission.
function requirePermission(permission) {
  return (req, res, next) => {
    if (req.authUser?.permissions?.[permission] !== true) {
      return res.status(403).json({
        error: 'Permission not granted. Please contact Admin.',
      });
    }

    next();
  };
}


// Require route permission for route changes and bus permission for other edits.
function requireBusUpdatePermissions(req, res, next) {
  const body = req.body || {};
  const fields = Object.keys(body);

  const changesRoute = fields.includes('route');
  const changesBusDetails = fields.some((field) => field !== 'route');

  if (
    changesBusDetails &&
    req.authUser?.permissions?.manageBuses !== true
  ) {
    return res.status(403).json({
      error: 'Permission not granted. Please contact Admin.',
    });
  }

  if (
    changesRoute &&
    req.authUser?.permissions?.manageRoutes !== true
  ) {
    return res.status(403).json({
      error: 'Permission not granted. Please contact Admin.',
    });
  }

  next();
}


// Verify that the authenticated Operator owns an active company.
async function requireOperatorCompany(req, res, next) {
  try {
    if (req.authUser?.role !== 'Operator') {
      return res.status(403).json({
        error: 'Operator access required.',
      });
    }

    const companyId = req.authUser.companyId;

    if (
      typeof companyId !== 'string' ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(companyId)
    ) {
      return res.status(403).json({
        error: 'Operator is not linked to a valid company.',
      });
    }

    const companyRef = adminDb.collection('companies').doc(companyId);
    const companySnapshot = await companyRef.get();

    if (!companySnapshot.exists) {
      return res.status(403).json({
        error: 'Company record not found.',
      });
    }

    const company = companySnapshot.data();

    if (
      company.ownerUid !== req.authUser.uid ||
      company.status !== 'active'
    ) {
      return res.status(403).json({
        error: 'You are not authorized to manage this company.',
      });
    }

    req.operatorCompanyRef = companyRef;
    next();
  } catch (error) {
    next(error);
  }
}


// Protected identity endpoint.
app.get('/api/auth/me', requireFirebaseUser, (req, res) => {
  res.json({ user: req.authUser });
});


// List pending Driver and Operator registrations.
app.get(
  '/api/admin/pending-users',
  requireFirebaseUser,
  requireAdmin,
  async (req, res, next) => {
    try {
      const snapshot = await adminDb
        .collection('users')
        .where('status', '==', 'pending')
        .get();

      const users = snapshot.docs
        .map((document) => {
          const profile = document.data();

          return {
            uid: document.id,
            name: profile.name || '',
            email: profile.email || '',
            phone: profile.phone || '',
            role: profile.role || '',
            companyName: profile.companyName || '',
            createdAt: profile.createdAt?.toDate
              ? profile.createdAt.toDate().toISOString()
              : null,
          };
        })
        .filter((user) =>
          ['Driver', 'Operator'].includes(user.role)
        );

      res.json({ users });
    } catch (error) {
      next(error);
    }
  }
);


// List approved Driver and Operator accounts for permission management.
app.get(
  '/api/admin/approved-users',
  requireFirebaseUser,
  requireAdmin,
  async (req, res, next) => {
    try {
      const snapshot = await adminDb
        .collection('users')
        .where('status', '==', 'active')
        .get();

      const users = snapshot.docs
        .map((document) => {
          const profile = document.data();
          const role = profile.role;

          const allowedPermissions =
            role === 'Driver'
              ? ['startTrips', 'endTrips', 'shareLiveGps']
              : role === 'Operator'
                ? ['manageBuses', 'manageRoutes', 'assignDrivers']
                : [];

          const existingPermissions =
            profile.permissions &&
            typeof profile.permissions === 'object' &&
            !Array.isArray(profile.permissions)
              ? profile.permissions
              : {};

          const permissions = Object.fromEntries(
            allowedPermissions.map((key) => [
              key,
              existingPermissions[key] === true,
            ])
          );

          return {
            uid: document.id,
            name: profile.name || '',
            email: profile.email || '',
            phone: profile.phone || '',
            role,
            companyName: profile.companyName || '',
            assignedBusId:
              typeof profile.assignedBusId === 'string'
                ? profile.assignedBusId
                : '',
            permissions,
          };
        })
        .filter((user) =>
          ['Driver', 'Operator'].includes(user.role)
        );

      res.json({ users });
    } catch (error) {
      next(error);
    }
  }
);
// Correct company information for a pending Driver.
app.post(
  '/api/admin/users/:uid/company',
  requireFirebaseUser,
  requireAdmin,
  async (req, res, next) => {
    try {
      const uid = req.params.uid;
      const companyName =
        typeof req.body?.companyName === 'string'
          ? req.body.companyName.trim()
          : '';

      if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) {
        return res.status(400).json({ error: 'Invalid user ID.' });
      }

      if (!companyName || companyName.length > 120) {
        return res.status(400).json({
          error: 'A valid company name is required.',
        });
      }

      const userRef = adminDb.collection('users').doc(uid);
      const snapshot = await userRef.get();

      if (!snapshot.exists) {
        return res.status(404).json({ error: 'User not found.' });
      }

      const profile = snapshot.data();

      if (profile.role !== 'Driver') {
        return res.status(400).json({
          error: 'Company correction is only available for Driver accounts.',
        });
      }

      if (profile.status !== 'pending') {
        return res.status(409).json({
          error: 'Only pending Driver accounts can be corrected.',
        });
      }

      await userRef.update({
        companyName,
        companyNameUpdatedAt: FieldValue.serverTimestamp(),
        companyNameUpdatedBy: req.authUser.uid,
      });

      return res.json({
        success: true,
        message: 'Driver company information updated successfully.',
        uid,
        companyName,
      });
    } catch (error) {
      next(error);
    }
  }
);


// Approve a pending Driver or Operator.
app.post(
  '/api/admin/users/:uid/approve',
  requireFirebaseUser,
  requireAdmin,
  async (req, res, next) => {
    try {
      const uid = req.params.uid;

      if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) {
        return res.status(400).json({ error: 'Invalid user ID.' });
      }

      const userRef = adminDb.collection('users').doc(uid);

      const result = await adminDb.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(userRef);

        if (!snapshot.exists) {
          return {
            status: 404,
            body: { error: 'User not found.' },
          };
        }

        const profile = snapshot.data();

        if (!['Driver', 'Operator'].includes(profile.role)) {
          return {
            status: 400,
            body: {
              error: 'Only Driver and Operator accounts can be approved.',
            },
          };
        }

        if (profile.status !== 'pending') {
          return {
            status: 409,
            body: {
              error: 'This account is not pending approval.',
            },
          };
        }

        if (
          typeof profile.companyName !== 'string' ||
          !profile.companyName.trim() ||
          profile.companyName.trim().length > 120
        ) {
          return {
            status: 400,
            body: { error: 'Valid company information is required.' },
          };
        }

        const companyName = profile.companyName.trim();
        const approvedAt = FieldValue.serverTimestamp();

        const userUpdates = {
          status: 'active',
          approvedAt,
          approvedBy: req.authUser.uid,
        };

        if (profile.role === 'Operator') {
          const companyRef = adminDb.collection('companies').doc(uid);
          const companySnapshot = await transaction.get(companyRef);

          if (
            companySnapshot.exists &&
            companySnapshot.data().ownerUid !== uid
          ) {
            return {
              status: 409,
              body: {
                error: 'Company record ownership conflict. Contact an administrator.',
              },
            };
          }

          const existingCompany = companySnapshot.exists
            ? companySnapshot.data()
            : null;

          transaction.set(
            companyRef,
            {
              companyId: uid,
              ownerUid: uid,
              companyName,
              normalizedName: companyName.toLowerCase(),
              status: 'active',
              createdAt: existingCompany?.createdAt || approvedAt,
              approvedAt,
              approvedBy: req.authUser.uid,
            },
            { merge: true }
          );

          userUpdates.companyName = companyName;
          userUpdates.companyId = uid;
        }

        else if (profile.role === 'Driver') {
  const companyId = profile.companyId;

  if (
    typeof companyId !== 'string' ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(companyId)
  ) {
    return {
      status: 400,
      body: {
        error: 'A valid registered company ID is required for this Driver.',
      },
    };
  }

  const companyRef = adminDb.collection('companies').doc(companyId);
  const companySnapshot = await transaction.get(companyRef);

  if (!companySnapshot.exists) {
    return {
      status: 404,
      body: { error: 'The selected company does not exist.' },
    };
  }

  const company = companySnapshot.data();

  if (
    company.status !== 'active' ||
    typeof company.companyName !== 'string' ||
    !company.companyName.trim()
  ) {
    return {
      status: 409,
      body: {
        error: 'The selected company is not active.',
      },
    };
  }

  // Use the authoritative company information from Firestore.
  userUpdates.companyId = companyId;
  userUpdates.companyName = company.companyName.trim();
}

        transaction.update(userRef, userUpdates);

        return {
          status: 200,
          body: {
            success: true,
            message:
              profile.role === 'Operator'
                ? 'Operator approved and company created successfully.'
                : 'Account approved successfully.',
            uid,
            ...(profile.role === 'Operator' ? { companyId: uid } : {}),
          },
        };
      });

      return res.status(result.status).json(result.body);
    } catch (error) {
      next(error);
    }
  }
);


// Update permissions for an approved Driver or Operator.
app.patch(
  '/api/admin/users/:uid/permissions',
  requireFirebaseUser,
  requireAdmin,
  async (req, res, next) => {
    try {
      const uid = req.params.uid;

      if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) {
        return res.status(400).json({
          error: 'Invalid user ID.',
        });
      }

      const requested = req.body?.permissions;

      if (
        !requested ||
        typeof requested !== 'object' ||
        Array.isArray(requested)
      ) {
        return res.status(400).json({
          error: 'A permissions object is required.',
        });
      }

      const userRef = adminDb.collection('users').doc(uid);

      const result = await adminDb.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(userRef);

        if (!snapshot.exists) {
          return {
            status: 404,
            body: { error: 'User not found.' },
          };
        }

        const profile = snapshot.data();

        if (
          !['Driver', 'Operator'].includes(profile.role) ||
          profile.status !== 'active'
        ) {
          return {
            status: 409,
            body: {
              error: 'Permissions can only be managed for approved Drivers and Operators.',
            },
          };
        }

        const allowedPermissions =
          profile.role === 'Driver'
            ? ['startTrips', 'endTrips', 'shareLiveGps']
            : ['manageBuses', 'manageRoutes', 'assignDrivers'];

        const requestedKeys = Object.keys(requested);

        if (
          requestedKeys.length === 0 ||
          requestedKeys.some(
            (key) =>
              !allowedPermissions.includes(key) ||
              typeof requested[key] !== 'boolean'
          )
        ) {
          return {
            status: 400,
            body: {
              error: 'Invalid permission name or value for this account role.',
              allowedPermissions,
            },
          };
        }

        const existingPermissions =
          profile.permissions &&
          typeof profile.permissions === 'object' &&
          !Array.isArray(profile.permissions)
            ? profile.permissions
            : {};

        const updatedPermissions = {};

        for (const permission of allowedPermissions) {
          updatedPermissions[permission] =
            typeof existingPermissions[permission] === 'boolean'
              ? existingPermissions[permission]
              : false;
        }

        Object.assign(updatedPermissions, requested);

        transaction.update(userRef, {
          permissions: updatedPermissions,
          permissionsUpdatedAt: FieldValue.serverTimestamp(),
          permissionsUpdatedBy: req.authUser.uid,
        });

        return {
          status: 200,
          body: {
            success: true,
            message: 'User permissions updated successfully.',
            uid,
            role: profile.role,
            permissions: updatedPermissions,
          },
          cleanup:
            profile.role === 'Driver' &&
            (
              updatedPermissions.startTrips !== true ||
              updatedPermissions.shareLiveGps !== true
            )
              ? {
                  driverUid: uid,
                  busId:
                    typeof profile.assignedBusId === 'string'
                      ? profile.assignedBusId
                      : null,
                }
              : null,
        };
      });

      let liveTripCleanup = 'not-needed';

      if (result.status === 200 && result.cleanup) {
        const busId = result.cleanup.busId;

        if (!busId) {
          liveTripCleanup = 'no-assigned-bus';
        } else if (!adminRtdb) {
          liveTripCleanup = 'database-unavailable';
        } else {
          try {
            const tripRef = adminRtdb.ref(`liveTrips/${busId}`);
            const tripSnapshot = await tripRef.get();

            if (
              tripSnapshot.exists() &&
              tripSnapshot.val().isActive === true &&
              tripSnapshot.val().driverUid === result.cleanup.driverUid
            ) {
              await tripRef.remove();
              liveTripCleanup = 'removed';
            } else {
              liveTripCleanup = 'no-matching-active-trip';
            }
          } catch (cleanupError) {
            console.error(
              'Failed to clean up revoked Driver live trip:',
              cleanupError.message
            );
            liveTripCleanup = 'failed';
          }
        }
      }

      return res.status(result.status).json({
        ...result.body,
        liveTripCleanup,
      });
    } catch (error) {
      next(error);
    }
  }
);


// Provision a company for an already-approved Operator.
app.post(
  '/api/admin/operators/:uid/provision-company',
  requireFirebaseUser,
  requireAdmin,
  async (req, res, next) => {
    try {
      const uid = req.params.uid;

      if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) {
        return res.status(400).json({ error: 'Invalid user ID.' });
      }

      const userRef = adminDb.collection('users').doc(uid);
      const companyRef = adminDb.collection('companies').doc(uid);

      const result = await adminDb.runTransaction(async (transaction) => {
        const userSnapshot = await transaction.get(userRef);

        if (!userSnapshot.exists) {
          return {
            status: 404,
            body: { error: 'Operator account not found.' },
          };
        }

        const profile = userSnapshot.data();

        if (profile.role !== 'Operator' || profile.status !== 'active') {
          return {
            status: 409,
            body: {
              error: 'Only active Operator accounts can be migrated.',
            },
          };
        }

        const companyName =
          typeof profile.companyName === 'string'
            ? profile.companyName.trim()
            : '';

        if (!companyName || companyName.length > 120) {
          return {
            status: 400,
            body: { error: 'Valid company information is required.' },
          };
        }

        if (profile.companyId && profile.companyId !== uid) {
          return {
            status: 409,
            body: {
              error: 'Operator is already linked to a different company.',
            },
          };
        }

        const companySnapshot = await transaction.get(companyRef);

        if (
          companySnapshot.exists &&
          companySnapshot.data().ownerUid !== uid
        ) {
          return {
            status: 409,
            body: {
              error: 'Company ownership conflict. Contact an administrator.',
            },
          };
        }

        const companyData = {
          companyId: uid,
          ownerUid: uid,
          companyName,
          normalizedName: companyName.toLowerCase(),
          status: 'active',
          ...(companySnapshot.exists
            ? {}
            : { createdAt: FieldValue.serverTimestamp() }),
          provisionedAt: FieldValue.serverTimestamp(),
          provisionedBy: req.authUser.uid,
        };

        transaction.set(companyRef, companyData, { merge: true });

        transaction.update(userRef, {
          companyId: uid,
          companyName,
          companyLinkedAt: FieldValue.serverTimestamp(),
          companyLinkedBy: req.authUser.uid,
        });

        return {
          status: 200,
          body: {
            success: true,
            message: companySnapshot.exists
              ? 'Existing company ownership verified and Operator linked.'
              : 'Company created and Operator linked successfully.',
            uid,
            companyId: uid,
          },
        };
      });

      return res.status(result.status).json(result.body);
    } catch (error) {
      next(error);
    }
  }
);

// Reject a pending Driver or Operator.
app.post(
  '/api/admin/users/:uid/reject',
  requireFirebaseUser,
  requireAdmin,
  async (req, res, next) => {
    try {
      const uid = req.params.uid;

      if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) {
        return res.status(400).json({ error: 'Invalid user ID.' });
      }

      const userRef = adminDb.collection('users').doc(uid);
      const snapshot = await userRef.get();

      if (!snapshot.exists) {
        return res.status(404).json({ error: 'User not found.' });
      }

      const profile = snapshot.data();

      if (!['Driver', 'Operator'].includes(profile.role)) {
        return res.status(400).json({
          error: 'Only Driver and Operator accounts can be rejected.',
        });
      }

      if (profile.status !== 'pending') {
        return res.status(409).json({
          error: 'This account is not pending rejection.',
        });
      }

      const reason =
        typeof req.body?.reason === 'string'
          ? req.body.reason.trim().slice(0, 500)
          : '';

      await userRef.update({
        status: 'rejected',
        rejectedAt: FieldValue.serverTimestamp(),
        rejectedBy: req.authUser.uid,
        rejectionReason: reason,
      });

      res.json({
        success: true,
        message: 'Registration rejected.',
        uid,
      });
    } catch (error) {
      next(error);
    }
  }
);


// List buses belonging to the authenticated Operator's company.
app.get(
  '/api/operator/buses',
  requireFirebaseUser,
  requireOperatorCompany,
  async (req, res, next) => {
    try {
      const snapshot = await req.operatorCompanyRef
        .collection('buses')
        .get();

      const buses = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      res.json({ success: true, buses });
    } catch (error) {
      next(error);
    }
  }
);


// Register a bus in the authenticated Operator's company.
app.post(
  '/api/operator/buses',
  requireFirebaseUser,
  requireOperatorCompany,
  requirePermission('manageBuses'),
  requirePermission('manageRoutes'),
  async (req, res, next) => {
    try {
      const {
        number,
        route,
        capacity,
        status,
        isActive,
        driverName,
        driverPhone,
        busType,
      } = req.body || {};

      const cleanedNumber =
        typeof number === 'string'
          ? number.toUpperCase().replace(/[^A-Z0-9]/g, '')
          : '';

      const cleanedRoute =
        typeof route === 'string' ? route.trim() : '';

      const allowedStatuses = [
        'On Trip',
        'Idle',
        'Delayed',
        'Maintenance',
      ];

      const busStatus = status || 'Idle';

      if (cleanedNumber.length < 5 || cleanedNumber.length > 20) {
        return res.status(400).json({
          error: 'Bus number must contain 5 to 20 letters or digits.',
        });
      }

      if (!cleanedRoute || cleanedRoute.length > 120) {
        return res.status(400).json({
          error: 'A valid bus route is required.',
        });
      }

      if (
        !Number.isInteger(capacity) ||
        capacity < 1 ||
        capacity > 100
      ) {
        return res.status(400).json({
          error: 'Bus capacity must be a whole number from 1 to 100.',
        });
      }

      if (!allowedStatuses.includes(busStatus)) {
        return res.status(400).json({
          error: 'Invalid bus status.',
        });
      }

      const cleanOptionalText = (value, maxLength) => {
        if (value === undefined || value === null || value === '') {
          return '';
        }

        if (typeof value !== 'string' || value.trim().length > maxLength) {
          return null;
        }

        return value.trim();
      };

      const cleanDriverName = cleanOptionalText(driverName, 100);
      const cleanDriverPhone = cleanOptionalText(driverPhone, 20);
      const cleanBusType = cleanOptionalText(busType || 'Standard Coach', 60);

      if (
        cleanDriverName === null ||
        cleanDriverPhone === null ||
        cleanBusType === null
      ) {
        return res.status(400).json({
          error: 'Invalid driver or bus details.',
        });
      }

      const busRef = req.operatorCompanyRef
        .collection('buses')
        .doc(cleanedNumber);

      const busData = {
        number: cleanedNumber,
        route: cleanedRoute,
        capacity,
        status: busStatus,
        isActive:
          typeof isActive === 'boolean'
            ? isActive
            : busStatus !== 'Idle',
        driverName: cleanDriverName,
        driverPhone: cleanDriverPhone,
        busType: cleanBusType,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        createdBy: req.authUser.uid,
      };

      await busRef.create(busData);

      res.status(201).json({
        success: true,
        message: 'Bus registered successfully.',
        bus: {
  id: cleanedNumber,
  number: cleanedNumber,
  route: cleanedRoute,
  capacity,
  status: busStatus,
  isActive: busData.isActive,
  driverName: cleanDriverName,
  driverPhone: cleanDriverPhone,
  busType: cleanBusType,
},
      });
    } catch (error) {
      if (error.code === 6 || error.code === 'already-exists') {
        return res.status(409).json({
          error: 'This bus number is already registered.',
        });
      }

      next(error);
    }
  }
);


// Update an existing bus in the authenticated Operator's company.
app.patch(
  '/api/operator/buses/:busId',
  requireFirebaseUser,
  requireOperatorCompany,
  requireBusUpdatePermissions,
  async (req, res, next) => {
    try {
      const busId = req.params.busId;

      if (!/^[A-Z0-9]{5,20}$/.test(busId)) {
        return res.status(400).json({
          error: 'Invalid bus ID.',
        });
      }

      const allowedStatuses = [
        'On Trip',
        'Idle',
        'Delayed',
        'Maintenance',
      ];

      const updates = {};
      const body = req.body || {};

      if (Object.prototype.hasOwnProperty.call(body, 'route')) {
        if (
          typeof body.route !== 'string' ||
          !body.route.trim() ||
          body.route.trim().length > 120
        ) {
          return res.status(400).json({
            error: 'Invalid bus route.',
          });
        }

        updates.route = body.route.trim();
      }

      if (Object.prototype.hasOwnProperty.call(body, 'capacity')) {
        if (
          !Number.isInteger(body.capacity) ||
          body.capacity < 1 ||
          body.capacity > 100
        ) {
          return res.status(400).json({
            error: 'Invalid bus capacity.',
          });
        }

        updates.capacity = body.capacity;
      }

      if (Object.prototype.hasOwnProperty.call(body, 'status')) {
        if (!allowedStatuses.includes(body.status)) {
          return res.status(400).json({
            error: 'Invalid bus status.',
          });
        }

        updates.status = body.status;
        updates.isActive = body.status !== 'Idle';
      }

      if (Object.prototype.hasOwnProperty.call(body, 'isActive')) {
        if (typeof body.isActive !== 'boolean') {
          return res.status(400).json({
            error: 'isActive must be true or false.',
          });
        }

        updates.isActive = body.isActive;
      }

      const optionalFields = {
        driverName: 100,
        driverPhone: 20,
        busType: 60,
      };

      for (const [field, maxLength] of Object.entries(optionalFields)) {
        if (Object.prototype.hasOwnProperty.call(body, field)) {
          if (
            typeof body[field] !== 'string' ||
            body[field].trim().length > maxLength
          ) {
            return res.status(400).json({
              error: `Invalid ${field}.`,
            });
          }

          updates[field] = body[field].trim();
        }
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          error: 'No valid bus fields were provided for update.',
        });
      }

      updates.updatedAt = FieldValue.serverTimestamp();

      const busRef = req.operatorCompanyRef
        .collection('buses')
        .doc(busId);

      const busSnapshot = await busRef.get();

      if (!busSnapshot.exists) {
        return res.status(404).json({
          error: 'Bus not found in your company fleet.',
        });
      }

      await busRef.update(updates);

      res.json({
        success: true,
        message: 'Bus updated successfully.',
      });
    } catch (error) {
      next(error);
    }
  }
);



// Delete a bus and clear its Driver assignment atomically.
app.delete(
  '/api/operator/buses/:busId',
  requireFirebaseUser,
  requireOperatorCompany,
  requirePermission('manageBuses'),
  async (req, res, next) => {
    try {
      const busId = req.params.busId;

      if (!/^[A-Z0-9]{5,20}$/.test(busId)) {
        return res.status(400).json({
          error: 'Invalid bus ID.',
        });
      }

      const busRef = req.operatorCompanyRef
        .collection('buses')
        .doc(busId);

      const result = await adminDb.runTransaction(async (transaction) => {
        const busSnapshot = await transaction.get(busRef);

        if (!busSnapshot.exists) {
          return {
            status: 404,
            error: 'Bus not found in your company fleet.',
          };
        }

        const bus = busSnapshot.data();
        const driverUid = bus.driverUid || null;

        let driverRef = null;
        let driverSnapshot = null;

        if (driverUid) {
          driverRef = adminDb.collection('users').doc(driverUid);
          driverSnapshot = await transaction.get(driverRef);
        }

        if (
          driverRef &&
          driverSnapshot?.exists &&
          driverSnapshot.data().assignedBusId === busId
        ) {
          transaction.update(driverRef, {
            assignedBusId: null,
            assignedBusNumber: null,
            assignmentUpdatedAt: FieldValue.serverTimestamp(),
          });
        }

        transaction.delete(busRef);

        return { status: 200 };
      });

      if (result.status !== 200) {
        return res.status(result.status).json({
          error: result.error,
        });
      }

      return res.json({
        success: true,
        message: 'Bus deleted and Driver assignment cleared.',
      });
    } catch (error) {
      next(error);
    }
  }
);


// ==========================================
// OPERATOR ROUTE MANAGEMENT — FIRESTORE
// ==========================================

// List routes belonging to the authenticated Operator's company.
app.get(
  '/api/operator/routes',
  requireFirebaseUser,
  requireOperatorCompany,
  async (req, res, next) => {
    try {
      const snapshot = await req.operatorCompanyRef
        .collection('routes')
        .get();

      const routes = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      return res.json({ success: true, routes });
    } catch (error) {
      next(error);
    }
  }
);

// Create a route for the authenticated Operator's company.
app.post(
  '/api/operator/routes',
  requireFirebaseUser,
  requireOperatorCompany,
  requirePermission('manageRoutes'),
  async (req, res, next) => {
    try {
      const {
        id,
        code,
        name,
        origin,
        destination,
        stops,
        stopsCount,
        distanceKm,
        fare,
        color,
        isActive,
      } = req.body || {};

      if (
        typeof id !== 'string' ||
        !/^[a-zA-Z0-9_-]{3,100}$/.test(id) ||
        !String(code || '').trim() ||
        !String(name || '').trim() ||
        !String(origin || '').trim() ||
        !String(destination || '').trim() ||
        String(origin).trim().toLowerCase() ===
          String(destination).trim().toLowerCase()
      ) {
        return res.status(400).json({
          error: 'Please provide a valid route ID, code, name, origin and destination.',
        });
      }

            
            const orderedStops = Array.isArray(stops)
        ? stops.map((stop) => String(stop || '').trim())
        : [];
        const parsedStops = orderedStops.length;

      const normalizeStop = (value) =>
        String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

      const normalizedStops = orderedStops.map(normalizeStop);

      if (
        orderedStops.length < 2 ||
        orderedStops.length > 40 ||
        normalizedStops.some((stop) => !stop) ||
        new Set(normalizedStops).size !== normalizedStops.length ||
        normalizedStops[0] !== normalizeStop(origin) ||
        normalizedStops[orderedStops.length - 1] !== normalizeStop(destination)
      ) {
        return res.status(400).json({
          error: 'Enter 2–40 unique ordered stops. First and last must match route origin and destination.',
        });
      }
      const parsedDistance = Number(distanceKm);
      const parsedFare = Number(fare);

      if (
        !Number.isInteger(parsedStops) ||
        parsedStops < 2 ||
        !Number.isFinite(parsedDistance) ||
        parsedDistance <= 0 ||
        !Number.isFinite(parsedFare) ||
        parsedFare < 0
      ) {
        return res.status(400).json({
          error: 'Invalid route stops, distance or fare.',
        });
      }

      const routeRef = req.operatorCompanyRef
        .collection('routes')
        .doc(id);

      const routeData = {
        code: String(code).trim().toUpperCase(),
        name: String(name).trim(),
        origin: String(origin).trim(),
        destination: String(destination).trim(),
        stops: orderedStops,
        stopsCount: parsedStops,
        distanceKm: parsedDistance,
        fare: parsedFare,
        color: /^#[0-9a-fA-F]{6}$/.test(String(color || ''))
          ? color
          : '#d97706',
        isActive: isActive !== false,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };

      await adminDb.runTransaction(async (transaction) => {
        const existing = await transaction.get(routeRef);

        if (existing.exists) {
          const error = new Error('A route with this ID already exists.');
          error.status = 409;
          throw error;
        }

        transaction.create(routeRef, routeData);
      });

      return res.status(201).json({
        success: true,
        route: { id, ...routeData },
      });
    } catch (error) {
      if (error.status === 409) {
        return res.status(409).json({ error: error.message });
      }
      next(error);
    }
  }
);

// Update a route belonging to the authenticated Operator's company.
app.patch(
  '/api/operator/routes/:routeId',
  requireFirebaseUser,
  requireOperatorCompany,
  requirePermission('manageRoutes'),
  async (req, res, next) => {
    try {
      const { routeId } = req.params;
      const allowed = [
        'code',
        'name',
        'origin',
        'destination',
        'stops',
        'stopsCount',
        'distanceKm',
        'fare',
        'color',
        'isActive',
      ];

      const updates = {};

      for (const key of allowed) {
        if (req.body?.[key] !== undefined) {
          updates[key] = req.body[key];
        }
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: 'No valid route updates provided.' });
      }

      if (
        updates.code !== undefined &&
        !String(updates.code).trim()
      ) {
        return res.status(400).json({ error: 'Route code cannot be empty.' });
      }

      if (
        updates.name !== undefined &&
        !String(updates.name).trim()
      ) {
        return res.status(400).json({ error: 'Route name cannot be empty.' });
      }

      if (
        updates.origin !== undefined &&
        !String(updates.origin).trim()
      ) {
        return res.status(400).json({ error: 'Route origin cannot be empty.' });
      }

      if (
        updates.destination !== undefined &&
        !String(updates.destination).trim()
      ) {
        return res.status(400).json({ error: 'Route destination cannot be empty.' });
      }

      if (
        updates.stopsCount !== undefined &&
        (!Number.isInteger(Number(updates.stopsCount)) ||
          Number(updates.stopsCount) < 2)
      ) {
        return res.status(400).json({ error: 'Invalid route stop count.' });
      }

      if (
        updates.distanceKm !== undefined &&
        (!Number.isFinite(Number(updates.distanceKm)) ||
          Number(updates.distanceKm) <= 0)
      ) {
        return res.status(400).json({ error: 'Invalid route distance.' });
      }

      if (
        updates.fare !== undefined &&
        (!Number.isFinite(Number(updates.fare)) ||
          Number(updates.fare) < 0)
      ) {
        return res.status(400).json({ error: 'Invalid route fare.' });
      }

      if (
        updates.color !== undefined &&
        !/^#[0-9a-fA-F]{6}$/.test(String(updates.color))
      ) {
        return res.status(400).json({ error: 'Invalid route color.' });
      }

      if (
        updates.isActive !== undefined &&
        typeof updates.isActive !== 'boolean'
      ) {
        return res.status(400).json({ error: 'Invalid route status.' });
      }

      if (updates.code !== undefined) {
        updates.code = String(updates.code).trim().toUpperCase();
      }

      for (const key of ['name', 'origin', 'destination']) {
        if (updates[key] !== undefined) {
          updates[key] = String(updates[key]).trim();
        }
      }

      for (const key of ['stopsCount', 'distanceKm', 'fare']) {
        if (updates[key] !== undefined) {
          updates[key] = Number(updates[key]);
        }
      }

      const routeRef = req.operatorCompanyRef
        .collection('routes')
        .doc(routeId);

      const snapshot = await routeRef.get();

      if (!snapshot.exists) {
        return res.status(404).json({ error: 'Route not found.' });
      }

      const nextOrigin = updates.origin ?? snapshot.data().origin;
      const nextDestination =
        updates.destination ?? snapshot.data().destination;

      if (
        String(nextOrigin).trim().toLowerCase() ===
        String(nextDestination).trim().toLowerCase()
      ) {
        return res.status(400).json({
          error: 'Route origin and destination must be different.',
        });
      }

            
            const existingStops = Array.isArray(snapshot.data().stops)
        ? snapshot.data().stops
        : [];

      const normalizeStop = (value) =>
        String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

      if (updates.stops !== undefined) {
        if (!Array.isArray(updates.stops)) {
          return res.status(400).json({ error: 'Route stops must be an array.' });
        }

        const orderedStops = updates.stops.map((stop) =>
          String(stop || '').trim()
        );
        const normalizedStops = orderedStops.map(normalizeStop);

        if (
          orderedStops.length < 2 ||
          orderedStops.length > 40 ||
          normalizedStops.some((stop) => !stop) ||
          new Set(normalizedStops).size !== normalizedStops.length ||
          normalizedStops[0] !== normalizeStop(nextOrigin) ||
          normalizedStops[orderedStops.length - 1] !== normalizeStop(nextDestination)
        ) {
          return res.status(400).json({
            error: 'Enter 2–40 unique ordered stops. First and last must match route origin and destination.',
          });
        }

        updates.stops = orderedStops;
        updates.stopsCount = orderedStops.length;
      } else if (
        existingStops.length >= 2 &&
        (
          normalizeStop(existingStops[0]) !== normalizeStop(nextOrigin) ||
          normalizeStop(existingStops[existingStops.length - 1]) !== normalizeStop(nextDestination)
        )
      ) {
        return res.status(400).json({
          error: 'Update the ordered stops when changing route origin or destination.',
        });
      }
      updates.updatedAt = FieldValue.serverTimestamp();
      await routeRef.update(updates);

      return res.json({ success: true, message: 'Route updated successfully.' });
    } catch (error) {
      next(error);
    }
  }
);

// Delete a route only when no schedules are using it.
app.delete(
  '/api/operator/routes/:routeId',
  requireFirebaseUser,
  requireOperatorCompany,
  requirePermission('manageRoutes'),
  async (req, res, next) => {
    try {
      const routeRef = req.operatorCompanyRef
        .collection('routes')
        .doc(req.params.routeId);

      const result = await adminDb.runTransaction(async (transaction) => {
        const routeSnapshot = await transaction.get(routeRef);

        if (!routeSnapshot.exists) {
          return { status: 404, error: 'Route not found.' };
        }

        const schedulesQuery = req.operatorCompanyRef
          .collection('schedules')
          .where('routeId', '==', req.params.routeId);

        const schedulesSnapshot = await transaction.get(schedulesQuery);

        if (!schedulesSnapshot.empty) {
          return {
            status: 409,
            error: 'This route has schedules. Delete or reassign those schedules first.',
          };
        }

        transaction.delete(routeRef);
        return { status: 200 };
      });

      if (result.status !== 200) {
        return res.status(result.status).json({ error: result.error });
      }

      return res.json({ success: true, message: 'Route deleted successfully.' });
    } catch (error) {
      next(error);
    }
  }
);


// ==========================================
// OPERATOR SCHEDULE MANAGEMENT — FIRESTORE
// ==========================================

// List schedules belonging to the authenticated Operator's company.
app.get(
  '/api/operator/schedules',
  requireFirebaseUser,
  requireOperatorCompany,
  async (req, res, next) => {
    try {
      const snapshot = await req.operatorCompanyRef
        .collection('schedules')
        .get();

      const schedules = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      return res.json({ success: true, schedules });
    } catch (error) {
      next(error);
    }
  }
);

// Create a schedule linked to an existing company bus and route.
app.post(
  '/api/operator/schedules',
  requireFirebaseUser,
  requireOperatorCompany,
  requirePermission('manageRoutes'),
  async (req, res, next) => {
    try {
      const {
        id,
        busNumber,
        routeId,
        from,
        to,
        departure,
        reachTime,
        destinationArrival,
        frequency,
        driverPhone,
        isActive,
      } = req.body || {};

      const cleanedBusNumber =
        typeof busNumber === 'string'
          ? busNumber.toUpperCase().replace(/[^A-Z0-9]/g, '')
          : '';

      const validTime = (value) =>
        typeof value === 'string' &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

      if (
        typeof id !== 'string' ||
        !/^[a-zA-Z0-9_-]{3,100}$/.test(id) ||
        !cleanedBusNumber ||
        typeof routeId !== 'string' ||
        !routeId.trim() ||
        typeof from !== 'string' ||
        !from.trim() ||
        typeof to !== 'string' ||
        !to.trim() ||
        from.trim().toLowerCase() === to.trim().toLowerCase() ||
        !validTime(departure) ||
        !validTime(reachTime || destinationArrival)
      ) {
        return res.status(400).json({
          error: 'Please provide valid bus, route, stops and schedule times.',
        });
      }

      const parsedFrequency = Number(frequency);

      if (
        !Number.isInteger(parsedFrequency) ||
        parsedFrequency < 1 ||
        parsedFrequency > 1440
      ) {
        return res.status(400).json({
          error: 'Schedule frequency must be between 1 and 1440 minutes.',
        });
      }

      const cleanPhone =
        typeof driverPhone === 'string' ? driverPhone.trim() : '';

      if (cleanPhone.length > 20) {
        return res.status(400).json({
          error: 'Invalid driver phone number.',
        });
      }

      const companyRef = req.operatorCompanyRef;
      const busRef = companyRef.collection('buses').doc(cleanedBusNumber);
      const routeRef = companyRef.collection('routes').doc(routeId.trim());
      const scheduleRef = companyRef.collection('schedules').doc(id);

      const result = await adminDb.runTransaction(async (transaction) => {
        const [busSnapshot, routeSnapshot, scheduleSnapshot] =
          await Promise.all([
            transaction.get(busRef),
            transaction.get(routeRef),
            transaction.get(scheduleRef),
          ]);

        if (!busSnapshot.exists) {
          return { status: 404, error: 'Bus not found in your company fleet.' };
        }

        if (!routeSnapshot.exists) {
          return { status: 404, error: 'Route not found in your company.' };
        }

        if (!routeSnapshot.data().isActive) {
          return { status: 400, error: 'This route is currently inactive.' };
        }

        if (scheduleSnapshot.exists) {
          return { status: 409, error: 'Schedule ID already exists.' };
        }

        const route = routeSnapshot.data();

const routeStops =
  Array.isArray(route.stops) && route.stops.length >= 2
    ? route.stops.map((stop) => String(stop || '').trim())
    : [
        String(route.origin || '').trim(),
        String(route.destination || '').trim(),
      ];

const normalizeStop = (value) =>
  String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const fromIndex = routeStops.findIndex(
  (stop) => normalizeStop(stop) === normalizeStop(from)
);

const toIndex = routeStops.findIndex(
  (stop) => normalizeStop(stop) === normalizeStop(to)
);

if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) {
  return {
    status: 400,
    error: 'Schedule From and To must be two different stops on the selected route.',
  };
}

        const scheduleData = {
          busNumber: cleanedBusNumber,
          routeId: routeRef.id,
          from: from.trim(),
          to: to.trim(),
          departure,
          reachTime: reachTime || destinationArrival,
          destinationArrival: destinationArrival || reachTime,
          frequency: parsedFrequency,
          driverPhone: cleanPhone,
          isActive: isActive !== false,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        };

        transaction.create(scheduleRef, scheduleData);

        return {
          status: 201,
          schedule: { id, ...scheduleData },
        };
      });

      if (result.status !== 201) {
        return res.status(result.status).json({ error: result.error });
      }

      return res.status(201).json({
        success: true,
        schedule: result.schedule,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Change the active status of a schedule.
app.patch(
  '/api/operator/schedules/:scheduleId',
  requireFirebaseUser,
  requireOperatorCompany,
  requirePermission('manageRoutes'),
  async (req, res, next) => {
    try {
      const { isActive } = req.body || {};

      if (typeof isActive !== 'boolean') {
        return res.status(400).json({
          error: 'A valid schedule status is required.',
        });
      }

      const scheduleRef = req.operatorCompanyRef
        .collection('schedules')
        .doc(req.params.scheduleId);

      const snapshot = await scheduleRef.get();

      if (!snapshot.exists) {
        return res.status(404).json({ error: 'Schedule not found.' });
      }

      await scheduleRef.update({
        isActive,
        updatedAt: FieldValue.serverTimestamp(),
      });

      return res.json({
        success: true,
        message: 'Schedule status updated.',
      });
    } catch (error) {
      next(error);
    }
  }
);

// Delete a schedule belonging to the authenticated Operator's company.
app.delete(
  '/api/operator/schedules/:scheduleId',
  requireFirebaseUser,
  requireOperatorCompany,
  requirePermission('manageRoutes'),
  async (req, res, next) => {
    try {
      const scheduleRef = req.operatorCompanyRef
        .collection('schedules')
        .doc(req.params.scheduleId);

      const snapshot = await scheduleRef.get();

      if (!snapshot.exists) {
        return res.status(404).json({ error: 'Schedule not found.' });
      }

      await scheduleRef.delete();

      return res.json({
        success: true,
        message: 'Schedule deleted successfully.',
      });
    } catch (error) {
      next(error);
    }
  }
);


// List active Drivers belonging to the authenticated Operator's company.
app.get(
  '/api/operator/drivers',
  requireFirebaseUser,
  requireOperatorCompany,
  async (req, res, next) => {
    try {
      const snapshot = await adminDb
        .collection('users')
        .where('role', '==', 'Driver')
        .get();

      const drivers = snapshot.docs
        .map((doc) => {
          const data = doc.data();

          return {
            uid: doc.id,
            name: data.name || '',
            email: data.email || '',
            phone: data.phone || '',
            companyId: data.companyId || null,
            assignedBusId: data.assignedBusId || null,
            status: data.status || '',
          };
        })
        .filter(
          (driver) =>
            driver.status === 'active' &&
            driver.companyId === req.authUser.companyId
        )
        .sort((a, b) => a.name.localeCompare(b.name));

      return res.json({ success: true, drivers });
    } catch (error) {
      next(error);
    }
  }
);


// Assign an active Driver from this company to a bus.
app.post(
  '/api/operator/buses/:busId/assign',
  requireFirebaseUser,
  requireOperatorCompany,
  requirePermission('assignDrivers'),
  async (req, res, next) => {
    try {
      const busId = req.params.busId;
      const driverUid =
        typeof req.body?.driverUid === 'string'
          ? req.body.driverUid.trim()
          : '';

      if (!/^[A-Z0-9]{5,20}$/.test(busId)) {
        return res.status(400).json({ error: 'Invalid bus ID.' });
      }

      if (!driverUid || driverUid.length > 128) {
        return res.status(400).json({ error: 'Valid Driver UID is required.' });
      }

      const busRef = req.operatorCompanyRef
        .collection('buses')
        .doc(busId);

      const driverRef = adminDb.collection('users').doc(driverUid);

      const result = await adminDb.runTransaction(async (transaction) => {
        const busSnapshot = await transaction.get(busRef);
        const driverSnapshot = await transaction.get(driverRef);

        if (!busSnapshot.exists) {
          return { status: 404, error: 'Bus not found in your company.' };
        }

        if (!driverSnapshot.exists) {
          return { status: 404, error: 'Driver account not found.' };
        }

        const bus = busSnapshot.data();
        const driver = driverSnapshot.data();

        if (
          driver.role !== 'Driver' ||
          driver.status !== 'active' ||
          driver.companyId !== req.authUser.companyId
        ) {
          return {
            status: 403,
            error: 'This Driver is not active in your company.',
          };
        }

        if (
          driver.assignedBusId &&
          driver.assignedBusId !== busId
        ) {
          return {
            status: 409,
            error: 'This Driver is already assigned to another bus.',
          };
        }

        const previousDriverUid = bus.driverUid || null;
        let previousDriverRef = null;
        let previousDriverSnapshot = null;

        if (previousDriverUid && previousDriverUid !== driverUid) {
          previousDriverRef = adminDb
            .collection('users')
            .doc(previousDriverUid);

          previousDriverSnapshot = await transaction.get(previousDriverRef);
        }

        // All transaction reads are complete. Now perform writes.
        if (
          previousDriverRef &&
          previousDriverSnapshot?.exists &&
          previousDriverSnapshot.data().assignedBusId === busId
        ) {
          transaction.update(previousDriverRef, {
            assignedBusId: null,
            assignedBusNumber: null,
            assignmentUpdatedAt: FieldValue.serverTimestamp(),
          });
        }

        transaction.update(busRef, {
          driverUid,
          driverName: driver.name || '',
          driverPhone: driver.phone || '',
          driverAssignedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });

        transaction.update(driverRef, {
          assignedBusId: busId,
          assignedBusNumber: bus.number || busId,
          assignmentUpdatedAt: FieldValue.serverTimestamp(),
        });

        return {
          status: 200,
          driver: {
            uid: driverUid,
            name: driver.name || '',
            phone: driver.phone || '',
          },
          busId,
        };
      });

      if (result.status !== 200) {
        return res.status(result.status).json({ error: result.error });
      }

      return res.json({
        success: true,
        message: 'Driver assigned successfully.',
        ...result,
      });
    } catch (error) {
      next(error);
    }
  }
);


// Unassign the Driver from a bus.
app.delete(
  '/api/operator/buses/:busId/assign',
  requireFirebaseUser,
  requireOperatorCompany,
  requirePermission('assignDrivers'),
  async (req, res, next) => {
    try {
      const busId = req.params.busId;

      if (!/^[A-Z0-9]{5,20}$/.test(busId)) {
        return res.status(400).json({ error: 'Invalid bus ID.' });
      }

      const busRef = req.operatorCompanyRef
        .collection('buses')
        .doc(busId);

      const result = await adminDb.runTransaction(async (transaction) => {
        const busSnapshot = await transaction.get(busRef);

        if (!busSnapshot.exists) {
          return { status: 404, error: 'Bus not found in your company.' };
        }

        const bus = busSnapshot.data();
        const driverUid = bus.driverUid || null;

        let driverRef = null;
        let driverSnapshot = null;

        if (driverUid) {
          driverRef = adminDb.collection('users').doc(driverUid);
          driverSnapshot = await transaction.get(driverRef);
        }

        if (
          driverRef &&
          driverSnapshot?.exists &&
          driverSnapshot.data().assignedBusId === busId
        ) {
          transaction.update(driverRef, {
            assignedBusId: null,
            assignedBusNumber: null,
            assignmentUpdatedAt: FieldValue.serverTimestamp(),
          });
        }

        transaction.update(busRef, {
          driverUid: null,
          driverName: '',
          driverPhone: '',
          driverAssignedAt: null,
          updatedAt: FieldValue.serverTimestamp(),
        });

        return { status: 200 };
      });

      if (result.status !== 200) {
        return res.status(result.status).json({ error: result.error });
      }

      return res.json({
        success: true,
        message: 'Driver unassigned successfully.',
      });
    } catch (error) {
      next(error);
    }
  }
);


// ==========================================
// DRIVER LIVE TRIP TRACKING API
// ==========================================

// Verify that the authenticated Driver owns the assigned bus.
async function getAssignedDriverBus(req) {
  if (req.authUser?.role !== 'Driver') {
    return {
      error: 'Only Driver accounts can manage live trips.',
      status: 403,
    };
  }

  const { uid, companyId, assignedBusId } = req.authUser;

  if (!companyId || !assignedBusId) {
    return {
      error: 'You do not have a bus assigned by your Operator.',
      status: 403,
    };
  }

  if (!/^[A-Z0-9]{5,20}$/.test(assignedBusId)) {
    return {
      error: 'Your assigned bus ID is invalid.',
      status: 400,
    };
  }

  const companyRef = adminDb.collection('companies').doc(companyId);
  const companySnapshot = await companyRef.get();

  if (
    !companySnapshot.exists ||
    companySnapshot.data().status !== 'active'
  ) {
    return {
      error: 'Your assigned company is not active.',
      status: 403,
    };
  }

  const busRef = companyRef.collection('buses').doc(assignedBusId);
  const busSnapshot = await busRef.get();

  if (!busSnapshot.exists) {
    return {
      error: 'Your assigned bus was not found.',
      status: 404,
    };
  }

  const bus = busSnapshot.data();

  if (bus.driverUid !== uid) {
    return {
      error: 'This bus is not assigned to your Driver account.',
      status: 403,
    };
  }

  if (bus.isActive === false || bus.status === 'Maintenance') {
    return {
      error: 'This bus is currently unavailable for a trip.',
      status: 409,
    };
  }

   return {
    busId: assignedBusId,
    bus,
    companyId,
    companyName: companySnapshot.data().companyName || '',
    uid,
  };
}
// Return the authenticated Driver's database-verified company and bus.
app.get(
  '/api/driver/profile',
  requireFirebaseUser,
  async (req, res, next) => {
    try {
      const assigned = await getAssignedDriverBus(req);

      if (assigned.error) {
        return res.status(assigned.status).json({
          error: assigned.error,
        });
      }

      res.json({
        profile: {
          uid: assigned.uid,
          companyId: assigned.companyId,
          companyName: assigned.companyName,
          assignedBusId: assigned.busId,
          busNumber: assigned.bus.number || assigned.busId,
          route: assigned.bus.route || '',
          busType: assigned.bus.busType || '',
          capacity: assigned.bus.capacity || null,
          status: assigned.bus.status || '',
        },
      });
    } catch (error) {
      next(error);
    }
  }
);


// Verify whether the authenticated Driver has an active trip.
app.get(
  '/api/driver/trips/active',
  requireFirebaseUser,
  async (req, res, next) => {
    try {
      if (!adminRtdb) {
        return res.status(503).json({
          error: 'Live tracking database is unavailable.',
        });
      }

      const assigned = await getAssignedDriverBus(req);

      if (assigned.error) {
        return res.status(assigned.status).json({
          error: assigned.error,
        });
      }

      const { busId, bus, uid } = assigned;
      const tripRef = adminRtdb.ref(`liveTrips/${busId}`);
      const snapshot = await tripRef.get();

      if (
        !snapshot.exists() ||
        snapshot.val().isActive !== true ||
        snapshot.val().driverUid !== uid
      ) {
        return res.json({ active: false });
      }

      const trip = snapshot.val();

      return res.json({
        active: true,
        busNumber: String(trip.busNumber || bus.number || busId),
        startedAt:
          typeof trip.startedAt === 'number' ? trip.startedAt : null,
      });
    } catch (error) {
      next(error);
    }
  }
);


// Start a trip for the Driver's assigned bus.
app.post(
  '/api/driver/trips/start',
  requireFirebaseUser,
  requirePermission('startTrips'),
  async (req, res, next) => {
    try {
      if (!adminRtdb) {
        return res.status(503).json({
          error: 'Live tracking database is unavailable.',
        });
      }

      const assigned = await getAssignedDriverBus(req);

      if (assigned.error) {
        return res.status(assigned.status).json({
          error: assigned.error,
        });
      }

      const { busId, bus, companyId, uid } = assigned;
      const tripRef = adminRtdb.ref(`liveTrips/${busId}`);
      const existingSnapshot = await tripRef.get();

      if (
        existingSnapshot.exists() &&
        existingSnapshot.val().isActive === true &&
        existingSnapshot.val().driverUid !== uid
      ) {
        return res.status(409).json({
          error: 'This bus already has an active trip.',
        });
      }

      const startedAt = Date.now();

      await tripRef.set({
        busNumber: bus.number || busId,
        companyId,
        driverUid: uid,
        route: bus.route || '',
        lat: null,
        lng: null,
        speed: null,
        heading: null,
        isActive: true,
        startedAt,
        updatedAt: startedAt,
      });

      return res.status(201).json({
        success: true,
        message: 'Trip started successfully.',
        busNumber: bus.number || busId,
        route: bus.route || '',
        startedAt,
      });
    } catch (error) {
      next(error);
    }
  }
);


// Receive genuine GPS updates from the authenticated Driver.
app.patch(
  '/api/driver/trips/location',
  requireFirebaseUser,
  requirePermission('shareLiveGps'),
  async (req, res, next) => {
    try {
      if (!adminRtdb) {
        return res.status(503).json({
          error: 'Live tracking database is unavailable.',
        });
      }

      const assigned = await getAssignedDriverBus(req);

      if (assigned.error) {
        return res.status(assigned.status).json({
          error: assigned.error,
        });
      }

      const { lat, lng, speed, heading } = req.body || {};

      if (
        typeof lat !== 'number' ||
        !Number.isFinite(lat) ||
        lat < -90 ||
        lat > 90 ||
        typeof lng !== 'number' ||
        !Number.isFinite(lng) ||
        lng < -180 ||
        lng > 180
      ) {
        return res.status(400).json({
          error: 'Valid GPS latitude and longitude are required.',
        });
      }

      const validSpeed =
        speed === null ||
        speed === undefined ||
        (
          typeof speed === 'number' &&
          Number.isFinite(speed) &&
          speed >= 0 &&
          speed <= 300
        );

      const validHeading =
        heading === null ||
        heading === undefined ||
        (
          typeof heading === 'number' &&
          Number.isFinite(heading) &&
          heading >= 0 &&
          heading <= 360
        );

      if (!validSpeed || !validHeading) {
        return res.status(400).json({
          error: 'Invalid GPS speed or heading.',
        });
      }

      const { busId, uid } = assigned;
      const tripRef = adminRtdb.ref(`liveTrips/${busId}`);
      const tripSnapshot = await tripRef.get();

      if (
        !tripSnapshot.exists() ||
        tripSnapshot.val().isActive !== true ||
        tripSnapshot.val().driverUid !== uid
      ) {
        return res.status(409).json({
          error: 'Start your assigned bus trip before sending GPS updates.',
        });
      }

      const updatedAt = Date.now();

      await tripRef.update({
        lat,
        lng,
        speed: speed ?? null,
        heading: heading ?? null,
        updatedAt,
      });

      return res.json({
        success: true,
        message: 'Live GPS location updated.',
        updatedAt,
      });
    } catch (error) {
      next(error);
    }
  }
);


// End the authenticated Driver's active trip.
app.post(
  '/api/driver/trips/end',
  requireFirebaseUser,
  async (req, res, next) => {
    try {
      if (!adminRtdb) {
        return res.status(503).json({
          error: 'Live tracking database is unavailable.',
        });
      }

      const assigned = await getAssignedDriverBus(req);

      if (assigned.error) {
        return res.status(assigned.status).json({
          error: assigned.error,
        });
      }

      const { busId, uid } = assigned;
      const tripRef = adminRtdb.ref(`liveTrips/${busId}`);
      const tripSnapshot = await tripRef.get();

      if (
        !tripSnapshot.exists() ||
        tripSnapshot.val().isActive !== true ||
        tripSnapshot.val().driverUid !== uid
      ) {
        return res.status(404).json({
          error: 'No active trip was found for your assigned bus.',
        });
      }

      await tripRef.remove();

      return res.json({
        success: true,
        message: 'Trip ended and live location removed.',
        busId,
      });
    } catch (error) {
      next(error);
    }
  }
);


// Return active, recent bus locations to Passenger and verified Admin accounts.
app.get(
  '/api/passenger/live-trips',
  requireFirebaseUser,
  async (req, res, next) => {
    try {
      // Only Passenger and verified Admin accounts can read live trips.
      if (
        req.authUser.role !== 'Passenger' &&
        !(req.authUser.role === 'Admin' && req.authUser.isAdmin === true)
      ) {
        return res.status(403).json({
          error: 'Passenger access required.',
        });
      }

      if (!adminRtdb) {
        return res.status(503).json({
          error: 'Live tracking database is unavailable.',
        });
      }

      const snapshot = await adminRtdb.ref('liveTrips').get();

      if (!snapshot.exists()) {
        return res.json({
          success: true,
          trips: [],
        });
      }

      const liveTrips = snapshot.val();
      const now = Date.now();
      const MAX_LOCATION_AGE_MS = 90 * 1000;

      const trips = Object.entries(liveTrips)
        .filter(([busId, trip]) => {
          if (!trip || typeof trip !== 'object') {
            return false;
          }

          const lat = trip.lat;
          const lng = trip.lng;
          const updatedAt = trip.updatedAt;

          return (
            trip.isActive === true &&
            typeof lat === 'number' &&
            Number.isFinite(lat) &&
            lat >= -90 &&
            lat <= 90 &&
            typeof lng === 'number' &&
            Number.isFinite(lng) &&
            lng >= -180 &&
            lng <= 180 &&
            typeof updatedAt === 'number' &&
            Number.isFinite(updatedAt) &&
            updatedAt <= now &&
            now - updatedAt <= MAX_LOCATION_AGE_MS
          );
        })
        .map(([busId, trip]) => ({
          busId,
          busNumber: String(trip.busNumber || busId),
          route: String(trip.route || ''),
          lat: trip.lat,
          lng: trip.lng,
          speed:
            typeof trip.speed === 'number' && Number.isFinite(trip.speed)
              ? trip.speed
              : null,
          heading:
            typeof trip.heading === 'number' && Number.isFinite(trip.heading)
              ? trip.heading
              : null,
          isActive: true,
          startedAt:
            typeof trip.startedAt === 'number' ? trip.startedAt : null,
          updatedAt: trip.updatedAt,
        }));

      return res.json({
        success: true,
        trips,
      });
    } catch (error) {
      next(error);
    }
  }
);


// Return published schedules from all active companies to Passengers.
app.get(
  '/api/passenger/scheduled-buses',
  requireFirebaseUser,
  async (req, res, next) => {
    try {
      if (
        req.authUser.role !== 'Passenger' &&
        !(req.authUser.role === 'Admin' && req.authUser.isAdmin === true)
      ) {
        return res.status(403).json({
          error: 'Passenger access required.',
        });
      }

      const companiesSnapshot = await adminDb
        .collection('companies')
        .where('status', '==', 'active')
        .get();

      const companyResults = await Promise.all(
        companiesSnapshot.docs.map(async (companyDoc) => {
          const companyRef = companyDoc.ref;

          const [busesSnapshot, routesSnapshot, schedulesSnapshot] =
            await Promise.all([
              companyRef.collection('buses').get(),
              companyRef.collection('routes').get(),
              companyRef.collection('schedules').get(),
            ]);

          const busesByNumber = new Map(
            busesSnapshot.docs.map((doc) => {
              const bus = doc.data();
              const number = String(bus.number || doc.id)
                .toUpperCase()
                .replace(/[^A-Z0-9]/g, '');

              return [number, { id: doc.id, ...bus }];
            })
          );

          const routesById = new Map(
            routesSnapshot.docs.map((doc) => [
              doc.id,
              { id: doc.id, ...doc.data() },
            ])
          );

          const companyName =
            typeof companyDoc.data().companyName === 'string'
              ? companyDoc.data().companyName.trim()
              : '';

          return schedulesSnapshot.docs.flatMap((scheduleDoc) => {
            const schedule = scheduleDoc.data();

            if (schedule.isActive !== true) {
              return [];
            }

            const busNumber = String(schedule.busNumber || '')
              .toUpperCase()
              .replace(/[^A-Z0-9]/g, '');

            const bus = busesByNumber.get(busNumber);
            const route = routesById.get(String(schedule.routeId || ''));

            if (!bus || !route || route.isActive === false) {
              return [];
            }

            // Idle buses can have isActive:false in the current bus schema.
            // Exclude maintenance buses without hiding idle registered buses.
            if (
              String(bus.status || '').toLowerCase() === 'maintenance'
            ) {
              return [];
            }

            const fare = Number(route.fare);

            return [{
              companyId: companyDoc.id,
              companyName,
              busNumber,
              busName: String(bus.route || bus.number || busNumber),
              busType: String(bus.busType || 'Standard Coach'),
              capacity:
                Number.isFinite(Number(bus.capacity))
                  ? Number(bus.capacity)
                  : null,
              busStatus: String(bus.status || 'Idle'),

              routeId: route.id,
              routeCode: String(route.code || ''),
              routeName: String(route.name || ''),
              origin: String(route.origin || ''),
              destination: String(route.destination || ''),
              stops: Array.isArray(route.stops) ? route.stops : [],
              stopsCount: Number.isFinite(Number(route.stopsCount))
              ? Number(route.stopsCount)
               : null,
              fare: Number.isFinite(fare) ? fare : null,
              routeColor: String(route.color || '#d97706'),
              distanceKm: Number.isFinite(Number(route.distanceKm))
                ? Number(route.distanceKm)
                : null,

              scheduleId: scheduleDoc.id,
              from: String(schedule.from || ''),
              to: String(schedule.to || ''),
              departure: String(schedule.departure || ''),
              arrival: String(
                schedule.reachTime || schedule.destinationArrival || ''
              ),
              frequency: Number(schedule.frequency) || null,
            }];
          });
        })
      );

      const buses = companyResults
        .flat()
        .sort((a, b) => a.departure.localeCompare(b.departure));

      return res.json({
        success: true,
        buses,
      });
    } catch (error) {
      next(error);
    }
  }
);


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

