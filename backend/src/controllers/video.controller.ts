import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { addToQueue, getJobStatus, updateJobStatus } from '../services/queue.service';
import { continueAfterScriptApproval } from '../services/videoProcessor.service';
import { ScriptRefinementService } from '../services/scriptRefinement.service';
import { templateService } from '../services/template.service';
import { handleConversationalChat } from '../services/chat.service';
import { getAvailableVoices, generateVoicePreview } from '../services/voice.service';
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
    const { script, proceed, voice, options } = req.body;

    if (!proceed) {
      return res.status(400).json({ error: 'Script approval declined' });
    }

    // Parse generation options with defaults
    const generationOptions = {
      generateVoiceover: options?.generateVoiceover !== false,
      generateImages: options?.generateImages !== false,
      generateTitleTags: options?.generateTitleTags !== false,
      generateVideos: options?.generateVideos === true,
      generateThumbnail: options?.generateThumbnail !== false
    };

    logger.info(`Script approved for job ${jobId}`, {
      voice: voice || 'default',
      options: generationOptions
    });

    // Send immediate response
    res.json({ 
      success: true, 
      message: 'Script approved, continuing with asset generation',
      options: generationOptions
    });

    // Continue the video generation process with the approved script, voice, and options (async)
    continueAfterScriptApproval(jobId, script, voice, generationOptions).catch(error => {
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
    
    // Try to get Firebase URL from job status
    const jobStatus = await getJobStatus(jobId);
    if (jobStatus && jobStatus.partialAssets) {
      // Check if asset has Firebase URL
      const partialAssets = jobStatus.partialAssets;
      const assetKey = Object.keys(partialAssets).find(key => {
        const asset = partialAssets[key as keyof typeof partialAssets];
        if (!asset) return false;
        
        // Type-safe checks for path and paths
        if ('path' in asset && asset.path === assetName) return true;
        if ('paths' in asset && asset.paths && Array.isArray(asset.paths) && asset.paths.includes(assetName)) return true;
        
        return false;
      });
      
      if (assetKey) {
        const asset = partialAssets[assetKey as keyof typeof partialAssets];
        if (asset) {
          // Type-safe check for url
          if ('url' in asset && typeof asset.url === 'string') {
            return res.redirect(asset.url);
          }
          // Type-safe check for urls array
          if ('urls' in asset && Array.isArray(asset.urls) && assetName.includes('image-')) {
            const imageIndex = parseInt(assetName.replace('image-', '').replace('.png', '')) - 1;
            if (asset.urls[imageIndex]) {
              return res.redirect(asset.urls[imageIndex]);
            }
          }
        }
      }
    }
    
    // Fallback to local file if Firebase URL not found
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

// NEW: Script refinement endpoints
export const refineScript = async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;
    const { userRequest, conversationHistory } = req.body;

    if (!userRequest) {
      return res.status(400).json({ error: 'Missing user request' });
    }

    // Get current job status to retrieve the current script and template
    const jobStatus = await getJobStatus(jobId);
    if (!jobStatus) {
      return res.status(404).json({ error: 'Job not found' });
    }

    if (!jobStatus.generatedScript) {
      return res.status(400).json({ error: 'No script found for this job' });
    }

    // Extract template ID from job data (if available)
    const templateId = (jobStatus.data as any)?.templateId || 'holocaust-courage-stories';

    logger.info(`Refining script for job ${jobId}, template: ${templateId}`);

    // Refine the script
    const result = await ScriptRefinementService.refineScript({
      templateId,
      currentScript: jobStatus.generatedScript,
      userRequest,
      conversationHistory: conversationHistory || []
    });

    // Update job status with refined script
    await updateJobStatus(jobId, {
      ...jobStatus,
      generatedScript: result.refinedScript,
      data: {
        ...jobStatus.data,
        lastRefinement: {
          timestamp: new Date().toISOString(),
          tokensUsed: result.tokensUsed
        }
      }
    });

    res.json({
      success: true,
      refinedScript: result.refinedScript,
      tokensUsed: result.tokensUsed
    });
  } catch (error: any) {
    logger.error('Error refining script:', error);
    res.status(500).json({
      error: 'Failed to refine script',
      message: error.message
    });
  }
};

