import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Loader2, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { v4 as uuidv4 } from 'uuid';
import GenerationPanel from './GenerationPanel';
import Sidebar, { ChatSession } from './Sidebar';
import AuthModal from './AuthModal';
import { useAuth } from '../contexts/AuthContext';
import { chatStorage, StoredSession, StoredMessage } from '../utils/chatStorage';
import { PartialAssets } from '../types';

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
  videos?: { status: 'generating' | 'completed'; paths?: string[]; current?: number; total?: number };
  thumbnail?: { status: 'generating' | 'completed'; path?: string };
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

function CursorStyleInterface() {
  const { currentUser } = useAuth();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [scriptLength, setScriptLength] = useState(300);
  const [generationState, setGenerationState] = useState<GenerationState>({ stage: 'idle' });
  const [socket, setSocket] = useState<Socket | null>(null);
  const [activeAssets, setActiveAssets] = useState<ActiveAssets>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [showHome, setShowHome] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [pendingSubmit, setPendingSubmit] = useState(false);

  // Session management functions
  const saveCurrentSession = useCallback(async () => {
    if (!currentSessionId || !currentUser) return;

    const session: StoredSession = {
      id: currentSessionId,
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
        metadata: m.metadata
      })),
      jobId: generationState.jobId,
      generationState,
      activeAssets
    };

    await chatStorage.saveSession(currentUser.uid, session);
    
    // Refresh sessions list
    const updatedSessions = await chatStorage.getAllSessions(currentUser.uid);
    setSessions(updatedSessions);
  }, [currentSessionId, currentUser, messages, generationState, activeAssets]);

  const loadSession = useCallback(async (sessionId: string) => {
    if (!currentUser) return;
    
    const session = await chatStorage.getSession(currentUser.uid, sessionId);
    if (!session) return;

    setCurrentSessionId(sessionId);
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
  }, [currentUser]);

  const handleNewChat = useCallback(async () => {
    const newSessionId = uuidv4();
    setCurrentSessionId(newSessionId);
    chatStorage.setCurrentSessionId(newSessionId);
    
    // Reset state
    setMessages([]);
    setGenerationState({ stage: 'idle' });
    setActiveAssets({});
    setInputValue('');
    setShowHome(false);

    // Create empty session if user is logged in
    if (currentUser) {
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
    }
  }, [currentUser]);

  const handleSelectSession = useCallback(async (sessionId: string) => {
    if (currentSessionId !== sessionId) {
      await loadSession(sessionId);
    }
  }, [currentSessionId, loadSession]);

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
        setSessions([]);
        return;
      }

      // Cleanup old sessions (7+ days)
      await chatStorage.cleanupOldSessions(currentUser.uid);

      // Migrate localStorage sessions if any exist
      const migrated = await chatStorage.migrateLocalSessions(currentUser.uid);
      if (migrated > 0) {
        console.log(`Migrated ${migrated} sessions from localStorage`);
      }
      
      const loadedSessions = await chatStorage.getAllSessions(currentUser.uid);
      setSessions(loadedSessions);
      
      const lastSessionId = chatStorage.getCurrentSessionId();
      if (lastSessionId) {
        await loadSession(lastSessionId);
      }
    };

    loadSessions();
  }, [currentUser, loadSession]);

  // Save current session whenever it changes
  useEffect(() => {
    if (currentSessionId && messages.length > 0 && currentUser) {
      saveCurrentSession();
    }
  }, [messages, generationState, activeAssets, currentSessionId, currentUser, saveCurrentSession]);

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
      if (data.message.includes('script') || data.message.includes('Script')) {
        setActiveAssets(prev => ({
          ...prev,
          script: { status: 'generating', content: prev.script?.content }
        }));
        setGenerationState(prev => ({ ...prev, stage: 'generating' }));
      } else if (data.message.includes('voice') || data.message.includes('audio')) {
        setActiveAssets(prev => ({
          ...prev,
          audio: { status: 'generating' }
        }));
        setGenerationState(prev => ({ ...prev, stage: 'generating' }));
      } else if (data.message.includes('image')) {
        const match = data.message.match(/(\d+)\/(\d+)/);
        if (match) {
          setActiveAssets(prev => ({
            ...prev,
            images: { 
              status: 'generating', 
              current: parseInt(match[1]), 
              total: parseInt(match[2]),
              paths: prev.images?.paths 
            }
          }));
        }
        setGenerationState(prev => ({ ...prev, stage: 'generating' }));
      } else if (data.message.includes('video') || data.message.includes('Veo')) {
        const match = data.message.match(/(\d+)\/(\d+)/);
        if (match) {
          setActiveAssets(prev => ({
            ...prev,
            videos: { 
              status: 'generating', 
              current: parseInt(match[1]), 
              total: parseInt(match[2]),
              paths: prev.videos?.paths 
            }
          }));
        }
        setGenerationState(prev => ({ ...prev, stage: 'generating' }));
      } else if (data.message.includes('thumbnail')) {
        setActiveAssets(prev => ({
          ...prev,
          thumbnail: { status: 'generating' }
        }));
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
      socket.off('videoComplete');
      socket.off('error');
    };
  }, [socket, generationState.jobId]);

  const addUserMessage = (content: string) => {
    setMessages(prev => [...prev, {
      id: Date.now().toString(),
      type: 'user',
      content,
      timestamp: new Date()
    }]);
  };

  const addAssistantMessage = (content: string, metadata?: Message['metadata']) => {
    setMessages(prev => [...prev, {
      id: Date.now().toString(),
      type: 'assistant',
      content,
      timestamp: new Date(),
      metadata
    }]);
  };

  const addSystemMessage = (content: string, step?: string) => {
    setMessages(prev => [...prev, {
      id: Date.now().toString(),
      type: 'system',
      content,
      timestamp: new Date(),
      metadata: { step }
    }]);
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim() || generationState.stage !== 'idle') return;

    // Check if user is logged in
    if (!currentUser) {
      setShowAuthModal(true);
      setPendingSubmit(true);
      return;
    }

    // Create new session if none exists
    if (!currentSessionId) {
      await handleNewChat();
    }

    const userPrompt = inputValue.trim();
    addUserMessage(userPrompt);
    setInputValue('');
    setShowHome(false);

    setGenerationState({ stage: 'generating' });
    setActiveAssets({ script: { status: 'generating' } });

    try {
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
    } catch (error: any) {
      addSystemMessage(`Error: ${error.message}`, 'error');
      setGenerationState({ stage: 'idle' });
      setActiveAssets({});
    }
  };

  const handleApproveScript = async (voice: string) => {
    if (!generationState.jobId || !generationState.editedScript) return;

    addUserMessage(`Script approved! Voice: ${voice} ✓`);
    setGenerationState(prev => ({ ...prev, stage: 'generating', selectedVoice: voice }));
    setActiveAssets(prev => ({ ...prev, audio: { status: 'generating' } }));

    try {
      await fetch(`${API_URL}/api/video/${generationState.jobId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: generationState.editedScript, // Use edited version
          proceed: true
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
        />
        
        {/* Main Content */}
        <div className="flex-1 flex items-center justify-center bg-gradient-to-b from-gray-50 to-white">
        <div className="w-full max-w-2xl px-6">
          {/* Logo/Title */}
          <div className="text-center mb-8 animate-fade-in">
            <h1 className="text-5xl font-bold text-gray-900 mb-3">
              AI Video Generator
            </h1>
            <p className="text-lg text-gray-600">
              Describe your video and watch it come to life
            </p>
          </div>

          {/* Input Box - Bolt.new style */}
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-2 animate-slide-up">
            <textarea
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder="What video would you like to create? (e.g., '10 creepypastas about garfield')"
              className="w-full px-4 py-4 text-lg border-0 focus:outline-none focus:ring-0 resize-none bg-transparent"
              rows={3}
            />
            
            {/* Footer with options and send button */}
            <div className="flex items-center justify-between pt-3 px-2 border-t border-gray-100">
              <select
                value={scriptLength}
                onChange={(e) => setScriptLength(Number(e.target.value))}
                className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 bg-gray-50 hover:bg-gray-100 transition-colors"
              >
                <option value={100}>Micro (100 words)</option>
                <option value={300}>Short (300 words)</option>
                <option value={500}>Medium (500 words)</option>
                <option value={800}>Long (800 words)</option>
                <option value={1200}>Extra Long (1200 words)</option>
              </select>
              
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
              {[
                '10 creepypastas about garfield',
                'horror story about AI',
                'mysterious urban legend'
              ].map((example) => (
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
      />

      {/* Left Panel - Chat Interface */}
      <div 
        className={`transition-all duration-300 ease-in-out flex flex-col border-r border-gray-200 ${
          showGenerationPanel ? 'w-1/2' : 'w-full'
        }`}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 bg-white">
          <h1 className="text-2xl font-semibold text-gray-900">AI Video Generator</h1>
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
                <option value={100}>Micro (100 words)</option>
                <option value={300}>Short (300 words)</option>
                <option value={500}>Medium (500 words)</option>
                <option value={800}>Long (800 words)</option>
                <option value={1200}>Extra Long (1200 words)</option>
              </select>
            </div>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
              placeholder={showGenerationPanel ? "Continue chatting..." : "Enter your video prompt..."}
              disabled={generationState.stage !== 'idle' && generationState.stage !== 'complete' && generationState.stage !== 'partial'}
              className="flex-1 px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-gray-900 disabled:bg-gray-100 disabled:cursor-not-allowed"
            />
            <button
              onClick={handleSendMessage}
              disabled={!inputValue.trim() || (generationState.stage !== 'idle' && generationState.stage !== 'complete' && generationState.stage !== 'partial')}
              className="px-6 py-3 bg-gray-900 text-white rounded-xl hover:bg-gray-800 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              {generationState.stage === 'idle' || generationState.stage === 'complete' || generationState.stage === 'partial' ? (
                <>
                  <Send className="w-5 h-5" />
                  Send
                </>
              ) : (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Generating...
                </>
              )}
            </button>
          </div>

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

      {/* Right Panel - Generation Stages */}
      <div 
        className={`transition-all duration-300 ease-in-out ${
          showGenerationPanel ? 'w-1/2 opacity-100' : 'w-0 opacity-0'
        } overflow-hidden`}
      >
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

