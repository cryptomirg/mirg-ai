import Anthropic from '@anthropic-ai/sdk';
import { templateService } from './template.service';
import logger from '../utils/logger';

/**
 * Remove AI commentary/meta-text that might precede the actual script
 */
const stripAICommentary = (text: string): string => {
  // Common patterns of AI commentary
  const commentaryPatterns = [
    /^I notice.+?\.\s*/i,
    /^Here's.+?\:\s*/i,
    /^I've.+?\:\s*/i,
    /^I'll.+?\:\s*/i,
    /^I will.+?\:\s*/i,
    /^Let me.+?\:\s*/i,
    /^The.+?mismatch.+?\.\s*/i,
    /^However,.+?\:\s*/i,
    /^Note:.+?\.\s*/i,
    /^Important:.+?\.\s*/i,
    /^Based on.+?\:\s*/i,
    /^As requested.+?\:\s*/i,
    /^I understand.+?\.\s*/i,
    /^(?:Here is|Here's) (?:the|your) (?:revised|refined|updated|edited|complete) script.+?\:\s*/i,
    /^I've (?:made|applied|completed|finished) (?:the|your).+?\:\s*/i
  ];

  let cleaned = text;

  // Remove any commentary at the start
  for (const pattern of commentaryPatterns) {
    cleaned = cleaned.replace(pattern, '');
  }

  // Remove anything before the first paragraph that looks like commentary
  // (e.g., sentences ending with colons or that discuss the script rather than being the script)
  const lines = cleaned.split('\n');
  let startIndex = 0;
  
  for (let i = 0; i < Math.min(lines.length, 10); i++) {
    const line = lines[i].trim();
    if (line.length === 0) continue;
    
    // Skip lines that are clearly meta-commentary
    if (
      line.match(/^I\s/i) ||
      line.match(/guidelines|template|refinement|request/i) ||
      line.match(/:\s*$/i) ||
      line.match(/^However,/i) ||
      line.match(/^Note:/i)
    ) {
      startIndex = i + 1;
      continue;
    }
    
    // Found the actual script start
    break;
  }

  if (startIndex > 0) {
    cleaned = lines.slice(startIndex).join('\n');
  }

  return cleaned.trim();
};

/**
 * Clean script of characters that cannot be read by AI voice
 */
const cleanScriptForVoice = (script: string): string => {
  let cleaned = script
    .replace(/\*+/g, '')
    .replace(/(?<!\d)#(?!\d)/g, '')
    .replace(/_/g, '')
    .replace(/[\[\]{}⟨⟩]/g, '')
    .replace(/[@$%^&+=|\\\/~`]/g, '')
    .replace(/[^\x00-\x7F\u00C0-\u024F\u1E00-\u1EFF]/g, '')
    .replace(/~~(.+?)~~/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/_(.+?)_/g, '$1')
    .replace(/^[\s]*[•\-\*]\s+/gm, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map(line => line.trim())
    .join('\n')
    .trim();
  return cleaned;
};

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

interface RefinementRequest {
  templateId: string;
  currentScript: string;
  userRequest: string;
  conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>;
}

interface RefinementResult {
  refinedScript: string;
  tokensUsed: { input: number; output: number };
}

export class ScriptRefinementService {
  /**
   * Refine a script based on user feedback
   */
  static async refineScript(request: RefinementRequest): Promise<RefinementResult> {
    const { templateId, currentScript, userRequest, conversationHistory } = request;

    try {
      logger.info(`Refining script with template: ${templateId}`);
      logger.info(`User request: ${userRequest}`);

      // Build the refinement prompt
      const refinementPrompt = templateService.buildRefinementPrompt(
        templateId,
        currentScript,
        userRequest,
        conversationHistory
      );

      // Call Claude
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 8000,
        temperature: 0.7,
        messages: [
          {
            role: 'user',
            content: refinementPrompt
          }
        ]
      });

      let refinedScript = response.content[0].type === 'text' 
        ? response.content[0].text 
        : '';

      // First, strip any AI commentary/meta-text
      refinedScript = stripAICommentary(refinedScript);
      
      // Then clean script of unwanted characters
      refinedScript = cleanScriptForVoice(refinedScript);

      logger.info(`Script refinement complete. Tokens used: ${response.usage.input_tokens} input, ${response.usage.output_tokens} output`);

      return {
        refinedScript,
        tokensUsed: {
          input: response.usage.input_tokens,
          output: response.usage.output_tokens
        }
      };
    } catch (error: any) {
      logger.error('Script refinement failed:', error);
      throw new Error(`Refinement failed: ${error.message}`);
    }
  }

  /**
   * Apply a quick action to a script
   */
  static async applyQuickAction(
    templateId: string,
    currentScript: string,
    actionLabel: string
  ): Promise<RefinementResult> {
    const quickActions = templateService.getQuickActions(templateId);
    const action = quickActions.find(a => a.label === actionLabel);

    if (!action) {
      throw new Error(`Quick action not found: ${actionLabel}`);
    }

    return this.refineScript({
      templateId,
      currentScript,
      userRequest: action.prompt,
      conversationHistory: []
    });
  }

  /**
   * Get suggestions for improvements based on quality checklist
   */
  static analyzescript(templateId: string, script: string): string[] {
    const template = templateService.getTemplate(templateId);
    if (!template) return [];

    const suggestions: string[] = [];
    const wordCount = script.split(/\s+/).length;

    // Check word count
    if (Math.abs(wordCount - template.defaults.wordCount) > template.defaults.wordCount * 0.1) {
      suggestions.push(`Word count is ${wordCount}, target is ${template.defaults.wordCount}`);
    }

    // Check for quotes
    const quoteCount = (script.match(/"/g) || []).length / 2;
    if (quoteCount < template.defaults.storyCount) {
      suggestions.push('Consider adding more direct quotes from survivors or heroes');
    }

    // Check for specific dates
    const datePattern = /\b\d{4}\b/g;
    const dates = script.match(datePattern) || [];
    if (dates.length < template.defaults.storyCount * 2) {
      suggestions.push('Add more specific dates and timeline details');
    }

    // Check for numbers/statistics
    const numberPattern = /\b\d{1,3}(,\d{3})*\b/g;
    const numbers = script.match(numberPattern) || [];
    if (numbers.length < template.defaults.storyCount * 3) {
      suggestions.push('Include more specific numbers and statistics');
    }

    return suggestions;
  }
}

