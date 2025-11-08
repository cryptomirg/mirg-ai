import { Server as SocketIOServer } from 'socket.io';
import logger from '../utils/logger';

let io: SocketIOServer;

export const setupSocketIO = (socketIO: SocketIOServer) => {
  io = socketIO;

  io.on('connection', (socket) => {
    logger.info(`Client connected: ${socket.id}`);

    socket.on('subscribe', (jobId: string) => {
      socket.join(`job-${jobId}`);
      logger.info(`Client ${socket.id} subscribed to job ${jobId}`);
    });

    socket.on('join', (jobId: string) => {
      socket.join(`job-${jobId}`);
      logger.info(`Client ${socket.id} joined job ${jobId}`);
    });

    socket.on('unsubscribe', (jobId: string) => {
      socket.leave(`job-${jobId}`);
      logger.info(`Client ${socket.id} unsubscribed from job ${jobId}`);
    });

    socket.on('disconnect', () => {
      logger.info(`Client disconnected: ${socket.id}`);
    });
  });
};

export const emitProgress = (
  jobId: string, 
  message: string, 
  progress: number, 
  error: boolean = false,
  timing?: {
    stepStartTime?: number;
    elapsedSeconds?: number;
    estimatedTotalSeconds?: number;
    estimatedRemainingSeconds?: number;
  }
) => {
  if (io) {
    io.to(`job-${jobId}`).emit('progress', {
      jobId,
      message,
      progress,
      error,
      timestamp: new Date().toISOString(),
      timing
    });
  }
};

export const emitScriptGenerated = (jobId: string, script: string) => {
  if (io) {
    io.to(`job-${jobId}`).emit('scriptGenerated', {
      jobId,
      script,
      timestamp: new Date().toISOString()
    });
    logger.info(`Emitted scriptGenerated event for job ${jobId}`);
  }
};

export const emitImagesGenerated = (jobId: string, imageFiles: string[]) => {
  if (io) {
    io.to(`job-${jobId}`).emit('imagesGenerated', {
      jobId,
      images: imageFiles,
      timestamp: new Date().toISOString()
    });
    logger.info(`Emitted imagesGenerated event for job ${jobId} with ${imageFiles.length} images`);
  }
};

export const emitAudioGenerated = (jobId: string, duration: number) => {
  if (io) {
    io.to(`job-${jobId}`).emit('audioGenerated', {
      jobId,
      duration,
      timestamp: new Date().toISOString()
    });
    logger.info(`Emitted audioGenerated event for job ${jobId}`);
  }
};

export const emitTitleTagsGenerated = (jobId: string, titles: string[], tags: string[]) => {
  if (io) {
    io.to(`job-${jobId}`).emit('titleTagsGenerated', {
      jobId,
      titles,
      tags,
      timestamp: new Date().toISOString()
    });
    logger.info(`Emitted titleTagsGenerated event for job ${jobId} with ${titles.length} titles and ${tags.length} tags`);
  }
};

export const emitVideoComplete = (jobId: string, downloadUrl: string) => {
  if (io) {
    io.to(`job-${jobId}`).emit('videoComplete', {
      jobId,
      downloadUrl,
      timestamp: new Date().toISOString()
    });
    logger.info(`Emitted videoComplete event for job ${jobId}`);
  }
};

export const emitError = (jobId: string, message: string) => {
  if (io) {
    io.to(`job-${jobId}`).emit('error', {
      jobId,
      message,
      timestamp: new Date().toISOString()
    });
    logger.error(`Emitted error event for job ${jobId}: ${message}`);
  }
};

export const emitThumbnailPromptGenerated = (jobId: string, prompt: string) => {
  if (io) {
    io.to(`job-${jobId}`).emit('thumbnailPromptGenerated', {
      jobId,
      prompt,
      timestamp: new Date().toISOString()
    });
    logger.info(`Emitted thumbnailPromptGenerated event for job ${jobId}`);
  }
};

export const emitThumbnailGenerated = (jobId: string, thumbnailPath: string) => {
  if (io) {
    io.to(`job-${jobId}`).emit('thumbnailGenerated', {
      jobId,
      thumbnailPath,
      timestamp: new Date().toISOString()
    });
    logger.info(`Emitted thumbnailGenerated event for job ${jobId}`);
  }
};

