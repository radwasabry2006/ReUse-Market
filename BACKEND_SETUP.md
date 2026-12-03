
# ReUse Market - Backend Setup Guide

## 1. Project Overview

ReUse Market is a web platform that allows users to:

- Create accounts and log in.
- Browse available second-hand products.
- Add, edit, and delete their own listings.
- Upload product images.
- Add products to favorites and cart.
- Place orders for products.
- Receive and manage incoming orders.
- Update their profile information and photo.

## 2. Technologies Used

- React.js
- Vite
- Firebase Authentication
- Cloud Firestore
- Firebase Storage
- JavaScript

## 3. Firebase Configuration

The project uses Firebase services:

- Firebase Authentication: User registration and login.
- Cloud Firestore: Stores users, products, and orders.
- Firebase Storage: Stores product and profile images.

Firebase configuration is located in:

`src/firebase.js`

Make sure the Firebase project configuration is valid.

## 4. Environment Configuration

For better security, Firebase configuration can be stored in environment variables.

Create a `.env` file in the project root:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

Do not upload private environment files to GitHub.

## 5. Authentication

Authentication is handled through Firebase Authentication.

Supported operations:

- Register with email and password.
- Login with email and password.
- Google sign-in (if configured).
- Logout.
- Listen to authentication state changes.
- Update user display name.

Main file:

`src/services/authService.js`

## 6. Firestore Database Structure

### Users Collection

Collection: `users`

Stores user profile information.

Example:

```json
{
  "uid": "user_id",
  "name": "User Name",
  "email": "user@example.com",
  "photoURL": "profile_image_url"
}
```

### Products Collection

Collection: `products`

Stores product listings.

Example:

```json
{
  "name": "Wooden Chair",
  "description": "A used wooden chair",
  "price": 500,
  "category": "Furniture",
  "condition": "Good",
  "type": "sale",
  "ownerId": "user_id",
  "ownerEmail": "user@example.com",
  "photo": "product_image_url",
  "status": "available"
}
```

### Orders Collection

Collection: `orders`

Stores purchase requests.

Example:

```json
{
  "productId": "product_id",
  "productName": "Wooden Chair",
  "buyerId": "buyer_id",
  "sellerId": "seller_id",
  "buyerName": "Buyer Name",
  "buyerPhone": "01000000000",
  "deliveryAddress": "Cairo, Egypt",
  "status": "pending"
}
```

## 7. Storage Structure

Firebase Storage stores uploaded images using these paths:

```text
users/
  userId/
    profile-image.jpg

products/
  userId/
    product-image.jpg
```

Image upload restrictions:

- Maximum file size: 5 MB.
- Image files only.
- Users can upload images only to their own folders.

## 8. Security Rules

The project includes:

- `firestore.rules`: Protects Firestore collections.
- `storage.rules`: Controls access to uploaded images.

The rules should be published through Firebase Console or Firebase CLI.

## 9. Firebase Deployment Configuration

The `firebase.json` file connects Firebase with the security rules:

```json
{
  "firestore": {
    "rules": "firestore.rules"
  },
  "storage": {
    "rules": "storage.rules"
  }
}
```

To deploy the rules using Firebase CLI:

```bash
firebase login
firebase init
firebase deploy --only firestore:rules,storage
```

## 10. Installation and Running

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Build the project:

```bash
npm run build
```

## 11. Main Backend Files

```text
src/
  firebase.js
  services/
    authService.js
    userService.js
    productService.js
    orderService.js
  context/
    AppContext.jsx
  pages/
    Profile.jsx

firestore.rules
storage.rules
firebase.json
BACKEND_SETUP.md
```

## 12. Important Notes

- Firebase Authentication must be enabled before testing login and registration.
- Firestore Database must be created.
- Firebase Storage must be enabled.
- Firestore and Storage security rules must be published.
- Google sign-in requires enabling the Google provider in Firebase Authentication.
- Never share private credentials or commit `.env` files to a public repository.

---

ReUse Market - Buy, Sell & Donate.
Giving pre-loved items a second life.
