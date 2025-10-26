import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { addToQueue, getJobStatus } from '../services/queue.service';
import { continueAfterScriptApproval } from '../services/videoProcessor.service';
import logger from '../utils/logger';
import path from 'path';
import fs from 'fs';
import archiver from 'archiver';

interface VideoGenerationRequest {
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

export const generateVideo = async (req: Request, res: Response) => {
  try {
    const requestData: VideoGenerationRequest = req.body;
    
    // Validate request
    if (!requestData.source || !requestData.sourceType) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const jobId = uuidv4();
    
    logger.info(`Creating new video generation job: ${jobId}`);

    // Add job to queue
    await addToQueue(jobId, requestData);

    res.json({ 
      success: true, 
      jobId,
      message: 'Video generation started'
    });
  } catch (error: any) {
    logger.error('Error creating video generation job:', error);
    res.status(500).json({ 
      error: 'Failed to start video generation',
      message: error.message 
    });
  }
};

export const getVideoStatus = async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;
    const status = await getJobStatus(jobId);

    if (!status) {
      return res.status(404).json({ error: 'Job not found' });
    }

    res.json(status);
  } catch (error: any) {
    logger.error('Error fetching job status:', error);
    res.status(500).json({ 
      error: 'Failed to fetch job status',
      message: error.message 
    });
  }
};

export const downloadVideo = async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;
    const videoPath = path.join(__dirname, '..', '..', 'outputs', `${jobId}.mp4`);

    if (!fs.existsSync(videoPath)) {
      return res.status(404).json({ error: 'Video not found' });
    }

    res.download(videoPath, `video-${jobId}.mp4`);
  } catch (error: any) {
    logger.error('Error downloading video:', error);
    res.status(500).json({ 
      error: 'Failed to download video',
      message: error.message 
    });
  }
};

export const downloadAssets = async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;
    const assetsFolder = path.join(__dirname, '..', '..', 'outputs', jobId);

    if (!fs.existsSync(assetsFolder)) {
      return res.status(404).json({ error: 'Assets not found' });
    }

    logger.info(`Preparing assets download for job ${jobId}`);

    // Set response headers
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename=assets-${jobId}.zip`);

    // Create archive
    const archive = archiver('zip', {
      zlib: { level: 9 } // Maximum compression
    });

    // Handle errors
    archive.on('error', (err) => {
      logger.error('Archive error:', err);
      res.status(500).json({ 
        error: 'Failed to create archive',
        message: err.message 
      });
    });

    // Pipe archive data to response
    archive.pipe(res);

    // Add files from the assets folder
    archive.directory(assetsFolder, false);

    // Finalize the archive
    await archive.finalize();

    logger.info(`Assets download completed for job ${jobId}`);
  } catch (error: any) {
    logger.error('Error downloading assets:', error);
    res.status(500).json({ 
      error: 'Failed to download assets',
      message: error.message 
    });
  }
};

export const approveScript = async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;
    const { script, proceed } = req.body;

    if (!proceed) {
      return res.status(400).json({ error: 'Script approval declined' });
    }

    logger.info(`Script approved for job ${jobId}, continuing with asset generation`);

    // Send immediate response
    res.json({ 
      success: true, 
      message: 'Script approved, continuing with asset generation'
    });

    // Continue the video generation process with the approved script (async)
    continueAfterScriptApproval(jobId, script).catch(error => {
      logger.error(`Error in continueAfterScriptApproval for job ${jobId}:`, error);
    });

  } catch (error: any) {
    logger.error('Error approving script:', error);
    res.status(500).json({ 
      error: 'Failed to approve script',
      message: error.message 
    });
  }
};

export const getAsset = async (req: Request, res: Response) => {
  try {
    const { jobId, assetName } = req.params;
    const assetPath = path.join(__dirname, '..', '..', 'outputs', jobId, assetName);

    if (!fs.existsSync(assetPath)) {
      return res.status(404).json({ error: 'Asset not found' });
    }

    res.sendFile(assetPath);
  } catch (error: any) {
    logger.error('Error fetching asset:', error);
    res.status(500).json({ 
      error: 'Failed to fetch asset',
      message: error.message 
    });
  }
};

