/**
 * Re-exports owner-only BYOK account persistence functions from `services/firebase.ts`
 * to maintain clean single-source Firestore service ownership without breaking existing imports.
 */
export {
  BYOK_ENVELOPE_TOKEN_CLIENT_REGEX,
  PRIVATE_BYOK_GEMINI_DOC_ID,
  PRIVATE_BYOK_VAULT_SUBCOLLECTION,
  clearUserByokSettings as deleteAccountByokVault,
  loadUserByokSettings as loadAccountByokVault,
  saveUserByokSettings as saveAccountByokVault,
  updateUserByokSettingsEnabled as updateAccountByokEnabled,
  type SaveUserByokSettingsInput as SaveAccountByokVaultInput,
  type UserByokSettings as AccountByokVaultRecord,
} from './firebase';