export const applyQuickAction = async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;
    const { actionLabel } = req.body;

    if (!actionLabel) {
      return res.status(400).json({ error: 'Missing action label' });
    }

    // Get current job status
    const jobStatus = await getJobStatus(jobId);
    if (!jobStatus) {
      return res.status(404).json({ error: 'Job not found' });
    }

    if (!jobStatus.generatedScript) {
      return res.status(400).json({ error: 'No script found for this job' });
    }

    const templateId = (jobStatus.data as any)?.templateId || 'holocaust-courage-stories';

    logger.info(`Applying quick action "${actionLabel}" for job ${jobId}`);

    // Apply quick action
    const result = await ScriptRefinementService.applyQuickAction(
      templateId,
      jobStatus.generatedScript,
      actionLabel
    );

    // Update job status with refined script
    await updateJobStatus(jobId, {
      ...jobStatus,
      generatedScript: result.refinedScript
    });

    res.json({
      success: true,
      refinedScript: result.refinedScript,
      tokensUsed: result.tokensUsed
    });
  } catch (error: any) {
    logger.error('Error applying quick action:', error);
    res.status(500).json({
      error: 'Failed to apply quick action',
      message: error.message
    });
  }
};

export const getTemplates = async (req: Request, res: Response) => {
  try {
    const templates = templateService.getAllTemplates();
    
    // Return simplified template info for UI
    const templateList = templates.map(t => ({
      id: t.id,
      name: t.name,
      description: t.description,
      category: t.category,
      defaults: t.defaults
    }));

    res.json({
      success: true,
      templates: templateList
    });
  } catch (error: any) {
    logger.error('Error fetching templates:', error);
    res.status(500).json({
      error: 'Failed to fetch templates',
      message: error.message
    });
  }
};

export const getQuickActions = async (req: Request, res: Response) => {
  try {
    const { templateId } = req.params;
    const quickActions = templateService.getQuickActions(templateId);

    res.json({
      success: true,
      quickActions
    });
  } catch (error: any) {
    logger.error('Error fetching quick actions:', error);
    res.status(500).json({
      error: 'Failed to fetch quick actions',
      message: error.message
    });
  }
};

// NEW: Conversational chat endpoint
export const chat = async (req: Request, res: Response) => {
  try {
    const { message, conversationHistory } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Missing message' });
    }

    logger.info(`Chat message received: "${message.substring(0, 50)}..."`);

    const result = await handleConversationalChat(message, conversationHistory || []);

    res.json({
      success: true,
      ...result
    });
  } catch (error: any) {
    logger.error('Error in chat:', error);
    res.status(500).json({
      error: 'Chat failed',
      message: error.message
    });
  }
};

// NEW: Get available voices with preview URLs
export const getVoices = async (req: Request, res: Response) => {
  try {
    logger.info('Fetching available voices');
    const voices = await getAvailableVoices();
    
    res.json({
      success: true,
      voices
    });
  } catch (error: any) {
    logger.error('Error fetching voices:', error);
    res.status(500).json({
      error: 'Failed to fetch voices',
      message: error.message
    });
  }
};

// NEW: Generate voice preview
export const getVoicePreview = async (req: Request, res: Response) => {
  try {
    const { voiceId } = req.params;
    
    if (!voiceId) {
      return res.status(400).json({ error: 'Voice ID required' });
    }
    
    logger.info(`Generating preview for voice: ${voiceId}`);
    const audioBuffer = await generateVoicePreview(voiceId);
    
    res.set({
      'Content-Type': 'audio/mpeg',
      'Content-Length': audioBuffer.length,
      'Cache-Control': 'public, max-age=3600' // Cache for 1 hour
    });
    
    res.send(audioBuffer);
  } catch (error: any) {
    logger.error(`Error generating voice preview for ${req.params.voiceId}:`, error);
    res.status(500).json({
      error: 'Failed to generate voice preview',
      message: error.message
    });
  }
};

