import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js';
import fs from 'fs';
import path from 'path';
import logger from '../utils/logger';

const client = new ElevenLabsClient({
  apiKey: process.env.ELEVENLABS_API_KEY
});

// ElevenLabs voice IDs (premade voices)
const VOICES = {
  'rachel': '21m00Tcm4TlvDq8ikWAM',      // Female, calm
  'domi': 'AZnzlk1XvdvUeBnXmlld',        // Female, strong
  'bella': 'EXAVITQu4vr4xnSDxMaL',       // Female, soft
  'antoni': 'ErXwobaYiN019PkySvjV',      // Male, well-rounded
  'elli': 'MF3mGyEYCl7XYWbV9V6O',        // Male, emotional
  'josh': 'TxGEqnHWrfWFTfGW9XjX',        // Male, deep
  'arnold': 'VR6AewLTigWG4xSOukaG',      // Male, crisp
  'adam': 'pNInz6obpgDQGcFmaJgB',        // Male, deep (good for documentaries)
  'sam': 'yoZ06aMxZJJ28mfd3POQ'          // Male, dynamic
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
            model_id: 'eleven_multilingual_v2',
            output_format: 'mp3_44100_128'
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
    'onyx': VOICES.adam,        // Deep male
    'echo': VOICES.josh,        // Male
    'fable': VOICES.arnold,     // British male style
    'alloy': VOICES.antoni,     // Neutral
    'nova': VOICES.rachel,      // Female
    'shimmer': VOICES.bella     // Female
  };
  
  return voiceMap[voiceName.toLowerCase()] || VOICES.adam;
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

export const getAvailableVoices = () => {
  return [
    { id: 'onyx', name: 'Adam (Deep Male)', description: 'Perfect for documentaries' },
    { id: 'echo', name: 'Josh (Male)', description: 'Deep and engaging' },
    { id: 'fable', name: 'Arnold (Male)', description: 'Crisp and clear' },
    { id: 'alloy', name: 'Antoni (Neutral)', description: 'Well-rounded' },
    { id: 'nova', name: 'Rachel (Female)', description: 'Calm and professional' },
    { id: 'shimmer', name: 'Bella (Female)', description: 'Soft and engaging' }
  ];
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
        model_id: 'eleven_multilingual_v2',
        output_format: 'mp3_44100_128'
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
