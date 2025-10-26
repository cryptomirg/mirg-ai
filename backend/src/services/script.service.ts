import Anthropic from '@anthropic-ai/sdk';
import logger from '../utils/logger';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

interface ScriptOptions {
  platform?: string;
  customInstructions?: string;
}

export const generateScript = async (
  sourceContent: string, 
  targetLength: number,
  genre: string,
  sourceType: 'url' | 'transcript' | 'prompt' = 'transcript',
  options: ScriptOptions = {},
  onChunk?: (chunk: string) => void
): Promise<string> => {
  try {
    logger.info(`Generating script with Claude - Source: ${sourceType}, Target: ${targetLength} words, Genre: ${genre}, Platform: ${options.platform || 'default'}`);
    
    let prompt: string;
    const platform = options.platform || 'youtube-documentary';
    
    // Creepypasta format
    if (platform === 'youtube-creepypasta') {
      // Dynamic story count based on target length
      let storyCount: number;
      if (targetLength <= 200) {
        storyCount = 2; // Very short: 2 stories
      } else if (targetLength <= 400) {
        storyCount = 3; // Short: 3 stories
      } else if (targetLength <= 600) {
        storyCount = 5; // Medium: 5 stories
      } else {
        storyCount = 10; // Long: 10 stories
      }
      
      const wordsPerStory = Math.floor(targetLength / storyCount);
      
      prompt = `Create a YouTube creepypasta script for the topic/niche: "${sourceContent}" with EXACTLY ${storyCount} stories, formatted for AI voiceover narration.

CRITICAL WORD COUNT REQUIREMENT:
- TOTAL SCRIPT MUST BE APPROXIMATELY ${targetLength} WORDS (±10 words)
- EACH OF THE ${storyCount} STORIES MUST BE APPROXIMATELY ${wordsPerStory} WORDS
- DO NOT EXCEED ${Math.ceil(targetLength * 1.1)} WORDS TOTAL
- Opening: "All of the following stories have been found either in the creepypasta subreddit or online. Viewer discretion is advised." (20 words)
- Closing: "Comment your favorite story, like the video, and subscribe for daily stories." (15 words)
- Remaining words for stories: ${targetLength - 35} words / ${storyCount} = ${Math.floor((targetLength - 35) / storyCount)} words per story

FORMAT REQUIREMENTS:
- Structure: ${storyCount * 4} even paragraphs total (4 paragraphs per story for smooth AI voiceover flow)
- Each story: EXACTLY ${wordsPerStory} words (±5 words)

STORY STYLE:
- First-person narratives from believable perspectives (former employees, collectors, fans, investigators, family members)
- Grounded in reality with supernatural/disturbing elements
- Documentary/testimonial tone - stories should feel like real accounts
- Gradual tension building rather than immediate scares
- Psychological horror over explicit gore
- Ambiguous endings that imply rather than explain everything
- Stories should feel interconnected to the niche/topic

STORY TYPES TO INCLUDE:
1. Lost/banned episodes or content
2. Behind-the-scenes production secrets
3. Cursed merchandise or objects
4. Former employee testimonies
5. Obsessed fans or collectors
6. Mysterious broadcasts or transmissions
7. Real-world locations that inspired the content
8. Voice actors or creators with disturbing experiences
9. Hidden messages or predictions
10. Unfinished or rejected projects

CONTENT GUIDELINES:
- Keep it creepy but not gratuitously violent
- Focus on psychological unease and implications
- Use specific details to enhance believability (dates, locations, production codes)
- Avoid clichés like "hyper-realistic blood"
- Make the horror subtle and atmospheric
- Each story should stand alone but connect thematically to the niche

PARAGRAPH STRUCTURE:
Each story gets exactly 4 paragraphs for AI readability. Break naturally at story beats, not mid-scene.

${options.customInstructions ? `ADDITIONAL INSTRUCTIONS:\n${options.customInstructions}\n\n` : ''}Write all ${storyCount} stories now for: ${sourceContent}`;
    }
    // Standard documentary format
    else if (sourceType === 'prompt') {
      // Direct prompt mode - user provides creative direction
      prompt = `You are a professional ${platform.replace('youtube-', '')} scriptwriter. Create an engaging, original ${genre} script based on the following creative direction:

USER'S CREATIVE DIRECTION:
${sourceContent}

SCRIPT REQUIREMENTS:
1. Target length: ${targetLength} words
2. Genre: ${genre}
3. Start with a powerful, attention-grabbing hook in the first 30 seconds
4. Include vivid descriptions, dramatic pacing, and engaging storytelling
5. Use a ${platform.includes('documentary') ? 'documentary narrator style (third-person, authoritative yet engaging)' : 'engaging narrator style'}
6. Create compelling characters, settings, and plot developments
7. Build tension and include surprising revelations or twists
8. Make it suitable for a ${platform} audience
9. Write in a way that works well with visuals and background images

${options.customInstructions ? `ADDITIONAL INSTRUCTIONS:\n${options.customInstructions}\n\n` : ''}Create the complete script now:`;
    } else {
      // Transcript/URL mode - rewrite based on source material
      prompt = `You are a professional ${platform.replace('youtube-', '')} scriptwriter. Based on the following source material, create a completely UNIQUE and ORIGINAL story in the ${genre} genre.

IMPORTANT INSTRUCTIONS:
1. Create a DIFFERENT story with different characters, locations, and plot
2. Keep the same narrative style and tone as the source
3. Start with a compelling hook in the first 30 seconds
4. Target length: ${targetLength} words
5. Make it engaging for a ${platform} audience
6. Use vivid descriptions and dramatic pacing
7. Include key moments that will work well with visuals

SOURCE MATERIAL FOR STYLE REFERENCE:
${sourceContent.substring(0, 3000)}

${options.customInstructions ? `ADDITIONAL INSTRUCTIONS:\n${options.customInstructions}\n\n` : ''}Create the new script now:`;
    }

    // Calculate appropriate max_tokens based on target length
    // Rule of thumb: 1 word ≈ 1.3 tokens, add 20% buffer
    const estimatedTokens = Math.ceil(targetLength * 1.3 * 1.2);
    const maxTokens = Math.min(Math.max(estimatedTokens, 500), 8000); // Between 500 and 8000
    
    logger.info(`Target length: ${targetLength} words, Max tokens: ${maxTokens}`);
    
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

      const script = response.content[0].type === 'text' ? response.content[0].text : '';
      
      if (!script) {
        throw new Error('No script generated');
      }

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
