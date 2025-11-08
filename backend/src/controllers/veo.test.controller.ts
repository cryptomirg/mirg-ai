import { Request, Response } from 'express';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import logger from '../utils/logger';

export const testVeoGeneration = async (req: Request, res: Response) => {
  try {
    const { prompt } = req.body;
    
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    logger.info(`Testing Veo generation with prompt: ${prompt}`);

    const apiKey = process.env.GOOGLE_AI_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: 'GOOGLE_AI_API_KEY or GEMINI_API_KEY not found in environment variables' });
    }

    const testId = uuidv4();

    // Start video generation operation (text-to-video, no image)
    logger.info('Calling Veo API...');
    logger.info(`API Key (first 10 chars): ${apiKey.substring(0, 10)}...`);
    logger.info(`Using endpoint: https://generativelanguage.googleapis.com/v1beta/models/veo-3.1-generate-preview:generateVideos`);
    
    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/veo-3.1-generate-preview:generateVideos?key=${apiKey}`,
      {
        prompt: prompt,
        config: {
          aspectRatio: '16:9',
          resolution: '720p',
          durationSeconds: 8,
          personGeneration: 'allow_all'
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

      logger.info(`Polling attempt ${attempts}/${maxAttempts}...`);

      // Get operation status
      const statusResponse = await axios.get(
        `https://generativelanguage.googleapis.com/v1beta/${operationName}?key=${apiKey}`
      );

      operationDone = statusResponse.data.done || false;

      if (operationDone) {
        if (statusResponse.data.error) {
          logger.error('Veo generation error:', statusResponse.data.error);
          return res.status(500).json({ 
            error: 'Veo generation failed', 
            details: statusResponse.data.error 
          });
        }

        videoData = statusResponse.data.response;
        logger.info('Veo video generation completed!');
      }
    }

    if (!operationDone) {
      return res.status(408).json({ error: 'Veo video generation timed out after 10 minutes' });
    }

    // Download the generated video
    const generatedVideo = videoData.generatedVideos[0];
    const videoUri = generatedVideo.video.uri;

    logger.info(`Downloading video from: ${videoUri}`);

    // Download video file
    const videoResponse = await axios.get(
      `https://generativelanguage.googleapis.com/v1beta/${videoUri}?key=${apiKey}`,
      {
        responseType: 'arraybuffer'
      }
    );

    // Save video to outputs folder
    const outputPath = path.join(__dirname, '..', '..', 'outputs', `veo-test-${testId}.mp4`);
    fs.writeFileSync(outputPath, Buffer.from(videoResponse.data));

    logger.info(`Veo test video saved to ${outputPath}`);

    res.json({ 
      success: true,
      message: 'Video generated successfully!',
      downloadUrl: `/outputs/veo-test-${testId}.mp4`,
      videoId: testId
    });

  } catch (error: any) {
    logger.error('Error in Veo test generation:', {
      message: error.message,
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      url: error.config?.url
    });
    
    res.status(500).json({ 
      error: 'Veo test generation failed',
      message: error.message,
      statusCode: error.response?.status,
      statusText: error.response?.statusText,
      details: error.response?.data || null,
      endpoint: error.config?.url
    });
  }
};

