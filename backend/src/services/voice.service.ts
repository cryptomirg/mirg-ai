import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js';
import fs from 'fs';
import path from 'path';
import logger from '../utils/logger';

const client = new ElevenLabsClient({
  apiKey: process.env.ELEVENLABS_API_KEY
});

// ElevenLabs voice IDs (premade voices) with descriptions
const VOICES = {
  'rachel': { id: '21m00Tcm4TlvDq8ikWAM', name: 'Rachel', gender: 'female', description: 'Calm and soothing, ideal for storytelling' },
  'domi': { id: 'AZnzlk1XvdvUeBnXmlld', name: 'Domi', gender: 'female', description: 'Strong and confident voice' },
  'bella': { id: 'EXAVITQu4vr4xnSDxMaL', name: 'Bella', gender: 'female', description: 'Soft and gentle tone' },
  'antoni': { id: 'ErXwobaYiN019PkySvjV', name: 'Antoni', gender: 'male', description: 'Well-rounded and versatile' },
  'elli': { id: 'MF3mGyEYCl7XYWbV9V6O', name: 'Elli', gender: 'male', description: 'Emotional and expressive' },
  'josh': { id: 'TxGEqnHWrfWFTfGW9XjX', name: 'Josh', gender: 'male', description: 'Deep and authoritative' },
  'arnold': { id: 'VR6AewLTigWG4xSOukaG', name: 'Arnold', gender: 'male', description: 'Crisp and clear articulation' },
  'adam': { id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam', gender: 'male', description: 'Deep voice, perfect for documentaries' },
  'sam': { id: 'yoZ06aMxZJJ28mfd3POQ', name: 'Sam', gender: 'male', description: 'Dynamic and engaging' }
};

export interface VoiceInfo {
  id: string;
  name: string;
  gender: string;
  description: string;
  previewUrl?: string;
}

// Get list of available voices with previews
export const getAvailableVoices = async (): Promise<VoiceInfo[]> => {
  try {
    logger.info('Fetching available voices from ElevenLabs');
    
    // Get voices from ElevenLabs API
    const voicesResponse = await client.voices.getAll();
    
    // Map our voice keys to ElevenLabs voices
    const availableVoices: VoiceInfo[] = [];
    
    for (const [key, voiceInfo] of Object.entries(VOICES)) {
      const elevenLabsVoice = voicesResponse.voices.find((v: any) => v.voice_id === voiceInfo.id);
      
      availableVoices.push({
        id: key,
        name: voiceInfo.name,
        gender: voiceInfo.gender,
        description: voiceInfo.description,
        previewUrl: elevenLabsVoice?.previewUrl || undefined
      });
    }
    
    logger.info(`Retrieved ${availableVoices.length} voices`);
    return availableVoices;
  } catch (error: any) {
    logger.error('Error fetching voices from ElevenLabs:', error);
    // Return basic info without preview URLs if API call fails
    return Object.entries(VOICES).map(([key, voiceInfo]) => ({
      id: key,
      name: voiceInfo.name,
      gender: voiceInfo.gender,
      description: voiceInfo.description
    }));
  }
};

// Generate a short preview for a voice
export const generateVoicePreview = async (voiceKey: string): Promise<Buffer> => {
  try {
    const voiceInfo = VOICES[voiceKey as keyof typeof VOICES];
    if (!voiceInfo) {
      throw new Error(`Voice ${voiceKey} not found`);
    }
    
    logger.info(`Generating preview for voice: ${voiceKey}`);
    
    const previewText = "This is a preview of how this voice sounds. Perfect for your video narration.";
    
    const audioResponse = await client.textToSpeech.convert(
      voiceInfo.id,
      {
        text: previewText,
        modelId: 'eleven_multilingual_v2',
        outputFormat: 'mp3_44100_128'
      }
    );
    
    const buffer = await convertToBuffer(audioResponse);
    return buffer;
  } catch (error: any) {
    logger.error(`Error generating voice preview for ${voiceKey}:`, error);
    throw error;
  }
};

export const generateVoiceover = async (
  jobId: string,
  script: string,
  voice: string = 'adam',
  onProgress?: (current: number, total: number) => void
): Promise<string> => {
  try {
    logger.info(`Generating voiceover with ElevenLabs for job ${jobId}, voice: ${voice}`);
    
    const outputPath = path.join(__dirname, '..', '..', 'temp', `${jobId}-audio.mp3`);
    
    // Map generic voice names to ElevenLabs voice IDs
    const voiceId = getVoiceId(voice);
    
    // ElevenLabs has a character limit per request (5000 chars for standard)
    const maxChars = 4500;
    const chunks: string[] = [];
    
    if (script.length <= maxChars) {
      chunks.push(script);
    } else {
      // Split by sentences to keep natural breaks
      const sentences = script.match(/[^.!?]+[.!?]+/g) || [script];
      let currentChunk = '';
      
      for (const sentence of sentences) {
        if ((currentChunk + sentence).length <= maxChars) {
          currentChunk += sentence;
        } else {
          if (currentChunk) chunks.push(currentChunk);
          currentChunk = sentence;
        }
      }
      if (currentChunk) chunks.push(currentChunk);
    }
    
    logger.info(`Split script into ${chunks.length} chunk(s) for TTS`);
    
    // Generate audio for each chunk
    const audioChunks: Buffer[] = [];
    
    for (let i = 0; i < chunks.length; i++) {
      logger.info(`Generating audio chunk ${i + 1}/${chunks.length}`);
      
      if (onProgress) {
        onProgress(i, chunks.length);
      }
      
      try {
        // Use the text_to_speech.convert method as per ElevenLabs docs
        const audioResponse = await client.textToSpeech.convert(
          voiceId,
          {
            text: chunks[i],
            modelId: 'eleven_multilingual_v2',
            outputFormat: 'mp3_44100_128'
          }
        );

        // Convert response to buffer - it might be a ReadableStream or direct buffer
        const buffer = await convertToBuffer(audioResponse);
        audioChunks.push(buffer);
        
        if (onProgress) {
          onProgress(i + 1, chunks.length);
        }
        
        // Small delay to avoid rate limiting
        if (i < chunks.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      } catch (chunkError: any) {
        logger.error(`Error generating chunk ${i + 1}:`, chunkError);
        throw chunkError;
      }
    }
    
    // Combine all chunks
    const combinedBuffer = Buffer.concat(audioChunks);
    fs.writeFileSync(outputPath, combinedBuffer);
    
    logger.info(`Voiceover generated with ElevenLabs: ${outputPath}`);
    return outputPath;
  } catch (error: any) {
    logger.error('Error generating voiceover with ElevenLabs:', error);
    throw new Error(`Voiceover generation failed: ${error.message}`);
  }
};

const getVoiceId = (voiceName: string): string => {
  // Map UI voice names to ElevenLabs voice IDs
  const voiceMap: Record<string, string> = {
    'onyx': VOICES.adam.id,        // Deep male
    'echo': VOICES.josh.id,        // Male
    'fable': VOICES.arnold.id,     // British male style
    'alloy': VOICES.antoni.id,     // Neutral
    'nova': VOICES.rachel.id,      // Female
    'shimmer': VOICES.bella.id     // Female
  };
  
  // Also allow direct voice key access (e.g., 'adam', 'rachel')
  const voiceKey = voiceName.toLowerCase();
  if (VOICES[voiceKey as keyof typeof VOICES]) {
    return VOICES[voiceKey as keyof typeof VOICES].id;
  }
  
  return voiceMap[voiceKey] || VOICES.adam.id;
};

const convertToBuffer = async (response: any): Promise<Buffer> => {
  try {
    // ElevenLabs SDK might return different types
    if (Buffer.isBuffer(response)) {
      return response;
    }
    
    // If it's a ReadableStream (web streams)
    if (response && typeof response.getReader === 'function') {
      const reader = response.getReader();
      const chunks: Uint8Array[] = [];
      
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
      }
      
      return Buffer.concat(chunks.map(chunk => Buffer.from(chunk)));
    }
    
    // If it's a Node.js stream
    if (response && typeof response.on === 'function') {
      return new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: any) => chunks.push(Buffer.from(chunk)));
        response.on('error', reject);
        response.on('end', () => resolve(Buffer.concat(chunks)));
      });
    }
    
    // If it's async iterable
    if (response && typeof response[Symbol.asyncIterator] === 'function') {
      const chunks: Buffer[] = [];
      for await (const chunk of response) {
        chunks.push(Buffer.from(chunk));
      }
      return Buffer.concat(chunks);
    }
    
    throw new Error('Unknown response type from ElevenLabs');
  } catch (error: any) {
    logger.error('Error converting ElevenLabs response to buffer:', error);
    throw error;
  }
};

// Test function for debugging ElevenLabs
export const testElevenLabsVoice = async (
  text: string,
  voice: string = 'adam'
): Promise<string> => {
  try {
    logger.info(`Testing ElevenLabs with voice: ${voice}`);
    
    const outputPath = path.join(__dirname, '..', '..', 'outputs', 'test-audio.mp3');
    const voiceId = getVoiceId(voice);
    
    logger.info(`Using voice ID: ${voiceId}`);
    logger.info(`Generating audio for text: "${text.substring(0, 50)}..."`);
    
    const audioResponse = await client.textToSpeech.convert(
      voiceId,
      {
        text: text,
        modelId: 'eleven_multilingual_v2',
        outputFormat: 'mp3_44100_128'
      }
    );
    
    logger.info(`Received response from ElevenLabs, type: ${typeof audioResponse}`);
    
    const buffer = await convertToBuffer(audioResponse);
    
    logger.info(`Converted to buffer, size: ${buffer.length} bytes`);
    
    fs.writeFileSync(outputPath, buffer);
    
    logger.info(`Test audio saved to: ${outputPath}`);
    return outputPath;
  } catch (error: any) {
    logger.error('Error in ElevenLabs test:', error);
    throw error;
  }
};
