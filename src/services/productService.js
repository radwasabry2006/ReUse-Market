
import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  doc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';

import { db } from '../firebase';

const productsCollection = collection(db, 'products');
const ordersCollection = collection(db, 'orders');

// Maximum image size: 250 KB
const MAX_IMAGE_SIZE = 250 * 1024;

// Compress image before saving it in Firestore
async function compressImage(imageData) {
  if (!imageData) return '';

  if (
    imageData.startsWith('http://') ||
    imageData.startsWith('https://')
  ) {
    return imageData;
  }

  if (!imageData.startsWith('data:image/')) {
    throw new Error('Invalid image format.');
  }

  const image = new Image();

  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () =>
      reject(new Error('Could not load the selected image.'));
    image.src = imageData;
  });

  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('Image compression is not supported.');
  }

  let width = image.width;
  let height = image.height;

  const maxDimension = 800;

  if (width > maxDimension || height > maxDimension) {
    const ratio = Math.min(
      maxDimension / width,
      maxDimension / height
    );

    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  for (let resizeAttempt = 0; resizeAttempt < 6; resizeAttempt++) {
    canvas.width = width;
    canvas.height = height;

    context.clearRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    for (const quality of [0.75, 0.6, 0.45, 0.3]) {
      const blob = await new Promise((resolve) => {
        canvas.toBlob(resolve, 'image/jpeg', quality);
      });

      if (!blob) continue;

      if (blob.size <= MAX_IMAGE_SIZE) {
        return await new Promise((resolve, reject) => {
          const reader = new FileReader();

          reader.onload = () => resolve(reader.result);
          reader.onerror = () =>
            reject(new Error('Could not read compressed image.'));

          reader.readAsDataURL(blob);
        });
      }
    }

    width = Math.round(width * 0.8);
    height = Math.round(height * 0.8);
  }

  throw new Error(
    'Image is too large. Please choose a smaller image.'
  );
}

// Add a new product
export async function addProduct(product, user) {
  if (!user?.uid) {
    throw new Error('You must be logged in to add a product.');
  }

  const photo = await compressImage(product.photo);

  const productData = {
    ...product,
    photo,
    ownerId: user.uid,
    ownerEmail: user.email || '',
    ownerName: user.name || user.displayName || 'ReUse Market Member',
    ownerPhotoURL: user.photoURL || '',
    status: 'available',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const result = await addDoc(productsCollection, productData);

  return {
    id: result.id,
    ...productData,
  };
}

// Get all products
export async function getAllProducts() {
  const productsQuery = query(
    productsCollection,
    orderBy('createdAt', 'desc')
  );

  const snapshot = await getDocs(productsQuery);

  return snapshot.docs.map((document) => ({
    id: document.id,
    ...document.data(),
  }));
}

// Get one product by ID
export async function getProductById(productId) {
  if (!productId) {
    throw new Error('Product ID is required.');
  }

  const productRef = doc(db, 'products', productId);
  const snapshot = await getDoc(productRef);

  if (!snapshot.exists()) return null;

  return {
    id: snapshot.id,
    ...snapshot.data(),
  };
}

// Update a product
export async function updateProduct(productId, updates, user) {
  if (!user?.uid) {
    throw new Error('You must be logged in.');
  }

  const productRef = doc(db, 'products', productId);
  const snapshot = await getDoc(productRef);

  if (!snapshot.exists()) {
    throw new Error('Product not found.');
  }

  const currentProduct = snapshot.data();

  if (currentProduct.ownerId !== user.uid) {
    throw new Error('You cannot edit this product.');
  }

  const updatedData = { ...updates };

  if (
    updatedData.photo &&
    updatedData.photo !== currentProduct.photo
  ) {
    updatedData.photo = await compressImage(updatedData.photo);
  }

  await updateDoc(productRef, {
    ...updatedData,
    updatedAt: serverTimestamp(),
  });
}

// Delete product and all related orders
export async function deleteProduct(productId, user) {
  if (!user?.uid) {
    throw new Error('You must be logged in.');
  }

  const productRef = doc(db, 'products', productId);
  const snapshot = await getDoc(productRef);

  if (!snapshot.exists()) {
    throw new Error('Product not found.');
  }

  const product = snapshot.data();

  if (product.ownerId !== user.uid) {
    throw new Error('You cannot delete this product.');
  }

  // Find all orders related to this product and seller
  const relatedOrdersQuery = query(
    ordersCollection,
    where('productId', '==', productId),
    where('sellerId', '==', user.uid)
  );

  const ordersSnapshot = await getDocs(relatedOrdersQuery);

  // Delete orders and product together
  const batch = writeBatch(db);

  ordersSnapshot.docs.forEach((orderDocument) => {
    batch.delete(orderDocument.ref);
  });

  batch.delete(productRef);

  await batch.commit();
}
