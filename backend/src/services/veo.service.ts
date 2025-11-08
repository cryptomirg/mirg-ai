import { GoogleGenerativeAI } from '@google/generative-ai';
import logger from '../utils/logger';
import fs from 'fs';
import path from 'path';
import axios from 'axios';

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY || process.env.GEMINI_API_KEY || '');

interface VeoGenerationConfig {
  aspectRatio?: '16:9' | '9:16';
  resolution?: '720p' | '1080p';
  durationSeconds?: 4 | 6 | 8;
  negativePrompt?: string;
  personGeneration?: 'allow_all' | 'allow_adult' | 'dont_allow';
}

export const generateVeoVideo = async (
  jobId: string,
  imagePrompt: string,
  imageBuffer: Buffer,
  config: VeoGenerationConfig = {},
  onProgress?: (current: number, total: number) => void
): Promise<string> => {
  try {
    logger.info(`Generating Veo video for job ${jobId}`);

    // Default configuration
    const veoConfig = {
      aspectRatio: config.aspectRatio || '16:9',
      resolution: config.resolution || '720p',
      durationSeconds: config.durationSeconds || 8,
      personGeneration: config.personGeneration || 'allow_all',
      ...config
    };

    // For the Veo API, we'll need to use the REST API directly
    // Since the @google/generative-ai package doesn't have full Veo support yet
    const apiKey = process.env.GOOGLE_AI_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GOOGLE_AI_API_KEY or GEMINI_API_KEY not found in environment variables');
    }

    // Convert image buffer to base64
    const imageBase64 = imageBuffer.toString('base64');

    // Start video generation operation
    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/veo-3.1-generate-preview:generateVideos?key=${apiKey}`,
      {
        prompt: imagePrompt,
        image: {
          data: imageBase64
        },
        config: {
          aspectRatio: veoConfig.aspectRatio,
          resolution: veoConfig.resolution,
          durationSeconds: veoConfig.durationSeconds,
          personGeneration: veoConfig.personGeneration,
          negativePrompt: veoConfig.negativePrompt
        }
      },
      {
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );

    const operationName = response.data.name;
    logger.info(`Veo operation started: ${operationName}`);

    // Poll for completion
    let operationDone = false;
    let attempts = 0;
    const maxAttempts = 60; // 10 minutes max (10 second intervals)
    let videoData: any = null;

    while (!operationDone && attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 10000)); // Wait 10 seconds
      attempts++;

      if (onProgress) {
        onProgress(attempts, maxAttempts);
      }

      // Get operation status
      const statusResponse = await axios.get(
        `https://generativelanguage.googleapis.com/v1beta/${operationName}?key=${apiKey}`
      );

      operationDone = statusResponse.data.done || false;

      if (operationDone) {
        if (statusResponse.data.error) {
          throw new Error(`Veo generation failed: ${statusResponse.data.error.message}`);
        }

        videoData = statusResponse.data.response;
        logger.info('Veo video generation completed');
      } else {
        logger.info(`Veo operation in progress... (attempt ${attempts}/${maxAttempts})`);
      }
    }

    if (!operationDone) {
      throw new Error('Veo video generation timed out after 10 minutes');
    }

    // Download the generated video
    const generatedVideo = videoData.generatedVideos[0];
    const videoUri = generatedVideo.video.uri;

    // Download video file
    const videoResponse = await axios.get(
      `https://generativelanguage.googleapis.com/v1beta/${videoUri}?key=${apiKey}`,
      {
        responseType: 'arraybuffer'
      }
    );

    // Save video to temp folder
    const outputPath = path.join(__dirname, '..', '..', 'temp', `${jobId}-veo-video.mp4`);
    fs.writeFileSync(outputPath, Buffer.from(videoResponse.data));

    logger.info(`Veo video saved to ${outputPath}`);
    return outputPath;

  } catch (error: any) {
    logger.error('Error generating Veo video:', error);
    throw new Error(`Veo video generation failed: ${error.message}`);
  }
};

export const generateMultipleVeoVideos = async (
  jobId: string,
  imagePaths: string[],
  imagePrompts: string[],
  config: VeoGenerationConfig = {},
  onProgress?: (current: number, total: number) => void
): Promise<string[]> => {
  const videoPaths: string[] = [];

  for (let i = 0; i < imagePaths.length; i++) {
    logger.info(`Generating Veo video ${i + 1}/${imagePaths.length}`);

    // Read image file
    const imageBuffer = fs.readFileSync(imagePaths[i]);

    // Generate video from image
    const videoPath = await generateVeoVideo(
      `${jobId}-${i}`,
      imagePrompts[i] || 'Animate this image',
      imageBuffer,
      config,
      (current, total) => {
        // Report overall progress
        const overallProgress = i + (current / total);
        if (onProgress) {
          onProgress(Math.floor(overallProgress), imagePaths.length);
        }
      }
    );

    videoPaths.push(videoPath);
  }

  return videoPaths;
};

