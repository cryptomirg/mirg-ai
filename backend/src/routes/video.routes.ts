import { Router } from 'express';
import multer from 'multer';
import { 
  generateVideo, 
  getVideoStatus, 
  downloadVideo, 
  downloadAssets, 
  approveScript, 
  getAsset,
  refineScript,
  applyQuickAction,
  getTemplates,
  getQuickActions,
  chat,
  getVoices,
  getVoicePreview,
  approveThumbnailPrompt,
  generateThumbnailFromPrompt,
  uploadThumbnailImage,
  autoGenerateThumbnail,
  generateThumbnailPromptFromScript,
  uploadThumbnailWithPrompt
} from '../controllers/video.controller';

const router = Router();
const upload = multer({ dest: 'uploads/' });

// Conversational chat endpoint (NEW)
router.post('/chat', chat);

// Voice endpoints (NEW)
router.get('/voices', getVoices);
router.get('/voices/:voiceId/preview', getVoicePreview);

// Generate video endpoint
router.post('/generate', generateVideo);

// Get video generation status
router.get('/status/:jobId', getVideoStatus);

// Approve generated script and continue with asset generation
router.post('/:jobId/approve', approveScript);

// NEW: Approve thumbnail prompt and generate thumbnail
router.post('/:jobId/approve-thumbnail', approveThumbnailPrompt);

// NEW: Thumbnail generator endpoints
router.post('/:jobId/thumbnail/generate-prompt', generateThumbnailFromPrompt);
router.post('/:jobId/thumbnail/upload', upload.single('image'), uploadThumbnailImage);
router.post('/:jobId/thumbnail/upload-with-prompt', upload.single('image'), uploadThumbnailWithPrompt);
router.post('/:jobId/thumbnail/auto-generate', autoGenerateThumbnail);
router.post('/:jobId/thumbnail/generate-auto-prompt', generateThumbnailPromptFromScript);

// NEW: Script refinement endpoints
router.post('/:jobId/refine', refineScript);
router.post('/:jobId/quick-action', applyQuickAction);

// NEW: Template endpoints
router.get('/templates', getTemplates);
router.get('/templates/:templateId/quick-actions', getQuickActions);

// Get individual asset (image, audio, etc.)
router.get('/:jobId/assets/:assetName', getAsset);

// Download generated video (legacy - kept for backwards compatibility)
router.get('/download/:jobId', downloadVideo);

// Download all generated assets as zip
router.get('/:jobId/download-assets', downloadAssets);
router.get('/download-assets/:jobId', downloadAssets);

export default router;

