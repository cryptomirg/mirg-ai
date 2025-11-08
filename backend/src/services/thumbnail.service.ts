import { createCanvas, loadImage } from 'canvas';
import { GoogleGenAI } from '@google/genai';
import Anthropic from '@anthropic-ai/sdk';
import fs from 'fs';
import path from 'path';
import logger from '../utils/logger';

const genai = new GoogleGenAI({
  apiKey: process.env.GOOGLE_AI_API_KEY || process.env.GEMINI_API_KEY
});

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// New function: Generate thumbnail from approved prompt
export const generateThumbnailFromPrompt = async (
  jobId: string,
  prompt: string,
  script: string
): Promise<string> => {
  try {
    logger.info(`Generating thumbnail with Gemini Nano Banana for job ${jobId}`);
    
    const outputFolder = path.join(__dirname, '..', '..', 'outputs', jobId);
    const outputPath = path.join(outputFolder, 'thumbnail.png');
    
    // Extract title from script
    const title = extractTitle(script);
    
    logger.info(`Using thumbnail prompt: ${prompt.substring(0, 100)}...`);
    
    // Generate the thumbnail image using Nano Banana
    logger.info('Generating thumbnail image with Nano Banana (Gemini 2.5 Flash Image)...');
    const thumbnailImage = await generateThumbnailImage(prompt);
    
    // Create thumbnail composition with text overlay
    const canvas = createCanvas(1280, 720); // 16:9 horizontal
    const ctx = canvas.getContext('2d');
    
    // Load and draw the generated image
    const img = await loadImage(thumbnailImage);
    ctx.drawImage(img, 0, 0, 1280, 720);
    
    // Add text overlay background (bottom third)
    const gradient = ctx.createLinearGradient(0, 520, 0, 720);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0.85)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 520, 1280, 200);
    
    // Draw title text
    ctx.fillStyle = 'white';
    ctx.font = 'bold 52px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Wrap text if too long
    const maxWidth = 1200;
    const words = title.toUpperCase().split(' ');
    let line = '';
    const lines: string[] = [];
    
    for (const word of words) {
      const testLine = line + word + ' ';
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && line !== '') {
        lines.push(line);
        line = word + ' ';
      } else {
        line = testLine;
      }
    }
    lines.push(line);
    
    // Draw text with stroke for better visibility
    ctx.strokeStyle = 'black';
    ctx.lineWidth = 3;
    const lineHeight = 60;
    const startY = 620 - ((lines.length - 1) * lineHeight / 2);
    
    lines.forEach((line, i) => {
      const y = startY + (i * lineHeight);
      ctx.strokeText(line.trim(), 640, y);
      ctx.fillText(line.trim(), 640, y);
    });
    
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

// Legacy function kept for backward compatibility
export const generateThumbnail = async (
  jobId: string,
  script: string,
  customPrompt?: string
): Promise<string> => {
  // Generate prompt if not provided
  const prompt = customPrompt || await generateThumbnailPrompt(script);
  // Generate thumbnail from prompt
  return generateThumbnailFromPrompt(jobId, prompt, script);
};

// Export this function for separate use
export const generateThumbnailPrompt = async (script: string, title?: string): Promise<string> => {
  try {
    // Extract title if not provided
    const thumbnailTitle = title || extractTitle(script);
    
    const message = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 300,
      messages: [{
        role: 'user',
        content: `Based on this video script, create a SINGLE detailed image generation prompt for a YouTube thumbnail.

SCRIPT: ${script.substring(0, 1000)}

TITLE: ${thumbnailTitle}

Requirements:
- Create ONE compelling, eye-catching thumbnail prompt
- Should be photorealistic, dramatic, and attention-grabbing
- Include specific visual elements, lighting, mood, and composition
- Must be appropriate for YouTube (no graphic violence/gore)
- Should match the tone and content of the script
- Aim for cinematic, documentary style
- NO text or words in the image

Return ONLY the image prompt, nothing else.`
      }]
    });

    const promptText = message.content[0].type === 'text' ? message.content[0].text : '';
    return promptText.trim();
  } catch (error: any) {
    logger.error('Error generating thumbnail prompt with Claude:', error);
    // Fallback to generic prompt
    return 'Dramatic, cinematic scene with intense lighting, photorealistic, professional documentary style, high detail, emotional impact, mysterious atmosphere';
  }
};

