
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';

import { db } from '../firebase';

// Create or save a user's profile
export async function saveUserProfile(user, extraData = {}) {
  if (!user?.uid) {
    throw new Error('User is not authenticated.');
  }

  const userRef = doc(db, 'users', user.uid);

  const userData = {
    uid: user.uid,
    name: user.displayName || extraData.name || 'User',
    email: user.email || '',
    photoURL: user.photoURL || '',
    updatedAt: serverTimestamp(),
    ...extraData,
  };

  await setDoc(userRef, userData, { merge: true });

  return userData;
}

// Get a user's profile
export async function getUserProfile(userId) {
  if (!userId) {
    throw new Error('User ID is required.');
  }

  const userRef = doc(db, 'users', userId);
  const snapshot = await getDoc(userRef);

  if (!snapshot.exists()) {
    return null;
  }

  return {
    uid: snapshot.id,
    ...snapshot.data(),
  };
}

// Update a user's profile
export async function updateUserProfile(userId, updates) {
  if (!userId) {
    throw new Error('User ID is required.');
  }

  const userRef = doc(db, 'users', userId);

  await updateDoc(userRef, {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

// Save profile photo directly in Firestore
export async function uploadUserPhoto(userId, imageData) {
  if (!userId || !imageData) {
    throw new Error('User ID and image are required.');
  }

  if (!imageData.startsWith('data:image/')) {
    throw new Error('Invalid image format.');
  }

  // Keep the image safely below Firestore's document size limit
  if (imageData.length > 700 * 1024) {
    throw new Error(
      'Image is too large. Please choose a smaller image.'
    );
  }

  await setDoc(
    doc(db, 'users', userId),
    {
      photoURL: imageData,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  return imageData;
}

// Remove profile photo
export async function removeUserPhoto(userId) {
  if (!userId) {
    throw new Error('User ID is required.');
  }

  await setDoc(
    doc(db, 'users', userId),
    {
      photoURL: '',
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}
