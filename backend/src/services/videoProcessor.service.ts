import { updateJobStatus } from './queue.service';
import { extractTranscript } from './youtube.service';
import { generateScript, generateImagePrompts } from './script.service';
import { generateVoiceover } from './voice.service';
import { generateImages } from './image.service';
import { generateThumbnail } from './thumbnail.service';
import { generateMultipleVeoVideos } from './veo.service';
import { generateTitleAndTags } from './titleTags.service';
import { emitProgress, emitScriptGenerated, emitImagesGenerated, emitAudioGenerated, emitTitleTagsGenerated, emitVideoComplete, emitError } from './socket.service';
import { getEstimatedTimes } from './estimations.service';
import { UsageService } from './usage.service';
import { StorageService } from './storage.service';
import logger from '../utils/logger';
import fs from 'fs';
import path from 'path';

interface JobData {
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
  userId?: string; // User ID for usage tracking
  videoTitle?: string; // Title for usage tracking
  options: {
    autoSubtitles: boolean;
    kenBurnsEffect: boolean;
    generateThumbnail: boolean;
    generateVeoVideos?: boolean;
    veoAspectRatio?: '16:9' | '9:16';
    veoResolution?: '720p' | '1080p';
  };
}

// Store job data for resuming after approval
const jobDataStore = new Map<string, JobData>();

