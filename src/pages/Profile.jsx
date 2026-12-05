import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';

import {
  Plus,
  Inbox,
  Trash2,
  Pencil,
  X,
  Save,
  Camera,
  Check,
  XCircle,
  Clock,
  ShoppingBag,
} from 'lucide-react';

import { useApp } from '../context/AppContext.jsx';
import { getUserProfile } from '../services/userService';
import {
  getSellerOrders,
  updateOrderStatus,
  getBuyerOrders,
} from '../services/orderService';

// Compress image before saving it
function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const image = new Image();

      image.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSize = 512;

        let width = image.width;
        let height = image.height;

        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }

        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext('2d');

        if (!context) {
          reject(new Error('Could not process this image.'));
          return;
        }

        context.drawImage(image, 0, 0, width, height);

        resolve(canvas.toDataURL('image/jpeg', 0.75));
      };

      image.onerror = () => reject(new Error('Invalid image file.'));
      image.src = reader.result;
    };

    reader.onerror = () => reject(new Error('Could not read this image.'));
    reader.readAsDataURL(file);
  });
}

export default function Profile() {
  const {
    user,
    items,
    favorites,
    removeItem,
    updateName,
    updatePhoto,
  } = useApp();

  const location = useLocation();

  const [tab, setTab] = useState('listings');

  const [showSuccess, setShowSuccess] = useState(
    Boolean(location.state?.published)
  );

  // Firestore profile
  const [firestoreProfile, setFirestoreProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);

  // Edit profile states
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState('');
  const [editSuccess, setEditSuccess] = useState('');

  // Profile photo states
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState('');

  // Incoming orders states
  const [incomingOrders, setIncomingOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [orderError, setOrderError] = useState('');
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  // My orders states
  const [myOrders, setMyOrders] = useState([]);
  const [myOrdersLoading, setMyOrdersLoading] = useState(true);
  const [myOrdersError, setMyOrdersError] = useState('');

  // Load profile from Firestore
  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      if (!user?.uid) {
        setProfileLoading(false);
        return;
      }

      try {
        setProfileLoading(true);

        const profileData = await getUserProfile(user.uid);

        if (active) {
          setFirestoreProfile(profileData);
        }
      } catch (error) {
        console.error('Could not load profile:', error);
      } finally {
        if (active) {
          setProfileLoading(false);
        }
      }
    };

    loadProfile();

    return () => {
      active = false;
    };
  }, [user?.uid]);

  // Load orders received by the current seller
  const loadIncomingOrders = async () => {
    if (!user?.uid) {
      setOrdersLoading(false);
      return;
    }

    try {
      setOrdersLoading(true);
      setOrderError('');

      const orders = await getSellerOrders(user.uid);

      setIncomingOrders(orders);
    } catch (error) {
      console.error('Could not load incoming orders:', error);
      setOrderError(
        error.message || 'Could not load your incoming orders.'
      );
    } finally {
      setOrdersLoading(false);
    }
  };

  // Load orders placed by the current buyer
  const loadMyOrders = async () => {
    if (!user?.uid) {
      setMyOrdersLoading(false);
      return;
    }

    try {
      setMyOrdersLoading(true);
      setMyOrdersError('');

      const orders = await getBuyerOrders(user.uid);

      setMyOrders(orders);
    } catch (error) {
      console.error('Could not load my orders:', error);
      setMyOrdersError(
        error.message || 'Could not load your orders.'
      );
    } finally {
      setMyOrdersLoading(false);
    }
  };

  useEffect(() => {
    loadIncomingOrders();
  }, [user?.uid]);

  // Load orders placed by the current buyer
  useEffect(() => {
    loadMyOrders();
  }, [user?.uid]);

  // Update edit name when user changes
  useEffect(() => {
    setEditName(firestoreProfile?.name || user?.name || '');
  }, [firestoreProfile?.name, user?.name]);

  const myItems = items.filter(
    (item) => item.owner === user?.email
  );

  const incoming = incomingOrders.filter(
    (order) => order.status === 'pending'
  ).length;

  const displayName =
    firestoreProfile?.name || user?.name || 'User';

  const initial = displayName.trim().charAt(0).toUpperCase();

  // Upload profile photo
  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];

    // Allow selecting the same image again
    e.target.value = '';

    if (!file) return;

    setPhotoError('');

    if (!file.type.startsWith('image/')) {
      setPhotoError('Please select a valid image.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('Image size must be less than 5 MB.');
      return;
    }

    try {
      setPhotoLoading(true);

      const compressedPhoto = await compressImage(file);

      await updatePhoto(compressedPhoto);
    } catch (error) {
      console.error('Photo upload error:', error);
      setPhotoError(error.message || 'Could not upload the photo.');
    } finally {
      setPhotoLoading(false);
    }
  };

  // Remove profile photo
  const handleRemovePhoto = async () => {
    try {
      setPhotoLoading(true);
      setPhotoError('');

      await updatePhoto(null);
    } catch (error) {
      console.error('Photo removal error:', error);
      setPhotoError(error.message || 'Could not remove the photo.');
    } finally {
      setPhotoLoading(false);
    }
  };

  // Open edit form
  const handleEditProfile = () => {
    setEditName(displayName);
    setEditError('');
    setEditSuccess('');
    setIsEditing(true);
  };

  // Cancel editing
  const handleCancelEdit = () => {
    setEditName(displayName);
    setEditError('');
    setIsEditing(false);
  };

  // Save profile changes
  const handleSaveProfile = async (e) => {
    e.preventDefault();

    const trimmedName = editName.trim();

    setEditError('');
    setEditSuccess('');

    if (!trimmedName) {
      setEditError('Please enter your name.');
      return;
    }

    if (trimmedName.length < 2) {
      setEditError('Name must contain at least 2 characters.');
      return;
    }

    try {
      setSaving(true);

      await updateName(trimmedName);

      setFirestoreProfile((prev) => ({
        ...prev,
        name: trimmedName,
      }));

      setIsEditing(false);
      setEditSuccess('Your profile was updated successfully!');
    } catch (error) {
      console.error('Update profile error:', error);
      setEditError(error.message || 'Could not update your profile.');
    } finally {
      setSaving(false);
    }
  };

  // Accept, reject, or complete an incoming order
  const handleOrderStatus = async (orderId, status) => {
    try {
      setUpdatingOrderId(orderId);
      setOrderError('');

      await updateOrderStatus(orderId, status, user);

      await loadIncomingOrders();
    } catch (error) {
      console.error('Order status update error:', error);
      setOrderError(
        error.message || 'Could not update this order.'
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Redirect if user is not logged in
  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ notice: 'Please log in to see your profile.' }}
      />
    );
  }

  return (
    <section className="container ru-profile">

      {/* Published item message */}
      {showSuccess && (
        <div className="ru-success" role="status">
          <span>
            Your item was published and now appears in your listings.
          </span>

          <button
            aria-label="Close"
            onClick={() => setShowSuccess(false)}
          >
            ×
          </button>
        </div>
      )}

      {/* Profile Header */}
      <div className="ru-panel ru-profile-head">

        <div className="d-flex flex-column align-items-center gap-2">

          <div className="ru-profile-avatar">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt="Profile"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  borderRadius: '50%',
                }}
              />
            ) : (
              initial
            )}
          </div>

          <label
            htmlFor="profile-photo"
            className="btn ru-btn ru-btn-outline btn-sm"
            style={{ cursor: 'pointer' }}
          >
            <Camera size={15} />
            {photoLoading ? 'Uploading...' : 'Change Photo'}
          </label>

          <input
            id="profile-photo"
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            disabled={photoLoading}
            style={{ display: 'none' }}
          />

          {user.photoURL && (
            <button
              type="button"
              className="btn btn-sm btn-link text-danger"
              onClick={handleRemovePhoto}
              disabled={photoLoading}
            >
              Remove Photo
            </button>
          )}

        </div>

        <div>
          <p className="ru-eyebrow">Your profile</p>

          <h1 className="ru-serif">
            {profileLoading ? 'Loading...' : displayName}
          </h1>

          <p className="ru-profile-email">{user.email}</p>
        </div>

        {/* Edit Profile and Add Item buttons */}
        <div className="ru-profile-actions ms-auto">
          <button
            type="button"
            className="btn ru-btn"
            onClick={handleEditProfile}
          >
            <Pencil size={17} /> Edit Profile
          </button>

          <Link to="/add-item" className="btn ru-btn">
            <Plus size={18} /> Add Item
          </Link>
        </div>
      </div>

      {photoError && (
        <p className="text-danger mt-2" role="alert">
          {photoError}
        </p>
      )}

      {/* Edit Profile Form */}
      {isEditing && (
        <div className="ru-panel p-4 mt-4">

          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="ru-serif mb-0">Edit Profile</h2>

            <button
              type="button"
              className="btn btn-light"
              onClick={handleCancelEdit}
              disabled={saving}
            >
              <X size={19} />
            </button>
          </div>

          <form onSubmit={handleSaveProfile}>

            <div className="mb-3">
              <label htmlFor="profile-name" className="form-label">
                Full Name
              </label>

              <input
                id="profile-name"
                type="text"
                className="form-control"
                placeholder="Enter your name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={50}
                required
                disabled={saving}
              />
            </div>

            <div className="mb-3">
              <label className="form-label">
                Email Address
              </label>

              <input
                type="email"
                className="form-control"
                value={user.email || ''}
                disabled
                readOnly
              />

              <small className="text-muted">
                Your email address cannot be changed here.
              </small>
            </div>

            {editError && (
              <p className="text-danger" role="alert">
                {editError}
              </p>
            )}

            <div className="d-flex gap-2 flex-wrap">

              <button
                type="submit"
                className="btn ru-btn"
                disabled={saving}
              >
                <Save size={17} />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>

              <button
                type="button"
                className="btn ru-btn ru-btn-outline"
                onClick={handleCancelEdit}
                disabled={saving}
              >
                Cancel
              </button>

            </div>
          </form>
        </div>
      )}

      {editSuccess && (
        <div className="ru-success mt-3" role="status">
          {editSuccess}

          <button
            aria-label="Close"
            onClick={() => setEditSuccess('')}
          >
            ×
          </button>
        </div>
      )}

      {/* Stats */}
      <div className="row g-3 g-lg-4 mt-2">

        <div className="col-12 col-md-4">
          <div className="ru-panel ru-stat">
            <strong>{myItems.length}</strong>
            <span>Listed items</span>
          </div>
        </div>

        <div className="col-12 col-md-4">
          <div className="ru-panel ru-stat">
            <strong>{favorites.length}</strong>
            <span>Favorites</span>
          </div>
        </div>

        <div className="col-12 col-md-4">
          <div className="ru-panel ru-stat">
            <strong>{incoming}</strong>
            <span>Incoming requests</span>
          </div>
        </div>

      </div>

      {/* Tabs */}
      <div className="ru-tabs" role="tablist">

        <button
          role="tab"
          aria-selected={tab === 'listings'}
          className={`ru-tab ${tab === 'listings' ? 'active' : ''}`}
          onClick={() => setTab('listings')}
        >
          My listings
        </button>

        <button
          role="tab"
          aria-selected={tab === 'inbox'}
          className={`ru-tab ${tab === 'inbox' ? 'active' : ''}`}
          onClick={() => setTab('inbox')}
        >
          Inbox ({incoming})
        </button>

        <button
          role="tab"
          aria-selected={tab === 'myOrders'}
          className={`ru-tab ${tab === 'myOrders' ? 'active' : ''}`}
          onClick={() => setTab('myOrders')}
        >
          My Orders ({myOrders.length})
        </button>

      </div>

      <p className="ru-eyebrow">Your activity</p>

      <h2 className="ru-serif ru-activity-title">
        {tab === 'listings'
          ? 'Your listed items'
          : tab === 'inbox'
            ? 'Your inbox'
            : 'Your orders'}
      </h2>

      {/* Listings Tab */}
      {tab === 'listings' &&
        (myItems.length === 0 ? (

          <div className="ru-panel ru-empty">
            <Plus size={26} />

            <h3>No listings yet</h3>

            <p>
              List something you no longer need — it will appear here
              and on Explore.
            </p>
          </div>

        ) : (

          <div className="ru-panel ru-listings">
            <div className="row g-3 g-lg-4">

              {myItems.map((item) => (

                <div
                  className="col-12 col-sm-6 col-lg-4"
                  key={item.id}
                >
                  <article className="ru-card">

                    <div className="ru-card-img">
                      {item.photo ? (
                        <img src={item.photo} alt={item.name} />
                      ) : (
                        <div className="h-100 d-grid place-items-center text-muted small">
                          No photo
                        </div>
                      )}

                      <span
                        className={`ru-tag ${
                          item.type === 'sale'
                            ? 'ru-tag-sale'
                            : 'ru-tag-donate'
                        }`}
                      >
                        {item.type === 'sale' ? 'For Sale' : 'Donate'}
                      </span>
                    </div>

                    <div className="ru-card-body">

                      <h3 className="ru-card-name">
                        {item.name}
                      </h3>

                      <p className="ru-card-price">
                        {item.price > 0
                          ? `EGP ${item.price}`
                          : 'Free'}
                      </p>

                      <div className="ru-card-meta">
                        <span>{item.category}</span>
                        <span>{item.condition}</span>
                      </div>

                      <div className="ru-card-actions">
                        <button
                          className="btn ru-btn ru-btn-outline"
                          onClick={() => removeItem(item.id)}
                        >
                          <Trash2 size={16} /> Remove
                        </button>
                      </div>

                    </div>
                  </article>
                </div>

              ))}

            </div>
          </div>

        ))}

      {/* Inbox Tab */}
      {tab === 'inbox' && (
        <div className="ru-panel ru-listings">

          {ordersLoading ? (
            <div className="ru-empty">
              <p>Loading incoming requests...</p>
            </div>
          ) : orderError ? (
            <div className="ru-empty">
              <p className="text-danger" role="alert">
                {orderError}
              </p>

              <button
                className="btn ru-btn"
                onClick={loadIncomingOrders}
              >
                Try Again
              </button>
            </div>
          ) : incomingOrders.length === 0 ? (
            <div className="ru-empty">
              <Inbox size={26} />

              <h3>Your inbox is empty</h3>

              <p>
                Requests from people interested in your items will show up here.
              </p>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">

              {incomingOrders.map((order) => (

                <article
                  className="ru-card p-3"
                  key={order.id}
                >

                  <div className="d-flex flex-column flex-md-row gap-3">

                    {order.productImage && (
                      <img
                        src={order.productImage}
                        alt={order.productName || 'Product'}
                        style={{
                          width: '120px',
                          height: '120px',
                          objectFit: 'cover',
                          borderRadius: '12px',
                        }}
                      />
                    )}

                    <div className="flex-grow-1">

                      <h3 className="ru-card-name">
                        {order.productName || 'Product'}
                      </h3>

                      <p className="ru-card-price">
                        {Number(order.price) > 0
                          ? `EGP ${order.price}`
                          : 'Free'}
                      </p>

                      <p className="mb-1">
                        <strong>Buyer:</strong>{' '}
                        {order.buyerName || 'Not provided'}
                      </p>

                      <p className="mb-1">
                        <strong>Phone:</strong>{' '}
                        {order.buyerPhone || 'Not provided'}
                      </p>

                      <p className="mb-1">
                        <strong>Delivery address:</strong>{' '}
                        {order.deliveryAddress || 'Not provided'}
                      </p>

                      {order.notes && (
                        <p className="mb-1">
                          <strong>Notes:</strong> {order.notes}
                        </p>
                      )}

                      <p className="mt-2 mb-2">
                        <strong>Status:</strong>{' '}
                        {order.status === 'pending' && (
                          <span className="text-warning">
                            <Clock size={15} /> Pending
                          </span>
                        )}

                        {order.status === 'accepted' && (
                          <span className="text-success">
                            Accepted
                          </span>
                        )}

                        {order.status === 'rejected' && (
                          <span className="text-danger">
                            Rejected
                          </span>
                        )}

                        {order.status === 'completed' && (
                          <span className="text-success">
                            Completed
                          </span>
                        )}
                      </p>

                      {/* Order actions */}
                      <div className="d-flex gap-2 flex-wrap mt-3">

                        {order.status === 'pending' && (
                          <>
                            <button
                              className="btn ru-btn"
                              disabled={updatingOrderId === order.id}
                              onClick={() =>
                                handleOrderStatus(order.id, 'accepted')
                              }
                            >
                              <Check size={16} />
                              {updatingOrderId === order.id
                                ? 'Updating...'
                                : 'Accept'}
                            </button>

                            <button
                              className="btn ru-btn ru-btn-outline"
                              disabled={updatingOrderId === order.id}
                              onClick={() =>
                                handleOrderStatus(order.id, 'rejected')
                              }
                            >
                              <XCircle size={16} />
                              Reject
                            </button>
                          </>
                        )}

                        {order.status === 'accepted' && (
                          <button
                            className="btn ru-btn"
                            disabled={updatingOrderId === order.id}
                            onClick={() =>
                              handleOrderStatus(order.id, 'completed')
                            }
                          >
                            <Check size={16} />
                            {updatingOrderId === order.id
                              ? 'Updating...'
                              : 'Mark as Completed'}
                          </button>
                        )}

                      </div>

                    </div>
                  </div>

                </article>

              ))}

            </div>
          )}

        </div>
      )}

      {/* My Orders Tab */}
      {tab === 'myOrders' && (
        <div className="ru-panel ru-listings">

          {myOrdersLoading ? (
            <div className="ru-empty">
              <p>Loading your orders...</p>
            </div>
          ) : myOrdersError ? (
            <div className="ru-empty">
              <p className="text-danger" role="alert">
                {myOrdersError}
              </p>

              <button
                className="btn ru-btn"
                onClick={loadMyOrders}
              >
                Try Again
              </button>
            </div>
          ) : myOrders.length === 0 ? (
            <div className="ru-empty">
              <ShoppingBag size={26} />

              <h3>You haven't placed any orders yet</h3>

              <p>
                Items you order from other sellers will appear here.
              </p>

              <Link to="/explore" className="btn ru-btn">
                Explore Items
              </Link>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">

              {myOrders.map((order) => (
                <article
                  className="ru-card p-3"
                  key={order.id}
                >
                  <div className="d-flex flex-column flex-md-row gap-3">

                    {order.productImage && (
                      <img
                        src={order.productImage}
                        alt={order.productName || 'Product'}
                        style={{
                          width: '120px',
                          height: '120px',
                          objectFit: 'cover',
                          borderRadius: '12px',
                        }}
                      />
                    )}

                    <div className="flex-grow-1">
                      <h3 className="ru-card-name">
                        {order.productName || 'Product'}
                      </h3>

                      <p className="ru-card-price">
                        {Number(order.price) > 0
                          ? `EGP ${order.price}`
                          : 'Free'}
                      </p>

                      {order.sellerName && (
                        <p className="mb-1">
                          <strong>Seller:</strong> {order.sellerName}
                        </p>
                      )}

                      <p className="mt-2 mb-0">
                        <strong>Status:</strong>{' '}
                        {order.status === 'pending' && (
                          <span className="text-warning">
                            <Clock size={15} /> Pending
                          </span>
                        )}

                        {order.status === 'accepted' && (
                          <span className="text-success">
                            <Check size={15} /> Accepted
                          </span>
                        )}

                        {order.status === 'rejected' && (
                          <span className="text-danger">
                            <XCircle size={15} /> Rejected
                          </span>
                        )}

                        {order.status === 'completed' && (
                          <span className="text-success">
                            <Check size={15} /> Completed
                          </span>
                        )}

                        {!['pending', 'accepted', 'rejected', 'completed'].includes(order.status) && (
                          <span className="text-muted">
                            {order.status || 'Unknown'}
                          </span>
                        )}
                      </p>
                    </div>

                  </div>
                </article>
              ))}

            </div>
          )}

        </div>
      )}

    </section>
  );
}