import { Request, Response } from 'express';
import { testElevenLabsVoice } from '../services/voice.service';
import logger from '../utils/logger';

export const testElevenLabs = async (req: Request, res: Response) => {
  try {
    const { text, voice } = req.body;
    
    if (!text) {
      return res.status(400).json({ error: 'Text is required' });
    }

    logger.info(`Testing ElevenLabs with text: "${text.substring(0, 50)}..."`);
    
    const audioPath = await testElevenLabsVoice(text, voice || 'adam');
    
    res.json({ 
      success: true, 
      message: 'Audio generated successfully',
      audioPath,
      audioUrl: `/outputs/test-audio.mp3`
    });
  } catch (error: any) {
    logger.error('ElevenLabs test failed:', error);
    res.status(500).json({ 
      error: 'Failed to generate audio',
      message: error.message,
      details: error.stack
    });
  }
};

