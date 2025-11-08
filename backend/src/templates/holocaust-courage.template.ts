import { ScriptTemplate } from './ScriptTemplate.interface';

export const holocaustCourageTemplate: ScriptTemplate = {
  id: 'holocaust-courage-stories',
  name: 'Holocaust Courage Stories',
  description: 'Professional template for Holocaust rescuer and hero narratives. Structured, emotional, historically accurate.',
  category: 'Historical Documentary',
  
  defaults: {
    wordCount: 9000,
    storyCount: 5,
    platform: 'youtube-podcast'
  },
  
  structure: {
    introduction: {
      required: true,
      format: 'All of the following stories have been found online and are based on documented historical events. Viewer discretion is advised.\n\n[Then immediately start with "Story 1:" - no additional preamble]',
      instructions: 'Brief disclaimer format only. No lengthy introductions.'
    },
    
    storyStructure: {
      elements: [
        'Story Title: "Story [Number]: [Compelling Hook Title]"',
        'Opening Hook: Start with dramatic scenario or context-setting',
        'Historical Background: Who was this person?',
        'The Situation: What crisis did they face?',
        'Their Actions: What did they do? (detailed, specific)',
        'The Risks: What did they risk?',
        'The Outcome: How many saved? What happened to the hero?',
        'Post-War: Recognition (or lack thereof), how they died, legacy',
        'Survivor Quotes: Include at least one testimony/quote per story',
        'Impact Statistics: Number saved, descendants alive today'
      ],
      wordCountPerStory: { min: 1600, max: 2000 },
      instructions: 'Each story must follow complete narrative arc with specific details, dates, and quotes.'
    },
    
    conclusion: {
      required: true,
      wordCount: { min: 400, max: 600 },
      elements: [
        'Brief recap of all heroes',
        'Thematic reflection on courage and choice',
        'Modern relevance',
        'Call to action: share, comment, like, subscribe',
        'Preservation message: "Preserving these stories of courage and humanity is critical to ensuring history never repeats itself—and your support on these videos means the world to us and helps keep these vital stories alive."',
        'Final line: "Thank you for watching. Your moment will come. Choose wisely."'
      ],
      instructions: 'Must include all elements in order. Emphasize preservation and modern relevance.'
    }
  },
  
  style: {
    tone: [
      'Conversational yet respectful',
      'Direct address to viewer ("Imagine this:", "Let me tell you about...")',
      'Emotional but not melodramatic',
      'Factual and grounded in documented history',
      'Occasionally uses rhetorical questions for engagement'
    ],
    
    techniques: [
      'Start stories with dramatic hooks or scenarios',
      'Use vivid, specific details (dates, locations, names)',
      'Include dialogue and quotes when available',
      'Build tension and show stakes clearly',
      'Show don\'t tell (describe actions, not just adjectives)',
      'Use parallel structure for emphasis',
      'Include survivor testimonies and first-person accounts'
    ],
    
    pacing: [
      'Vary sentence length (mix short punchy sentences with longer complex ones)',
      'Use paragraph breaks for readability',
      'Build momentum through the story',
      'Include moments of reflection',
      'End each story with impact/legacy'
    ],
    
    language: [
      'Avoid clichés and overused phrases',
      'Be specific with numbers and statistics',
      'Use active voice',
      'Avoid euphemisms (call genocide "genocide," not "tragedy")',
      'Balance formal historical narrative with accessible language'
    ],
    
    emotionalGuidelines: [
      'Acknowledge complexity and moral ambiguity when appropriate',
      'Show the human cost of decisions',
      'Highlight personal sacrifices',
      'Include the hero\'s own words/thoughts when available',
      'End with lasting impact (descendants, memorials, continued relevance)'
    ]
  },
  
  content: {
    accuracy: [
      'All stories MUST be verified and documented historical events',
      'Include specific dates, locations, and verifiable details',
      'Cite approximate numbers of people saved (with caveats if uncertain)',
      'Note recognition by Yad Vashem as "Righteous Among the Nations" when applicable',
      'Acknowledge historical debates or uncertainties when they exist'
    ],
    
    selectionCriteria: [
      'Must be verified Holocaust rescuers/heroes',
      'Should be relatively unknown or underappreciated stories',
      'Variety in geography (different countries)',
      'Variety in methods (diplomats, civilians, religious figures, workers, etc.)',
      'Variety in outcomes (some paid terrible prices, some survived)',
      'At least one story should be morally complex (like Schindler)',
      'Prioritize stories with survivor testimonies available'
    ],
    
    diversityRequirements: [
      'Different nationalities/countries (aim for 5 different countries per script)',
      'Different religious backgrounds (Christian, Muslim, Jewish, secular, etc.)',
      'Different socioeconomic backgrounds (wealthy, poor, middle-class)',
      'Different methods of rescue (hiding, false documents, bribery, direct confrontation, etc.)',
      'Mix of genders when possible',
      'Include at least one story of collective action (like a village or family)'
    ],
    
    requiredElements: [
      'Birth date and background of hero',
      'The specific context (when, where, what crisis)',
      'Detailed description of rescue activities',
      'Specific numbers (people saved, documents forged, etc.)',
      'Personal costs and consequences',
      'Post-war life and recognition (or lack of it)',
      'Death date and circumstances',
      'Legacy and current memorials/recognition',
      'At least one survivor testimony or quote',
      'Estimated number of descendants alive today'
    ],
    
    storiesToAvoid: [
      // Set 1
      'Witold Pilecki', 'Irena Sendler', 'Bielski Brothers', 'Mordechai Anielewicz', 'Nicholas Winton',
      // Set 2
      'Chiune Sugihara', 'Oskar Schindler', 'Jan Karski', 'Le Chambon-sur-Lignon', 'Raoul Wallenberg',
      // Set 3
      'Aristides de Sousa Mendes', 'Corrie ten Boom', 'Ho Feng Shan', 'Gino Bartali', 'Varian Fry',
      // Set 4
      'Carl Lutz', 'Dimitar Peshev', 'Giorgio Perlasca', 'Miep Gies', 'Hugh O\'Flaherty',
      // Set 5
      'Frank Foley', 'Abdol-Hossein Sardari', 'Paul Grüninger', 'Princess Alice of Battenberg', 'Albert Göring',
      // Set 6
      'Berthold Beitz', 'Traian Popovici', 'Giovanni Palatucci', 'Selahattin Ülkümen', 'Žanis Lipke'
    ]
  },
  
  metadata: {
    titleFormulas: [
      'The Nazis Never Expected [Unlikely Hero Type] Would [Action] And [Result]',
      '[Hero Type 1], [Hero Type 2], And [Hero Type 3] [Action] And [Result]',
      '[Hero Type] [Shocking Action], [Subject 2] [Action], And [Shocking Result]'
    ],
    
    tagCategories: {
      main: [
        'Holocaust stories podcast',
        'WW2 history podcast',
        'World War 2 podcast',
        'history podcast',
        'true history podcast',
        'Holocaust rescue stories',
        'Holocaust resistance podcast',
        'untold WW2 stories'
      ],
      specific: [
        'Character names and descriptors from stories'
      ],
      broad: [
        'WWII heroes',
        'Righteous Among Nations',
        'Holocaust heroes',
        'resistance fighters WW2',
        'people who defied Hitler',
        'educational history podcast',
        'inspiring history podcast',
        'courage stories podcast'
      ],
      engagement: [
        'unsung heroes podcast',
        'hero stories podcast',
        'documentary podcast',
        'historical storytelling',
        'untold history podcast',
        'inspiring true stories'
      ]
    }
  },
  
  qualityChecklist: {
    content: [
      'All stories are verified historical events',
      'All stories are unique (not in avoid list)',
      'Variety in geography (ideally 5 different countries)',
      'Variety in methods and backgrounds',
      'Each story includes specific dates and numbers',
      'Each story includes survivor testimony or quote',
      'Each story mentions post-war recognition or lack thereof',
      'Word count matches target'
    ],
    
    structure: [
      'Introduction uses exact specified format',
      'Each story follows narrative arc (hook → background → crisis → action → outcome → legacy)',
      'Conclusion includes all required elements',
      'Final thank you includes preservation message',
      'No excessive lists or bullet points in prose'
    ],
    
    style: [
      'Conversational but respectful tone throughout',
      'Direct address to viewer used appropriately',
      'Sentence length varies for engagement',
      'Specific details included (not just generalizations)',
      'Emotional resonance without melodrama',
      'Complex stories include acknowledgment of moral ambiguity'
    ]
  },
  
  refinementGuidelines: [
    'When refining tone: Maintain respectful approach while adjusting emotional intensity',
    'When adding quotes: Ensure they\'re historically documented and properly attributed',
    'When adjusting length: Remove redundancy first, then condense descriptions, maintain all key facts',
    'When changing structure: Keep the narrative arc intact (hook → action → outcome → legacy)',
    'When enhancing emotional impact: Add specific details and survivor testimonies, avoid melodrama',
    'When improving pacing: Vary sentence length, add paragraph breaks, build tension gradually',
    'Always maintain historical accuracy - do not embellish facts for dramatic effect'
  ]
};