const generateThumbnailImage = async (prompt: string): Promise<Buffer> => {
  try {
    logger.info('Calling Gemini 2.5 Flash Image (Nano Banana) for thumbnail generation...');
    
    // Enhanced prompt for cinematic documentary style
    const enhancedPrompt = `${prompt}. Photorealistic, cinematic lighting, dramatic composition, high detail, professional quality, 16:9 horizontal format.`;
    
    // Use generate_content with gemini-2.5-flash-image
    const response = await genai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: [enhancedPrompt],
      config: {
        responseModalities: ['Image']
      }
    });
    
    // Extract image from response
    if (!response.candidates || response.candidates.length === 0) {
      throw new Error('No candidates returned from Gemini');
    }
    
    const parts = response.candidates[0]?.content?.parts;
    if (!parts || parts.length === 0) {
      throw new Error('No parts in response');
    }
    
    // Find the first part with inline_data (image data)
    const imagePart = parts.find((part: any) => part.inlineData !== undefined);
    
    if (!imagePart || !imagePart.inlineData || !imagePart.inlineData.data) {
      throw new Error('No image data found in response parts');
    }
    
    logger.info('✓ Successfully generated thumbnail image with Gemini 2.5 Flash Image');
    
    // The data is base64 encoded
    return Buffer.from(imagePart.inlineData.data, 'base64');
    
  } catch (error: any) {
    logger.error('Error calling Gemini 2.5 Flash Image:', error.message || error);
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

// NEW: Generate thumbnail from custom user prompt (no Claude involved)
export const generateThumbnailFromCustomPrompt = async (
  jobId: string,
  customPrompt: string,
  title?: string
): Promise<string> => {
  try {
    logger.info(`Generating thumbnail from custom prompt for job ${jobId}`);
    
    const outputFolder = path.join(__dirname, '..', '..', 'outputs', jobId);
    if (!fs.existsSync(outputFolder)) {
      fs.mkdirSync(outputFolder, { recursive: true });
    }
    const outputPath = path.join(outputFolder, 'thumbnail.png');
    
    // Use custom prompt directly with Nano Banana
    logger.info('Generating thumbnail image with Nano Banana (Gemini 2.5 Flash Image)...');
    const thumbnailImage = await generateThumbnailImage(customPrompt);
    
    // Create thumbnail composition with text overlay
    const canvas = createCanvas(1280, 720); // 16:9 horizontal
    const ctx = canvas.getContext('2d');
    
    // Load and draw the generated image
    const img = await loadImage(thumbnailImage);
    ctx.drawImage(img, 0, 0, 1280, 720);
    
    // Only add text overlay if title is provided
    if (title) {
      // Add text overlay background (bottom third)
      const gradient = ctx.createLinearGradient(0, 520, 0, 720);
      gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0.85)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 520, 1280, 200);
      
      // Draw title text
      ctx.fillStyle = 'white';
      ctx.font = 'bold 52px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      // Wrap text if too long
      const maxWidth = 1200;
      const words = title.toUpperCase().split(' ');
      let line = '';
      const lines: string[] = [];
      
      for (const word of words) {
        const testLine = line + word + ' ';
        const metrics = ctx.measureText(testLine);
        if (metrics.width > maxWidth && line !== '') {
          lines.push(line);
          line = word + ' ';
        } else {
          line = testLine;
        }
      }
      lines.push(line);
      
      // Draw text with stroke for better visibility
      ctx.strokeStyle = 'black';
      ctx.lineWidth = 3;
      const lineHeight = 60;
      const startY = 620 - ((lines.length - 1) * lineHeight / 2);
      
      lines.forEach((line, i) => {
        const y = startY + (i * lineHeight);
        ctx.strokeText(line.trim(), 640, y);
        ctx.fillText(line.trim(), 640, y);
      });
    }
    
    // Save thumbnail
    const buffer = canvas.toBuffer('image/png');
    fs.writeFileSync(outputPath, buffer);
    
    logger.info(`Thumbnail generated: ${outputPath}`);
    return outputPath;
  } catch (error: any) {
    logger.error('Error generating thumbnail from custom prompt:', error);
    throw new Error(`Thumbnail generation failed: ${error.message}`);
  }
};

