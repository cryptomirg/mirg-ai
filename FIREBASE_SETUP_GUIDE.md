# 🚀 Mirg - Firebase Setup Guide

Follow these steps to connect your Mirg app to Firebase and launch it.

---

## 📋 Prerequisites

- A Google account
- Firebase project (we'll create one)
- API keys for: Anthropic Claude, ElevenLabs, Google AI

---

## 🔥 Step 1: Create Firebase Project

1. **Go to Firebase Console**: https://console.firebase.google.com/
2. **Click "Add Project"**
3. **Enter project name**: `mirg-production` (or your choice)
4. **Disable Google Analytics** (optional for now)
5. **Click "Create Project"**

---

## 🌐 Step 2: Register Web App

1. In your Firebase project, click the **Web icon** (`</>`) 
2. **App nickname**: `Mirg Web App`
3. **Check** "Also set up Firebase Hosting" (optional)
4. **Click "Register app"**
5. **Copy the Firebase config** - you'll need these values:
   ```javascript
   {
     apiKey: "...",
     authDomain: "...",
     projectId: "...",
     storageBucket: "...",
     messagingSenderId: "...",
     appId: "...",
     measurementId: "..."
   }
   ```

---

## 🔐 Step 3: Enable Authentication

1. In Firebase Console, go to **Authentication**
2. Click **Get Started**
3. Go to **Sign-in method** tab
4. **Enable Email/Password**:
   - Click on "Email/Password"
   - Toggle **Enable**
   - Click **Save**
5. **Enable Google Sign-In**:
   - Click on "Google"
   - Toggle **Enable**
   - Enter support email
   - Click **Save**

---

## 💾 Step 4: Create Firestore Database

1. In Firebase Console, go to **Firestore Database**
2. Click **Create database**
3. **Select "Start in production mode"**
4. **Choose location**: `us-central` (or closest to you)
5. Click **Enable**
6. **Set up Security Rules**:
   - Go to **Rules** tab
   - Replace with:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       // User data - users can only read/write their own data
       match /users/{userId} {
         allow read, write: if request.auth != null && request.auth.uid == userId;
       }
       
       // Chat sessions - users can only access their own
       match /chatSessions/{sessionId} {
         allow read, write: if request.auth != null && 
                              request.auth.uid == resource.data.userId;
         allow create: if request.auth != null && 
                         request.auth.uid == request.resource.data.userId;
       }
       
       // Script templates - users can only access their own
       match /scriptTemplates/{templateId} {
         allow read, write: if request.auth != null && 
                              request.auth.uid == resource.data.userId;
         allow create: if request.auth != null && 
                         request.auth.uid == request.resource.data.userId;
       }
     }
   }
   ```
7. Click **Publish**

---

## 📦 Step 5: Set Up Firebase Storage

1. In Firebase Console, go to **Storage**
2. Click **Get Started**
3. **Start in production mode**
4. **Choose location**: Same as Firestore
5. Click **Done**
6. **Set up Storage Rules**:
   - Go to **Rules** tab
   - Replace with:
   ```
   rules_version = '2';
   service firebase.storage {
     match /b/{bucket}/o {
       // User-specific folders
       match /users/{userId}/{allPaths=**} {
         allow read: if request.auth != null;
         allow write: if request.auth != null && request.auth.uid == userId;
       }
     }
   }
   ```
7. Click **Publish**

---

## 🔑 Step 6: Generate Service Account Key (Backend)

1. In Firebase Console, click **⚙️ Project Settings**
2. Go to **Service accounts** tab
3. Click **Generate new private key**
4. Click **Generate key** (JSON file will download)
5. **IMPORTANT**: Keep this file secure! Don't commit it to Git!

---

## 📝 Step 7: Configure Backend (.env)

1. **Create `backend/.env` file**:
   ```bash
   cd backend
   cp .env.example .env
   ```

2. **Edit `backend/.env`** with your values:
   ```env
   # Server
   PORT=3000
   NODE_ENV=production
   
   # Firebase (use your project values)
   FIREBASE_PROJECT_ID=mirg-production
   FIREBASE_STORAGE_BUCKET=mirg-production.appspot.com
   FIREBASE_SERVICE_ACCOUNT_KEY='{"type":"service_account","project_id":"mirg-production",...}'
   
   # API Keys
   ANTHROPIC_API_KEY=sk-ant-...
   ELEVENLABS_API_KEY=...
   GOOGLE_GENERATIVE_AI_API_KEY=...
   
   # CORS
   FRONTEND_URL=http://localhost:5173
   ```

3. **For `FIREBASE_SERVICE_ACCOUNT_KEY`**:
   - Open the downloaded JSON file
   - Copy the ENTIRE contents
   - Paste it as a single-line string (keep it on one line)
   - Or use an online JSON minifier

---

## 🎨 Step 8: Configure Frontend (.env)

1. **Create `frontend/.env` file**:
   ```bash
   cd frontend
   cp .env.example .env
   ```

2. **Edit `frontend/.env`** with Firebase config from Step 2:
   ```env
   VITE_FIREBASE_API_KEY=AIzaSy...
   VITE_FIREBASE_AUTH_DOMAIN=mirg-production.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=mirg-production
   VITE_FIREBASE_STORAGE_BUCKET=mirg-production.firebasestorage.app
   VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
   VITE_FIREBASE_APP_ID=1:123456789:web:abc123
   VITE_FIREBASE_MEASUREMENT_ID=G-ABCD1234
   
   VITE_API_URL=http://localhost:3000
   ```

---

## 🧪 Step 9: Test the Connection

1. **Install dependencies** (if not done):
   ```bash
   npm run setup
   ```

2. **Start the backend**:
   ```bash
   cd backend
   npm run dev
   ```
   
   ✅ Look for: `Firebase Admin SDK initialized with service account`

3. **Start the frontend** (new terminal):
   ```bash
   cd frontend
   npm run dev
   ```

4. **Open browser**: http://localhost:5173

5. **Test Authentication**:
   - Click "Sign In / Sign Up"
   - Try creating an account
   - Try signing in with Google

---

## ✅ Verification Checklist

- [ ] Firebase project created
- [ ] Web app registered
- [ ] Email/Password auth enabled
- [ ] Google sign-in enabled
- [ ] Firestore database created with security rules
- [ ] Firebase Storage set up with security rules
- [ ] Service account key downloaded
- [ ] Backend `.env` configured
- [ ] Frontend `.env` configured
- [ ] Backend starts without errors
- [ ] Frontend starts without errors
- [ ] Can create account
- [ ] Can sign in
- [ ] Can generate video

---

## 🚀 Step 10: Deploy to Production

### Option A: Deploy to Firebase Hosting (Recommended)

```bash
# Install Firebase CLI
npm install -g firebase-tools

