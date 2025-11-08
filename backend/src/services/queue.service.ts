import { processVideoGeneration } from './videoProcessor.service';
import logger from '../utils/logger';

interface JobData {
  sourceType: 'url' | 'transcript' | 'prompt';
  source: string;
  videoLength: number;
  genre: string;
  voice: string;
  numberOfImages: number;
  userId?: string; // User ID for usage tracking
  videoTitle?: string; // Title for usage tracking
  numberOfVideos?: number;
  platform?: string;
  customInstructions?: string;
  templateId?: string; // NEW: Template-based generation
  storyCount?: number; // NEW: For template story count
  options: {
    autoSubtitles: boolean;
    kenBurnsEffect: boolean;
    generateThumbnail: boolean;
    generateVeoVideos?: boolean;
    veoAspectRatio?: '16:9' | '9:16';
    veoResolution?: '720p' | '1080p';
  };
}

interface JobStatus {
  jobId: string;
  status: 'pending' | 'processing' | 'awaiting_approval' | 'completed' | 'failed' | 'partial';
  progress: number;
  currentStep: string;
  data?: any;
  error?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  downloadUrl?: string;
  folderPath?: string;
  generatedScript?: string;
  thumbnailPrompt?: string;
  partialAssets?: {
    script?: { status: 'success' | 'failed'; path?: string; error?: string };
    audio?: { status: 'success' | 'failed'; path?: string; duration?: number; error?: string };
    images?: { status: 'success' | 'failed'; paths?: string[]; count?: number; error?: string };
    thumbnail?: { status: 'success' | 'failed'; path?: string; error?: string };
    videos?: { status: 'success' | 'failed'; paths?: string[]; count?: number; error?: string };
  };
}

// In-memory job storage (in production, use Redis or database)
const jobs = new Map<string, JobStatus>();

export const addToQueue = async (jobId: string, data: JobData) => {
  logger.info(`Adding job ${jobId} to queue`);
  
  jobs.set(jobId, {
    jobId,
    status: 'pending',
    progress: 0,
    currentStep: 'Initializing...'
  });

  // Process immediately (in production, use Bull queue)
  processVideoGeneration(jobId, data).catch(error => {
    logger.error(`Job ${jobId} failed:`, error);
    updateJobStatus(jobId, {
      status: 'failed',
      error: error.message,
      progress: 0
    });
  });
};

export const updateJobStatus = (jobId: string, update: Partial<JobStatus>) => {
  const job = jobs.get(jobId);
  if (job) {
    jobs.set(jobId, { ...job, ...update });
  }
};

export const getJobStatus = async (jobId: string): Promise<JobStatus | null> => {
  return jobs.get(jobId) || null;
};

export const getJob = (jobId: string): JobStatus | undefined => {
  return jobs.get(jobId);
};

