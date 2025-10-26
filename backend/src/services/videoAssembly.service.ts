import ffmpeg from 'fluent-ffmpeg';
import path from 'path';
import fs from 'fs';
import { getAudioDuration } from '../utils/ffmpeg';
import logger from '../utils/logger';

interface VideoOptions {
  autoSubtitles: boolean;
  kenBurnsEffect: boolean;
  generateThumbnail: boolean;
}

export const assembleVideo = async (
  jobId: string,
  audioPath: string,
  imagePaths: string[],
  options: VideoOptions,
  onProgress?: (percent: number) => void
): Promise<string> => {
  return new Promise(async (resolve, reject) => {
    try {
      logger.info(`Assembling video for job ${jobId}`);
      
      const outputPath = path.join(__dirname, '..', '..', 'outputs', `${jobId}.mp4`);
      
      // Get audio duration
      const audioDuration = await getAudioDuration(audioPath);
      logger.info(`Audio duration: ${audioDuration} seconds`);
      
      // Calculate duration for each image
      const totalImages = imagePaths.length;
      
      // First minute: quick cuts (5 seconds per image)
      // Rest: slower cuts (duration / remaining images)
      const firstMinuteImages = Math.min(12, totalImages); // 12 images @ 5 sec = 60 sec
      const firstMinuteDuration = 60;
      const remainingDuration = audioDuration - firstMinuteDuration;
      const remainingImages = totalImages - firstMinuteImages;
      
      const imageDurations: number[] = [];
      
      // First minute - 5 seconds each
      for (let i = 0; i < firstMinuteImages; i++) {
        imageDurations.push(5);
      }
      
      // Remaining - distribute evenly
      if (remainingImages > 0 && remainingDuration > 0) {
        const durationPerImage = remainingDuration / remainingImages;
        for (let i = 0; i < remainingImages; i++) {
          imageDurations.push(durationPerImage);
        }
      }
      
      // Create concat file for ffmpeg
      const concatFilePath = path.join(__dirname, '..', '..', 'temp', `${jobId}-concat.txt`);
      let concatContent = '';
      
      for (let i = 0; i < imagePaths.length; i++) {
        concatContent += `file '${imagePaths[i]}'\n`;
        concatContent += `duration ${imageDurations[i]}\n`;
      }
      // Add last image again (ffmpeg requirement)
      if (imagePaths.length > 0) {
        concatContent += `file '${imagePaths[imagePaths.length - 1]}'\n`;
      }
      
      fs.writeFileSync(concatFilePath, concatContent);
      
      logger.info('Starting ffmpeg video assembly...');
      
      const command = ffmpeg();
      
      // Input concat file
      command.input(concatFilePath)
        .inputOptions(['-f concat', '-safe 0']);
      
      // Input audio
      command.input(audioPath);
      
      // Video filters
      let videoFilter = 'scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080';
      
      if (options.kenBurnsEffect) {
        // Add subtle zoom effect
        videoFilter += ',zoompan=z=\'min(zoom+0.0015,1.5)\':d=125:x=\'iw/2-(iw/zoom/2)\':y=\'ih/2-(ih/zoom/2)\':s=1920x1080';
      }
      
      command
        .videoFilter(videoFilter)
        .videoCodec('libx264')
        .audioCodec('aac')
        .audioBitrate('192k')
        .outputOptions([
          '-pix_fmt yuv420p',
          '-shortest',
          '-preset medium',
          '-crf 23'
        ])
        .output(outputPath);
      
      command
        .on('start', (commandLine) => {
          logger.info('FFmpeg command:', commandLine);
        })
        .on('progress', (progress) => {
          if (progress.percent) {
            logger.info(`Video assembly progress: ${progress.percent.toFixed(2)}%`);
            if (onProgress) {
              onProgress(Math.floor(progress.percent));
            }
          }
        })
        .on('end', () => {
          logger.info(`Video assembly completed: ${outputPath}`);
          
          // Cleanup temp files
          try {
            fs.unlinkSync(concatFilePath);
          } catch (e) {
            logger.warn('Could not delete concat file:', e);
          }
          
          resolve(outputPath);
        })
        .on('error', (err) => {
          logger.error('FFmpeg error:', err);
          reject(new Error(`Video assembly failed: ${err.message}`));
        });
      
      command.run();
    } catch (error: any) {
      logger.error('Error in video assembly:', error);
      reject(error);
    }
  });
};

