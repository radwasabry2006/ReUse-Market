
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react';

import {
  listenToAuthChanges,
  logoutUser,
  updateUserName as updateFirebaseUserName,
} from '../services/authService';

import {
  addProduct,
  getAllProducts,
  deleteProduct,
} from '../services/productService';

import { createOrders } from '../services/orderService';

import {
  uploadUserPhoto,
  removeUserPhoto,
  getUserProfile,
} from '../services/userService';

import { popularItems } from '../data/popularItems';

const AppContext = createContext(null);

const read = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};

const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore localStorage errors
  }
};

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [items, setItems] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);

  const [favorites, setFavorites] = useState(() =>
    read('reuse_favorites', [])
  );

  const [cart, setCart] = useState(() =>
    read('reuse_cart', [])
  );

  const [demoSoldIds, setDemoSoldIds] = useState(() =>
    read('reuse_demo_sold', [])
  );

  useEffect(() => {
    write('reuse_demo_sold', demoSoldIds);
  }, [demoSoldIds]);

  // Listen to Firebase authentication changes
  useEffect(() => {
    let active = true;

    const unsubscribe = listenToAuthChanges(async (firebaseUser) => {
      if (!active) return;

      if (firebaseUser) {
        let profile = null;

        try {
          profile = await getUserProfile(firebaseUser.uid);
        } catch (error) {
          console.error('Could not load user profile:', error);
        }

        if (!active) return;

        setUser({
          uid: firebaseUser.uid,
          name:
            profile?.name ||
            firebaseUser.displayName ||
            'User',
          email: firebaseUser.email || '',
          photoURL:
            profile?.photoURL ||
            firebaseUser.photoURL ||
            '',
          providerIds: firebaseUser.providerData.map(
            (provider) => provider.providerId
          ),
        });
      } else {
        setUser(null);
      }

      setAuthLoading(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Load products from Firestore
  useEffect(() => {
    let active = true;

    const loadProducts = async () => {
      try {
        setProductsLoading(true);

        const products = await getAllProducts();

        if (active) {
          setItems(
            products.map((product) => ({
              ...product,
              owner: product.ownerEmail || '',
            }))
          );
        }
      } catch (error) {
        console.error('Could not load products:', error);
      } finally {
        if (active) {
          setProductsLoading(false);
        }
      }
    };

    loadProducts();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    write('reuse_favorites', favorites);
  }, [favorites]);

  // Remove unavailable products from favorites
  useEffect(() => {
    if (productsLoading) return;

    const availableIds = new Set([
      ...items
        .filter(
          (item) => !item.status || item.status === 'available'
        )
        .map((item) => String(item.id)),

      ...popularItems
        .filter(
          (item) => !demoSoldIds.includes(String(item.id))
        )
        .map((item) => String(item.id)),
    ]);

    setFavorites((previous) =>
      previous.filter((id) => availableIds.has(String(id)))
    );
  }, [items, demoSoldIds, productsLoading]);

  useEffect(() => {
    write('reuse_cart', cart);
  }, [cart]);

  // Login
  const login = (account) => {
    setUser(account);
  };

  // Logout
  const logout = async () => {
    await logoutUser();
  };

  // Update profile name
  const updateName = async (newName) => {
    const updatedUser = await updateFirebaseUserName(newName);

    setUser((previous) => ({
      ...previous,
      name: updatedUser.displayName || newName.trim(),
    }));

    return updatedUser;
  };

  // Update profile photo
  const updatePhoto = async (photoData) => {
    if (!user?.uid) {
      throw new Error('No signed-in user found.');
    }

    let photoURL = '';

    if (photoData) {
      photoURL = await uploadUserPhoto(user.uid, photoData);
    } else {
      await removeUserPhoto(user.uid);
    }

    setUser((previous) => ({
      ...previous,
      photoURL,
    }));

    return photoURL;
  };

  // Add a new product
  const addItem = async (item) => {
    if (!user?.uid) {
      throw new Error('Please log in before publishing a product.');
    }

    const newProduct = await addProduct(item, user);

    const productWithOwner = {
      ...newProduct,
      owner: user.email || '',
    };

    setItems((previous) => [productWithOwner, ...previous]);

    return productWithOwner;
  };

  // Delete a product
  const removeItem = async (id) => {
    if (!user?.uid) {
      throw new Error('Please log in first.');
    }

    await deleteProduct(id, user);

    setItems((previous) =>
      previous.filter((item) => String(item.id) !== String(id))
    );
  };

  // Add or remove a product from cart
  const toggleCart = (item) => {
    setCart((previous) =>
      previous.some(
        (cartItem) => String(cartItem.id) === String(item.id)
      )
        ? previous.filter(
            (cartItem) => String(cartItem.id) !== String(item.id)
          )
        : [
            ...previous,
            {
              id: item.id,
              name: item.name,
              price: Number(item.price) || 0,
              quantity: 1,
              image: item.image || item.photo,
              type: item.type,
              category: item.category,
              condition: item.condition,
              location: item.location,
            },
          ]
    );
  };

  // Update cart quantity
  const updateQuantity = (id, change) => {
    setCart((previous) =>
      previous.map((item) =>
        String(item.id) === String(id)
          ? {
              ...item,
              quantity: Math.max(1, (item.quantity || 1) + change),
            }
          : item
      )
    );
  };

  // Clear cart
  const clearCart = () => {
    setCart([]);
  };

  // Place orders
  const placeOrder = async (deliveryDetails) => {
    if (!user?.uid) {
      throw new Error('Please log in before placing an order.');
    }

    if (cart.length === 0) {
      throw new Error('Your cart is empty.');
    }

    const orderDataList = cart.map((cartItem) => {
      const realProduct = items.find(
        (item) => String(item.id) === String(cartItem.id)
      );

      const demoProduct = popularItems.find(
        (item) => String(item.id) === String(cartItem.id)
      );

      const product = realProduct || demoProduct;

      if (!product) {
        throw new Error(
          `"${cartItem.name}" could not be found. Please remove it from your cart and try again.`
        );
      }

      const isDemo = !realProduct;

      if (!isDemo && product.ownerId === user.uid) {
        throw new Error(
          `You cannot order your own product: "${product.name}".`
        );
      }

      if (
        !isDemo &&
        product.status &&
        product.status !== 'available'
      ) {
        throw new Error(`"${product.name}" is no longer available.`);
      }

      if (
        isDemo &&
        demoSoldIds.includes(String(product.id))
      ) {
        throw new Error(`"${product.name}" has already been ordered.`);
      }

      return {
        productId: String(product.id),
        productName: product.name || '',
        productImage: product.photo || product.image || '',
        price: Number(product.price) || 0,
        category: product.category || '',

        sellerId: isDemo ? 'demo-seller' : product.ownerId,
        sellerEmail: isDemo ? '' : product.ownerEmail || '',
        sellerName: isDemo
          ? 'ReUse Market Demo Seller'
          : product.ownerName || '',

        isDemo,

        buyerName: deliveryDetails.customerName,
        buyerPhone: deliveryDetails.phone,
        deliveryAddress: deliveryDetails.address,
        notes: deliveryDetails.notes || '',
      };
    });

    const createdOrders = await createOrders(orderDataList, user);

    const orderedProductIds = new Set(
      orderDataList.map((order) => String(order.productId))
    );

    setFavorites((previous) =>
      previous.filter(
        (id) => !orderedProductIds.has(String(id))
      )
    );

    const orderedDemoIds = orderDataList
      .filter((order) => order.isDemo)
      .map((order) => String(order.productId));

    setDemoSoldIds((previous) => [
      ...new Set([...previous, ...orderedDemoIds]),
    ]);

    const orderedRealIds = new Set(
      orderDataList
        .filter((order) => !order.isDemo)
        .map((order) => String(order.productId))
    );

    setItems((previous) =>
      previous.map((item) =>
        orderedRealIds.has(String(item.id))
          ? { ...item, status: 'pending' }
          : item
      )
    );

    clearCart();

    return createdOrders;
  };

  // Add or remove favorites
  const toggleFavorite = (id) => {
    setFavorites((previous) => {
      const alreadyFavorite = previous.some(
        (favoriteId) => String(favoriteId) === String(id)
      );

      return alreadyFavorite
        ? previous.filter(
            (favoriteId) => String(favoriteId) !== String(id)
          )
        : [...previous, id];
    });
  };

  const value = {
    user,
    login,
    logout,
    updateName,
    updatePhoto,
    authLoading,

    items,
    productsLoading,
    addItem,
    removeItem,

    favorites,
    toggleFavorite,

    cart,
    toggleCart,
    updateQuantity,
    clearCart,
    placeOrder,

    demoSoldIds,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useApp = () => useContext(AppContext);
