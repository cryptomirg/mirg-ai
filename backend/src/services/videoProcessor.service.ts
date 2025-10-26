import { updateJobStatus } from './queue.service';
import { extractTranscript } from './youtube.service';
import { generateScript, generateImagePrompts } from './script.service';
import { generateVoiceover } from './voice.service';
import { generateImages } from './image.service';
import { generateThumbnail } from './thumbnail.service';
import { generateMultipleVeoVideos } from './veo.service';
import { emitProgress, emitScriptGenerated, emitImagesGenerated, emitAudioGenerated, emitVideoComplete, emitError } from './socket.service';
import { getEstimatedTimes } from './estimations.service';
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
          customInstructions: data.customInstructions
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
      
      // Save script immediately
      const scriptPath = path.join(outputFolder, 'script.txt');
      fs.writeFileSync(scriptPath, script, 'utf-8');
      partialAssets.script = { status: 'success', path: 'script.txt' };
      logger.info(`Script saved to ${scriptPath}`);
      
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
export const continueAfterScriptApproval = async (jobId: string, approvedScript: string) => {
  const jobStartTime = Date.now();
  
  // Initialize partial assets tracking
  const partialAssets: any = {
    script: { status: 'success', path: 'script.txt' }, // Script already generated
    audio: { status: 'failed' },
    images: { status: 'failed' },
    thumbnail: { status: 'failed' },
    videos: { status: 'failed' }
  };
  
  let hasAnyFailure = false;
  
  try {
    // Retrieve stored job data
    const data = jobDataStore.get(jobId);
    if (!data) {
      throw new Error('Job data not found - cannot continue');
    }
    
    logger.info(`Continuing asset generation for job ${jobId} with approved script`);
    
    updateJobStatus(jobId, { 
      status: 'processing',
      currentStep: 'Resuming asset generation...',
      progress: 35,
      partialAssets
    });
    emitProgress(jobId, 'Script approved! Resuming asset generation...', 35, false);
    
    const script = approvedScript;
    const estimatedTimes = getEstimatedTimes(data.videoLength, data.numberOfImages);
    
    // Create output folder if it doesn't exist
    const outputFolder = path.join(__dirname, '..', '..', 'outputs', jobId);
    if (!fs.existsSync(outputFolder)) {
      fs.mkdirSync(outputFolder, { recursive: true });
    }
    
    // Step 3: Generate voiceover
    let stepStartTime = Date.now();
    let audioPath: string | undefined;
    try {
      updateJobStatus(jobId, { 
        currentStep: 'Creating voiceover...',
        progress: 40,
        partialAssets
      });
      emitProgress(jobId, 'Creating voiceover...', 40, false, {
        stepStartTime,
        estimatedRemainingSeconds: estimatedTimes.voice
      });
      
      audioPath = await generateVoiceover(jobId, script, data.voice, (current, total) => {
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
      
      // Copy audio file immediately
      const outputAudioPath = path.join(outputFolder, 'voiceover.mp3');
      fs.copyFileSync(audioPath, outputAudioPath);
      partialAssets.audio = { status: 'success', path: 'voiceover.mp3', duration: voiceTime };
      logger.info(`Audio saved to ${outputAudioPath}`);
      
      // Emit audio generated event
      emitAudioGenerated(jobId, voiceTime);
    } catch (error: any) {
      logger.error(`Voiceover generation failed for job ${jobId}:`, error);
      partialAssets.audio = { status: 'failed', error: error.message };
      hasAnyFailure = true;
      emitProgress(jobId, `⚠️ Voiceover generation failed: ${error.message}. Continuing with other assets...`, 40, true);
    }
    
    // Step 4: Generate images
    stepStartTime = Date.now();
    let imagePaths: string[] = [];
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
      
      // Copy images immediately
      const imageFilenames: string[] = [];
      for (let i = 0; i < imagePaths.length; i++) {
        const imageName = `image-${i + 1}.png`;
        const outputImagePath = path.join(outputFolder, imageName);
        fs.copyFileSync(imagePaths[i], outputImagePath);
        imageFilenames.push(imageName);
        logger.info(`Image ${i + 1} copied to ${outputImagePath}`);
      }
      
      partialAssets.images = { status: 'success', paths: imageFilenames, count: imagePaths.length };
      
      // Emit images generated event with filenames
      emitImagesGenerated(jobId, imageFilenames);
    } catch (error: any) {
      logger.error(`Image generation failed for job ${jobId}:`, error);
      partialAssets.images = { status: 'failed', error: error.message };
      hasAnyFailure = true;
      emitProgress(jobId, `⚠️ Image generation failed: ${error.message}. Continuing with other assets...`, 55, true);
    }
    
    // Step 5: Generate Veo videos (optional)
    let videoPaths: string[] = [];
    if (data.options.generateVeoVideos && data.numberOfVideos && data.numberOfVideos > 0) {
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
    
    // Step 6: Generate thumbnail (optional)
    let thumbnailPath;
    if (data.options.generateThumbnail) {
      stepStartTime = Date.now();
      try {
        updateJobStatus(jobId, { 
          currentStep: 'Creating thumbnail...',
          progress: 80,
          partialAssets
        });
        emitProgress(jobId, 'Creating thumbnail...', 80, false, {
          stepStartTime,
          estimatedRemainingSeconds: estimatedTimes.thumbnail
        });
        
        thumbnailPath = await generateThumbnail(jobId, script);
        
        const thumbnailTime = Math.floor((Date.now() - stepStartTime) / 1000);
        logger.info(`Thumbnail generated in ${thumbnailTime}s`);
        
        // Copy thumbnail immediately
        const outputThumbnailPath = path.join(outputFolder, 'thumbnail.png');
        fs.copyFileSync(thumbnailPath, outputThumbnailPath);
        partialAssets.thumbnail = { status: 'success', path: 'thumbnail.png' };
        logger.info(`Thumbnail copied to ${outputThumbnailPath}`);
      } catch (error: any) {
        logger.error(`Thumbnail generation failed for job ${jobId}:`, error);
        partialAssets.thumbnail = { status: 'failed', error: error.message };
        hasAnyFailure = true;
        emitProgress(jobId, `⚠️ Thumbnail generation failed: ${error.message}. Continuing...`, 80, true);
      }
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
    const statusMessage = hasAnyFailure 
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

