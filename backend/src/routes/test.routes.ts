import { Router, Request, Response } from 'express';
import { testElevenLabs } from '../controllers/test.controller';

const router = Router();

// Test ElevenLabs with simple text
router.post('/elevenlabs', testElevenLabs);

export default router;

