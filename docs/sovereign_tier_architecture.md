# Sovereign Tier Architecture & Service Layer Specification

This specification outlines the production architecture for the **Mimi Zine Sovereign Tier**, combining Stripe webhook event processing, secure cryptographic API key generation, and Firestore data structures for subscription status, usage limits, and key validity.

---

## 1. Firestore Schema Design

### A. `subscriptions` Collection
Tracks Stripe billing and active subscription lifecycle states for each user.
- **Document ID**: `{userId}` (matches Firebase Auth UID)
- **Properties**:
  - `userId` (string): Firebase Auth UID.
  - `stripeCustomerId` (string): Stripe Customer ID (`cus_...`).
  - `stripeSubscriptionId` (string): Stripe Subscription ID (`sub_...`).
  - `status` (string): `'active' | 'canceled' | 'past_due' | 'trialing'`.
  - `tier` (string): `'sovereign_tier'`.
  - `currentPeriodEnd` (timestamp): Expiration / renewal timestamp.
  - `createdAt` (timestamp): Record creation time.
  - `updatedAt` (timestamp): Last modification time.

### B. `apiKeys` Collection
Tracks cryptographically secure API keys provisioned for Sovereign Tier users.
- **Document ID**: `{keyId}` (UUID v4)
- **Properties**:
  - `userId` (string): Owner's Firebase Auth UID.
  - `keyHash` (string): SHA-256 hash of the generated API key (never store plaintext keys).
  - `keyPrefix` (string): First 8 characters of the key for UI identification (e.g., `mimi_sov_a1b2...`).
  - `isValid` (boolean): Active validity flag.
  - `usageCount` (number): Total API invocations.
  - `rateLimitPerMinute` (number): Maximum allowed requests per minute (e.g., 60).
  - `expiresAt` (timestamp): Key expiration date aligned with subscription period.
  - `createdAt` (timestamp): Issuance timestamp.

### C. `usageLogs` Collection
Tracks rate limiting and endpoint telemetry.
- **Document ID**: Auto-generated
- **Properties**:
  - `userId` (string): Invoking user UID.
  - `keyId` (string): Associated API key ID.
  - `endpoint` (string): API route accessed.
  - `timestamp` (timestamp): Invocation time.

---

## 2. Firebase Functions Service Layer (`functions/src/index.ts`)

### A. Stripe Webhook Handler (`stripeWebhook`)
```typescript
import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import Stripe from 'stripe';
import * as crypto from 'crypto';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', { apiVersion: '2025-02-27.acacia' });
const db = admin.firestore();

export const stripeWebhook = functions.https.onRequest(async (req, res) => {
  const sig = req.headers['stripe-signature'] as string;
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(req.rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET || '');
  } catch (err: any) {
    res.status(400).send(`Webhook Error: ${err.message}`);
    return;
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId || session.client_reference_id;
      const customerId = session.customer as string;
      const subscriptionId = session.subscription as string;

      if (userId) {
        // 1. Record Subscription in Firestore
        await db.collection('subscriptions').doc(userId).set({
          userId,
          stripeCustomerId: customerId,
          stripeSubscriptionId: subscriptionId,
          status: 'active',
          tier: 'sovereign_tier',
          currentPeriodEnd: admin.firestore.Timestamp.fromMillis(Date.now() + 30 * 24 * 60 * 60 * 1000),
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true });

        // 2. Automatically Generate Secure Sovereign API Key
        const rawKey = `mimi_sov_${crypto.randomBytes(32).toString('hex')}`;
        const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
        const keyPrefix = rawKey.slice(0, 12);
        const keyId = crypto.randomUUID();

        await db.collection('apiKeys').doc(keyId).set({
          userId,
          keyHash,
          keyPrefix,
          isValid: true,
          usageCount: 0,
          rateLimitPerMinute: 120,
          expiresAt: admin.firestore.Timestamp.fromMillis(Date.now() + 30 * 24 * 60 * 60 * 1000),
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        // Note: In production, securely dispatch rawKey to user via email or secure client event.
      }
      break;
    }
    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = subscription.customer as string;
      const userSnapshot = await db.collection('subscriptions').where('stripeCustomerId', '==', customerId).get();
      
      if (!userSnapshot.empty) {
        const userDoc = userSnapshot.docs[0];
        await userDoc.ref.update({
          status: 'canceled',
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        // Invalidate associated API keys
        const keysSnapshot = await db.collection('apiKeys').where('userId', '==', userDoc.id).get();
        const batch = db.batch();
        keysSnapshot.docs.forEach((kDoc) => {
          batch.update(kDoc.ref, { isValid: false });
        });
        await batch.commit();
      }
      break;
    }
  }

  res.json({ received: true });
});
```

### B. API Key Validation Middleware (`validateApiKeyMiddleware`)
```typescript
export async function validateApiKeyMiddleware(req: functions.Request, res: functions.Response, next: Function) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing Bearer token.' });
  }

  const rawKey = authHeader.split('Bearer ')[1];
  const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');

  const keysQuery = await db.collection('apiKeys').where('keyHash', '==', keyHash).where('isValid', '==', true).limit(1).get();

  if (keysQuery.empty) {
    return res.status(403).json({ error: 'Forbidden: Invalid or revoked Sovereign API key.' });
  }

  const keyDoc = keysQuery.docs[0];
  const keyData = keyDoc.data();

  // Check Expiration
  if (keyData.expiresAt.toMillis() < Date.now()) {
    return res.status(403).json({ error: 'Forbidden: Sovereign API key has expired.' });
  }

  // Attach user context to request
  (req as any).user = { uid: keyData.userId, keyId: keyDoc.id };
  
  // Log usage
  await db.collection('usageLogs').add({
    userId: keyData.userId,
    keyId: keyDoc.id,
    endpoint: req.path,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });

  next();
}
```