export const processVideoGeneration = async (jobId: string, data: JobData) => {
  const jobStartTime = Date.now();
  
  // Initialize partial assets tracking
  const partialAssets: any = {
    script: { status: 'failed' },
    audio: { status: 'failed' },
    images: { status: 'failed' },
    titleTags: { status: 'failed' },
    thumbnail: { status: 'failed' },
    videos: { status: 'failed' }
  };
  
  // Create output folder early
  const outputFolder = path.join(__dirname, '..', '..', 'outputs', jobId);
  if (!fs.existsSync(outputFolder)) {
    fs.mkdirSync(outputFolder, { recursive: true });
  }
  
  try {
    logger.info(`Starting video generation for job ${jobId}`);
    
    // Estimate total time based on video length
    const estimatedTimes = getEstimatedTimes(data.videoLength, data.numberOfImages);
    
    // Step 1: Get source material (transcript, URL, or direct prompt)
    let stepStartTime = Date.now();
    let sourceContent = data.source;
    
    if (data.sourceType === 'url') {
      updateJobStatus(jobId, { 
        status: 'processing', 
        currentStep: 'Extracting transcript...',
        progress: 5
      });
      emitProgress(jobId, 'Extracting transcript...', 5, false, {
        stepStartTime,
        estimatedTotalSeconds: estimatedTimes.total
      });
      sourceContent = await extractTranscript(data.source);
    } else {
      updateJobStatus(jobId, { 
        status: 'processing', 
        currentStep: 'Processing input...',
        progress: 5
      });
      emitProgress(jobId, 'Processing input...', 5, false, {
        stepStartTime,
        estimatedTotalSeconds: estimatedTimes.total
      });
    }

    // Step 2: Generate script
    let script: string;
    try {
      stepStartTime = Date.now();
      updateJobStatus(jobId, { 
        currentStep: 'Generating unique script...',
        progress: 15
      });
      emitProgress(jobId, 'Generating unique script...', 15, false, {
        stepStartTime,
        estimatedTotalSeconds: estimatedTimes.total,
        estimatedRemainingSeconds: estimatedTimes.script
      });
      
      script = await generateScript(
        sourceContent, 
        data.videoLength, 
        data.genre, 
        data.sourceType,
        {
          platform: data.platform,
          customInstructions: data.customInstructions,
          templateId: data.templateId, // NEW: Pass template ID
          storyCount: data.storyCount // NEW: Pass story count
        },
        (chunk) => {
          // Stream progress updates for script generation
          // Cap at 28% (not 30%) to leave room before moving to next step
          const elapsed = Math.floor((Date.now() - stepStartTime) / 1000);
          const wordCount = chunk.split(' ').length;
          const scriptProgress = Math.min((wordCount / data.videoLength) * 13, 13);
          emitProgress(jobId, `Generating script... (${wordCount} words, ${elapsed}s)`, 15 + scriptProgress, false, {
            stepStartTime,
            elapsedSeconds: elapsed,
            estimatedTotalSeconds: estimatedTimes.total
          });
        }
      );
      
      const scriptTime = Math.floor((Date.now() - stepStartTime) / 1000);
      logger.info(`Script generated in ${scriptTime}s`);
      
        // Save script to local folder
        const scriptPath = path.join(outputFolder, 'script.txt');
        fs.writeFileSync(scriptPath, script, 'utf-8');
        logger.info(`Script saved to ${scriptPath}`);

        // Upload script to Firebase Storage
        try {
          const scriptUrl = await StorageService.uploadFile(
            scriptPath,
            data.userId || 'anonymous',
            jobId,
            'script.txt'
          );
          partialAssets.script = { status: 'success', path: 'script.txt', url: scriptUrl };
          logger.info(`Script uploaded to Firebase Storage`);
        } catch (uploadError: any) {
          logger.error(`Failed to upload script to Firebase:`, uploadError);
          partialAssets.script = { status: 'success', path: 'script.txt', uploadFailed: true };
        }

        // Track script usage
        if (data.userId) {
          const wordCount = script.split(/\s+/).length;
          const estimatedInputTokens = Math.ceil(sourceContent.split(/\s+/).length * 1.3);
          const estimatedOutputTokens = Math.ceil(wordCount * 1.3);
          await UsageService.trackScriptGeneration(
            data.userId,
            jobId,
            data.videoTitle || 'Untitled Video',
            estimatedInputTokens,
            estimatedOutputTokens
          );
        }
      
    } catch (error: any) {
      logger.error(`Script generation failed for job ${jobId}:`, error);
      partialAssets.script = { status: 'failed', error: error.message };
      throw error; // Script is critical, can't continue without it
    }
    
    // Pause for script approval
    jobDataStore.set(jobId, data);
    updateJobStatus(jobId, { 
      status: 'awaiting_approval',
      currentStep: 'Script ready for review',
      progress: 30,
      generatedScript: script,
      partialAssets
    });
    emitProgress(jobId, 'Script ready for review - awaiting approval', 30, false, {
      elapsedSeconds: Math.floor((Date.now() - jobStartTime) / 1000)
    });
    emitScriptGenerated(jobId, script);
    logger.info(`Script awaiting approval for job ${jobId}`);
    return; // Pause here until approval
    
  } catch (error: any) {
    logger.error(`Video generation failed for job ${jobId}:`, error);
    
    // Even on complete failure, save what we have
    const metadata = {
      jobId,
      generatedAt: new Date().toISOString(),
      status: 'failed',
      error: error.message,
      partialAssets: partialAssets
    };
    
    const metadataPath = path.join(outputFolder, 'metadata.json');
    try {
      fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2), 'utf-8');
    } catch (metaError) {
      logger.error(`Failed to save metadata on error:`, metaError);
    }
    
    updateJobStatus(jobId, { 
      status: 'failed',
      error: error.message,
      progress: 0,
      partialAssets,
      downloadUrl: `/api/video/download-assets/${jobId}`, // Allow downloading partial assets
      folderPath: outputFolder
    });
    emitProgress(jobId, `Failed: ${error.message}`, 0, true);
    emitError(jobId, error.message);
    
    throw error;
  }
};

// Continue asset generation after script approval
interface GenerationOptions {
  generateVoiceover?: boolean;
  generateImages?: boolean;
  generateTitleTags?: boolean;
  generateVideos?: boolean;
  generateThumbnail?: boolean;
}

