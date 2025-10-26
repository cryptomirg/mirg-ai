// Load environment variables FIRST before any other imports
import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import path from 'path';
import fs from 'fs';
import videoRoutes from './routes/video.routes';
import testRoutes from './routes/test.routes';
import veoTestRoutes from './routes/veo.test.routes';
import { setupSocketIO } from './services/socket.service';
import logger from './utils/logger';
import { initializeFirebaseAdmin } from './config/firebase-admin';

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST']
  }
});

// Initialize Firebase Admin SDK
initializeFirebaseAdmin();

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Create necessary directories
const dirs = ['uploads', 'outputs', 'temp'];
dirs.forEach(dir => {
  const dirPath = path.join(__dirname, '..', dir);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
});

// Setup Socket.IO
setupSocketIO(io);

// Routes
app.use('/api/video', videoRoutes);
app.use('/api/test', testRoutes);
app.use('/api/veo-test', veoTestRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve static files (generated videos and thumbnails)
app.use('/outputs', express.static(path.join(__dirname, '..', 'outputs')));

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error:', err);
  res.status(500).json({ 
    error: 'Internal server error', 
    message: err.message 
  });
});

const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
  logger.info(`🚀 Server running on port ${PORT}`);
  logger.info(`📹 Video generation API ready`);
  logger.info(`🔌 WebSocket server active`);
});

export { io };

