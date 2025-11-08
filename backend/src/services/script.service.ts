import Anthropic from '@anthropic-ai/sdk';
import logger from '../utils/logger';
import { templateService } from './template.service';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

interface ScriptOptions {
  platform?: string;
  customInstructions?: string;
  templateId?: string; // NEW: For template-based generation
  storyCount?: number; // NEW: For template story count
}

/**
 * Clean script of characters that cannot be read by AI voice
 * Safety measure in case AI includes unwanted characters
 */
const cleanScriptForVoice = (script: string): string => {
  // Remove characters that AI voice cannot read
  let cleaned = script
    // Remove asterisks (emphasis)
    .replace(/\*+/g, '')
    // Remove hashtags/number signs (not at start of number)
    .replace(/(?<!\d)#(?!\d)/g, '')
    // Remove underscores
    .replace(/_/g, '')
    // Remove brackets
    .replace(/[\[\]{}⟨⟩]/g, '')
    // Remove special symbols
    .replace(/[@$%^&+=|\\\/~`]/g, '')
    // Remove emojis and unicode symbols (keep basic latin, numbers, punctuation)
    .replace(/[^\x00-\x7F\u00C0-\u024F\u1E00-\u1EFF]/g, '')
    // Remove markdown formatting remnants
    .replace(/~~(.+?)~~/g, '$1') // strikethrough
    .replace(/\*\*(.+?)\*\*/g, '$1') // bold
    .replace(/__(.+?)__/g, '$1') // bold
    .replace(/\*(.+?)\*/g, '$1') // italic
    .replace(/_(.+?)_/g, '$1') // italic
    // Remove bullet points and list markers
    .replace(/^[\s]*[•\-\*]\s+/gm, '')
    // Clean up multiple spaces
    .replace(/[ \t]{2,}/g, ' ')
    // Clean up excessive line breaks (max 2)
    .replace(/\n{3,}/g, '\n\n')
    // Trim each line
    .split('\n')
    .map(line => line.trim())
    .join('\n')
    .trim();

  return cleaned;
};

export const generateScript = async (
  sourceContent: string, 
  targetLength: number,
  genre: string,
  sourceType: 'url' | 'transcript' | 'prompt' = 'transcript',
  options: ScriptOptions = {},
  onChunk?: (chunk: string) => void
): Promise<string> => {
  try {
    logger.info(`Generating script with Claude - Source: ${sourceType}, Target: ${targetLength} words, Genre: ${genre}, Platform: ${options.platform || 'default'}, Template: ${options.templateId || 'none'}`);
    
    let prompt: string;
    const platform = options.platform || 'youtube-documentary';
    
    // Only use template if explicitly specified
    if (options.templateId) {
      const templateId = options.templateId;
      
      // Calculate story count for creepypasta if not provided
      let storyCount = options.storyCount;
      if (templateId === 'youtube-creepypasta' && !storyCount) {
        // Dynamic story count based on target length
        if (targetLength <= 200) {
          storyCount = 2; // Very short: 2 stories
        } else if (targetLength <= 400) {
          storyCount = 3; // Short: 3 stories
        } else if (targetLength <= 600) {
          storyCount = 5; // Medium: 5 stories
        } else {
          storyCount = 10; // Long: 10 stories
        }
        logger.info(`Auto-calculated story count for creepypasta: ${storyCount}`);
      }
      
      // Generate prompt using template
      logger.info(`Using template: ${templateId}`);
      prompt = templateService.buildPrompt({
        templateId,
        userInputs: {
          wordCount: targetLength,
          storyCount,
          platform,
          topic: sourceContent,
          customInstructions: options.customInstructions
        }
      });
    }
    // No template - use basic prompt based on source type
    else if (sourceType === 'prompt') {
      // Direct prompt mode - user provides creative direction
      logger.info('Using basic creative prompt (no template)');
      prompt = `You are a professional ${platform.replace('youtube-', '')} scriptwriter. Create an engaging, original ${genre} script based on the following creative direction:

USER'S CREATIVE DIRECTION:
${sourceContent}

SCRIPT REQUIREMENTS:
1. 🎯 CRITICAL: Target length is EXACTLY ${targetLength} words (acceptable range: ${targetLength - 30} to ${targetLength + 30} words)
2. Genre: ${genre}
3. Start with a powerful, attention-grabbing hook in the first 30 seconds
4. Include vivid descriptions, dramatic pacing, and engaging storytelling
5. Use a ${platform.includes('documentary') ? 'documentary narrator style (third-person, authoritative yet engaging)' : 'engaging narrator style'}
6. Create compelling characters, settings, and plot developments
7. Build tension and include surprising revelations or twists
8. Make it suitable for a ${platform} audience
9. Write in a way that works well with visuals and background images

WORD COUNT STRATEGY:
- Plan your script structure BEFORE writing to fit within ${targetLength} words
- Monitor word count as you write - aim to use about ${Math.floor(targetLength / 3)} words per act/section
- Write concise, impactful prose - every sentence should earn its place
- If approaching ${Math.floor(targetLength * 0.85)} words and story isn't wrapping up, begin bringing it to conclusion
- Quality over quantity - tight, well-crafted writing is better than verbose filler

CRITICAL FORMATTING RULES FOR AI VOICE NARRATION:
This script will be read aloud by an AI voice. ONLY include characters that can be spoken:

ALLOWED: Letters, numbers (spell out when appropriate), basic punctuation (. , ? ! : ; ' " -)
FORBIDDEN: asterisks, hashtags, underscores, brackets, special symbols, markdown, emojis

Write ONLY in plain, readable text that an AI narrator can speak naturally.

⚠️ DUAL CRITICAL REQUIREMENTS - BOTH ARE MANDATORY:

REQUIREMENT 1: COMPLETION
- The script must have a clear beginning, middle, and END
- All plot points must be resolved - no cliffhangers or "to be continued"
- The final sentence should provide proper closure
- The script must be ready to record immediately with no missing sections
- NEVER stop mid-scene or mid-sentence

REQUIREMENT 2: WORD COUNT (EQUALLY IMPORTANT)
- Stay within ${targetLength - 30} to ${targetLength + 30} words TOTAL
- Monitor your word count throughout writing
- Write concisely - every sentence must serve the story
- If approaching word limit, bring story to completion efficiently

BALANCING STRATEGY:
- Plan your script structure to fit ${targetLength} words from the start
- If you reach ${Math.floor(targetLength * 0.75)} words and aren't near the end, accelerate pacing
- Better to have a complete, tight ${targetLength}-word script than an incomplete longer one
- Quality over quantity - impactful, concise writing beats verbose filler

FINAL VERIFICATION:
✓ Script is complete from beginning to end?
✓ Word count is between ${targetLength - 30} and ${targetLength + 30}?
✓ All plot points resolved?
✓ Ready to record immediately?

${options.customInstructions ? `ADDITIONAL INSTRUCTIONS:\n${options.customInstructions}\n\n` : ''}Create the complete script now:`;
    } else {
      // Transcript/URL mode - rewrite based on source material
      logger.info('Using basic documentary prompt (no template)');
      prompt = `You are a professional ${platform.replace('youtube-', '')} scriptwriter. Based on the following source material, create a completely UNIQUE and ORIGINAL story in the ${genre} genre.

IMPORTANT INSTRUCTIONS:
1. Create a DIFFERENT story with different characters, locations, and plot
2. Keep the same narrative style and tone as the source
3. Start with a compelling hook in the first 30 seconds
4. 🎯 CRITICAL: Target length is EXACTLY ${targetLength} words (acceptable range: ${targetLength - 30} to ${targetLength + 30} words)
5. Make it engaging for a ${platform} audience
6. Use vivid descriptions and dramatic pacing
7. Include key moments that will work well with visuals

WORD COUNT STRATEGY:
- Plan your story structure to fit ${targetLength} words from the start
- Write concise, impactful prose - make every sentence count
- Monitor word count as you write
- If approaching ${Math.floor(targetLength * 0.85)} words and not near the end, accelerate toward conclusion

CRITICAL FORMATTING RULES FOR AI VOICE NARRATION:
This script will be read aloud by an AI voice. ONLY include characters that can be spoken:

ALLOWED: Letters, numbers (spell out when appropriate), basic punctuation (. , ? ! : ; ' " -)
FORBIDDEN: asterisks, hashtags, underscores, brackets, special symbols, markdown, emojis

Write ONLY in plain, readable text that an AI narrator can speak naturally.

⚠️ DUAL CRITICAL REQUIREMENTS - BOTH ARE MANDATORY:

REQUIREMENT 1: COMPLETION
- The script must have a clear beginning, middle, and END
- All plot points must be resolved - no cliffhangers or "to be continued"
- The final sentence should provide proper closure
- The script must be ready to record immediately with no missing sections

REQUIREMENT 2: WORD COUNT (EQUALLY IMPORTANT)
- Stay within ${targetLength - 30} to ${targetLength + 30} words TOTAL
- Write concisely and purposefully
- Better to have a complete, well-paced ${targetLength}-word script than an incomplete longer one

FINAL VERIFICATION:
✓ Script complete with proper ending?
✓ Word count between ${targetLength - 30} and ${targetLength + 30}?
✓ Ready to record immediately?

SOURCE MATERIAL FOR STYLE REFERENCE:
${sourceContent.substring(0, 3000)}

${options.customInstructions ? `ADDITIONAL INSTRUCTIONS:\n${options.customInstructions}\n\n` : ''}Create the new script now:`;
    }

    // Calculate appropriate max_tokens based on target length
    // Rule of thumb: 1 word ≈ 1.3 tokens, add 50% buffer for completion
    const estimatedTokens = Math.ceil(targetLength * 1.3 * 1.5);
    // Claude Sonnet 4 supports up to 16,384 output tokens (not 8192!)
    // This allows scripts up to ~8,400 words before hitting the limit
    const maxTokens = Math.min(Math.max(estimatedTokens, 1000), 16384);
    
    logger.info(`Target length: ${targetLength} words, Estimated tokens: ${estimatedTokens}, Max tokens: ${maxTokens}`);
    
    // Use streaming if callback provided
    if (onChunk) {
      let script = '';
      const stream = await anthropic.messages.stream({
        model: 'claude-sonnet-4-20250514',
        max_tokens: maxTokens,
        temperature: 0.9,
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ]
      });

      for await (const chunk of stream) {
        if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
          script += chunk.delta.text;
          onChunk(script);
        }
      }
      
      if (!script) {
        throw new Error('No script generated');
      }

      // Clean script of unwanted characters
      script = cleanScriptForVoice(script);

      logger.info(`Generated script: ${script.length} characters, ~${script.split(' ').length} words`);
      return script;
    } else {
      // Non-streaming mode
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: maxTokens,
        temperature: 0.9,
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ]
      });

      let script = response.content[0].type === 'text' ? response.content[0].text : '';
      
      if (!script) {
        throw new Error('No script generated');
      }

      // Clean script of unwanted characters
      script = cleanScriptForVoice(script);

      logger.info(`Generated script: ${script.length} characters, ~${script.split(' ').length} words`);
      return script;
    }
  } catch (error: any) {
    logger.error('Error generating script with Claude:', error);
    throw new Error(`Script generation failed: ${error.message}`);
  }
};

export const generateImagePrompts = async (script: string, count: number): Promise<string[]> => {
  try {
    logger.info(`Generating ${count} image prompts from script using Claude`);
    
    const prompt = `Based on the following documentary script, create ${count} detailed, cinematic image prompts for an AI image generator.

REQUIREMENTS:
1. Each prompt should describe a specific scene or moment from the script
2. Use cinematic, photorealistic style descriptions
3. Include lighting, mood, and atmosphere details
4. Format: One prompt per line, numbered
5. Suitable for crime/mystery documentary style
6. 16:9 aspect ratio scenes
7. Keep each prompt under 200 characters

SCRIPT:
${script.substring(0, 2000)}

Generate exactly ${count} image prompts (one per line):`;

    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000,
      temperature: 0.8,
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ]
    });

    const promptsText = response.content[0].type === 'text' ? response.content[0].text : '';
    const prompts = promptsText
      .split('\n')
      .filter(line => line.trim().length > 20)
      .map(line => line.replace(/^\d+[\.\)]\s*/, '').trim())
      .slice(0, count);

    if (prompts.length < count) {
      // Fill with generic prompts if needed
      while (prompts.length < count) {
        prompts.push('Dramatic crime scene investigation, moody lighting, cinematic, photorealistic');
      }
    }

    logger.info(`Generated ${prompts.length} image prompts`);
    return prompts;
  } catch (error: any) {
    logger.error('Error generating image prompts with Claude:', error);
    throw new Error(`Image prompt generation failed: ${error.message}`);
  }
};