export const continueAfterScriptApproval = async (
  jobId: string, 
  approvedScript: string, 
  selectedVoice?: string,
  options?: GenerationOptions
) => {
  const jobStartTime = Date.now();
  
  // Set default options
  const genOptions: Required<GenerationOptions> = {
    generateVoiceover: options?.generateVoiceover !== false,
    generateImages: options?.generateImages !== false,
    generateTitleTags: options?.generateTitleTags !== false,
    generateVideos: options?.generateVideos === true,
    generateThumbnail: options?.generateThumbnail !== false
  };
  
  // Initialize partial assets tracking
  const partialAssets: any = {
    script: { status: 'success', path: 'script.txt' }, // Script already generated
    audio: genOptions.generateVoiceover ? { status: 'pending' } : { status: 'skipped' },
    images: genOptions.generateImages ? { status: 'pending' } : { status: 'skipped' },
    titleTags: genOptions.generateTitleTags ? { status: 'pending' } : { status: 'skipped' },
    thumbnail: genOptions.generateThumbnail ? { status: 'pending' } : { status: 'skipped' },
    videos: genOptions.generateVideos ? { status: 'pending' } : { status: 'skipped' }
  };
  
  let hasAnyFailure = false;
  
  try {
    // Retrieve stored job data
    const data = jobDataStore.get(jobId);
    if (!data) {
      throw new Error('Job data not found - cannot continue');
    }
    
    // Use selected voice or fall back to original voice from job data
    const voiceToUse = selectedVoice || data.voice;
    
    logger.info(`Continuing asset generation for job ${jobId}`, {
      voice: voiceToUse,
      options: genOptions
    });
    
    const skipMessage = [];
    if (!genOptions.generateVoiceover) skipMessage.push('voiceover');
    if (!genOptions.generateImages) skipMessage.push('images');
    if (!genOptions.generateTitleTags) skipMessage.push('title/tags');
    if (!genOptions.generateVideos) skipMessage.push('videos');
    if (!genOptions.generateThumbnail) skipMessage.push('thumbnail');
    
    const skipText = skipMessage.length > 0 ? ` (skipping: ${skipMessage.join(', ')})` : '';
    
    updateJobStatus(jobId, { 
      status: 'processing',
      currentStep: `Resuming asset generation...${skipText}`,
      progress: 35,
      partialAssets
    });
    emitProgress(jobId, `Script approved! Resuming asset generation...${skipText}`, 35, false);
    
    const script = approvedScript;
    const estimatedTimes = getEstimatedTimes(data.videoLength, data.numberOfImages);
    
    // Create output folder if it doesn't exist
    const outputFolder = path.join(__dirname, '..', '..', 'outputs', jobId);
    if (!fs.existsSync(outputFolder)) {
      fs.mkdirSync(outputFolder, { recursive: true });
    }
    
    // Step 3: Generate voiceover (conditional)
    let stepStartTime = Date.now();
    let audioPath: string | undefined;
    if (genOptions.generateVoiceover) {
      try {
        updateJobStatus(jobId, { 
          currentStep: `Creating voiceover with ${voiceToUse} voice...`,
          progress: 40,
          partialAssets
        });
        emitProgress(jobId, `Creating voiceover with ${voiceToUse} voice...`, 40, false, {
          stepStartTime,
          estimatedRemainingSeconds: estimatedTimes.voice
        });
        
        audioPath = await generateVoiceover(jobId, script, voiceToUse, (current, total) => {
          const elapsed = Math.floor((Date.now() - stepStartTime) / 1000);
          const progressPercent = 40 + ((current / total) * 15);
          emitProgress(jobId, `Creating voiceover... (${current}/${total} chunks, ${elapsed}s)`, progressPercent, false, {
            stepStartTime,
            elapsedSeconds: elapsed,
            estimatedRemainingSeconds: estimatedTimes.voice - elapsed
          });
        });
        
        const voiceTime = Math.floor((Date.now() - stepStartTime) / 1000);
        logger.info(`Voiceover generated in ${voiceTime}s`);
        
        // Copy audio file to output folder
        const outputAudioPath = path.join(outputFolder, 'voiceover.mp3');
        fs.copyFileSync(audioPath, outputAudioPath);
        logger.info(`Audio saved to ${outputAudioPath}`);
        
        // Upload to Firebase Storage
        try {
          const audioUrl = await StorageService.uploadFile(
            outputAudioPath,
            data.userId || 'anonymous',
            jobId,
            'voiceover.mp3'
          );
          partialAssets.audio = { status: 'success', path: 'voiceover.mp3', url: audioUrl, duration: voiceTime };
          logger.info(`Audio uploaded to Firebase Storage`);
          
          // Clean up local file
          StorageService.cleanupLocalFile(audioPath);
        } catch (uploadError: any) {
          logger.error(`Failed to upload audio to Firebase:`, uploadError);
          // Keep local path as fallback
          partialAssets.audio = { status: 'success', path: 'voiceover.mp3', duration: voiceTime, uploadFailed: true };
        }
        
        // Emit audio generated event
        emitAudioGenerated(jobId, voiceTime);
      } catch (error: any) {
        logger.error(`Voiceover generation failed for job ${jobId}:`, error);
        partialAssets.audio = { status: 'failed', error: error.message };
        hasAnyFailure = true;
        emitProgress(jobId, `⚠️ Voiceover generation failed: ${error.message}. Continuing with other assets...`, 40, true);
      }
    } else {
      logger.info(`Skipping voiceover generation for job ${jobId} (user opted out)`);
      partialAssets.audio = { status: 'skipped' };
    }
    
    // Step 4: Generate images (conditional)
    stepStartTime = Date.now();
    let imagePaths: string[] = [];
    if (genOptions.generateImages) {
      try {
        updateJobStatus(jobId, { 
          currentStep: `Generating images (0/${data.numberOfImages})...`,
          progress: 55,
          partialAssets
        });
        emitProgress(jobId, 'Generating images...', 55, false, {
          stepStartTime,
          estimatedRemainingSeconds: estimatedTimes.images
        });
        
        imagePaths = await generateImages(jobId, script, data.numberOfImages, (current, total) => {
        const elapsed = Math.floor((Date.now() - stepStartTime) / 1000);
        const progress = 55 + ((current / total) * 20);
        const timePerImage = current > 0 ? elapsed / current : estimatedTimes.images / total;
        const remainingImages = total - current;
        const estimatedRemaining = Math.floor(timePerImage * remainingImages);
        
        updateJobStatus(jobId, { 
          currentStep: `Generating images (${current}/${total})...`,
          progress,
          partialAssets
        });
        emitProgress(jobId, `Generating images (${current}/${total}, ~${estimatedRemaining}s remaining)...`, progress, false, {
          stepStartTime,
          elapsedSeconds: elapsed,
          estimatedRemainingSeconds: estimatedRemaining
        });
      });
      
      const imagesTime = Math.floor((Date.now() - stepStartTime) / 1000);
      logger.info(`Images generated in ${imagesTime}s`);
      
      // Copy images to output folder and upload to Firebase
      const imageFilenames: string[] = [];
      const imageUrls: string[] = [];
      for (let i = 0; i < imagePaths.length; i++) {
        const imageName = `image-${i + 1}.png`;
        const outputImagePath = path.join(outputFolder, imageName);
        fs.copyFileSync(imagePaths[i], outputImagePath);
        imageFilenames.push(imageName);
        logger.info(`Image ${i + 1} copied to ${outputImagePath}`);
        
        // Upload to Firebase Storage
        try {
          const imageUrl = await StorageService.uploadFile(
            outputImagePath,
            data.userId || 'anonymous',
            jobId,
            imageName
          );
          imageUrls.push(imageUrl);
          logger.info(`Image ${i + 1} uploaded to Firebase Storage`);
          
          // Clean up temp file
          StorageService.cleanupLocalFile(imagePaths[i]);
        } catch (uploadError: any) {
          logger.error(`Failed to upload image ${i + 1} to Firebase:`, uploadError);
          imageUrls.push(''); // Empty URL on failure
        }
      }
      
      partialAssets.images = { 
        status: 'success', 
        paths: imageFilenames, 
        urls: imageUrls,
        count: imagePaths.length 
      };
      
      // Emit images generated event with filenames
      emitImagesGenerated(jobId, imageFilenames);
      } catch (error: any) {
        logger.error(`Image generation failed for job ${jobId}:`, error);
        partialAssets.images = { status: 'failed', error: error.message };
        hasAnyFailure = true;
        emitProgress(jobId, `⚠️ Image generation failed: ${error.message}. Continuing with other assets...`, 55, true);
      }
    } else {
      logger.info(`Skipping image generation for job ${jobId} (user opted out)`);
      partialAssets.images = { status: 'skipped' };
    }
    
    // Step 5: Generate title and tags (conditional)
    stepStartTime = Date.now();
    let titleTags: { titles: string[]; tags: string[] } | undefined;
    if (genOptions.generateTitleTags) {
      try {
        updateJobStatus(jobId, { 
          currentStep: 'Generating YouTube title and tags...',
          progress: 76,
          partialAssets
        });
        emitProgress(jobId, 'Generating YouTube title and tags...', 76, false, {
          stepStartTime
        });
        
        titleTags = await generateTitleAndTags(script, data.templateId);
        
        const titleTagsTime = Math.floor((Date.now() - stepStartTime) / 1000);
        logger.info(`Title and tags generated in ${titleTagsTime}s`);
        
        // Save to local file
        const titleTagsPath = path.join(outputFolder, 'title-tags.json');
        fs.writeFileSync(titleTagsPath, JSON.stringify(titleTags, null, 2), 'utf-8');
        logger.info(`Title and tags saved to ${titleTagsPath}`);
        
        // Upload to Firebase Storage
        try {
          const titleTagsUrl = await StorageService.uploadFile(
            titleTagsPath,
            data.userId || 'anonymous',
            jobId,
            'title-tags.json'
          );
          partialAssets.titleTags = { status: 'success', path: 'title-tags.json', url: titleTagsUrl, ...titleTags };
          logger.info(`Title-tags uploaded to Firebase Storage`);
        } catch (uploadError: any) {
          logger.error(`Failed to upload title-tags to Firebase:`, uploadError);
          partialAssets.titleTags = { status: 'success', path: 'title-tags.json', uploadFailed: true, ...titleTags };
        }
        
        // Emit socket event to frontend
        emitTitleTagsGenerated(jobId, titleTags.titles, titleTags.tags);
      } catch (error: any) {
        logger.error(`Title/tags generation failed for job ${jobId}:`, error);
        partialAssets.titleTags = { status: 'failed', error: error.message };
        hasAnyFailure = true;
        emitProgress(jobId, `⚠️ Title/tags generation failed: ${error.message}. Continuing with other assets...`, 76, true);
      }
    } else {
      logger.info(`Skipping title/tags generation for job ${jobId} (user opted out)`);
      partialAssets.titleTags = { status: 'skipped' };
    }
    
    // Step 6: Generate Veo videos (optional)
    let videoPaths: string[] = [];
    if (genOptions.generateVideos && data.options.generateVeoVideos && data.numberOfVideos && data.numberOfVideos > 0) {
      stepStartTime = Date.now();
      try {
        updateJobStatus(jobId, { 
          currentStep: `Generating Veo videos (0/${data.numberOfVideos})...`,
          progress: 70,
          partialAssets
        });
        emitProgress(jobId, 'Generating Veo 3.1 videos...', 70, false, {
          stepStartTime
        });
        
        // Generate video prompts from script
        const videoPrompts = await generateImagePrompts(script, data.numberOfVideos);
        
        // Use existing images if we have enough, otherwise use first few images
        const imagePathsForVideos = imagePaths.slice(0, data.numberOfVideos);
        
        videoPaths = await generateMultipleVeoVideos(
          jobId,
          imagePathsForVideos,
          videoPrompts,
          {
            aspectRatio: data.options.veoAspectRatio,
            resolution: data.options.veoResolution,
            durationSeconds: 8
          },
          (current, total) => {
            const elapsed = Math.floor((Date.now() - stepStartTime) / 1000);
            const progress = 70 + ((current / total) * 10);
            updateJobStatus(jobId, { 
              currentStep: `Generating Veo videos (${current}/${total})...`,
              progress,
              partialAssets
            });
            emitProgress(jobId, `Generating Veo videos (${current}/${total})...`, progress, false, {
              stepStartTime,
              elapsedSeconds: elapsed
            });
          }
        );
        
        const videosTime = Math.floor((Date.now() - stepStartTime) / 1000);
        logger.info(`Veo videos generated in ${videosTime}s`);
        
        // Copy Veo videos immediately
        const videoFilenames: string[] = [];
        for (let i = 0; i < videoPaths.length; i++) {
          const videoName = `veo-video-${i + 1}.mp4`;
          const outputVideoPath = path.join(outputFolder, videoName);
          fs.copyFileSync(videoPaths[i], outputVideoPath);
          videoFilenames.push(videoName);
          logger.info(`Veo video ${i + 1} copied to ${outputVideoPath}`);
        }
        
        partialAssets.videos = { status: 'success', paths: videoFilenames, count: videoPaths.length };
      } catch (error: any) {
        logger.error(`Veo video generation failed for job ${jobId}:`, error);
        partialAssets.videos = { status: 'failed', error: error.message };
        hasAnyFailure = true;
        emitProgress(jobId, `⚠️ Veo video generation failed: ${error.message}. Continuing...`, 70, true);
      }
    }
    
    // Step 7: Thumbnail setup (user can create later via generator)
    if (genOptions.generateThumbnail && data.options.generateThumbnail) {
      // Mark thumbnail as completed but without a path (user will create it later)
      partialAssets.thumbnail = { 
        status: 'success'
      };
      logger.info(`Thumbnail marked for later creation via generator`);
    }
    
    // Step 7: Save script to output folder (in case it wasn't saved yet)
    stepStartTime = Date.now();
    updateJobStatus(jobId, { 
      currentStep: 'Organizing files...',
      progress: 85,
      partialAssets
    });
    emitProgress(jobId, 'Organizing files...', 85, false, {
      stepStartTime
    });
    
    // Save script to file (in case it wasn't saved earlier)
    const scriptPath = path.join(outputFolder, 'script.txt');
    if (!fs.existsSync(scriptPath)) {
      fs.writeFileSync(scriptPath, script, 'utf-8');
      logger.info(`Script saved to ${scriptPath}`);
    }
    
    // Create a metadata file with information
    const metadata = {
      jobId,
      generatedAt: new Date().toISOString(),
      status: hasAnyFailure ? 'partial' : 'completed',
      config: {
        sourceType: data.sourceType,
        videoLength: data.videoLength,
        genre: data.genre,
        voice: data.voice,
        numberOfImages: data.numberOfImages,
        numberOfVideos: data.numberOfVideos,
        platform: data.platform,
        options: data.options
      },
      partialAssets: partialAssets
    };
    
    const metadataPath = path.join(outputFolder, 'metadata.json');
    fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2), 'utf-8');
    logger.info(`Metadata saved to ${metadataPath}`);
    
    // Complete or Partial Success
    const totalTime = Math.floor((Date.now() - jobStartTime) / 1000);
    const totalMinutes = Math.floor(totalTime / 60);
    const totalSeconds = totalTime % 60;
    
    const finalStatus = hasAnyFailure ? 'partial' : 'completed';
    let statusMessage = hasAnyFailure 
      ? `Partially completed in ${totalMinutes}m ${totalSeconds}s. Some assets may have failed.`
      : `Completed in ${totalMinutes}m ${totalSeconds}s!`;
    
    updateJobStatus(jobId, { 
      status: finalStatus,
      currentStep: statusMessage,
      progress: 100,
      downloadUrl: `/api/video/download-assets/${jobId}`,
      folderPath: outputFolder,
      partialAssets
    });
    emitProgress(jobId, statusMessage, 100, false, {
      elapsedSeconds: totalTime
    });
    
    emitVideoComplete(jobId, `/api/video/${jobId}/download-assets`);
    
    // Clean up stored job data
    jobDataStore.delete(jobId);
    
    logger.info(`Asset generation ${finalStatus} for job ${jobId} in ${totalTime}s`);
  } catch (error: any) {
    logger.error(`Asset generation failed for job ${jobId}:`, error);
    
    // Even on complete failure, save what we have
    const metadata = {
      jobId,
      generatedAt: new Date().toISOString(),
      status: 'failed',
      error: error.message,
      partialAssets: partialAssets
    };
    
    const outputFolder = path.join(__dirname, '..', '..', 'outputs', jobId);
    const metadataPath = path.join(outputFolder, 'metadata.json');
    try {
      fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2), 'utf-8');
    } catch (metaError) {
      logger.error(`Failed to save metadata on error:`, metaError);
    }
    
    updateJobStatus(jobId, { 
      status: 'failed',
      error: error.message,
      progress: 0,
      partialAssets,
      downloadUrl: `/api/video/download-assets/${jobId}`, // Allow downloading partial assets
      folderPath: outputFolder
    });
    emitProgress(jobId, `Failed: ${error.message}`, 0, true);
    emitError(jobId, error.message);
    
    throw error;
  }
};