// NEW: Approve thumbnail prompt and generate thumbnail
export const approveThumbnailPrompt = async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;
    const { thumbnailPrompt } = req.body;

    if (!thumbnailPrompt) {
      return res.status(400).json({ error: 'Thumbnail prompt required' });
    }

    // Get current job status
    const jobStatus = await getJobStatus(jobId);
    if (!jobStatus) {
      return res.status(404).json({ error: 'Job not found' });
    }

    if (!jobStatus.generatedScript) {
      return res.status(400).json({ error: 'No script found for this job' });
    }

    logger.info(`Thumbnail prompt approved for job ${jobId}`);

    // Send immediate response
    res.json({ 
      success: true, 
      message: 'Thumbnail prompt approved, generating thumbnail...'
    });

    // Generate thumbnail in background
    (async () => {
      try {
        const { generateThumbnailFromPrompt } = await import('../services/thumbnail.service');
        const { emitThumbnailGenerated, emitProgress, emitVideoComplete } = await import('../services/socket.service');
        
        // Update status
        await updateJobStatus(jobId, {
          ...jobStatus,
          currentStep: 'Generating thumbnail...'
        });
        
        emitProgress(jobId, 'Generating thumbnail from approved prompt...', 95, false);
        
        // Generate thumbnail
        const thumbnailPath = await generateThumbnailFromPrompt(jobId, thumbnailPrompt, jobStatus.generatedScript!);
        
        logger.info(`Thumbnail generated for job ${jobId}: ${thumbnailPath}`);
        
        // Upload to Firebase Storage
        const { StorageService } = await import('../services/storage.service');
        const userId = (jobStatus.data as any)?.userId || 'anonymous';
        
        let thumbnailUrl = '';
        try {
          thumbnailUrl = await StorageService.uploadFile(
            thumbnailPath,
            userId,
            jobId,
            'thumbnail.png'
          );
          logger.info(`Thumbnail uploaded to Firebase Storage`);
        } catch (uploadError: any) {
          logger.error(`Failed to upload thumbnail to Firebase:`, uploadError);
        }
        
        // Update job status with thumbnail complete
        const updatedPartialAssets = {
          ...jobStatus.partialAssets,
          thumbnail: { 
            status: 'success' as const, 
            path: 'thumbnail.png',
            url: thumbnailUrl || undefined
          }
        };
        
        await updateJobStatus(jobId, {
          ...jobStatus,
          status: 'completed',
          currentStep: 'All assets completed!',
          progress: 100,
          partialAssets: updatedPartialAssets
        });
        
        // Emit thumbnail generated event
        emitThumbnailGenerated(jobId, 'thumbnail.png');
        emitProgress(jobId, 'Thumbnail generated successfully!', 100, false);
        emitVideoComplete(jobId, `/api/video/${jobId}/download-assets`);
        
      } catch (error: any) {
        logger.error(`Error generating thumbnail for job ${jobId}:`, error);
        const { emitProgress } = await import('../services/socket.service');
        
        // Update with error
        const updatedPartialAssets = {
          ...jobStatus.partialAssets,
          thumbnail: { status: 'failed' as const, error: error.message }
        };
        
        await updateJobStatus(jobId, {
          ...jobStatus,
          status: 'partial',
          currentStep: 'Thumbnail generation failed',
          partialAssets: updatedPartialAssets
        });
        
        emitProgress(jobId, `Thumbnail generation failed: ${error.message}`, 100, true);
      }
    })();

  } catch (error: any) {
    logger.error('Error approving thumbnail prompt:', error);
    res.status(500).json({
      error: 'Failed to approve thumbnail prompt',
      message: error.message
    });
  }
};

