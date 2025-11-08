import { Request, Response } from 'express';
import { UsageService } from '../services/usage.service';
import logger from '../utils/logger';

/**
 * Get usage statistics for the authenticated user
 */
export const getUserUsage = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const usage = await UsageService.getUserUsage(req.user.uid);
    res.json(usage);
  } catch (error: any) {
    logger.error('Error getting user usage:', error);
    res.status(500).json({ error: 'Failed to get usage statistics' });
  }
};

/**
 * Estimate cost for a video generation
 */
export const estimateCost = async (req: Request, res: Response) => {
  try {
    const { scriptWords, imageCount } = req.body;

    if (!scriptWords || !imageCount) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    const estimate = UsageService.estimateCost(scriptWords, imageCount);
    res.json(estimate);
  } catch (error: any) {
    logger.error('Error estimating cost:', error);
    res.status(500).json({ error: 'Failed to estimate cost' });
  }
};

