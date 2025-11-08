import { ScriptTemplate } from './ScriptTemplate.interface';

export const creativePromptTemplate: ScriptTemplate = {
  id: 'creative-prompt',
  name: 'Creative Prompt',
  description: 'Original story creation from user\'s creative direction. Maximum flexibility for any genre or style.',
  category: 'Creative Writing',
  
  defaults: {
    wordCount: 800,
    storyCount: 1,
    platform: 'youtube-documentary'
  },
  
  structure: {
    introduction: {
      required: true,
      format: 'Start with a powerful, attention-grabbing hook in the first 30 seconds',
      instructions: 'Make viewers immediately curious. Open with action, mystery, or a compelling question.'
    },
    
    storyStructure: {
      elements: [
        'Powerful opening hook',
        'Compelling characters or subjects',
        'Vivid settings and atmosphere',
        'Clear conflict or tension',
        'Plot development and reveals',
        'Dramatic pacing',
        'Surprising twists or revelations',
        'Emotional beats',
        'Satisfying resolution'
      ],
      wordCountPerStory: { min: 600, max: 1500 },
      instructions: 'Tell a complete, engaging story from beginning to end. Focus on originality, creativity, and emotional impact.'
    },
    
    conclusion: {
      required: true,
      wordCount: { min: 50, max: 150 },
      elements: [
        'Resolution of main plot points',
        'Emotional closure',
        'Thematic payoff',
        'Memorable final moment'
      ],
      instructions: 'Provide proper closure. Leave viewers satisfied but thinking. No cliffhangers.'
    }
  },
  
  style: {
    tone: [
      'Adapts to genre and user direction',
      'Engaging and immersive',
      'Emotionally resonant',
      'Confident narrative voice',
      'Appropriate for platform and audience',
      'Maintains consistency throughout'
    ],
    
    techniques: [
      'Vivid sensory descriptions',
      'Show don\'t tell',
      'Build compelling characters',
      'Create atmospheric settings',
      'Use dialogue effectively',
      'Build and release tension',
      'Include surprising revelations',
      'Layer meaning and theme'
    ],
    
    pacing: [
      'Hook viewers in first 30 seconds',
      'Establish world/characters quickly',
      'Build momentum steadily',
      'Include quieter moments for contrast',
      'Accelerate toward climax',
      'Allow space for emotional impact',
      'Close with resonance'
    ],
    
    language: [
      'Rich and evocative',
      'Genre-appropriate vocabulary',
      'Varied sentence structure',
      'Active and dynamic verbs',
      'Specific concrete details',
      'Metaphor and imagery when effective',
      'Clear and purposeful'
    ],
    
    emotionalGuidelines: [
      'Create emotional investment in characters',
      'Build authentic emotional arcs',
      'Use specific details to evoke feeling',
      'Balance different emotional tones',
      'Earn emotional moments through setup',
      'Leave viewers with lasting impression'
    ]
  },
  
  content: {
    accuracy: [
      'Maintain internal consistency',
      'Genre conventions respected or subverted intentionally',
      'Logical cause and effect',
      'Character motivations make sense',
      'World-building is coherent'
    ],
    
    selectionCriteria: [
      'Aligns with user\'s creative direction',
      'Fits specified genre',
      'Appropriate for target platform',
      'Original and creative',
      'Dramatically satisfying',
      'Works with visual storytelling'
    ],
    
    diversityRequirements: [
      'Varied scene types',
      'Mix of action and reflection',
      'Different emotional registers',
      'Range of narrative techniques',
      'Balanced pacing throughout'
    ],
    
    requiredElements: [
      'Clear beginning, middle, and end',
      'Protagonist or central focus',
      'Conflict or tension',
      'Character development or change',
      'Rising action',
      'Climactic moment',
      'Resolution and closure',
      'Thematic coherence'
    ],
    
    storiesToAvoid: []
  },
  
  metadata: {
    titleFormulas: [
      '[Dramatic Adjective] [Genre] Story: [Intriguing Hook]',
      'The [Subject] Who [Action] And [Surprising Result]',
      '[Genre] Story: [Compelling Title]',
      '[Number]-Word [Genre] Story That Will [Effect]'
    ],
    
    tagCategories: {
      main: [
        'original story',
        'creative writing',
        'story time',
        'narrative'
      ],
      specific: [
        'Genre-specific tags',
        'Character/plot-specific tags'
      ],
      broad: [
        'storytelling',
        'original content',
        'creative story',
        'narrative story'
      ],
      engagement: [
        'must watch',
        'amazing story',
        'story with twist',
        'engaging story'
      ]
    }
  },
  
  qualityChecklist: {
    content: [
      'Story aligns with user\'s creative direction',
      'Genre conventions handled appropriately',
      'Original and creative execution',
      'Internal consistency maintained',
      'Emotionally engaging',
      'Word count matches target'
    ],
    
    structure: [
      'Strong hook in first 30 seconds',
      'Clear three-act structure',
      'Proper setup and payoff',
      'All plot threads resolved',
      'Satisfying conclusion',
      'No incomplete sections'
    ],
    
    style: [
      'Consistent narrative voice',
      'Vivid and immersive descriptions',
      'Effective character development',
      'Good pacing and momentum',
      'Emotional resonance achieved',
      'Appropriate tone for genre'
    ]
  },
  
  refinementGuidelines: [
    'When improving characterization: Add specific details, motivations, and reactions',
    'When enhancing atmosphere: Use more sensory details and environmental descriptions',
    'When tightening plot: Remove tangents, strengthen cause-effect chains',
    'When adding emotion: Focus on specific moments and character interiority',
    'When improving pacing: Adjust sentence length, add scene breaks, cut unnecessary exposition',
    'When enhancing creativity: Subvert expectations, add unexpected details, deepen themes',
    'Always maintain story completeness - no cliffhangers or unresolved plot points'
  ]
};