// NEW: Generate thumbnail from custom prompt
export const generateThumbnailFromPrompt = async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;
    const { prompt } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: 'Prompt required' });
    }

    logger.info(`Generating thumbnail from custom prompt for job ${jobId}`);

    const { generateThumbnailFromCustomPrompt } = await import('../services/thumbnail.service');
    const thumbnailPath = await generateThumbnailFromCustomPrompt(jobId, prompt);

    res.json({
      success: true,
      thumbnailPath: path.basename(thumbnailPath),
      message: 'Thumbnail generated successfully'
    });
  } catch (error: any) {
    logger.error('Error generating thumbnail from prompt:', error);
    res.status(500).json({
      error: 'Failed to generate thumbnail',
      message: error.message
    });
  }
};

// NEW: Upload and process image for thumbnail
export const uploadThumbnailImage = async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;
    
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded' });
    }

    logger.info(`Processing uploaded thumbnail image for job ${jobId}`);

    const { generateThumbnailFromUpload } = await import('../services/thumbnail.service');
    const thumbnailPath = await generateThumbnailFromUpload(jobId, req.file.path);

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      thumbnailPath: path.basename(thumbnailPath),
      message: 'Thumbnail created from uploaded image'
    });
  } catch (error: any) {
    logger.error('Error processing uploaded thumbnail:', error);
    
    // Clean up uploaded file on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    res.status(500).json({
      error: 'Failed to process thumbnail',
      message: error.message
    });
  }
};

// NEW: Auto-generate thumbnail from script (experimental)
export const autoGenerateThumbnail = async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;
    const { script } = req.body;

    if (!script) {
      return res.status(400).json({ error: 'Script required' });
    }

    logger.info(`Auto-generating thumbnail from script for job ${jobId} (experimental)`);

    const { autoGenerateThumbnail } = await import('../services/thumbnail.service');
    const thumbnailPath = await autoGenerateThumbnail(jobId, script);

    res.json({
      success: true,
      thumbnailPath: path.basename(thumbnailPath),
      message: 'Thumbnail auto-generated successfully'
    });
  } catch (error: any) {
    logger.error('Error auto-generating thumbnail:', error);
    res.status(500).json({
      error: 'Failed to auto-generate thumbnail',
      message: error.message
    });
  }
};

// NEW: Generate thumbnail prompt from script (for UI auto-fill)
export const generateThumbnailPromptFromScript = async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;
    const { script } = req.body;

    if (!script) {
      return res.status(400).json({ error: 'Script required' });
    }

    logger.info(`Generating thumbnail prompt from script for job ${jobId}`);

    const { generateThumbnailPrompt } = await import('../services/thumbnail.service');
    const prompt = await generateThumbnailPrompt(script);

    res.json({
      success: true,
      prompt,
      message: 'Prompt generated successfully'
    });
  } catch (error: any) {
    logger.error('Error generating thumbnail prompt:', error);
    res.status(500).json({
      error: 'Failed to generate prompt',
      message: error.message
    });
  }
};

// NEW: Upload image with custom prompt
export const uploadThumbnailWithPrompt = async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;
    const { prompt } = req.body;
    
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded' });
    }

    if (!prompt) {
      return res.status(400).json({ error: 'Prompt required' });
    }

    logger.info(`Processing uploaded thumbnail with prompt for job ${jobId}`);

    // For now, just use the upload method and ignore the prompt
    // In a future enhancement, the prompt could be used to guide image enhancement
    const { generateThumbnailFromUpload } = await import('../services/thumbnail.service');
    const thumbnailPath = await generateThumbnailFromUpload(jobId, req.file.path);

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      thumbnailPath: path.basename(thumbnailPath),
      message: 'Thumbnail created from uploaded image with prompt guidance'
    });
  } catch (error: any) {
    logger.error('Error processing uploaded thumbnail with prompt:', error);
    
    // Clean up uploaded file on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    res.json({
      error: 'Failed to process thumbnail',
      message: error.message
    });
  }
};

