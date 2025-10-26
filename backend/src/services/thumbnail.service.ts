import { createCanvas, loadImage } from 'canvas';
import { GoogleGenAI } from '@google/genai';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import logger from '../utils/logger';

const genai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

export const generateThumbnail = async (
  jobId: string,
  script: string
): Promise<string> => {
  try {
    logger.info(`Generating thumbnail with Gemini Nano Banana for job ${jobId}`);
    
    const outputPath = path.join(__dirname, '..', '..', 'outputs', `${jobId}-thumbnail.png`);
    
    // Extract title from script (first line or generate one)
    const title = extractTitle(script);
    
    // Generate two portrait images for split thumbnail using Nano Banana
    const leftImagePrompt = `Portrait photo of a person with a serious, concerned expression. Photorealistic, dramatic lighting, crime documentary style, professional photography`;
    const rightImagePrompt = `Portrait photo showing intensity and emotion, different perspective, dramatic shadows, photorealistic, crime documentary style, professional photography`;
    
    logger.info('Generating thumbnail images with Nano Banana...');
    
    const [leftImage, rightImage] = await Promise.all([
      generateThumbnailImage(leftImagePrompt),
      generateThumbnailImage(rightImagePrompt)
    ]);
    
    // Create thumbnail composition
    const canvas = createCanvas(1920, 1080);
    const ctx = canvas.getContext('2d');
    
    // Load and draw left image
    const leftImg = await loadImage(leftImage);
    ctx.drawImage(leftImg, 0, 0, 960, 1080);
    
    // Load and draw right image
    const rightImg = await loadImage(rightImage);
    ctx.drawImage(rightImg, 960, 0, 960, 1080);
    
    // Draw white divider line
    ctx.fillStyle = 'white';
    ctx.fillRect(955, 0, 10, 1080);
    
    // Add text overlay background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 900, 1920, 180);
    
    // Draw title text
    ctx.fillStyle = 'white';
    ctx.font = 'bold 72px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Text with stroke for better visibility
    ctx.strokeStyle = 'black';
    ctx.lineWidth = 4;
    ctx.strokeText(title.toUpperCase(), 960, 990);
    ctx.fillText(title.toUpperCase(), 960, 990);
    
    // Save thumbnail
    const buffer = canvas.toBuffer('image/png');
    fs.writeFileSync(outputPath, buffer);
    
    logger.info(`Thumbnail generated: ${outputPath}`);
    return outputPath;
  } catch (error: any) {
    logger.error('Error generating thumbnail with Gemini:', error);
    throw new Error(`Thumbnail generation failed: ${error.message}`);
  }
};

const generateThumbnailImage = async (prompt: string): Promise<Buffer> => {
  try {
    const result = await genai.models.generateImages({
      model: 'gemini-2.5-flash-image',
      prompt: prompt,
      config: {
        numberOfImages: 1,
        aspectRatio: '9:16' // Portrait for split thumbnail
      }
    });
    
    if (!result.images || result.images.length === 0) {
      throw new Error('No image returned from Gemini Nano Banana');
    }
    
    const imageData = result.images[0];
    
    if (imageData.bytesBase64Encoded) {
      return Buffer.from(imageData.bytesBase64Encoded, 'base64');
    } else if (imageData.url) {
      const response = await axios.get(imageData.url, { responseType: 'arraybuffer' });
      return Buffer.from(response.data);
    } else if (imageData.data) {
      return Buffer.from(imageData.data);
    }
    
    throw new Error('Unknown image data format from Gemini');
  } catch (error: any) {
    logger.error('Error generating thumbnail image with Gemini:', error);
    throw error;
  }
};

const extractTitle = (script: string): string => {
  // Try to extract a compelling title from the script
  const firstSentence = script.split(/[.!?]/)[0];
  
  if (firstSentence.length > 50) {
    return 'LIFE IN PRISON';
  }
  
  return firstSentence.substring(0, 50);
};
