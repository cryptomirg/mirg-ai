import { storage } from '../config/firebase-admin';
import fs from 'fs';
import path from 'path';
import logger from '../utils/logger';

export class StorageService {
  /**
   * Upload a file to Firebase Storage
   * @param localFilePath - Path to the local file
   * @param userId - User ID for organizing files
   * @param jobId - Job ID for organizing files
   * @param fileName - Name to save file as in storage
   * @returns Download URL for the uploaded file
   */
  static async uploadFile(
    localFilePath: string,
    userId: string,
    jobId: string,
    fileName: string
  ): Promise<string> {
    try {
      const bucket = storage.bucket();
      const destination = `users/${userId}/jobs/${jobId}/${fileName}`;
      
      logger.info(`Uploading ${fileName} to Firebase Storage: ${destination}`);
      
      await bucket.upload(localFilePath, {
        destination,
        metadata: {
          contentType: this.getContentType(fileName),
          metadata: {
            userId,
            jobId,
            uploadedAt: new Date().toISOString()
          }
        }
      });
      
      // Generate signed URL valid for 7 days
      const file = bucket.file(destination);
      const [url] = await file.getSignedUrl({
        action: 'read',
        expires: Date.now() + 7 * 24 * 60 * 60 * 1000 // 7 days
      });
      
      logger.info(`✓ File uploaded successfully: ${fileName}`);
      return url;
      
    } catch (error: any) {
      logger.error(`Error uploading file to Firebase Storage:`, error);
      throw new Error(`Upload failed: ${error.message}`);
    }
  }
  
  /**
   * Upload multiple files for a job
   * @param files - Array of { localPath, fileName }
   * @param userId - User ID
   * @param jobId - Job ID
   * @returns Object mapping fileName to download URL
   */
  static async uploadJobFiles(
    files: Array<{ localPath: string; fileName: string }>,
    userId: string,
    jobId: string
  ): Promise<Record<string, string>> {
    const urls: Record<string, string> = {};
    
    for (const file of files) {
      try {
        if (fs.existsSync(file.localPath)) {
          const url = await this.uploadFile(file.localPath, userId, jobId, file.fileName);
          urls[file.fileName] = url;
        } else {
          logger.warn(`File not found, skipping: ${file.localPath}`);
        }
      } catch (error: any) {
        logger.error(`Failed to upload ${file.fileName}:`, error);
        // Continue with other files even if one fails
      }
    }
    
    return urls;
  }
  
  /**
   * Delete all files for a specific job
   * @param userId - User ID
   * @param jobId - Job ID
   */
  static async deleteJobFiles(userId: string, jobId: string): Promise<void> {
    try {
      const bucket = storage.bucket();
      const prefix = `users/${userId}/jobs/${jobId}/`;
      
      logger.info(`Deleting all files for job ${jobId}`);
      
      const [files] = await bucket.getFiles({ prefix });
      
      if (files.length === 0) {
        logger.info('No files to delete');
        return;
      }
      
      await Promise.all(files.map(file => file.delete()));
      
      logger.info(`✓ Deleted ${files.length} files for job ${jobId}`);
      
    } catch (error: any) {
      logger.error(`Error deleting job files:`, error);
      throw new Error(`Delete failed: ${error.message}`);
    }
  }
  
  /**
   * Delete old files (cleanup jobs older than X days)
   * @param daysOld - Delete files older than this many days
   */
  static async cleanupOldFiles(daysOld: number = 7): Promise<void> {
    try {
      const bucket = storage.bucket();
      logger.info(`Cleaning up files older than ${daysOld} days`);
      
      const [files] = await bucket.getFiles({ prefix: 'users/' });
      const cutoffDate = Date.now() - (daysOld * 24 * 60 * 60 * 1000);
      let deletedCount = 0;
      
      for (const file of files) {
        const [metadata] = await file.getMetadata();
        if (metadata.timeCreated) {
          const uploadDate = new Date(metadata.timeCreated).getTime();
          
          if (uploadDate < cutoffDate) {
            await file.delete();
            deletedCount++;
          }
        }
      }
      
      logger.info(`✓ Cleanup complete: deleted ${deletedCount} old files`);
      
    } catch (error: any) {
      logger.error(`Error during cleanup:`, error);
    }
  }
  
  /**
   * Get download URL for an existing file
   * @param userId - User ID
   * @param jobId - Job ID
   * @param fileName - File name
   * @returns Download URL
   */
  static async getDownloadUrl(
    userId: string,
    jobId: string,
    fileName: string
  ): Promise<string> {
    try {
      const bucket = storage.bucket();
      const filePath = `users/${userId}/jobs/${jobId}/${fileName}`;
      const file = bucket.file(filePath);
      
      const [exists] = await file.exists();
      if (!exists) {
        throw new Error(`File not found: ${fileName}`);
      }
      
      const [url] = await file.getSignedUrl({
        action: 'read',
        expires: Date.now() + 7 * 24 * 60 * 60 * 1000 // 7 days
      });
      
      return url;
      
    } catch (error: any) {
      logger.error(`Error getting download URL:`, error);
      throw error;
    }
  }
  
  /**
   * Clean up local temporary files after upload
   * @param localPath - Path to local file
   */
  static cleanupLocalFile(localPath: string): void {
    try {
      if (fs.existsSync(localPath)) {
        fs.unlinkSync(localPath);
        logger.info(`Cleaned up local file: ${localPath}`);
      }
    } catch (error: any) {
      logger.error(`Error cleaning up local file:`, error);
    }
  }
  
  /**
   * Clean up local folder
   * @param folderPath - Path to folder
   */
  static cleanupLocalFolder(folderPath: string): void {
    try {
      if (fs.existsSync(folderPath)) {
        fs.rmSync(folderPath, { recursive: true, force: true });
        logger.info(`Cleaned up local folder: ${folderPath}`);
      }
    } catch (error: any) {
      logger.error(`Error cleaning up local folder:`, error);
    }
  }
  
  /**
   * Get content type from file extension
   */
  private static getContentType(fileName: string): string {
    const ext = path.extname(fileName).toLowerCase();
    const contentTypes: Record<string, string> = {
      '.mp4': 'video/mp4',
      '.mp3': 'audio/mpeg',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.txt': 'text/plain',
      '.json': 'application/json',
      '.zip': 'application/zip'
    };
    return contentTypes[ext] || 'application/octet-stream';
  }
}

export default StorageService;

