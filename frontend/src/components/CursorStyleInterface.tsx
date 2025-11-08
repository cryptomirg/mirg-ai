import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Loader2, CheckCircle, XCircle, AlertTriangle, ChevronDown } from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { v4 as uuidv4 } from 'uuid';
import GenerationPanel from './GenerationPanel';
import Sidebar, { ChatSession } from './Sidebar';
import AuthModal from './AuthModal';
import { useAuth } from '../contexts/AuthContext';
import { chatStorage, StoredSession, StoredMessage } from '../utils/chatStorage';
import { PartialAssets } from '../types';
import * as templateStorage from '../utils/templateStorage';
import type { ScriptTemplate } from '../utils/templateStorage';

interface Message {
  id: string;
  type: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  metadata?: {
    step?: string;
    requiresApproval?: boolean;
    downloadUrl?: string;
  };
}

interface GenerationState {
  stage: 'idle' | 'generating' | 'awaiting-approval' | 'awaiting-voice-selection' | 'complete' | 'partial' | 'failed';
  jobId?: string;
  script?: string;
  editedScript?: string;
  selectedVoice?: string;
  partialAssets?: PartialAssets;
  error?: string;
  downloadUrl?: string;
}

interface ActiveAssets {
  script?: { status: 'generating' | 'completed'; content?: string };
  audio?: { status: 'generating' | 'completed'; path?: string; duration?: number };
  images?: { status: 'generating' | 'completed'; paths?: string[]; current?: number; total?: number };
  titleTags?: { status: 'generating' | 'completed'; titles?: string[]; tags?: string[] };
  videos?: { status: 'generating' | 'completed'; paths?: string[]; current?: number; total?: number };
  thumbnail?: { status: 'generating' | 'completed'; path?: string };
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

function CursorStyleInterface() {
  const { currentUser } = useAuth();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const currentSessionIdRef = useRef<string | null>(null); // Track session ID immediately
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [scriptLength, setScriptLength] = useState(300);
  const [customLength, setCustomLength] = useState('');
  const [useCustomLength, setUseCustomLength] = useState(false);
  const [scriptInstructions, setScriptInstructions] = useState('');
  const [showScriptInstructions, setShowScriptInstructions] = useState(false);
  const [showRefinementChat, setShowRefinementChat] = useState(false);
  const [generationState, setGenerationState] = useState<GenerationState>({ stage: 'idle' });
  const [socket, setSocket] = useState<Socket | null>(null);
  const [activeAssets, setActiveAssets] = useState<ActiveAssets>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [showHome, setShowHome] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [pendingSubmit, setPendingSubmit] = useState(false);
  const [chatWidth, setChatWidth] = useState(40); // Default 40% (20% smaller than 50%)
  const [isResizing, setIsResizing] = useState(false);
  
  // Template management
  const [templates, setTemplates] = useState<ScriptTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [showSaveTemplateModal, setShowSaveTemplateModal] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  
  // Randomized example prompts
  const [examplePrompts] = useState(() => {
    const allExamples = [
      '10 creepypastas about garfield',
      'horror story about AI taking over',
      'mysterious urban legend from Japan',
      'scary true story about deep sea exploration',
      '5 disturbing medical experiments',
      'haunted abandoned mall story',
      'terrifying camping experience in the woods',
      'unsolved mystery from the 1980s',
      'creepy doll collection story',
      'nightmare about alternate dimensions'
    ];
    // Shuffle and pick 3
    return allExamples.sort(() => Math.random() - 0.5).slice(0, 3);
  });

  // Load templates on mount and when user changes
  useEffect(() => {
    if (currentUser) {
      loadTemplates();
    } else {
      setTemplates([]);
    }
  }, [currentUser]);

  const loadTemplates = async () => {
    if (!currentUser) return;
    const userTemplates = await templateStorage.getAllTemplates(currentUser.uid);
    setTemplates(userTemplates);
  };

  const handleSaveTemplate = async () => {
    if (!currentUser || !newTemplateName.trim() || !scriptInstructions.trim()) return;
    
    try {
      await templateStorage.saveTemplate(currentUser.uid, newTemplateName.trim(), scriptInstructions);
      await loadTemplates();
      setShowSaveTemplateModal(false);
      setNewTemplateName('');
    } catch (error) {
      console.error('Error saving template:', error);
      alert('Failed to save template');
    }
  };

  const handleLoadTemplate = async (templateId: string) => {
    if (!currentUser || !templateId) return;
    
    const template = await templateStorage.getTemplate(currentUser.uid, templateId);
    if (template) {
      setScriptInstructions(template.instructions);
      setSelectedTemplateId(templateId);
      await templateStorage.markTemplateUsed(currentUser.uid, templateId);
      await loadTemplates(); // Refresh to update sort order
    }
  };

  const handleDeleteTemplate = async (templateId: string) => {
    if (!currentUser) return;
    
    if (confirm('Are you sure you want to delete this template?')) {
      try {
        await templateStorage.deleteTemplate(currentUser.uid, templateId);
        await loadTemplates();
        if (selectedTemplateId === templateId) {
          setSelectedTemplateId('');
        }
      } catch (error) {
        console.error('Error deleting template:', error);
        alert('Failed to delete template');
      }
    }
  };

  // Session management functions
  const saveCurrentSession = useCallback(async (sessionIdOverride?: string) => {
    // Use override, then ref (immediate), then state (async)
    const sessionId = sessionIdOverride || currentSessionIdRef.current || currentSessionId;
    if (!sessionId || !currentUser) {
      console.log('[Save] Skipping save - no session ID or user', { sessionId, currentUser: !!currentUser });
      return;
    }

    console.log('[Save] Saving session:', { 
      sessionId, 
      messageCount: messages.length,
      firstMessage: messages[0]?.content?.substring(0, 50) 
    });

    // Helper function to remove undefined values (Firestore doesn't allow them)
    const removeUndefined = (obj: any): any => {
      if (obj === null || obj === undefined) return null;
      if (Array.isArray(obj)) return obj.map(removeUndefined);
      if (typeof obj === 'object') {
        const cleaned: any = {};
        for (const key in obj) {
          if (obj[key] !== undefined) {
            cleaned[key] = removeUndefined(obj[key]);
          }
        }
        return cleaned;
      }
      return obj;
    };

    const session: StoredSession = {
      id: sessionId,
      title: messages.length > 0 && messages[0].type === 'user'
        ? chatStorage.generateTitle(messages[0].content)
        : 'New Chat',
      createdAt: new Date().toISOString(),
      lastMessageAt: new Date().toISOString(),
      messages: messages.map(m => ({
        id: m.id,
        type: m.type,
        content: m.content,
        timestamp: m.timestamp.toISOString(),
        metadata: m.metadata ? removeUndefined(m.metadata) : undefined
      })),
      jobId: generationState.jobId || undefined,
      generationState: removeUndefined(generationState),
      activeAssets: removeUndefined(activeAssets)
    };

    await chatStorage.saveSession(currentUser.uid, session);
    console.log('[Save] Session saved successfully');
    
    // Refresh sessions list
    const updatedSessions = await chatStorage.getAllSessions(currentUser.uid);
    setSessions(updatedSessions);
  }, [currentSessionId, currentUser, messages, generationState, activeAssets]);

  const loadSession = useCallback(async (sessionId: string) => {
    if (!currentUser) return;
    
    console.log('[LoadSession] Loading session:', sessionId);
    const session = await chatStorage.getSession(currentUser.uid, sessionId);
    if (!session) {
      console.log('[LoadSession] Session not found');
      return;
    }

    // Set both state and ref
    setCurrentSessionId(sessionId);
    currentSessionIdRef.current = sessionId;
    chatStorage.setCurrentSessionId(sessionId);
    
    // Restore messages
    setMessages(session.messages.map(m => ({
      ...m,
      timestamp: new Date(m.timestamp)
    })));

    // Restore generation state
    if (session.generationState) {
      setGenerationState(session.generationState);
    } else {
      setGenerationState({ stage: 'idle' });
    }

    // Restore active assets
    if (session.activeAssets) {
      setActiveAssets(session.activeAssets);
    } else {
      setActiveAssets({});
    }

    setShowHome(false);
    console.log('[LoadSession] Session loaded with', session.messages.length, 'messages');
  }, [currentUser]);

  const handleNewChat = useCallback(async (): Promise<string> => {
    const newSessionId = uuidv4();
    console.log('[NewChat] Creating new session:', newSessionId);
    
    // Set both state and ref immediately
    setCurrentSessionId(newSessionId);
    currentSessionIdRef.current = newSessionId;
    chatStorage.setCurrentSessionId(newSessionId);
    
    // Reset state
    setMessages([]);
    setGenerationState({ stage: 'idle' });
    setActiveAssets({});
    setInputValue('');
    setShowHome(false);

    // Create empty session if user is logged in
    if (currentUser) {
      console.log('[NewChat] Saving empty session to Firestore');
      const session: StoredSession = {
        id: newSessionId,
        title: 'New Chat',
        createdAt: new Date().toISOString(),
        lastMessageAt: new Date().toISOString(),
        messages: []
      };
      await chatStorage.saveSession(currentUser.uid, session);
      
      const updatedSessions = await chatStorage.getAllSessions(currentUser.uid);
      setSessions(updatedSessions);
      console.log('[NewChat] Session created and saved');
    }
    
    return newSessionId;
  }, [currentUser]);

  const handleSelectSession = useCallback(async (sessionId: string) => {
    console.log('[handleSelectSession] Clicked session:', sessionId, 'Current:', currentSessionId);
    // Always load the session to ensure proper state
    console.log('[handleSelectSession] Loading session...');
    await loadSession(sessionId);
    setShowHome(false);
  }, [loadSession]);

  const handleDeleteSession = useCallback(async (sessionId: string) => {
    if (!currentUser) return;
    
    await chatStorage.deleteSession(currentUser.uid, sessionId);
    const updatedSessions = await chatStorage.getAllSessions(currentUser.uid);
    setSessions(updatedSessions);

    if (currentSessionId === sessionId) {
      // If deleting current session, start new chat
      await handleNewChat();
    }
  }, [currentUser, currentSessionId, handleNewChat]);

  const handleRenameSession = useCallback(async (sessionId: string, newTitle: string) => {
    if (!currentUser) return;
    
    await chatStorage.renameSession(currentUser.uid, sessionId, newTitle);
    const updatedSessions = await chatStorage.getAllSessions(currentUser.uid);
    setSessions(updatedSessions);
  }, [currentUser]);

  const handleHome = () => {
    setShowHome(true);
  };

  // Handle successful auth (continue with pending submit)
  const handleAuthSuccess = async () => {
    setShowAuthModal(false);
    if (pendingSubmit && inputValue.trim()) {
      setPendingSubmit(false);
      // Wait a bit for auth state to update
      setTimeout(async () => {
        await handleSendMessage();
      }, 500);
    }
  };

  // Load sessions on mount and when user changes
  useEffect(() => {
    const loadSessions = async () => {
      if (!currentUser) {
        console.log('[LoadSessions] No user, clearing sessions');
        setSessions([]);
        return;
      }

      console.log('[LoadSessions] Loading sessions for user:', currentUser.uid);

      // Cleanup old sessions (7+ days)
      const cleaned = await chatStorage.cleanupOldSessions(currentUser.uid);
      if (cleaned > 0) {
        console.log(`[LoadSessions] Cleaned up ${cleaned} old sessions`);
      }

      // Migrate localStorage sessions if any exist
      const migrated = await chatStorage.migrateLocalSessions(currentUser.uid);
      if (migrated > 0) {
        console.log(`[LoadSessions] Migrated ${migrated} sessions from localStorage`);
      }
      
      const loadedSessions = await chatStorage.getAllSessions(currentUser.uid);
      console.log(`[LoadSessions] Loaded ${loadedSessions.length} sessions from Firestore`);
      setSessions(loadedSessions);
      
      const lastSessionId = chatStorage.getCurrentSessionId();
      if (lastSessionId) {
        console.log('[LoadSessions] Restoring last session:', lastSessionId);
        await loadSession(lastSessionId);
      } else if (loadedSessions.length > 0) {
        console.log('[LoadSessions] No last session, loading most recent');
        await loadSession(loadedSessions[0].id);
      } else {
        console.log('[LoadSessions] No sessions found, staying on welcome screen');
      }
    };

    loadSessions();
  }, [currentUser, loadSession]);

  // Save current session whenever messages change - direct approach
  useEffect(() => {
    const sessionId = currentSessionIdRef.current || currentSessionId;
    console.log('[useEffect:Messages] Save trigger:', {
      sessionId,
      messageCount: messages.length,
      hasUser: !!currentUser
    });
    
    if (!sessionId || messages.length === 0 || !currentUser) {
      console.log('[useEffect:Messages] Conditions not met:', { 
        hasSessionId: !!sessionId, 
        hasMessages: messages.length > 0, 
        hasUser: !!currentUser 
      });
      return;
    }
    
    console.log('[useEffect:Messages] Conditions met, saving session...');
    
    // Direct save without delay to ensure immediate persistence
    const performSave = async () => {
      try {
        console.log('[useEffect:Messages] Executing save with', messages.length, 'messages');
        
        // Helper function to remove undefined values (Firestore doesn't allow them)
        const removeUndefined = (obj: any): any => {
          if (obj === null || obj === undefined) return null;
          if (Array.isArray(obj)) return obj.map(removeUndefined);
          if (typeof obj === 'object') {
            const cleaned: any = {};
            for (const key in obj) {
              if (obj[key] !== undefined) {
                cleaned[key] = removeUndefined(obj[key]);
              }
            }
            return cleaned;
          }
          return obj;
        };
        
        const session: StoredSession = {
          id: sessionId,
          title: messages.length > 0 && messages[0].type === 'user'
            ? chatStorage.generateTitle(messages[0].content)
            : 'New Chat',
          createdAt: new Date().toISOString(),
          lastMessageAt: new Date().toISOString(),
          messages: messages.map(m => ({
            id: m.id,
            type: m.type,
            content: m.content,
            timestamp: m.timestamp.toISOString(),
            metadata: m.metadata ? removeUndefined(m.metadata) : undefined
          })),
          jobId: generationState.jobId || undefined,
          generationState: removeUndefined(generationState),
          activeAssets: removeUndefined(activeAssets)
        };

        await chatStorage.saveSession(currentUser.uid, session);
        console.log('[useEffect:Messages] ✅ Session saved successfully to Firestore');
        
        // Refresh sessions list
        const updatedSessions = await chatStorage.getAllSessions(currentUser.uid);
        setSessions(updatedSessions);
        console.log('[useEffect:Messages] ✅ Sessions list refreshed');
      } catch (error) {
        console.error('[useEffect:Messages] ❌ Save failed:', error);
      }
    };
    
    performSave();
  }, [messages, generationState, activeAssets, currentSessionId, currentUser]);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Setup socket connection
  useEffect(() => {
    const newSocket = io(API_URL);
    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, []);

  // Listen to socket events
  useEffect(() => {
    if (!socket || !generationState.jobId) return;

    socket.emit('join', generationState.jobId);

    socket.on('progress', (data) => {
      // Update active assets based on progress - NO CHAT MESSAGES
      // Don't override 'completed' status back to 'generating'
      if (data.message.includes('script') || data.message.includes('Script')) {
        setActiveAssets(prev => {
          // Only set to generating if not already completed
          if (prev.script?.status !== 'completed') {
            return {
              ...prev,
              script: { status: 'generating', content: prev.script?.content }
            };
          }
          return prev;
        });
        setGenerationState(prev => ({ ...prev, stage: 'generating' }));
      } else if (data.message.includes('voice') || data.message.includes('audio')) {
        setActiveAssets(prev => {
          if (prev.audio?.status !== 'completed') {
            return {
              ...prev,
              audio: { status: 'generating' }
            };
          }
          return prev;
        });
        setGenerationState(prev => ({ ...prev, stage: 'generating' }));
      } else if (data.message.includes('image')) {
        const match = data.message.match(/(\d+)\/(\d+)/);
        if (match) {
          setActiveAssets(prev => {
            if (prev.images?.status !== 'completed') {
              return {
                ...prev,
                images: { 
                  status: 'generating', 
                  current: parseInt(match[1]), 
                  total: parseInt(match[2]),
                  paths: prev.images?.paths 
                }
              };
            }
            return prev;
          });
        }
        setGenerationState(prev => ({ ...prev, stage: 'generating' }));
      } else if (data.message.includes('title') || data.message.includes('tags')) {
        setActiveAssets(prev => {
          if (prev.titleTags?.status !== 'completed') {
            return {
              ...prev,
              titleTags: { status: 'generating' }
            };
          }
          return prev;
        });
        setGenerationState(prev => ({ ...prev, stage: 'generating' }));
      } else if (data.message.includes('video') || data.message.includes('Veo')) {
        const match = data.message.match(/(\d+)\/(\d+)/);
        if (match) {
          setActiveAssets(prev => {
            if (prev.videos?.status !== 'completed') {
              return {
                ...prev,
                videos: { 
                  status: 'generating', 
                  current: parseInt(match[1]), 
                  total: parseInt(match[2]),
                  paths: prev.videos?.paths 
                }
              };
            }
            return prev;
          });
        }
        setGenerationState(prev => ({ ...prev, stage: 'generating' }));
      } else if (data.message.includes('thumbnail')) {
        setActiveAssets(prev => {
          if (prev.thumbnail?.status !== 'completed') {
            return {
              ...prev,
              thumbnail: { status: 'generating' }
            };
          }
          return prev;
        });
        setGenerationState(prev => ({ ...prev, stage: 'generating' }));
      }
      // Don't add any chat messages for progress updates!
    });

    socket.on('scriptGenerated', (data) => {
      setGenerationState(prev => ({ ...prev, stage: 'awaiting-approval', script: data.script, editedScript: data.script }));
      setActiveAssets(prev => ({
        ...prev,
        script: { status: 'completed', content: data.script }
      }));
      // Don't add message here - approval dialog will show in panel
    });

    socket.on('audioGenerated', (data) => {
      setActiveAssets(prev => ({
        ...prev,
        audio: { status: 'completed', path: 'voiceover.mp3', duration: data.duration }
      }));
    });

    socket.on('imagesGenerated', (data) => {
      setActiveAssets(prev => ({
        ...prev,
        images: { status: 'completed', paths: data.images, total: data.images.length }
      }));
    });

    socket.on('titleTagsGenerated', (data) => {
      setActiveAssets(prev => ({
        ...prev,
        titleTags: { status: 'completed', titles: data.titles, tags: data.tags }
      }));
    });

    socket.on('videoComplete', async (data) => {
      try {
        const response = await fetch(`${API_URL}/api/video/status/${generationState.jobId}`);
        const status = await response.json();
        
        if (status.status === 'partial') {
          setGenerationState(prev => ({ 
            ...prev, 
            stage: 'partial',
            partialAssets: status.partialAssets,
            downloadUrl: status.downloadUrl
          }));
          addAssistantMessage(
            `⚠️ Generation partially completed. Some assets available for download.`,
            { downloadUrl: status.downloadUrl, step: 'partial-complete' }
          );
        } else {
          setGenerationState(prev => ({ ...prev, stage: 'complete', downloadUrl: status.downloadUrl }));
          addAssistantMessage(
            `✅ All assets generated successfully!`,
            { downloadUrl: status.downloadUrl, step: 'complete' }
          );
        }
      } catch (error) {
        console.error('Error fetching final status:', error);
      }
    });

    socket.on('error', async (data) => {
      try {
        const response = await fetch(`${API_URL}/api/video/status/${generationState.jobId}`);
        const status = await response.json();
        
        setGenerationState({ 
          stage: 'failed',
          jobId: generationState.jobId,
          error: data.message,
          partialAssets: status.partialAssets,
          downloadUrl: status.downloadUrl
        });
        
        const hasSuccessfulAssets = status.partialAssets && Object.values(status.partialAssets).some(
          (asset: any) => asset?.status === 'success'
        );
        
        if (hasSuccessfulAssets) {
          addAssistantMessage(
            `⚠️ Generation failed: ${data.message}\n\nSome assets were saved and are available for download.`,
            { downloadUrl: status.downloadUrl, step: 'error-with-assets' }
          );
        } else {
          addSystemMessage(`❌ Error: ${data.message}`, 'error');
        }
      } catch (error) {
        console.error('Error fetching status on error:', error);
        addSystemMessage(`❌ Error: ${data.message}`, 'error');
        setGenerationState({ stage: 'idle' });
      }
    });

    return () => {
      socket.off('progress');
      socket.off('scriptGenerated');
      socket.off('imagesGenerated');
      socket.off('audioGenerated');
      socket.off('titleTagsGenerated');
      socket.off('videoComplete');
      socket.off('error');
    };
  }, [socket, generationState.jobId]);

  const addUserMessage = (content: string) => {
    console.log('[AddUserMessage] Adding message:', content.substring(0, 50));
    setMessages(prev => {
      const newMessages = [...prev, {
        id: Date.now().toString(),
        type: 'user',
        content,
        timestamp: new Date()
      }];
      console.log('[AddUserMessage] New message count:', newMessages.length);
      return newMessages;
    });
  };

  const addAssistantMessage = (content: string, metadata?: Message['metadata']) => {
    console.log('[AddAssistantMessage] Adding message:', content.substring(0, 50));
    setMessages(prev => {
      const newMessages = [...prev, {
        id: Date.now().toString(),
        type: 'assistant',
        content,
        timestamp: new Date(),
        metadata
      }];
      console.log('[AddAssistantMessage] New message count:', newMessages.length);
      return newMessages;
    });
  };

  const addSystemMessage = (content: string, step?: string) => {
    console.log('[AddSystemMessage] Adding message:', content.substring(0, 50));
    setMessages(prev => {
      const newMessages = [...prev, {
        id: Date.now().toString(),
        type: 'system',
        content,
        timestamp: new Date(),
        metadata: { step }
      }];
      console.log('[AddSystemMessage] New message count:', newMessages.length);
      return newMessages;
    });
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;

    console.log('[SendMessage] Starting...');

    // Check if user is logged in
    if (!currentUser) {
      console.log('[SendMessage] User not logged in, showing auth modal');
      setShowAuthModal(true);
      setPendingSubmit(true);
      return;
    }

    // Create new session if none exists
    let activeSessionId = currentSessionId || currentSessionIdRef.current;
    if (!activeSessionId) {
      console.log('[SendMessage] No session exists, creating new one');
      activeSessionId = await handleNewChat();
    }
    console.log('[SendMessage] Using session ID:', activeSessionId);

    const userPrompt = inputValue.trim();
    addUserMessage(userPrompt);
    setInputValue('');
    setShowHome(false);

    // Save immediately after adding message (useEffect will catch the state update)
    console.log('[SendMessage] Scheduling save...');

    try {
      // If script is awaiting approval, this is a refinement request
      if (generationState.stage === 'awaiting-approval' && generationState.jobId) {
        addAssistantMessage('Refining script...');
        
        // Get conversation history for context
        const conversationHistory = messages
          .slice(-10)
          .filter(m => m.type !== 'system')
          .map(m => ({
            role: m.type === 'user' ? 'user' : 'assistant',
            content: m.content
          }));

        const response = await fetch(`${API_URL}/api/video/${generationState.jobId}/refine`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userRequest: userPrompt,
            conversationHistory
          })
        });

        const data = await response.json();
        
        if (data.success) {
          // Update the script in real-time
          handleScriptEdit(data.refinedScript);
          addAssistantMessage('Script updated! Review the changes and approve when ready.');
          // useEffect will save automatically when messages update
        } else {
          throw new Error(data.error || 'Refinement failed');
        }
      } else {
        // First message or after completion: Start new generation immediately
        setGenerationState({ stage: 'generating' });
        setActiveAssets({ script: { status: 'generating' } });

        const response = await fetch(`${API_URL}/api/video/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sourceType: 'prompt',
            source: userPrompt,
            videoLength: scriptLength,
            genre: 'horror',
            voice: 'Adam',
            numberOfImages: 5,
            platform: 'youtube-creepypasta',
            customInstructions: scriptInstructions || undefined,
            options: {
              autoSubtitles: false,
              kenBurnsEffect: true,
              generateThumbnail: false,
              generateVeoVideos: false
            }
          })
        });

        const data = await response.json();
        
        if (data.success) {
          setGenerationState(prev => ({ ...prev, jobId: data.jobId }));
        } else {
          throw new Error(data.message || 'Failed to start generation');
        }
      }
    } catch (error: any) {
      addSystemMessage(`Error: ${error.message}`, 'error');
      if (generationState.stage !== 'awaiting-approval') {
        setGenerationState({ stage: 'idle' });
        setActiveAssets({});
      }
    }
  };

  const handleApproveScript = async (
    voice: string, 
    options?: {
      generateVoiceover: boolean;
      generateImages: boolean;
      generateTitleTags: boolean;
      generateVideos: boolean;
      generateThumbnail: boolean;
    }
  ) => {
    if (!generationState.jobId || !generationState.editedScript) return;

    // Build approval message based on what's being generated
    const generating = [];
    if (options?.generateVoiceover !== false) generating.push('voiceover');
    if (options?.generateImages !== false) generating.push('images');
    if (options?.generateTitleTags !== false) generating.push('title/tags');
    if (options?.generateVideos) generating.push('AI videos');
    if (options?.generateThumbnail !== false) generating.push('thumbnail');
    
    const generatingText = generating.length > 0 
      ? `Generating: ${generating.join(', ')}` 
      : 'Script approved (no additional assets)';
    
    addUserMessage(`Script approved! Voice: ${voice} ✓\n${generatingText}`);
    setGenerationState(prev => ({ ...prev, stage: 'generating', selectedVoice: voice }));
    
    // Update active assets based on what's being generated
    setActiveAssets(prev => ({
      ...prev,
      ...(options?.generateVoiceover !== false && { audio: { status: 'generating' } }),
      ...(options?.generateImages !== false && { images: { status: 'generating' } }),
      ...(options?.generateTitleTags !== false && { titleTags: { status: 'generating' } }),
      ...(options?.generateVideos && { videos: { status: 'generating' } }),
      ...(options?.generateThumbnail !== false && { thumbnail: { status: 'generating' } })
    }));

    // useEffect will save automatically when messages update

    try {
      await fetch(`${API_URL}/api/video/${generationState.jobId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: generationState.editedScript, // Use edited version
          voice: voice, // Pass the selected voice
          proceed: true,
          // Pass generation options to backend
          options: options || {
            generateVoiceover: true,
            generateImages: true,
            generateTitleTags: true,
            generateVideos: false,
            generateThumbnail: true
          }
        })
      });
    } catch (error: any) {
      addSystemMessage(`Error: ${error.message}`, 'error');
    }
  };

  const handleRejectScript = () => {
    addUserMessage('Script rejected. Starting over...');
    setGenerationState({ stage: 'idle' });
    setActiveAssets({});
    // useEffect will save automatically when messages update
  };

  const showGenerationPanel = generationState.stage !== 'idle' && Object.keys(activeAssets).length > 0;
  const isFirstTime = messages.length === 0 && generationState.stage === 'idle';
  const isAwaitingApproval = generationState.stage === 'awaiting-approval';
  const isComplete = generationState.stage === 'complete' || generationState.stage === 'partial';

  const handleScriptEdit = (script: string) => {
    setGenerationState(prev => ({ ...prev, editedScript: script }));
    setActiveAssets(prev => ({
      ...prev,
      script: { ...prev.script, status: 'completed', content: script }
    }));
  };

  // Handle panel resizing
  const handleMouseDown = () => {
    setIsResizing(true);
  };

  const handleMouseUp = () => {
    setIsResizing(false);
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!isResizing) return;
    
    const newWidth = (e.clientX / window.innerWidth) * 100;
    // Constrain between 20% and 80%
    if (newWidth >= 20 && newWidth <= 80) {
      setChatWidth(newWidth);
    }
  };

  useEffect(() => {
    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isResizing]);

  // Home screen or initial screen
  if (isFirstTime || showHome) {
    return (
      <div className="h-screen flex bg-gray-50">
        {/* Sidebar */}
        <Sidebar
          sessions={sessions}
          currentSessionId={currentSessionId}
          onNewChat={handleNewChat}
          onSelectSession={handleSelectSession}
          onDeleteSession={handleDeleteSession}
          onRenameSession={handleRenameSession}
          onHome={handleHome}
          onShowAuth={() => setShowAuthModal(true)}
        />
        
        {/* Main Content */}
        <div className="flex-1 flex items-center justify-center bg-gradient-to-b from-gray-50 to-white">
        <div className="w-full max-w-2xl px-6">
          {/* Logo/Title */}
          <div className="text-center mb-8 animate-fade-in">
            <h1 className="text-5xl font-bold text-gray-900 mb-3">
              Movie Pilot
            </h1>
            <p className="text-lg text-gray-600">
              Describe your story and watch it come to life
            </p>
          </div>

          {/* Input Box - Bolt.new style */}
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 animate-slide-up space-y-4">
            <textarea
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder="What video would you like to create? (e.g., 'Holocaust heroes who saved lives')"
              className="w-full px-4 py-4 text-lg border-0 focus:outline-none focus:ring-0 resize-none bg-transparent"
              rows={3}
            />
            
            {/* Script Instructions - Collapsible */}
            <div>
              <button
                onClick={() => setShowScriptInstructions(!showScriptInstructions)}
                className="w-full flex items-center justify-between mb-2 text-left group"
              >
                <label className="block text-sm font-medium text-gray-700 cursor-pointer">
                  Script Instructions (Optional)
                </label>
                <ChevronDown 
                  className={`w-4 h-4 text-gray-400 group-hover:text-gray-600 transition-transform ${showScriptInstructions ? 'transform rotate-180' : ''}`}
                />
              </button>
              
              {showScriptInstructions && (
                <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="flex gap-2 mb-2">
                    {/* Load Template Dropdown - Bubbly Style */}
                    {currentUser && templates.length > 0 && (
                      <select
                        value={selectedTemplateId}
                        onChange={(e) => {
                          const templateId = e.target.value;
                          if (templateId) {
                            handleLoadTemplate(templateId);
                          } else {
                            setSelectedTemplateId('');
                            setScriptInstructions('');
                          }
                        }}
                        className="px-4 py-2 text-sm border-2 border-gray-200 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400 bg-white hover:border-gray-300 transition-all shadow-sm hover:shadow"
                      >
                        <option value="">📋 Templates</option>
                        {templates.map(template => (
                          <option key={template.id} value={template.id}>
                            {template.name}
                          </option>
                        ))}
                      </select>
                    )}
                    
                    {/* Save Template Button */}
                    {currentUser && scriptInstructions.trim() && (
                      <button
                        onClick={() => setShowSaveTemplateModal(true)}
                        className="px-4 py-2 text-sm bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-full transition-all font-medium shadow-sm hover:shadow"
                      >
                        💾 Save Template
                      </button>
                    )}
                    
                    {/* Delete Template Button */}
                    {currentUser && selectedTemplateId && (
                      <button
                        onClick={() => handleDeleteTemplate(selectedTemplateId)}
                        className="px-4 py-2 text-sm bg-red-50 hover:bg-red-100 text-red-600 rounded-full transition-all font-medium shadow-sm hover:shadow"
                      >
                        🗑️ Delete
                      </button>
                    )}
                  </div>
                  
                  <textarea
                    value={scriptInstructions}
                    onChange={(e) => {
                      setScriptInstructions(e.target.value);
                      // Clear selected template if user manually edits
                      if (selectedTemplateId && e.target.value !== templates.find(t => t.id === selectedTemplateId)?.instructions) {
                        setSelectedTemplateId('');
                      }
                    }}
                    placeholder="Add custom instructions for the AI (e.g., 'Focus on heroic acts during WWII', 'Use a documentary style', 'Include specific dates and statistics')..."
                    className="w-full px-4 py-3 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 resize-y"
                    rows={3}
                  />
                  <p className="text-xs text-gray-500">
                    These instructions will guide the AI in generating your script
                  </p>
                </div>
              )}
            </div>
            
            {/* Footer with options and send button */}
            <div className="flex items-center justify-between pt-3 border-t border-gray-100">
              <div className="flex items-center gap-3 flex-1">
                {!useCustomLength ? (
                  <>
                    <select
                      value={scriptLength}
                      onChange={(e) => setScriptLength(Number(e.target.value))}
                      className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                      <option value={100}>Micro (100 words ~ 40s)</option>
                      <option value={300}>Short (300 words ~ 2m)</option>
                      <option value={500}>Medium (500 words ~ 3m)</option>
                      <option value={800}>Long (800 words ~ 5m)</option>
                      <option value={1200}>Extra Long (1200 words ~ 8m)</option>
                      <option value={3000}>Mega (3000 words ~ 20m)</option>
                      <option value={9000}>Ultra (9000 words ~ 1h)</option>
                      <option value={15000}>Epic (15000 words ~ 1h 40m)</option>
                    </select>
                    <button
                      onClick={() => setUseCustomLength(true)}
                      className="px-3 py-2 text-xs text-gray-600 hover:text-gray-900 underline"
                    >
                      Custom
                    </button>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={customLength}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCustomLength(val);
                          const num = Number(val);
                          if (num > 0 && num <= 24000) {
                            setScriptLength(num);
                          } else if (num > 24000) {
                            setScriptLength(24000);
                            setCustomLength('24000');
                          }
                        }}
                        placeholder="Word count"
                        max={24000}
                        className="w-32 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900"
                      />
                      <span className="text-xs text-gray-400">max: 24,000</span>
                    </div>
                    <button
                      onClick={() => {
                        setUseCustomLength(false);
                        setCustomLength('');
                      }}
                      className="px-3 py-2 text-xs text-gray-600 hover:text-gray-900 underline"
                    >
                      Presets
                    </button>
                  </>
                )}
                <span className="text-xs text-gray-500">
                  (~{(() => {
                    const totalSeconds = Math.round((scriptLength / 150) * 60);
                    const hours = Math.floor(totalSeconds / 3600);
                    const minutes = Math.floor(totalSeconds / 60);
                    
                    if (hours > 0) {
                      const remainingMinutes = minutes % 60;
                      return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
                    } else if (minutes > 0) {
                      return `${minutes}m`;
                    } else {
                      return `${totalSeconds}s`;
                    }
                  })()} video)
                </span>
              </div>
              
              <button
                onClick={handleSendMessage}
                disabled={!inputValue.trim()}
                className="px-6 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:bg-gray-300 disabled:cursor-not-allowed transition-all flex items-center gap-2 font-medium"
              >
                <Send className="w-4 h-4" />
                Generate
              </button>
            </div>
          </div>

          {/* Example prompts */}
          <div className="mt-8 text-center">
            <p className="text-sm text-gray-500 mb-3">Try these examples:</p>
            <div className="flex flex-wrap gap-2 justify-center">
              {examplePrompts.map((example) => (
                <button
                  key={example}
                  onClick={() => setInputValue(example)}
                  className="px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-full transition-colors"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        </div>
        </div>

        {/* Save Template Modal */}
        {showSaveTemplateModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4 shadow-2xl">
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Save as Template</h3>
              <input
                type="text"
                value={newTemplateName}
                onChange={(e) => setNewTemplateName(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    handleSaveTemplate();
                  }
                }}
                placeholder="Enter template name (e.g., 'Holocaust Documentary Style')"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 mb-4"
                autoFocus
              />
              <div className="flex gap-3">
                <button
                  onClick={handleSaveTemplate}
                  disabled={!newTemplateName.trim()}
                  className="flex-1 px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Save Template
                </button>
                <button
                  onClick={() => {
                    setShowSaveTemplateModal(false);
                    setNewTemplateName('');
                  }}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Auth Modal - Also needed on welcome screen! */}
        <AuthModal 
          isOpen={showAuthModal}
          onClose={() => {
            setShowAuthModal(false);
            setPendingSubmit(false);
          }}
          onSuccess={handleAuthSuccess}
        />
      </div>
    );
  }

  return (
    <div className="h-screen flex bg-gray-50">
      {/* Sidebar */}
      <Sidebar
        sessions={sessions}
        currentSessionId={currentSessionId}
        onNewChat={handleNewChat}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        onRenameSession={handleRenameSession}
        onHome={handleHome}
        onShowAuth={() => setShowAuthModal(true)}
      />

      {/* Left Panel - Chat Interface */}
      <div 
        className="flex flex-col border-r border-gray-200"
        style={{ 
          width: showGenerationPanel ? `${chatWidth}%` : '100%',
          transition: isResizing ? 'none' : 'width 0.3s ease-in-out'
        }}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 bg-white">
          <h1 className="text-2xl font-semibold text-gray-900">Mirg</h1>
          <p className="text-sm text-gray-600">Describe your video and I'll create it for you</p>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] rounded-lg px-4 py-3 ${
                  message.type === 'user'
                    ? 'bg-gray-900 text-white'
                    : message.type === 'system'
                    ? 'bg-blue-50 text-blue-900 border border-blue-200'
                    : 'bg-white text-gray-900 border border-gray-200'
                }`}
              >
                <div className="whitespace-pre-wrap break-words">{message.content}</div>

                {message.metadata?.requiresApproval && (
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={handleApproveScript}
                      className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm"
                    >
                      <CheckCircle className="w-4 h-4" />
                      Approve
                    </button>
                    <button
                      onClick={handleRejectScript}
                      className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm"
                    >
                      <XCircle className="w-4 h-4" />
                      Reject
                    </button>
                  </div>
                )}

                {message.metadata?.downloadUrl && (
                  <div className="mt-3">
                    <a
                      href={message.metadata.downloadUrl}
                      download
                      className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors text-sm"
                    >
                      Download Assets
                    </a>
                  </div>
                )}

                <div className="text-xs opacity-60 mt-2">
                  {message.timestamp.toLocaleTimeString()}
                </div>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 border-t border-gray-200 bg-white">
          {/* Generation Progress Indicator */}
          {generationState.stage === 'generating' && (
            <div className="mb-4 bg-blue-50 border border-blue-200 rounded-lg px-4 py-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                  <span className="text-sm font-medium text-blue-900">
                    Generating assets...
                  </span>
                </div>
                <span className="text-sm text-blue-700">
                  Check left panel for progress
                </span>
              </div>
            </div>
          )}

          {generationState.stage === 'idle' && (
            <div className="mb-3 flex items-center gap-3">
              <label className="text-sm font-medium text-gray-700">Script Length:</label>
              <select
                value={scriptLength}
                onChange={(e) => setScriptLength(Number(e.target.value))}
                className="px-3 py-1 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
              >
                <option value={100}>Micro (100 words ~ 40s)</option>
                <option value={300}>Short (300 words ~ 2m)</option>
                <option value={500}>Medium (500 words ~ 3m)</option>
                <option value={800}>Long (800 words ~ 5m)</option>
                <option value={1200}>Extra Long (1200 words ~ 8m)</option>
                <option value={3000}>Mega (3000 words ~ 20m)</option>
                <option value={9000}>Ultra (9000 words ~ 1h)</option>
                <option value={15000}>Epic (15000 words ~ 1h 40m)</option>
              </select>
            </div>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
              placeholder={
                generationState.stage === 'awaiting-approval' 
                  ? "Request changes to the script..." 
                  : showGenerationPanel 
                    ? "Start a new video..." 
                    : "Describe your video to generate..."
              }
              className="flex-1 px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-gray-900"
            />
            <button
              onClick={handleSendMessage}
              disabled={!inputValue.trim()}
              className="px-6 py-3 bg-gray-900 text-white rounded-xl hover:bg-gray-800 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              <Send className="w-5 h-5" />
              Send
            </button>
          </div>

          {/* Refinement Mode Indicator */}
          {generationState.stage === 'awaiting-approval' && (
            <div className="px-4 py-3 bg-blue-50 border-l-4 border-blue-500 text-blue-800 text-sm">
              <strong>Refinement Mode:</strong> Chat to request changes to your script. The script will update live in the right panel.
            </div>
          )}

          {/* Status Indicator - Only for errors/completion */}
          {(generationState.stage === 'partial' || generationState.stage === 'failed' || generationState.stage === 'complete') && (
            <div className="mt-3 text-sm flex items-center gap-2">
              {generationState.stage === 'partial' || generationState.stage === 'failed' ? (
                <>
                  <AlertTriangle className={`w-4 h-4 ${generationState.stage === 'partial' ? 'text-orange-600' : 'text-red-600'}`} />
                  <span className={generationState.stage === 'partial' ? 'text-orange-600' : 'text-red-600'}>
                    {generationState.stage === 'partial' && 'Partially completed - some assets available'}
                    {generationState.stage === 'failed' && 'Generation failed - check for partial assets'}
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4 text-green-600" />
                  <span className="text-green-600">Complete! ✓</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Resize Handle */}
      {showGenerationPanel && (
        <div
          className="w-1 bg-gray-300 hover:bg-blue-500 cursor-col-resize active:bg-blue-600 transition-colors relative group"
          onMouseDown={handleMouseDown}
        >
          <div className="absolute inset-y-0 -left-1 -right-1" />
        </div>
      )}

      {/* Right Panel - Generation Stages + Script Refinement */}
      <div 
        className="flex flex-col relative overflow-hidden"
        style={{ 
          width: showGenerationPanel ? `${100 - chatWidth}%` : '0%',
          opacity: showGenerationPanel ? 1 : 0,
          transition: isResizing ? 'none' : 'width 0.3s ease-in-out, opacity 0.3s ease-in-out'
        }}
      >
        {/* Generation Panel */}
        <div className="h-full overflow-hidden">
          {generationState.jobId && (
            <GenerationPanel 
              jobId={generationState.jobId} 
              activeAssets={activeAssets}
              isAwaitingApproval={isAwaitingApproval}
              onScriptEdit={handleScriptEdit}
              onApprove={handleApproveScript}
              onReject={handleRejectScript}
              editedScript={generationState.editedScript}
              isComplete={isComplete}
              downloadUrl={generationState.downloadUrl}
            />
          )}
        </div>


      </div>

      {/* Auth Modal */}
      <AuthModal 
        isOpen={showAuthModal}
        onClose={() => {
          setShowAuthModal(false);
          setPendingSubmit(false);
        }}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}

export default CursorStyleInterface;

