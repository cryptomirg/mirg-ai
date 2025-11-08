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
import userRoutes from './routes/user.routes';
import { setupSocketIO } from './services/socket.service';
import { StorageService } from './services/storage.service';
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
app.use('/api/user', userRoutes);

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
  
  // Schedule cleanup job - runs every 24 hours
  const CLEANUP_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours
  setInterval(async () => {
    logger.info('🧹 Running scheduled Firebase Storage cleanup...');
    try {
      await StorageService.cleanupOldFiles(7); // Delete files older than 7 days
      logger.info('✓ Cleanup completed successfully');
    } catch (error) {
      logger.error('Cleanup failed:', error);
    }
  }, CLEANUP_INTERVAL);
  
  // Run initial cleanup on startup (after 5 minutes)
  setTimeout(async () => {
    logger.info('🧹 Running initial Firebase Storage cleanup...');
    try {
      await StorageService.cleanupOldFiles(7);
      logger.info('✓ Initial cleanup completed');
    } catch (error) {
      logger.error('Initial cleanup failed:', error);
    }
  }, 5 * 60 * 1000);
});

export { io };

