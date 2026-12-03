
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';

import { auth } from '../firebase';
import {
  saveUserProfile,
  updateUserProfile,
} from './userService';

// Register new user
export async function registerWithEmail(name, email, password) {
  const result = await createUserWithEmailAndPassword(
    auth,
    email.trim().toLowerCase(),
    password
  );

  await updateProfile(result.user, {
    displayName: name.trim(),
  });

  // Save user data in Firestore
  await saveUserProfile(result.user, {
    name: name.trim(),
  });

  return result.user;
}

// Login existing user
export async function loginWithEmail(email, password) {
  const result = await signInWithEmailAndPassword(
    auth,
    email.trim().toLowerCase(),
    password
  );

  return result.user;
}

// Update current user's profile name
export async function updateUserName(name) {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error('No signed-in user found.');
  }

  const newName = name.trim();

  await updateProfile(currentUser, {
    displayName: newName,
  });

  // Update name in Firestore
  await updateUserProfile(currentUser.uid, {
    name: newName,
  });

  return currentUser;
}

// Logout current user
export async function logoutUser() {
  await signOut(auth);
}

// Listen to authentication changes
export function listenToAuthChanges(callback) {
  return onAuthStateChanged(auth, callback);
}
