# 🎬 AI Video Generator

> Transform ideas into engaging documentary-style videos automatically using AI

An automated video generation system with **Firebase authentication**, **multi-device sync**, and **real-time progress tracking**.

## ✨ Key Features

- 🔐 **Firebase Authentication** - Email/password and Google OAuth
- ☁️ **Cloud Storage** - All chats synced to Firestore
- 📱 **Multi-Device Sync** - Access your projects anywhere
- 🗑️ **Auto-Cleanup** - Chats older than 7 days automatically deleted
- 🎙️ **AI Voiceover** - Multiple high-quality AI voices
- 🖼️ **AI Images** - Cinematic image generation
- 🎥 **Video Assembly** - Automatic video creation with effects
- 📊 **Real-time Progress** - Live progress tracking
- 💾 **Download Ready** - One-click download for all assets

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** v18+ - [Download](https://nodejs.org/)
- **FFmpeg** - [See installation guide](#ffmpeg-installation)
- **Firebase Account** - [Create free account](https://firebase.google.com/)

### Required API Keys

1. **Anthropic Claude** - Script generation (~$0.50-$1 per video)
2. **ElevenLabs** - Voice generation (~$3-$6 per 2hr video)  
3. **Google Cloud Imagen** - Image generation (~$0.44 per video)

> 💰 **Total cost per 2-hour video: ~$4-$7**  
> 🎁 Google Cloud gives new users $300 free credits!

---

## 📦 Installation

### 1. Clone Repository

```bash
git clone https://github.com/cryptomirg/vidio.git
cd vidio
```

### 2. Install Dependencies

```bash
# Install all dependencies (frontend + backend)
npm install

cd backend && npm install && cd ..
cd frontend && npm install && cd ..
```

### 3. Install FFmpeg

**Windows (Chocolatey):**
```powershell
choco install ffmpeg -y
```

**macOS:**
```bash
brew install ffmpeg
```

**Linux:**
```bash
sudo apt update && sudo apt install ffmpeg
```

Verify: `ffmpeg -version`

### 4. Set Up Firebase

1. Create a [Firebase project](https://console.firebase.google.com/)
2. Enable **Email/Password** authentication
3. Enable **Google** authentication (optional)
4. Create **Firestore** database in production mode
5. Add security rules:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
      
      match /sessions/{sessionId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }
  }
}
```

### 5. Configure Backend

Create `backend/.env`:

```env
# Server
PORT=3001
FRONTEND_URL=http://localhost:5173

# AI Services (REQUIRED)
ANTHROPIC_API_KEY=sk-ant-your-key-here
ELEVENLABS_API_KEY=your-elevenlabs-key-here

# Google Cloud Imagen (REQUIRED)
GOOGLE_APPLICATION_CREDENTIALS=./google-credentials.json
GOOGLE_PROJECT_ID=your-project-id
GOOGLE_LOCATION=us-central1

# Firebase (Optional for production)
FIREBASE_PROJECT_ID=your-firebase-project-id
# FIREBASE_SERVICE_ACCOUNT_KEY={"type":"service_account"...}
```

### 6. Run the App

```bash
# Start both frontend and backend
npm run dev
```

Open `http://localhost:5173` 🎉

---

## 🎯 How It Works

### User Flow

1. **Open App** → See welcome page
2. **Enter Prompt** → Describe your video idea
3. **Click Send** → Auth modal pops up if not logged in
4. **Sign Up/Login** → Create account or login
5. **Auto-Submit** → Original prompt automatically submits
6. **Watch Progress** → Real-time updates in left panel
7. **Download** → Get your completed video

### Technical Flow

```
User Prompt → Script Generation (Claude)
           → Voice Generation (ElevenLabs)
           → Image Generation (Google Imagen)
           → Video Assembly (FFmpeg)
           → Ready to Download!
```

---

## 💻 Tech Stack

### Frontend
- React 18 + TypeScript
- Firebase Auth + Firestore
- Tailwind CSS
- Socket.IO for real-time updates
- Vite

### Backend
- Node.js + Express + TypeScript
- Firebase Admin SDK
- Anthropic Claude 4.5 Sonnet
- ElevenLabs Text-to-Speech
- Google Cloud Imagen
- FFmpeg for video assembly
- Socket.IO

---

## 📁 Project Structure

```
vidio/
├── frontend/                # React frontend
│   ├── src/
│   │   ├── components/      # UI components
│   │   ├── contexts/        # Auth context
│   │   ├── config/          # Firebase config
│   │   └── utils/           # Firestore storage
│   └── package.json
├── backend/                 # Express backend
│   ├── src/
│   │   ├── config/          # Firebase Admin
│   │   ├── middleware/      # Auth middleware
│   │   ├── services/        # Core business logic
│   │   └── controllers/     # API handlers
│   ├── outputs/             # Generated videos
│   └── temp/                # Temporary files
├── FFMPEG_INSTALL_GUIDE.md  # FFmpeg setup
└── README.md                # This file
```

---

## 🔐 Authentication & Storage

### How It Works

- **Without Login**: Users can see the interface and enter prompts
- **On Submit**: If not logged in, auth modal pops up
- **After Login**: Original prompt auto-submits seamlessly
- **Sessions**: All chats saved to Firestore, sync across devices
- **Auto-Cleanup**: Chats >7 days old deleted automatically

### Security

- Firestore rules protect user data
- Token-based authentication
- Users can only access their own chats

---

## 💰 Cost Breakdown

For a **2-hour video** (10,000 words):

| Service | Cost |
|---------|------|
| Script (Claude) | $0.50-$1.00 |
| Voice (ElevenLabs) | $3.60-$6.00 |
| Images (Google Imagen) | $0.40 |
| Thumbnail | $0.04 |
| **Total** | **$4.54-$7.44** |

### Free Tiers

- **Google Cloud**: $300 free credits for new users
- **Firebase**: Free tier covers most use cases
- **Firestore**: 50K reads/day, 20K writes/day free

---

## 🔧 Configuration

### Script Lengths
- Micro (100 words)
- Short (300 words)
- Medium (500 words)
- Long (800 words)

### Voice Options
- Adam, Onyx, Nova, Alloy, Echo, Fable

---

## 🐛 Troubleshooting

### FFmpeg not found
```bash
ffmpeg -version  # Verify installation
```

### Firestore permission denied
- Check security rules in Firebase Console
- Verify you're logged in

### Port already in use
```bash
# Change port in backend/.env
PORT=3002
```

---

## 🤝 Contributing

Contributions welcome! Some ideas:

- Add more voice providers
- Implement subtitle generation
- YouTube auto-upload integration
- Batch processing queue
- Custom background music

---

## 📄 License

MIT License - Free to use for your projects!

---

## 🔗 Links

- **Repository**: [https://github.com/cryptomirg/vidio](https://github.com/cryptomirg/vidio)
- **Anthropic**: [https://console.anthropic.com/](https://console.anthropic.com/)
- **ElevenLabs**: [https://elevenlabs.io/](https://elevenlabs.io/)
- **Google Cloud**: [https://console.cloud.google.com/](https://console.cloud.google.com/)
- **Firebase**: [https://console.firebase.google.com/](https://console.firebase.google.com/)

---

**Ready to start?** Follow the installation steps above! 🚀

