export interface VideoConfig {
  sourceType: 'url' | 'transcript' | 'prompt';
  source: string;
  videoLength: number;
  genre: string;
  voice: string;
  numberOfImages: number;
  numberOfVideos?: number;
  platform?: string;
  customInstructions?: string;
  options: {
    autoSubtitles: boolean;
    kenBurnsEffect: boolean;
    generateThumbnail: boolean;
    generateVeoVideos?: boolean;
    veoAspectRatio?: '16:9' | '9:16';
    veoResolution?: '720p' | '1080p';
  };
}

export interface PartialAssets {
  script?: { status: 'success' | 'failed'; path?: string; error?: string };
  audio?: { status: 'success' | 'failed'; path?: string; duration?: number; error?: string };
  images?: { status: 'success' | 'failed'; paths?: string[]; count?: number; error?: string };
  titleTags?: { status: 'success' | 'failed'; path?: string; titles?: string[]; tags?: string[]; error?: string };
  thumbnail?: { status: 'success' | 'failed'; path?: string; error?: string };
  videos?: { status: 'success' | 'failed'; paths?: string[]; count?: number; error?: string };
}

export interface JobStatus {
  jobId: string;
  status: 'pending' | 'processing' | 'awaiting_approval' | 'completed' | 'failed' | 'partial';
  progress: number;
  currentStep: string;
  error?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  downloadUrl?: string;
  folderPath?: string;
  generatedScript?: string;
  partialAssets?: PartialAssets;
}

export interface ProgressUpdate {
  jobId: string;
  message: string;
  progress: number;
  error?: boolean;
  timestamp: string;
  timing?: {
    stepStartTime?: number;
    elapsedSeconds?: number;
    estimatedTotalSeconds?: number;
    estimatedRemainingSeconds?: number;
  };
}

