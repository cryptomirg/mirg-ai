import { ScriptTemplate, TemplatePromptConfig } from '../templates/ScriptTemplate.interface';
import { holocaustCourageTemplate } from '../templates/holocaust-courage.template';
import { creepypastaTemplate } from '../templates/creepypasta.template';
import { documentaryTemplate } from '../templates/documentary.template';
import { creativePromptTemplate } from '../templates/creative-prompt.template';
import logger from '../utils/logger';

class TemplateService {
  private templates: Map<string, ScriptTemplate> = new Map();

  constructor() {
    // Register templates
    this.registerTemplate(holocaustCourageTemplate);
    this.registerTemplate(creepypastaTemplate);
    this.registerTemplate(documentaryTemplate);
    this.registerTemplate(creativePromptTemplate);
  }

  registerTemplate(template: ScriptTemplate): void {
    this.templates.set(template.id, template);
    logger.info(`Template registered: ${template.id}`);
  }

  getTemplate(templateId: string): ScriptTemplate | undefined {
    return this.templates.get(templateId);
  }

  getAllTemplates(): ScriptTemplate[] {
    return Array.from(this.templates.values());
  }

  /**
   * Build a complete prompt from template and user inputs
   */
  buildPrompt(config: TemplatePromptConfig): string {
    const template = this.getTemplate(config.templateId);
    if (!template) {
      throw new Error(`Template not found: ${config.templateId}`);
    }

    const { userInputs } = config;
    const wordCount = userInputs.wordCount || template.defaults.wordCount;
    const storyCount = userInputs.storyCount || template.defaults.storyCount;
    const platform = userInputs.platform || template.defaults.platform;
    
    // Check if this is a multi-story template
    const isMultiStory = storyCount > 1;

    // Calculate words per story
    const wordsForIntro = 50;
    const wordsForConclusion = (template.structure.conclusion.wordCount.min + template.structure.conclusion.wordCount.max) / 2;
    const wordsForStories = wordCount - wordsForIntro - wordsForConclusion;
    const wordsPerStory = Math.floor(wordsForStories / storyCount);
    
    // Prepare conditional content
    const completionRequirement = isMultiStory
      ? `- Generate ALL ${storyCount} stories from START to FINISH\n- Each story must be FULLY COMPLETE with proper endings`
      : `- Generate the COMPLETE script from START to FINISH\n- All narrative elements must be FULLY RESOLVED`;
    
    const balancingStrategy = isMultiStory
      ? `- If ${storyCount} full stories won't fit in ${wordCount} words, write ${Math.max(Math.floor(storyCount * 0.7), 2)} COMPLETE shorter stories\n- Aim for ${wordsPerStory} words per story but adjust proportions to stay within total word limit\n- Better to have fewer COMPLETE stories at the right length than incomplete stories that exceed word count`
      : `- Plan your narrative structure to fit within ${wordCount} words\n- Adjust pacing and detail level to stay within word limit while completing the story\n- Better to have a complete, concise narrative than an incomplete verbose one`;
    
    const finalChecklistFirst = isMultiStory
      ? `✓ All ${storyCount} stories are complete with proper endings?`
      : `✓ Complete narrative with proper ending?`;
    
    const generateInstruction = isMultiStory
      ? `with ${storyCount} stories `
      : ``;

    // Build the comprehensive prompt
    const prompt = `
# SCRIPT GENERATION INSTRUCTIONS

You are creating a ${template.name} script.

## 🎯 TARGET SPECIFICATIONS - CRITICAL REQUIREMENTS

- **Total Word Count**: ${wordCount} words (acceptable range: ${wordCount - 30} to ${wordCount + 30} words)
${isMultiStory ? `- **Number of Stories**: ${storyCount}
- **Words Per Story**: Approximately ${wordsPerStory} words` : ''}
- **Platform**: ${platform}
${userInputs.topic ? `- **Topic/Theme**: ${userInputs.topic}` : ''}
${userInputs.customInstructions ? `\n**Additional Instructions**: ${userInputs.customInstructions}\n` : ''}

### WORD COUNT STRATEGY (CRITICAL - READ CAREFULLY)
1. **Plan Before Writing**: Structure your script to fit within ${wordCount} words BEFORE you start writing
${isMultiStory ? `2. **Monitor As You Write**: Keep track of word count - aim for approximately ${wordsPerStory} words per story` : '2. **Monitor As You Write**: Keep track of word count as you progress through the narrative'}
3. **Balance Quality and Length**: Write concise, impactful prose rather than verbose descriptions
${isMultiStory ? `4. **Adjustment Strategy**: If you reach ${Math.floor(wordCount * 0.85)} words and haven't started the last story, wrap up the current story and move to conclusion` : `4. **Adjustment Strategy**: If you reach ${Math.floor(wordCount * 0.85)} words and haven't started wrapping up, begin moving toward conclusion`}
5. **Completion Priority**: BOTH word count AND completion are equally critical - plan to achieve both

## STRUCTURE REQUIREMENTS

### Introduction
${template.structure.introduction.required ? `**Required Format**:\n${template.structure.introduction.format}\n\n${template.structure.introduction.instructions}` : 'Optional'}

### ${isMultiStory ? 'Story Structure' : 'Narrative Structure'}
${isMultiStory ? `Each of the ${storyCount} stories must include:` : 'Your script must include:'}
${template.structure.storyStructure.elements.map(el => `- ${el}`).join('\n')}

${isMultiStory ? `**Word Count Per Story**: ${wordsPerStory} words (${template.structure.storyStructure.wordCountPerStory.min}-${template.structure.storyStructure.wordCountPerStory.max} words acceptable range)` : ''}

**Instructions**: ${template.structure.storyStructure.instructions}

### Conclusion
${template.structure.conclusion.required ? `**Required** (${template.structure.conclusion.wordCount.min}-${template.structure.conclusion.wordCount.max} words)\n\n**Must Include**:\n${template.structure.conclusion.elements.map(el => `- ${el}`).join('\n')}\n\n${template.structure.conclusion.instructions}` : 'Optional'}

## WRITING STYLE

### Tone
${template.style.tone.map(t => `- ${t}`).join('\n')}

### Narrative Techniques
${template.style.techniques.map(t => `- ${t}`).join('\n')}

### Pacing
${template.style.pacing.map(p => `- ${p}`).join('\n')}

### Language Guidelines
${template.style.language.map(l => `- ${l}`).join('\n')}

### Emotional Guidelines
${template.style.emotionalGuidelines.map(e => `- ${e}`).join('\n')}

## CONTENT REQUIREMENTS

### Historical Accuracy
${template.content.accuracy.map(a => `- ${a}`).join('\n')}

### Story Selection Criteria
${template.content.selectionCriteria.map(c => `- ${c}`).join('\n')}

### Diversity Requirements
${template.content.diversityRequirements.map(d => `- ${d}`).join('\n')}

### Required Elements Per Story
${template.content.requiredElements.map(r => `- ${r}`).join('\n')}

${template.content.storiesToAvoid.length > 0 ? `\n### CRITICAL: Stories to AVOID (Already Used)\nDo NOT use any of these people/stories:\n${template.content.storiesToAvoid.map(s => `- ${s}`).join('\n')}` : ''}

## QUALITY STANDARDS

Before finalizing, ensure:

**Content**:
${template.qualityChecklist.content.map(c => `☐ ${c}`).join('\n')}

**Structure**:
${template.qualityChecklist.structure.map(s => `☐ ${s}`).join('\n')}

**Style**:
${template.qualityChecklist.style.map(s => `☐ ${s}`).join('\n')}

---

## CRITICAL FORMATTING RULES FOR AI VOICE NARRATION
This script will be read aloud by an AI voice. ONLY include characters that can be spoken:

**ALLOWED:**
- Letters (A-Z, a-z)
- Numbers when they should be read (spell out "five" instead of "5" when appropriate)
- Basic punctuation: . , ? ! : ; ' " -
- Spaces and line breaks

**ABSOLUTELY FORBIDDEN:**
- NO asterisks (*) or other emphasis markers
- NO hashtags (#) or number signs
- NO underscores (_)
- NO brackets [ ] { } < >
- NO markdown formatting (**, __, ~~, etc.)
- NO special symbols (@, $, %, ^, &, +, =, |, \, /)
- NO emojis or unicode symbols
- NO bullets or list markers (•, -, *, etc.)
- NO HTML or XML tags

**IMPORTANT:** Write ONLY in plain, readable text that an AI narrator can speak naturally.

---

## ⚠️ DUAL CRITICAL REQUIREMENTS - BOTH ARE MANDATORY

**REQUIREMENT 1: COMPLETION (NON-NEGOTIABLE)**
${completionRequirement}
- Include the required introduction AND conclusion sections
- DO NOT stop mid-story, mid-paragraph, or mid-sentence
- The script must be ready to record immediately - NO placeholders, NO "to be continued", NO incomplete sections
- The final sentence of the conclusion must provide proper closure

**REQUIREMENT 2: WORD COUNT (EQUALLY IMPORTANT)**
- Stay within ${wordCount - 30} to ${wordCount + 30} words TOTAL
- Monitor your word count throughout writing
- Write concisely and purposefully - make every sentence count
- If approaching word limit, write more efficiently while still completing the script
- Quality over quantity - tight, impactful writing is better than verbose filler

**BALANCING STRATEGY:**
${balancingStrategy}
- Plan your pacing: if you reach ${Math.floor(wordCount * 0.75)} words and aren't near conclusion, accelerate

**FINAL VERIFICATION CHECKLIST:**
${finalChecklistFirst}
✓ Introduction and conclusion sections included?
✓ Total word count is between ${wordCount - 30} and ${wordCount + 30}?
✓ No sentences cut off mid-way?
✓ Script is ready to record immediately?

Remember: BOTH completion AND word count are critical requirements. Plan your writing to achieve both.

Now generate the complete ${wordCount}-word script ${generateInstruction}following ALL specifications above.
`;

    return prompt.trim();
  }

  /**
   * Build refinement prompt for iterating on existing script
   */
  buildRefinementPrompt(
    templateId: string,
    currentScript: string,
    userRequest: string,
    conversationHistory: Array<{ role: string; content: string }>
  ): string {
    const template = this.getTemplate(templateId);
    if (!template) {
      throw new Error(`Template not found: ${templateId}`);
    }

    const refinementPrompt = `
# SCRIPT REFINEMENT REQUEST

You are refining a ${template.name} script based on user feedback.

## REFINEMENT GUIDELINES
${template.refinementGuidelines.map(g => `- ${g}`).join('\n')}

## CURRENT SCRIPT
\`\`\`
${currentScript}
\`\`\`

${conversationHistory.length > 0 ? `## PREVIOUS REFINEMENTS\n${conversationHistory.map(h => `**${h.role}**: ${h.content}`).join('\n\n')}` : ''}

## USER'S REFINEMENT REQUEST
${userRequest}

## YOUR TASK
1. Understand what the user wants changed
2. Apply the changes while maintaining:
   - The overall structure and format
   - Historical accuracy
   - The established tone and style
   - Word count (unless specifically asked to change it)
3. Make ONLY the requested changes - don't rewrite unrelated parts
4. Ensure the refined section flows naturally with the rest of the script

## CRITICAL FORMATTING RULES FOR AI VOICE NARRATION
This script will be read aloud by an AI voice. ONLY include characters that can be spoken:

**ALLOWED:**
- Letters (A-Z, a-z)
- Numbers when they should be read (spell out "five" instead of "5" when appropriate)
- Basic punctuation: . , ? ! : ; ' " -
- Spaces and line breaks

**ABSOLUTELY FORBIDDEN:**
- NO asterisks (*) or other emphasis markers
- NO hashtags (#) or number signs
- NO underscores (_)
- NO brackets [ ] { } < >
- NO markdown formatting (**, __, ~~, etc.)
- NO special symbols (@, $, %, ^, &, +, =, |, \\, /)
- NO emojis or unicode symbols
- NO bullets or list markers (•, -, *, etc.)
- NO HTML or XML tags

## CRITICAL OUTPUT INSTRUCTIONS
**DO NOT INCLUDE ANY COMMENTARY, EXPLANATIONS, OR META-TEXT IN YOUR RESPONSE.**

Your response must contain ONLY the refined script text itself - the exact words that will be read by the AI narrator.

Do NOT write:
- "Here's the revised script..."
- "I've made the following changes..."
- "I notice that..."
- Any explanation or discussion about the changes

ONLY write the actual script narration text, starting immediately with the first word of the script.

## ⚠️ CRITICAL COMPLETION REQUIREMENT
**The refined script MUST be COMPLETE from beginning to end.**

- Return the ENTIRE script, not just the changed parts
- All stories must be FULLY COMPLETE with proper endings
- Include introduction AND conclusion sections
- DO NOT stop mid-story, mid-paragraph, or mid-sentence
- The script must be ready to record immediately
- NO placeholders, NO "to be continued", NO incomplete sections

Now provide the complete revised script with the requested changes applied. Remember: ONLY the script text, nothing else.
`;

    return refinementPrompt.trim();
  }

  /**
   * Get quick action prompts for common refinements
   */
  getQuickActions(templateId: string): Array<{ label: string; prompt: string }> {
    const template = this.getTemplate(templateId);
    if (!template) return [];

    return [
      {
        label: 'Make it more emotional',
        prompt: 'Increase the emotional impact of the stories. Add more personal details, survivor testimonies, and emotional moments while maintaining historical accuracy and respectful tone.'
      },
      {
        label: 'Add more quotes',
        prompt: 'Add more direct quotes from survivors, witnesses, or the heroes themselves throughout the stories. Ensure all quotes are historically documented.'
      },
      {
        label: 'Make it shorter',
        prompt: 'Condense the script by 20% while keeping all key facts, dates, and important details. Remove redundancy and tighten descriptions.'
      },
      {
        label: 'Enhance the opening',
        prompt: 'Make the opening of each story more gripping and dramatic. Start with powerful hooks that immediately capture attention.'
      },
      {
        label: 'Add more statistics',
        prompt: 'Include more specific numbers, statistics, and quantifiable details about people saved, documents forged, and lasting impact.'
      },
      {
        label: 'Strengthen conclusion',
        prompt: 'Make the conclusion more powerful and impactful. Emphasize modern relevance and the importance of remembering these stories.'
      }
    ];
  }
}

export const templateService = new TemplateService();

