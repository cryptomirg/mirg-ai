import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getAnalytics } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyD_ZBlDTfes9btHm8waQhkUDApuE54fV7E",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "vidio-8dd55.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "vidio-8dd55",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "vidio-8dd55.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "149068726081",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:149068726081:web:dd124f4640dfcd57596bc0",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-YPPHFLM4R0"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
export const auth = getAuth(app);
export const db = getFirestore(app);

// Initialize Analytics (optional)
let analytics;
if (typeof window !== 'undefined') {
  analytics = getAnalytics(app);
}

export { analytics };
export default app;

