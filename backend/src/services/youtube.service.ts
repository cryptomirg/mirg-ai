import { YoutubeTranscript } from 'youtube-transcript';
import logger from '../utils/logger';

export const extractTranscript = async (youtubeUrl: string): Promise<string> => {
  try {
    logger.info(`Extracting transcript from: ${youtubeUrl}`);
    
    // Extract video ID from URL
    const videoId = extractVideoId(youtubeUrl);
    if (!videoId) {
      throw new Error('Invalid YouTube URL');
    }

    const transcript = await YoutubeTranscript.fetchTranscript(videoId);
    
    // Combine all transcript segments
    const fullTranscript = transcript
      .map(item => item.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    logger.info(`Extracted transcript: ${fullTranscript.length} characters`);
    return fullTranscript;
  } catch (error: any) {
    logger.error('Error extracting transcript:', error);
    throw new Error(`Failed to extract transcript: ${error.message}`);
  }
};

const extractVideoId = (url: string): string | null => {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/,
    /youtube\.com\/embed\/([^&\n?#]+)/,
    /youtube\.com\/v\/([^&\n?#]+)/
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }

  return null;
};

