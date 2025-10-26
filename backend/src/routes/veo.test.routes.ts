import { Router } from 'express';
import { testVeoGeneration } from '../controllers/veo.test.controller';

const router = Router();

// Test Veo 3.1 video generation
router.post('/generate', testVeoGeneration);

export default router;