// NEW: Process uploaded image into thumbnail
export const generateThumbnailFromUpload = async (
  jobId: string,
  imagePath: string,
  title?: string
): Promise<string> => {
  try {
    logger.info(`Creating thumbnail from uploaded image for job ${jobId}`);
    
    const outputFolder = path.join(__dirname, '..', '..', 'outputs', jobId);
    if (!fs.existsSync(outputFolder)) {
      fs.mkdirSync(outputFolder, { recursive: true });
    }
    const outputPath = path.join(outputFolder, 'thumbnail.png');
    
    // Create thumbnail composition
    const canvas = createCanvas(1280, 720); // 16:9 horizontal
    const ctx = canvas.getContext('2d');
    
    // Load and draw the uploaded image
    const img = await loadImage(imagePath);
    
    // Calculate scaling to fit 1280x720
    const scale = Math.max(1280 / img.width, 720 / img.height);
    const scaledWidth = img.width * scale;
    const scaledHeight = img.height * scale;
    const offsetX = (1280 - scaledWidth) / 2;
    const offsetY = (720 - scaledHeight) / 2;
    
    ctx.drawImage(img, offsetX, offsetY, scaledWidth, scaledHeight);
    
    // Add text overlay if title is provided
    if (title) {
      // Add text overlay background (bottom third)
      const gradient = ctx.createLinearGradient(0, 520, 0, 720);
      gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0.85)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 520, 1280, 200);
      
      // Draw title text
      ctx.fillStyle = 'white';
      ctx.font = 'bold 52px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      // Wrap text if too long
      const maxWidth = 1200;
      const words = title.toUpperCase().split(' ');
      let line = '';
      const lines: string[] = [];
      
      for (const word of words) {
        const testLine = line + word + ' ';
        const metrics = ctx.measureText(testLine);
        if (metrics.width > maxWidth && line !== '') {
          lines.push(line);
          line = word + ' ';
        } else {
          line = testLine;
        }
      }
      lines.push(line);
      
      // Draw text with stroke for better visibility
      ctx.strokeStyle = 'black';
      ctx.lineWidth = 3;
      const lineHeight = 60;
      const startY = 620 - ((lines.length - 1) * lineHeight / 2);
      
      lines.forEach((line, i) => {
        const y = startY + (i * lineHeight);
        ctx.strokeText(line.trim(), 640, y);
        ctx.fillText(line.trim(), 640, y);
      });
    }
    
    // Save thumbnail
    const buffer = canvas.toBuffer('image/png');
    fs.writeFileSync(outputPath, buffer);
    
    logger.info(`Thumbnail created from upload: ${outputPath}`);
    return outputPath;
  } catch (error: any) {
    logger.error('Error creating thumbnail from upload:', error);
    throw new Error(`Thumbnail creation failed: ${error.message}`);
  }
};

// NEW: Auto-generate thumbnail from script (experimental)
export const autoGenerateThumbnail = async (
  jobId: string,
  script: string
): Promise<string> => {
  try {
    logger.info(`Auto-generating thumbnail from script for job ${jobId} (experimental)`);
    
    // First, generate an optimal prompt using Claude
    const generatedPrompt = await generateThumbnailPrompt(script);
    logger.info(`Auto-generated prompt: ${generatedPrompt.substring(0, 100)}...`);
    
    // Then generate thumbnail from that prompt
    return await generateThumbnailFromPrompt(jobId, generatedPrompt, script);
  } catch (error: any) {
    logger.error('Error auto-generating thumbnail:', error);
    throw new Error(`Auto-generation failed: ${error.message}`);
  }
};
