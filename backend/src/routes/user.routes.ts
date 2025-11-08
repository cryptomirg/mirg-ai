import { Router } from 'express';
import { getUserUsage, estimateCost } from '../controllers/user.controller';
import { verifyFirebaseToken, optionalFirebaseAuth } from '../middleware/auth.middleware';

const router = Router();

// Get user usage statistics (requires auth)
router.get('/usage', verifyFirebaseToken, getUserUsage);

// Estimate cost for video generation (optional auth)
router.post('/estimate-cost', optionalFirebaseAuth, estimateCost);

export default router;

