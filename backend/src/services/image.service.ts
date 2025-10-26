import { GoogleGenAI } from '@google/genai';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { generateImagePrompts } from './script.service';
import logger from '../utils/logger';

const genai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

// List available models on startup
(async () => {
  try {
    const models = await genai.models.list();
    logger.info('Available Gemini models:');
    models.forEach((model: any) => {
      logger.info(`  - ${model.name || model.id || model}`);
    });
  } catch (error) {
    logger.warn('Could not list Gemini models:', error);
  }
})();

export const generateImages = async (
  jobId: string,
  script: string,
  count: number,
  progressCallback?: (current: number, total: number) => void
): Promise<string[]> => {
  try {
    logger.info(`Generating ${count} images with Gemini Nano Banana for job ${jobId}`);
    
    // Generate image prompts using Claude
    const prompts = await generateImagePrompts(script, count);
    
    const imagePaths: string[] = [];
    
    for (let i = 0; i < prompts.length; i++) {
      logger.info(`Generating image ${i + 1}/${count}: ${prompts[i].substring(0, 50)}...`);
      
      try {
        const imageBuffer = await generateImageWithGemini(prompts[i]);
        
        const imagePath = path.join(__dirname, '..', '..', 'temp', `${jobId}-image-${i}.png`);
        fs.writeFileSync(imagePath, imageBuffer);
        imagePaths.push(imagePath);
        
        if (progressCallback) {
          progressCallback(i + 1, count);
        }
        
        // Small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (imageError: any) {
        logger.error(`Error generating image ${i + 1}:`, imageError);
        logger.warn(`Skipping image ${i + 1} due to error`);
      }
    }
    
    if (imagePaths.length === 0) {
      throw new Error('No images were generated successfully');
    }
    
    logger.info(`Generated ${imagePaths.length} images with Gemini Nano Banana`);
    return imagePaths;
  } catch (error: any) {
    logger.error('Error generating images with Gemini:', error);
    throw new Error(`Image generation failed: ${error.message}`);
  }
};

const generateImageWithGemini = async (prompt: string): Promise<Buffer> => {
  try {
    logger.info('Calling Gemini 2.5 Flash Image (Nano Banana) for image generation...');
    
    // Enhanced prompt for cinematic documentary style
    const enhancedPrompt = `${prompt}. Photorealistic, cinematic lighting, documentary photography style, high detail, professional quality.`;
    
    // Use generate_content with gemini-2.5-flash-image (as per official docs)
    const response = await genai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: [enhancedPrompt],
      config: {
        responseModalities: ['Image'], // Only return images, no text
        imageConfig: {
          aspectRatio: '16:9' // Documentary aspect ratio
        }
      }
    });
    
    // Extract image from response.candidates[0].content.parts
    if (!response.candidates || response.candidates.length === 0) {
      throw new Error('No candidates returned from Gemini');
    }
    
    const parts = response.candidates[0].content.parts;
    if (!parts || parts.length === 0) {
      throw new Error('No parts in response');
    }
    
    // Find the first part with inline_data (image data)
    const imagePart = parts.find((part: any) => part.inlineData !== undefined);
    
    if (!imagePart || !imagePart.inlineData || !imagePart.inlineData.data) {
      throw new Error('No image data found in response parts');
    }
    
    logger.info('✓ Successfully generated image with Gemini 2.5 Flash Image');
    
    // The data is base64 encoded
    return Buffer.from(imagePart.inlineData.data, 'base64');
    
  } catch (error: any) {
    logger.error('Error calling Gemini 2.5 Flash Image:', error.message || error);
    throw error;
  }
};

