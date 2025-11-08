export interface ScriptTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  
  // Default specifications
  defaults: {
    wordCount: number;
    storyCount: number;
    platform: string;
  };
  
  // Structure requirements
  structure: {
    introduction: {
      required: boolean;
      format: string;
      instructions: string;
    };
    storyStructure: {
      elements: string[];
      wordCountPerStory: { min: number; max: number };
      instructions: string;
    };
    conclusion: {
      required: boolean;
      wordCount: { min: number; max: number };
      elements: string[];
      instructions: string;
    };
  };
  
  // Writing style guidelines
  style: {
    tone: string[];
    techniques: string[];
    pacing: string[];
    language: string[];
    emotionalGuidelines: string[];
  };
  
  // Content requirements
  content: {
    accuracy: string[];
    selectionCriteria: string[];
    diversityRequirements: string[];
    requiredElements: string[];
    storiesToAvoid: string[];
  };
  
  // Optional: Title and tags generation
  metadata?: {
    titleFormulas: string[];
    tagCategories: {
      main: string[];
      specific: string[];
      broad: string[];
      engagement: string[];
    };
  };
  
  // Quality checklist
  qualityChecklist: {
    content: string[];
    structure: string[];
    style: string[];
  };
  
  // Instructions for iteration/refinement
  refinementGuidelines: string[];
}

export interface TemplatePromptConfig {
  templateId: string;
  userInputs: {
    topic?: string;
    wordCount: number;
    storyCount?: number;
    platform?: string;
    customInstructions?: string;
  };
}

