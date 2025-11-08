import Anthropic from '@anthropic-ai/sdk';
import logger from '../utils/logger';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

interface TitleTagsResult {
  titles: string[];
  tags: string[];
}

export const generateTitleAndTags = async (script: string, templateId?: string): Promise<TitleTagsResult> => {
  try {
    logger.info('Generating YouTube title and tags with Claude');
    
    // Extract first 2000 characters for context
    const scriptSummary = script.substring(0, 2000);
    
    const prompt = `Based on the following video script, generate compelling YouTube titles and SEO tags.

SCRIPT EXCERPT:
${scriptSummary}

TITLE REQUIREMENTS:
- Generate 5 different title options
- Each should be 60-70 characters (optimal for YouTube)
- Use proven formulas:
  * SETUP-REVERSAL: "X Did Y. What Happened Next Will Z."
  * THREE-PERSON LIST: "Name1, Name2, and Name3: The Heroes Who..."
  * CONTRAST: "When X Threatened Y, These Z Changed Everything"
- Include numbers when relevant
- Create emotional hooks
- Be specific and intriguing
- Make them click-worthy but NOT clickbait

TAG REQUIREMENTS:
- Generate 28-30 relevant tags
- Mix of:
  * Main topic tags (5-7)
  * Character/specific tags (5-7)
  * Broad historical tags (5-7)
  * Engagement tags (5-7)
  * Related topics (5-7)
- Use both single words and 2-3 word phrases
- Include variations and related terms
- Optimize for SEO and discoverability

FORMAT YOUR RESPONSE EXACTLY LIKE THIS:

TITLES:
1. [Title option 1]
2. [Title option 2]
3. [Title option 3]
4. [Title option 4]
5. [Title option 5]

TAGS:
tag1, tag2, tag3, tag4, tag5, tag6, tag7, tag8, tag9, tag10, tag11, tag12, tag13, tag14, tag15, tag16, tag17, tag18, tag19, tag20, tag21, tag22, tag23, tag24, tag25, tag26, tag27, tag28, tag29, tag30

Generate the titles and tags now:`;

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

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '';
    
    if (!responseText) {
      throw new Error('No response from Claude');
    }

    // Parse titles
    const titlesMatch = responseText.match(/TITLES?:\s*([\s\S]*?)(?=TAGS?:|$)/i);
    const titles: string[] = [];
    
    if (titlesMatch) {
      const titlesText = titlesMatch[1];
      const titleLines = titlesText.split('\n').filter(line => line.trim());
      
      for (const line of titleLines) {
        // Remove numbering like "1. ", "2. ", etc.
        const cleanTitle = line.replace(/^\d+[\.\)]\s*/, '').trim();
        if (cleanTitle && cleanTitle.length > 10) {
          titles.push(cleanTitle);
        }
      }
    }

    // Parse tags
    const tagsMatch = responseText.match(/TAGS?:\s*([\s\S]*?)$/i);
    let tags: string[] = [];
    
    if (tagsMatch) {
      const tagsText = tagsMatch[1].trim();
      tags = tagsText
        .split(/[,\n]/)
        .map(tag => tag.trim())
        .filter(tag => tag.length > 0 && tag.length < 50);
    }

    // Ensure we have at least some titles and tags
    if (titles.length === 0) {
      titles.push('Untitled Video');
    }

    if (tags.length === 0) {
      tags.push('video', 'documentary', 'story');
    }

    logger.info(`Generated ${titles.length} titles and ${tags.length} tags`);

    return {
      titles,
      tags
    };
  } catch (error: any) {
    logger.error('Error generating title and tags with Claude:', error);
    throw new Error(`Title/tags generation failed: ${error.message}`);
  }
};

