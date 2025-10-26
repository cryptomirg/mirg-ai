import admin from 'firebase-admin';
import { logger } from '../utils/logger';

// Initialize Firebase Admin SDK
let firebaseInitialized = false;

export const initializeFirebaseAdmin = () => {
  if (firebaseInitialized) return;

  try {
    // Check if service account key is provided
    const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
    
    if (serviceAccount) {
      // Initialize with service account
      admin.initializeApp({
        credential: admin.credential.cert(JSON.parse(serviceAccount)),
        projectId: process.env.FIREBASE_PROJECT_ID
      });
      logger.info('Firebase Admin SDK initialized with service account');
    } else {
      // Initialize with default credentials (for development)
      // This will work without a service account for basic functionality
      admin.initializeApp({
        projectId: process.env.FIREBASE_PROJECT_ID || 'vidio-8dd55'
      });
      logger.info('Firebase Admin SDK initialized with default credentials');
    }

    firebaseInitialized = true;
  } catch (error) {
    logger.error('Error initializing Firebase Admin SDK:', error);
    // Don't throw error - allow app to run without Firebase auth
    logger.warn('App will run without Firebase authentication');
  }
};

// Initialize immediately when module is loaded
initializeFirebaseAdmin();

// Export after initialization
export const auth = admin.auth();
export const firestore = admin.firestore();

export default admin;

