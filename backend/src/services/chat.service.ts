import Anthropic from '@anthropic-ai/sdk';
import logger from '../utils/logger';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatResponse {
  message: string;
  shouldGenerate: boolean;
  generationParams?: {
    prompt: string;
    wordCount: number;
    templateId?: string;
    storyCount?: number;
  };
}

export const handleConversationalChat = async (
  userMessage: string,
  conversationHistory: ChatMessage[]
): Promise<ChatResponse> => {
  try {
    logger.info(`Processing conversational chat message: "${userMessage.substring(0, 100)}..."`);

    // Build context-aware prompt
    const systemPrompt = `You are an AI assistant helping users create videos. Your job is to have a natural conversation and gather information before generating a video.

Key guidelines:
1. Be conversational and helpful
2. Ask clarifying questions if needed (length, topic details, style preferences)
3. When the user is ready to generate, respond with: "Great! I'll generate that video for you now."
4. Don't ask too many questions - if you have enough info, offer to generate
5. If user says "yes", "go ahead", "create it", or similar - that means generate
6. Keep responses brief and natural

When you're ready to trigger video generation, end your response with:
[GENERATE: prompt="the video prompt", wordCount=number, templateId="optional-template-id", storyCount=number]

The prompt should be a clear description of what video to create based on the conversation.`;

    // Prepare messages for Claude
    const messages: Anthropic.MessageParam[] = [];
    
    // Add conversation history
    for (const msg of conversationHistory) {
      messages.push({
        role: msg.role,
        content: msg.content
      });
    }
    
    // Add current user message
    messages.push({
      role: 'user',
      content: userMessage
    });

    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      temperature: 0.7,
      system: systemPrompt,
      messages
    });

    const assistantMessage = response.content[0].type === 'text' ? response.content[0].text : '';
    
    logger.info(`Chat response: "${assistantMessage.substring(0, 100)}..."`);

    // Check if response contains generation trigger
    const generateMatch = assistantMessage.match(/\[GENERATE:\s*prompt="([^"]+)"(?:,\s*wordCount=(\d+))?(?:,\s*templateId="([^"]+)")?(?:,\s*storyCount=(\d+))?\]/);
    
    if (generateMatch) {
      const [, prompt, wordCount, templateId, storyCount] = generateMatch;
      
      // Remove the generation tag from the message
      const cleanMessage = assistantMessage.replace(/\[GENERATE:.*?\]/, '').trim();
      
      return {
        message: cleanMessage,
        shouldGenerate: true,
        generationParams: {
          prompt,
          wordCount: wordCount ? parseInt(wordCount) : 300,
          templateId: templateId || undefined,
          storyCount: storyCount ? parseInt(storyCount) : undefined
        }
      };
    }

    return {
      message: assistantMessage,
      shouldGenerate: false
    };
  } catch (error: any) {
    logger.error('Conversational chat error:', error);
    throw new Error(`Chat failed: ${error.message}`);
  }
};

