import { ScriptTemplate } from './ScriptTemplate.interface';

export const creepypastaTemplate: ScriptTemplate = {
  id: 'youtube-creepypasta',
  name: 'YouTube Creepypasta',
  description: 'Multiple horror stories format with creepy/unsettling narratives. Perfect for horror content channels.',
  category: 'Horror Entertainment',
  
  defaults: {
    wordCount: 600,
    storyCount: 5,
    platform: 'youtube-creepypasta'
  },
  
  structure: {
    introduction: {
      required: true,
      format: 'All of the following stories have been found either in the creepypasta subreddit or online. Viewer discretion is advised.',
      instructions: 'Use exactly this opening line. Keep it brief and ominous.'
    },
    
    storyStructure: {
      elements: [
        'First-person narrative from believable perspective',
        'Grounded opening in reality',
        'Gradual introduction of supernatural/disturbing elements',
        'Specific details for believability (dates, locations, production codes)',
        'Psychological horror and implications',
        'Ambiguous or unsettling ending',
        'Exactly 4 paragraphs per story for AI voiceover flow'
      ],
      wordCountPerStory: { min: 80, max: 150 },
      instructions: 'Each story must feel like a real account. Use documentary/testimonial tone. Build tension gradually. Focus on psychological unease over explicit gore.'
    },
    
    conclusion: {
      required: true,
      wordCount: { min: 15, max: 15 },
      elements: [
        'Call to action for engagement'
      ],
      instructions: 'Must end with: "Comment your favorite story, like the video, and subscribe for daily stories."'
    }
  },
  
  style: {
    tone: [
      'First-person testimonial',
      'Documentary/investigative tone',
      'Believable and grounded',
      'Increasingly unsettling',
      'Atmospheric and psychological',
      'Matter-of-fact delivery enhances creepiness'
    ],
    
    techniques: [
      'Start with mundane, relatable scenarios',
      'Use specific details to enhance believability',
      'Build tension through implication rather than explicit description',
      'Leave some things unexplained',
      'Use subtle foreshadowing',
      'Create sense of mounting dread',
      'End with lingering unease'
    ],
    
    pacing: [
      'Each story: exactly 4 paragraphs for smooth AI voiceover',
      'First paragraph: establish normalcy',
      'Second paragraph: introduce the unusual',
      'Third paragraph: escalate the horror',
      'Fourth paragraph: deliver unsettling conclusion',
      'Break naturally at story beats, not mid-scene'
    ],
    
    language: [
      'Conversational but not casual',
      'Avoid purple prose',
      'Use restraint - less is more',
      'Specific details over vague descriptions',
      'Active voice',
      'Avoid clichés like "hyper-realistic blood"'
    ],
    
    emotionalGuidelines: [
      'Create unease through implication',
      'Focus on psychological discomfort',
      'Make the horror personal and intimate',
      'Use silence/absence to create dread',
      'Leave reader with lingering questions',
      'Horror should feel inevitable yet unexpected'
    ]
  },
  
  content: {
    accuracy: [
      'Stories should feel grounded in reality',
      'Use believable perspectives (former employees, collectors, fans, investigators)',
      'Include plausible details (dates, locations, production information)',
      'Avoid obviously fake or exaggerated elements'
    ],
    
    selectionCriteria: [
      'Stories must connect thematically to the chosen niche/topic',
      'Each story should stand alone but fit the overall theme',
      'Variety in story types (see story types below)',
      'Mix of different horror sub-genres (psychological, cosmic, body horror, etc.)',
      'Range of intensity levels',
      'Stories that feel like they could be real'
    ],
    
    diversityRequirements: [
      'Different narrative perspectives per story',
      'Variety in horror types (psychological, supernatural, technological, etc.)',
      'Different time periods when relevant',
      'Mix of isolated incidents and ongoing situations',
      'Different emotional tones within the horror genre'
    ],
    
    requiredElements: [
      'Believable narrator perspective',
      'Specific contextual details',
      'Gradual escalation of strangeness',
      'Personal stakes for the narrator',
      'Atmospheric descriptions',
      'Unsettling conclusion',
      'Thematic connection to the specified topic/niche'
    ],
    
    storiesToAvoid: []
  },
  
  metadata: {
    titleFormulas: [
      '[Number] Disturbing [Topic] Stories That Will Keep You Up At Night',
      '[Number] Creepy [Topic] Stories Found Online',
      '[Number] True [Topic] Horror Stories That Are Actually Real',
      'These [Number] [Topic] Stories Will Haunt You Forever'
    ],
    
    tagCategories: {
      main: [
        'creepypasta',
        'horror stories',
        'scary stories',
        'true horror',
        'creepy stories'
      ],
      specific: [
        'Topic-specific tags based on niche'
      ],
      broad: [
        'horror narration',
        'scary story time',
        'creepypasta stories',
        'true scary stories',
        'horror compilation'
      ],
      engagement: [
        'scary stories for sleep',
        'horror story compilation',
        'creepy real stories',
        'disturbing stories'
      ]
    }
  },
  
  qualityChecklist: {
    content: [
      'All stories connect to the specified topic/niche',
      'Stories feel believable and grounded',
      'Variety in horror types and perspectives',
      'Each story includes specific, plausible details',
      'Appropriate level of disturbing content (creepy not gratuitous)',
      'Total word count matches target'
    ],
    
    structure: [
      'Opening disclaimer included',
      'Each story has exactly 4 paragraphs',
      'Proper escalation within each story',
      'All stories complete with endings',
      'Closing engagement call included',
      'No markdown or unreadable characters'
    ],
    
    style: [
      'First-person testimonial tone maintained',
      'Psychological horror emphasized',
      'Specific details enhance believability',
      'Restraint used (implications over explicit gore)',
      'Ambiguous endings create lingering unease',
      'All stories feel like they could be real accounts'
    ]
  },
  
  refinementGuidelines: [
    'When making scarier: Add more unsettling details and implications, not explicit gore',
    'When toning down: Reduce intensity of supernatural elements, focus on psychological unease',
    'When adding detail: Include more specific contextual information (dates, locations, production details)',
    'When improving pacing: Ensure each story follows 4-paragraph structure with proper escalation',
    'When enhancing believability: Add mundane details and realistic narrator reactions',
    'When fixing tone: Maintain documentary/testimonial style, avoid being too theatrical',
    'Always maintain the first-person perspective and grounded reality feel'
  ]
};

