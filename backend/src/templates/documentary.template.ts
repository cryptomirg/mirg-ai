import { ScriptTemplate } from './ScriptTemplate.interface';

export const documentaryTemplate: ScriptTemplate = {
  id: 'youtube-documentary',
  name: 'YouTube Documentary',
  description: 'Standard documentary format for rewriting source material. Engaging, informative, and visually-driven.',
  category: 'Documentary',
  
  defaults: {
    wordCount: 800,
    storyCount: 1,
    platform: 'youtube-documentary'
  },
  
  structure: {
    introduction: {
      required: true,
      format: 'Start with a compelling hook that grabs attention in the first 30 seconds',
      instructions: 'Open with an intriguing question, dramatic statement, or surprising fact that makes viewers want to keep watching.'
    },
    
    storyStructure: {
      elements: [
        'Strong opening hook',
        'Clear narrative arc (beginning, middle, end)',
        'Vivid scene descriptions',
        'Character development or subject exploration',
        'Rising tension and conflict',
        'Key revelations or turning points',
        'Satisfying resolution',
        'Thematic conclusion'
      ],
      wordCountPerStory: { min: 600, max: 1200 },
      instructions: 'Create a complete, engaging narrative that works well with visuals. Focus on storytelling over information dumping.'
    },
    
    conclusion: {
      required: true,
      wordCount: { min: 50, max: 150 },
      elements: [
        'Thematic reflection',
        'Broader implications or lessons',
        'Call to action (optional)',
        'Proper closure'
      ],
      instructions: 'Wrap up the narrative with impact. Give viewers something to think about.'
    }
  },
  
  style: {
    tone: [
      'Third-person documentary narrator',
      'Authoritative yet accessible',
      'Engaging and conversational',
      'Balanced and objective',
      'Occasionally builds dramatic tension',
      'Professional but not dry'
    ],
    
    techniques: [
      'Show don\'t tell - describe scenes vividly',
      'Use active voice',
      'Vary sentence structure',
      'Include dialogue or quotes when relevant',
      'Build scenes with sensory details',
      'Create momentum through pacing',
      'Use dramatic pauses and reveals strategically'
    ],
    
    pacing: [
      'Start strong with immediate hook',
      'Build momentum through the middle',
      'Include moments of reflection',
      'Accelerate toward climax',
      'Wind down thoughtfully',
      'End with impact'
    ],
    
    language: [
      'Clear and concise',
      'Vivid descriptive language',
      'Avoid jargon unless necessary',
      'Use metaphors and comparisons for clarity',
      'Active verbs over passive constructions',
      'Specific details over generalizations'
    ],
    
    emotionalGuidelines: [
      'Build emotional connection through character/subject focus',
      'Use tension and release',
      'Create empathy through detail',
      'Allow space for viewer reflection',
      'Balance information with emotional resonance',
      'End with meaningful takeaway'
    ]
  },
  
  content: {
    accuracy: [
      'Create UNIQUE story - different from source material',
      'Keep narrative style and tone of source',
      'Maintain genre consistency',
      'Include verifiable-sounding details',
      'Balance creativity with believability'
    ],
    
    selectionCriteria: [
      'Story must fit the specified genre',
      'Suitable for the target platform',
      'Works well with visual elements',
      'Has clear narrative arc',
      'Includes dramatic moments',
      'Offers viewer value (entertainment, insight, emotion)'
    ],
    
    diversityRequirements: [
      'Variety in scene types',
      'Mix of action and reflection',
      'Different emotional beats',
      'Range of descriptive styles',
      'Balance dialogue and narration'
    ],
    
    requiredElements: [
      'Compelling opening hook',
      'Clear protagonist/subject',
      'Defined conflict or tension',
      'Rising action',
      'Climax or key moment',
      'Resolution',
      'Thematic closure'
    ],
    
    storiesToAvoid: []
  },
  
  metadata: {
    titleFormulas: [
      'The [Adjective] Story of [Subject]',
      'How [Subject] [Action] And [Result]',
      'The [Subject] That [Action]: A [Genre] Story',
      '[Subject]: The [Adjective] Truth Behind [Topic]'
    ],
    
    tagCategories: {
      main: [
        'documentary',
        'true story',
        'documentary style',
        'story time'
      ],
      specific: [
        'Based on subject matter'
      ],
      broad: [
        'educational video',
        'storytelling',
        'narrative documentary',
        'video essay'
      ],
      engagement: [
        'interesting stories',
        'must watch',
        'amazing story',
        'true stories'
      ]
    }
  },
  
  qualityChecklist: {
    content: [
      'Story is unique and original (different from source)',
      'Maintains appropriate genre and tone',
      'Includes compelling dramatic moments',
      'Works well with visual storytelling',
      'Provides viewer value',
      'Word count matches target'
    ],
    
    structure: [
      'Strong hook in first 30 seconds',
      'Clear three-act structure',
      'Proper narrative arc',
      'Smooth transitions between scenes',
      'Satisfying conclusion',
      'No incomplete sections'
    ],
    
    style: [
      'Documentary narrator voice maintained',
      'Vivid scene descriptions',
      'Good pacing and momentum',
      'Emotional resonance achieved',
      'Professional yet accessible tone',
      'Visual elements considered'
    ]
  },
  
  refinementGuidelines: [
    'When improving hook: Start with more dramatic question or surprising fact',
    'When adding detail: Focus on sensory descriptions that work with visuals',
    'When adjusting pacing: Vary sentence length and add paragraph breaks',
    'When enhancing emotion: Add specific details and character moments',
    'When tightening: Remove redundancy and unnecessary transitions',
    'When restructuring: Maintain three-act structure and narrative arc',
    'Always consider how narration pairs with potential visuals'
  ]
};

