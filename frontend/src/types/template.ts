export interface Template {
  id: string;
  name: string;
  description: string;
  category: string;
  defaults: {
    wordCount: number;
    storyCount: number;
    platform: string;
  };
}

export interface QuickAction {
  label: string;
  prompt: string;
}

