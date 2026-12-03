
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';

import {
  ref,
  uploadString,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';

import { db, storage } from '../firebase';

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

// Upload profile photo to Firebase Storage
export async function uploadUserPhoto(userId, imageData) {
  if (!userId || !imageData) {
    throw new Error('User ID and image are required.');
  }

  const photoRef = ref(
    storage,
    `users/${userId}/profile-photo`
  );

  await uploadString(photoRef, imageData, 'data_url');

  const photoURL = await getDownloadURL(photoRef);

  await setDoc(
    doc(db, 'users', userId),
    {
      photoURL,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  return photoURL;
}

// Remove profile photo from Firebase Storage
export async function removeUserPhoto(userId) {
  if (!userId) {
    throw new Error('User ID is required.');
  }

  const photoRef = ref(
    storage,
    `users/${userId}/profile-photo`
  );

  try {
    await deleteObject(photoRef);
  } catch (error) {
    if (error.code !== 'storage/object-not-found') {
      throw error;
    }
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
