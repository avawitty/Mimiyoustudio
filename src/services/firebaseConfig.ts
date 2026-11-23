import type { FirebaseOptions } from 'firebase/app';

type WebConfig = FirebaseOptions & { firestoreDatabaseId?: string };
type FirebaseEnvironment = Partial<Record<
  'VITE_FIREBASE_API_KEY' | 'VITE_FIREBASE_AUTH_DOMAIN' | 'VITE_FIREBASE_PROJECT_ID' |
  'VITE_FIREBASE_STORAGE_BUCKET' | 'VITE_FIREBASE_MESSAGING_SENDER_ID' |
  'VITE_FIREBASE_APP_ID' | 'VITE_FIREBASE_MEASUREMENT_ID' | 'VITE_FIREBASE_DATABASE_ID',
  string
>>;

export function resolveFirebaseConfig(
  defaults: WebConfig,
  env?: FirebaseEnvironment
): WebConfig {
  const safeEnv = env || {};
  return {
    ...defaults,
    apiKey: safeEnv.VITE_FIREBASE_API_KEY?.trim() || defaults.apiKey,
    authDomain: safeEnv.VITE_FIREBASE_AUTH_DOMAIN?.trim() || defaults.authDomain,
    projectId: safeEnv.VITE_FIREBASE_PROJECT_ID?.trim() || defaults.projectId,
    storageBucket: safeEnv.VITE_FIREBASE_STORAGE_BUCKET?.trim() || defaults.storageBucket,
    messagingSenderId:
      safeEnv.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || defaults.messagingSenderId,
    appId: safeEnv.VITE_FIREBASE_APP_ID?.trim() || defaults.appId,
    measurementId: safeEnv.VITE_FIREBASE_MEASUREMENT_ID?.trim() || defaults.measurementId,
    firestoreDatabaseId:
      safeEnv.VITE_FIREBASE_DATABASE_ID?.trim() || defaults.firestoreDatabaseId || '(default)',
  };
}