# Login to Firebase
firebase login

# Initialize Firebase in your project
firebase init

# Select:
# - Hosting
# - Firestore (if not done)
# - Storage (if not done)

# Build frontend
cd frontend
npm run build

# Deploy
firebase deploy
```

### Option B: Deploy Backend Separately

**Backend** → Render, Railway, Fly.io, or Google Cloud Run
**Frontend** → Vercel, Netlify, or Firebase Hosting

---

## 🔒 Security Best Practices

1. **.gitignore** - Make sure `.env` files are ignored:
   ```
   .env
   .env.local
   *.env
   *-key.json
   ```

2. **Environment Variables** - For production:
   - Set env vars in your hosting platform
   - Never commit `.env` to Git
   - Rotate API keys regularly

3. **Firebase Security Rules** - Already set up in Steps 4 & 5

---

## 💰 Cost Estimate (Monthly)

| Service | Free Tier | Typical Cost |
|---------|-----------|--------------|
| Firebase Auth | 50K MAU | Free |
| Firestore | 50K reads/day | $0-5 |
| Storage (GB) | 5 GB | $2-15 |
| Anthropic Claude | - | $10-50 |
| ElevenLabs | 10K chars | $5-22 |
| Google AI (Images) | - | $20-100 |
| **TOTAL** | | **~$40-200/month** |

*Costs vary based on usage*

---

## 🆘 Troubleshooting

### "Firebase Admin SDK initialization failed"
- Check `FIREBASE_SERVICE_ACCOUNT_KEY` is valid JSON
- Verify `FIREBASE_PROJECT_ID` matches your project

### "Permission denied" in Firestore
- Check security rules (Step 4)
- Verify user is authenticated

### "Storage upload failed"
- Check storage rules (Step 5)
- Verify storage bucket name in `.env`

### "API key invalid"
- Double-check all API keys are correct
- Ensure no extra spaces or quotes

---

## 📚 Additional Resources

- [Firebase Console](https://console.firebase.google.com/)
- [Firebase Documentation](https://firebase.google.com/docs)
- [Anthropic API Keys](https://console.anthropic.com/)
- [ElevenLabs API Keys](https://elevenlabs.io/app/settings/api-keys)
- [Google AI Studio](https://aistudio.google.com/app/apikey)

---

## ✨ You're Ready to Launch!

Once all steps are complete, your Mirg app is production-ready!

**Questions?** Check the README.md for more details.

---

**Last Updated**: November 5, 2025  
**Mirg** - Professional AI-powered video generation platform

