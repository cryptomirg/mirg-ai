import { Router } from 'express';
import multer from 'multer';
import { generateVideo, getVideoStatus, downloadVideo, downloadAssets, approveScript, getAsset } from '../controllers/video.controller';

const router = Router();
const upload = multer({ dest: 'uploads/' });

// Generate video endpoint
router.post('/generate', generateVideo);

// Get video generation status
router.get('/status/:jobId', getVideoStatus);

// Approve generated script and continue with asset generation
router.post('/:jobId/approve', approveScript);

// Get individual asset (image, audio, etc.)
router.get('/:jobId/assets/:assetName', getAsset);

// Download generated video (legacy - kept for backwards compatibility)
router.get('/download/:jobId', downloadVideo);

// Download all generated assets as zip
router.get('/:jobId/download-assets', downloadAssets);
router.get('/download-assets/:jobId', downloadAssets);

export default router;

