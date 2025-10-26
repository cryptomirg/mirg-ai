// Estimation service for asset generation timing

interface EstimatedTimes {
  script: number;      // seconds
  voice: number;       // seconds
  images: number;      // seconds
  thumbnail: number;   // seconds
  total: number;       // seconds
}

export const getEstimatedTimes = (wordCount: number, imageCount: number): EstimatedTimes => {
  // Based on empirical testing and API speeds
  
  // Script generation: ~0.05 seconds per word with Claude
  const scriptTime = Math.ceil((wordCount / 1000) * 50);
  
  // Voice generation: ~0.1 seconds per word with ElevenLabs
  const voiceTime = Math.ceil((wordCount / 1000) * 100);
  
  // Image generation: ~3-5 seconds per image with Imagen
  const imagesTime = imageCount * 4;
  
  // Thumbnail: ~8-10 seconds (2 images)
  const thumbnailTime = 10;
  
  const total = scriptTime + voiceTime + imagesTime + thumbnailTime;
  
  return {
    script: scriptTime,
    voice: voiceTime,
    images: imagesTime,
    thumbnail: thumbnailTime,
    total
  };
};

export const formatTime = (seconds: number): string => {
  if (seconds < 60) {
    return `${seconds}s`;
  }
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${minutes}m ${secs}s`;
};

