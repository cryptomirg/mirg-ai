import { firestore } from '../config/firebase-admin';
import logger from '../utils/logger';

// Token to cost conversion rates (based on real API pricing)
export const COST_RATES = {
  // Claude 4.5 Sonnet: $3 per million input tokens, $15 per million output tokens
  claude: {
    input: 3 / 1000000,  // $0.000003 per token
    output: 15 / 1000000  // $0.000015 per token
  },
  // ElevenLabs: $0.30 per 1000 characters (Creator plan)
  elevenlabs: {
    perChar: 0.30 / 1000  // $0.0003 per character
  },
  // Google Imagen: $0.020 per image
  imagen: {
    perImage: 0.020
  }
};

interface UsageRecord {
  userId: string;
  jobId: string;
  videoTitle: string;
  timestamp: Date;
  script?: {
    inputTokens: number;
    outputTokens: number;
    cost: number;
  };
  voice?: {
    characters: number;
    cost: number;
  };
  images?: {
    count: number;
    cost: number;
  };
  totalCost: number;
}

export class UsageService {
  /**
   * Track script generation usage
   */
  static async trackScriptGeneration(
    userId: string,
    jobId: string,
    videoTitle: string,
    inputTokens: number,
    outputTokens: number
  ): Promise<void> {
    try {
      const cost = 
        (inputTokens * COST_RATES.claude.input) +
        (outputTokens * COST_RATES.claude.output);

      const usageRef = firestore
        .collection('users')
        .doc(userId)
        .collection('usage')
        .doc(jobId);

      await usageRef.set({
        jobId,
        videoTitle,
        timestamp: new Date(),
        script: {
          inputTokens,
          outputTokens,
          totalTokens: inputTokens + outputTokens,
          cost
        },
        scriptCost: cost
      }, { merge: true });

      logger.info(`Tracked script usage for user ${userId}: ${cost.toFixed(4)} USD`);
    } catch (error) {
      logger.error('Error tracking script usage:', error);
    }
  }

  /**
   * Track voice generation usage
   */
  static async trackVoiceGeneration(
    userId: string,
    jobId: string,
    characters: number
  ): Promise<void> {
    try {
      const cost = characters * COST_RATES.elevenlabs.perChar;

      const usageRef = firestore
        .collection('users')
        .doc(userId)
        .collection('usage')
        .doc(jobId);

      await usageRef.set({
        voice: {
          characters,
          cost
        },
        voiceCost: cost
      }, { merge: true });

      logger.info(`Tracked voice usage for user ${userId}: ${cost.toFixed(4)} USD`);
    } catch (error) {
      logger.error('Error tracking voice usage:', error);
    }
  }

  /**
   * Track image generation usage
   */
  static async trackImageGeneration(
    userId: string,
    jobId: string,
    imageCount: number
  ): Promise<void> {
    try {
      const cost = imageCount * COST_RATES.imagen.perImage;

      const usageRef = firestore
        .collection('users')
        .doc(userId)
        .collection('usage')
        .doc(jobId);

      await usageRef.set({
        images: {
          count: imageCount,
          cost
        },
        imagesCost: cost
      }, { merge: true });

      logger.info(`Tracked image usage for user ${userId}: ${cost.toFixed(4)} USD`);
    } catch (error) {
      logger.error('Error tracking image usage:', error);
    }
  }

  /**
   * Calculate and update total cost for a job
   */
  static async updateTotalCost(userId: string, jobId: string): Promise<void> {
    try {
      const usageRef = firestore
        .collection('users')
        .doc(userId)
        .collection('usage')
        .doc(jobId);

      const usageDoc = await usageRef.get();
      if (!usageDoc.exists) return;

      const data = usageDoc.data();
      const totalCost = 
        (data?.scriptCost || 0) +
        (data?.voiceCost || 0) +
        (data?.imagesCost || 0);

      await usageRef.update({ totalCost });

      logger.info(`Updated total cost for job ${jobId}: ${totalCost.toFixed(4)} USD`);
    } catch (error) {
      logger.error('Error updating total cost:', error);
    }
  }

  /**
   * Get usage statistics for a user
   */
  static async getUserUsage(userId: string): Promise<any> {
    try {
      const usageSnapshot = await firestore
        .collection('users')
        .doc(userId)
        .collection('usage')
        .orderBy('timestamp', 'desc')
        .get();

      if (usageSnapshot.empty) {
        return {
          totalTokens: 0,
          totalCost: 0,
          videoCount: 0,
          breakdown: {
            script: { tokens: 0, cost: 0, count: 0 },
            voice: { tokens: 0, cost: 0, count: 0 },
            images: { tokens: 0, cost: 0, count: 0 }
          },
          history: []
        };
      }

      const breakdown = {
        script: { tokens: 0, cost: 0, count: 0 },
        voice: { tokens: 0, cost: 0, count: 0 },
        images: { tokens: 0, cost: 0, count: 0 }
      };

      let totalTokens = 0;
      let totalCost = 0;
      const history: any[] = [];

      usageSnapshot.forEach(doc => {
        const data = doc.data();
        
        // Script
        if (data.script) {
          breakdown.script.tokens += data.script.totalTokens || 0;
          breakdown.script.cost += data.script.cost || 0;
          breakdown.script.count++;
          totalTokens += data.script.totalTokens || 0;
        }

        // Voice
        if (data.voice) {
          breakdown.voice.tokens += data.voice.characters || 0;
          breakdown.voice.cost += data.voice.cost || 0;
          breakdown.voice.count++;
        }

        // Images
        if (data.images) {
          breakdown.images.tokens += data.images.count || 0;
          breakdown.images.cost += data.images.cost || 0;
          breakdown.images.count += data.images.count || 0;
        }

        totalCost += data.totalCost || 0;

        // Add to history
        history.push({
          date: data.timestamp?.toDate().toISOString() || new Date().toISOString(),
          videoTitle: data.videoTitle || 'Unknown',
          type: data.script ? 'Complete' : 'Partial',
          tokens: (data.script?.totalTokens || 0) + (data.voice?.characters || 0),
          cost: data.totalCost || 0
        });
      });

      return {
        totalTokens,
        totalCost: Number(totalCost.toFixed(2)),
        videoCount: usageSnapshot.size,
        breakdown,
        history: history.slice(0, 20) // Last 20 entries
      };
    } catch (error) {
      logger.error('Error getting user usage:', error);
      throw error;
    }
  }

  /**
   * Estimate cost before generation
   */
  static estimateCost(
    scriptWords: number,
    imageCount: number
  ): { script: number; voice: number; images: number; total: number } {
    // Estimate tokens: ~1.3 tokens per word for Claude
    const estimatedTokens = scriptWords * 1.3;
    const scriptCost = estimatedTokens * (COST_RATES.claude.input + COST_RATES.claude.output) / 2;

    // Voice: ~5 characters per word
    const estimatedChars = scriptWords * 5;
    const voiceCost = estimatedChars * COST_RATES.elevenlabs.perChar;

    // Images
    const imagesCost = imageCount * COST_RATES.imagen.perImage;

    return {
      script: Number(scriptCost.toFixed(4)),
      voice: Number(voiceCost.toFixed(4)),
      images: Number(imagesCost.toFixed(4)),
      total: Number((scriptCost + voiceCost + imagesCost).toFixed(2))
    };
  }
}

