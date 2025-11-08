# 🎨 Thumbnail Generator - User Guide

## Overview

The **Thumbnail Generator** is a dedicated page that allows you to create custom YouTube thumbnails using **Nano Banana** (Gemini 2.5 Flash Image). This feature is fully implemented and ready to use!

## ✅ Features

### 1. **Text Prompt Mode**
- Describe your desired thumbnail in natural language
- Nano Banana generates a photorealistic image based on your description
- **Best for:** Custom, creative thumbnails with specific visual elements

**Example prompts:**
- _"Dramatic close-up of a determined person looking at the camera, cinematic lighting, urban background"_
- _"Dark forest at night with mysterious fog, moonlight filtering through trees, horror atmosphere"_
- _"Prison cell with dramatic shadows, intense lighting, documentary style"_

### 2. **Upload Image Mode**
- Drag and drop or browse to upload your own image
- The system enhances it with proper formatting and optional text overlay
- **Supports:** JPG, PNG, WebP formats
- **Best for:** Using existing photos or artwork

**Features:**
- Automatic 16:9 aspect ratio conversion (1280x720)
- Smart scaling and cropping
- Optional text overlay with gradient background

### 3. **Auto-Generate Mode** 🧪 **(EXPERIMENTAL)**
- AI analyzes your script and automatically creates the best thumbnail
- Uses Claude to generate an optimal prompt, then Nano Banana to create the image
- **Best for:** Quick thumbnail creation when you're not sure what to use

> **Note:** Marked as experimental because results may vary based on script content. You may need to regenerate a few times to get the perfect thumbnail.

## 🚀 How to Access

### During Your Workflow

1. **Complete Script Generation** - Wait for your script to be generated and approved
2. **Look for the Button** - After script approval, a blue **"Thumbnail Generator"** button appears in the top-right corner of the Generation Panel
3. **Click to Open** - The button has a wand icon (🪄) and opens the dedicated thumbnail generator page

### Visual Location
```
┌─────────────────────────────────────────────────────────┐
│  Script │ Audio │ Images │ ...     [🪄 Thumbnail Generator] │
└─────────────────────────────────────────────────────────┘
```

## 📖 Step-by-Step Usage

### Using Text Prompt Mode

1. Select **"Text Prompt"** mode (default)
2. Enter a detailed description of your desired thumbnail
   - Include: scene, mood, lighting, composition
   - Be specific about visual elements
3. Click **"Generate Thumbnail"**
4. Wait for Nano Banana to create your image (~10-30 seconds)
5. Download or regenerate as needed

### Using Upload Mode

1. Select **"Upload Image"** mode
2. **Drag and drop** an image file, or click **"Browse Files"**
3. Preview your uploaded image
4. Click **"Generate Thumbnail"** to process it
   - The system will resize to 1280x720
   - Add text overlay if configured
5. Download your processed thumbnail

### Using Auto-Generate Mode (Experimental)

1. Select **"Auto-Generate"** mode
2. Review your script preview
3. Click **"Generate Thumbnail"**
4. AI will:
   - Analyze your script content
   - Generate an optimal image prompt
   - Create a thumbnail using Nano Banana
5. If not satisfied, click **"Regenerate"** to try again

## 💡 Tips for Best Results

### For Text Prompts:
- ✅ **Be specific:** "Close-up of elderly man with weathered face, intense eyes, dramatic side lighting"
- ❌ **Too vague:** "A man"
- ✅ **Include mood:** "Cinematic, mysterious, documentary style, high contrast"
- ✅ **Mention composition:** "Centered subject, blurred background, shallow depth of field"

### For Uploads:
- Use high-quality images (1920x1080 or higher recommended)
- Ensure good lighting and contrast
- Avoid images with existing text overlays
- Portrait orientation works, but will be cropped to 16:9

### For Auto-Generate:
- Works best with descriptive, story-driven scripts
- May require 2-3 regenerations to get the perfect result
- The AI focuses on the most dramatic/interesting elements of your script

## 🔧 Technical Details

### Backend Endpoints
The following API endpoints power the thumbnail generator:

```typescript
POST /api/video/:jobId/thumbnail/generate-prompt
Body: { prompt: string }
// Generates thumbnail from text description

POST /api/video/:jobId/thumbnail/upload
Body: FormData with 'image' file
// Processes uploaded image into thumbnail

POST /api/video/:jobId/thumbnail/auto-generate
Body: { script: string }
// Auto-generates from script (experimental)
```

### Image Specifications
- **Output Format:** PNG
- **Resolution:** 1280x720 (16:9 aspect ratio)
- **Location:** `outputs/{jobId}/thumbnail.png`
- **Text Overlay:** Optional, gradient background with white text

## 🎯 Use Cases

### Documentary Style Videos
Use **Text Prompt** mode with descriptions like:
- "Cinematic establishing shot of city skyline at golden hour, dramatic clouds"
- "Close-up of historical artifact, museum lighting, shallow depth of field"

### Story/Narrative Videos
Use **Auto-Generate** mode to let AI extract key visual elements from your script

### Custom Branding
Use **Upload** mode to start with your branded template, then enhance with text overlay

### Quick Iteration
Try **Auto-Generate** first, then refine with **Text Prompt** mode if needed

## 🐛 Troubleshooting

### "No script available for auto-generation"
- Ensure you've completed script generation first
- The thumbnail generator needs the script to analyze

### Thumbnail generation fails
- Check your internet connection
- Try regenerating with a simpler prompt
- For uploads, ensure image is under 10MB

### Result doesn't match expectations
- Try being more specific in your prompt
- Include style keywords: "photorealistic", "cinematic", "documentary style"
- For auto-generate, try regenerating 2-3 times

## 🔒 Privacy & Storage

- Thumbnails are stored in your job folder: `outputs/{jobId}/`
- Original uploaded images are deleted after processing
- All generated images are local unless Firebase Storage is configured

## 📝 Notes

- Nano Banana uses **Gemini 2.5 Flash Image** under the hood
- Generation typically takes 10-30 seconds
- You can generate multiple thumbnails by using different modes/prompts
- Downloaded thumbnails include timestamp to avoid browser caching

## 🎉 That's It!

Your thumbnail generator is fully functional and ready to create stunning YouTube thumbnails. Experiment with different modes to find what works best for your content!

---

**Need Help?** If you encounter issues, check the backend logs for detailed error messages.
