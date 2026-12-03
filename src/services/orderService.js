
import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  doc,
  query,
  where,
  orderBy,
  serverTimestamp,
  runTransaction,
} from 'firebase/firestore';

import { db } from '../firebase';

const ordersCollection = collection(db, 'orders');

// Create orders for real and demo products
export async function createOrders(orderDataList, user) {
  if (!user?.uid) {
    throw new Error('You must be logged in to place an order.');
  }

  if (!Array.isArray(orderDataList) || orderDataList.length === 0) {
    throw new Error('There are no products to order.');
  }

  const preparedOrders = orderDataList.map((order) => {
    if (!order.productId || !order.sellerId) {
      throw new Error('Product or seller information is missing.');
    }

    if (String(order.sellerId) === String(user.uid)) {
      throw new Error(
        `You cannot order your own product: "${order.productName}".`
      );
    }

    return {
      ...order,
      buyerId: user.uid,
      buyerEmail: user.email || '',
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
  });

  // Prevent ordering the same product twice in one checkout
  const productIds = preparedOrders
    .filter((order) => !order.isDemo)
    .map((order) => String(order.productId));

  if (new Set(productIds).size !== productIds.length) {
    throw new Error('Your cart contains duplicate products.');
  }

  return await runTransaction(db, async (transaction) => {
    const realOrders = preparedOrders.filter(
      (order) => !order.isDemo
    );

    const productRefs = realOrders.map((order) =>
      doc(db, 'products', String(order.productId))
    );

    // Read all products before writing
    const snapshots = await Promise.all(
      productRefs.map((productRef) => transaction.get(productRef))
    );

    snapshots.forEach((snapshot, index) => {
      const order = realOrders[index];

      if (!snapshot.exists()) {
        throw new Error(
          `"${order.productName}" no longer exists.`
        );
      }

      const product = snapshot.data();

      if (product.status && product.status !== 'available') {
        throw new Error(
          `"${order.productName}" is no longer available.`
        );
      }

      if (product.ownerId !== order.sellerId) {
        throw new Error(
          'Seller information does not match the product.'
        );
      }

      if (product.ownerId === user.uid) {
        throw new Error(
          `You cannot order your own product: "${order.productName}".`
        );
      }
    });

    const createdOrders = [];

    preparedOrders.forEach((order, index) => {
      const orderRef = doc(ordersCollection);

      transaction.set(orderRef, order);

      // Reserve real products in Firestore
      if (!order.isDemo) {
        const productIndex = realOrders.findIndex(
          (realOrder) =>
            String(realOrder.productId) === String(order.productId)
        );

        transaction.update(productRefs[productIndex], {
          status: 'pending',
          updatedAt: serverTimestamp(),
        });
      }

      createdOrders.push({
        id: orderRef.id,
        ...order,
      });
    });

    return createdOrders;
  });
}

// Create a single order
export async function createOrder(orderData, user) {
  if (!user?.uid) {
    throw new Error('You must be logged in to place an order.');
  }

  if (!orderData?.sellerId || !orderData?.productId) {
    throw new Error('Product or seller information is missing.');
  }

  if (String(orderData.sellerId) === String(user.uid)) {
    throw new Error('You cannot order your own product.');
  }

  const newOrder = {
    ...orderData,
    buyerId: user.uid,
    buyerEmail: user.email || '',
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const result = await addDoc(ordersCollection, newOrder);

  return {
    id: result.id,
    ...newOrder,
  };
}

// Get orders placed by a buyer
export async function getBuyerOrders(userId) {
  if (!userId) {
    throw new Error('User ID is required.');
  }

  const ordersQuery = query(
    ordersCollection,
    where('buyerId', '==', userId),
    orderBy('createdAt', 'desc')
  );

  const snapshot = await getDocs(ordersQuery);

  return snapshot.docs.map((document) => ({
    id: document.id,
    ...document.data(),
  }));
}

// Get orders received by a seller
export async function getSellerOrders(userId) {
  if (!userId) {
    throw new Error('User ID is required.');
  }

  const ordersQuery = query(
    ordersCollection,
    where('sellerId', '==', userId),
    orderBy('createdAt', 'desc')
  );

  const snapshot = await getDocs(ordersQuery);

  return snapshot.docs.map((document) => ({
    id: document.id,
    ...document.data(),
  }));
}

// Update order status
export async function updateOrderStatus(orderId, newStatus, user) {
  if (!user?.uid) {
    throw new Error('You must be logged in.');
  }

  const allowedStatuses = [
    'accepted',
    'rejected',
    'completed',
  ];

  if (!allowedStatuses.includes(newStatus)) {
    throw new Error('Invalid order status.');
  }

  const orderRef = doc(db, 'orders', orderId);

  return await runTransaction(db, async (transaction) => {
    const orderSnapshot = await transaction.get(orderRef);

    if (!orderSnapshot.exists()) {
      throw new Error('Order not found.');
    }

    const order = orderSnapshot.data();

    if (order.sellerId !== user.uid) {
      throw new Error('You cannot update this order.');
    }

    if (order.status !== 'pending' && newStatus !== 'completed') {
      throw new Error('This order cannot be updated.');
    }

    transaction.update(orderRef, {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });

    // Rejected orders make the product available again
    if (newStatus === 'rejected' && !order.isDemo) {
      const productRef = doc(
        db,
        'products',
        String(order.productId)
      );

      const productSnapshot = await transaction.get(productRef);

      if (productSnapshot.exists()) {
        transaction.update(productRef, {
          status: 'available',
          updatedAt: serverTimestamp(),
        });
      }
    }

    // Completed orders mark the product as sold
    if (newStatus === 'completed' && !order.isDemo) {
      const productRef = doc(
        db,
        'products',
        String(order.productId)
      );

      const productSnapshot = await transaction.get(productRef);

      if (productSnapshot.exists()) {
        transaction.update(productRef, {
          status: 'sold',
          updatedAt: serverTimestamp(),
        });
      }
    }

    return {
      id: orderSnapshot.id,
      ...order,
      status: newStatus,
    };
  });
}
