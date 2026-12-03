
import { initializeApp, getApps, getApp } from 'firebase/app';

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
} from 'firebase/auth';

import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

// Firebase Configuration
const firebaseConfig = {
  apiKey: 'AIzaSyByIYfRU_TU5o04Qe0fHrOnkU8lLL4fQC0',
  authDomain: 'reuse-market-39cc3.firebaseapp.com',
  projectId: 'reuse-market-39cc3',

  // Replace this with your actual Storage bucket name
  storageBucket: 'YOUR_STORAGE_BUCKET_NAME',

  appId: '1:220608765215:web:75ae0568b24d4a2c91242a',
};

// Initialize Firebase
const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

// Initialize Authentication
export const auth = getAuth(app);

// Initialize Firestore
export const db = getFirestore(app);

// Initialize Firebase Storage
export const storage = getStorage(app);

// Google Provider
export const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({
  prompt: 'select_account',
});

// Google Configuration
export const isGoogleConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId
);

// Google Sign In
export async function signInWithGoogle() {
  if (!isGoogleConfigured) {
    const error = new Error(
      'Google sign-in is not configured.'
    );

    error.code = 'not-configured';
    throw error;
  }

  const result = await signInWithPopup(
    auth,
    googleProvider
  );

  return result.user;
}
