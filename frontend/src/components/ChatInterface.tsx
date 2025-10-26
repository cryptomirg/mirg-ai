import { useState, useRef, useEffect } from 'react';
import { Send, Download, CheckCircle, XCircle, Loader2, Image, Mic, Video, FileText, AlertTriangle } from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { PartialAssets } from '../types';

interface Message {
  id: string;
  type: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  metadata?: {
    step?: string;
    downloadUrl?: string;
    previewUrl?: string;
    fileType?: 'script' | 'image' | 'audio' | 'video' | 'assets';
    requiresApproval?: boolean;
  };
}

interface GenerationState {
  stage: 'idle' | 'generating-script' | 'awaiting-approval' | 'generating-images' | 'generating-audio' | 'generating-video' | 'complete' | 'partial' | 'failed';
  jobId?: string;
  script?: string;
  partialAssets?: PartialAssets;
  error?: string;
  downloadUrl?: string;
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [scriptLength, setScriptLength] = useState(500);
  const [generationState, setGenerationState] = useState<GenerationState>({ stage: 'idle' });
  const [socket, setSocket] = useState<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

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
      // Update or create progress message
      setMessages(prev => {
        const lastIndex = prev.length - 1;
        const lastMessage = prev[lastIndex];
        
        // Determine if this is a continuation of the same phase
        const isSamePhase = lastMessage && 
          lastMessage.type === 'system' && 
          lastMessage.metadata?.step && 
          !lastMessage.metadata?.requiresApproval &&
          !lastMessage.metadata?.downloadUrl &&
          getPhase(lastMessage.metadata.step) === getPhase(data.step);
        
        if (isSamePhase) {
          // Update existing message
          const updated = [...prev];
          updated[lastIndex] = {
            ...lastMessage,
            content: data.message,
            timestamp: new Date(),
            metadata: { step: data.step }
          };
          return updated;
        }
        
        // Add new message for new phase
        return [...prev, {
          id: Date.now().toString(),
          type: 'system',
          content: data.message,
          timestamp: new Date(),
          metadata: { step: data.step }
        }];
      });
    });
    
    // Helper function to determine generation phase
    const getPhase = (step: string) => {
      if (step?.includes('script') || step?.includes('Script')) return 'script';
      if (step?.includes('voice') || step?.includes('audio') || step?.includes('Audio')) return 'audio';
      if (step?.includes('image') || step?.includes('Image')) return 'images';
      if (step?.includes('video') || step?.includes('Video') || step?.includes('Veo')) return 'videos';
      if (step?.includes('thumbnail') || step?.includes('Thumbnail')) return 'thumbnail';
      if (step?.includes('organiz') || step?.includes('Organiz')) return 'organizing';
      return 'general';
    };

    socket.on('scriptGenerated', (data) => {
      setGenerationState(prev => ({ ...prev, stage: 'awaiting-approval', script: data.script }));
      addAssistantMessage(
        `Here's your generated script:\n\n${data.script}`,
        {
          requiresApproval: true,
          fileType: 'script',
          step: 'script-generation'
        }
      );
    });

    socket.on('imagesGenerated', (data) => {
      const imageUrls = data.images.map((img: any) => `${API_URL}/api/video/${generationState.jobId}/assets/${img}`);
      addAssistantMessage(
        `Generated ${data.images.length} images for your video!`,
        {
          fileType: 'image',
          downloadUrl: `${API_URL}/api/video/${generationState.jobId}/download-assets`,
          step: 'image-generation'
        }
      );
    });

    socket.on('audioGenerated', (data) => {
      addAssistantMessage(
        `Voiceover generated! Duration: ${Math.round(data.duration)}s`,
        {
          fileType: 'audio',
          previewUrl: `${API_URL}/api/video/${generationState.jobId}/assets/voiceover.mp3`,
          downloadUrl: `${API_URL}/api/video/${generationState.jobId}/assets/voiceover.mp3`,
          step: 'audio-generation'
        }
      );
    });

    socket.on('videoComplete', async (data) => {
      // Fetch final status to check if it's partial or complete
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
            `⚠️ Generation partially completed. Some assets were generated successfully, but some failed.`,
            {
              fileType: 'assets',
              downloadUrl: status.downloadUrl,
              step: 'partial-complete'
            }
          );
        } else {
          setGenerationState(prev => ({ ...prev, stage: 'complete' }));
          addAssistantMessage(
            `Your video assets are complete! 🎉`,
            {
              fileType: 'video',
              downloadUrl: status.downloadUrl,
              step: 'video-complete'
            }
          );
        }
      } catch (error) {
        console.error('Error fetching final status:', error);
        setGenerationState(prev => ({ ...prev, stage: 'complete' }));
        addAssistantMessage(
          `Your video assets are ready! 🎉`,
          {
            fileType: 'assets',
            downloadUrl: data.downloadUrl,
            step: 'video-complete'
          }
        );
      }
    });

    socket.on('error', async (data) => {
      // Fetch job status to get partial assets if any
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
            `⚠️ Generation failed: ${data.message}\n\nHowever, some assets were generated before the failure. You can still download them.`,
            {
              fileType: 'assets',
              downloadUrl: status.downloadUrl,
              step: 'error-with-assets'
            }
          );
        } else {
          addSystemMessage(`Error: ${data.message}`, 'error');
        }
      } catch (error) {
        console.error('Error fetching status on error:', error);
        addSystemMessage(`Error: ${data.message}`, 'error');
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
    const message: Message = {
      id: Date.now().toString(),
      type: 'user',
      content,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, message]);
  };

  const addAssistantMessage = (content: string, metadata?: Message['metadata']) => {
    const message: Message = {
      id: Date.now().toString(),
      type: 'assistant',
      content,
      timestamp: new Date(),
      metadata
    };
    setMessages(prev => [...prev, message]);
  };

  const addSystemMessage = (content: string, step?: string) => {
    const message: Message = {
      id: Date.now().toString(),
      type: 'system',
      content,
      timestamp: new Date(),
      metadata: { step }
    };
    setMessages(prev => [...prev, message]);
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim() || generationState.stage !== 'idle') return;

    const userPrompt = inputValue.trim();
    addUserMessage(userPrompt);
    setInputValue('');

    setGenerationState({ stage: 'generating-script' });
    addSystemMessage('Starting generation...', 'script-generation');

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
    }
  };

  const handleApproveScript = async () => {
    if (!generationState.jobId || !generationState.script) return;

    addUserMessage('Script approved! ✓');
    setGenerationState(prev => ({ ...prev, stage: 'generating-images' }));
    addSystemMessage('Starting asset generation...', 'asset-generation');

    try {
      await fetch(`${API_URL}/api/video/${generationState.jobId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: generationState.script,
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
    setMessages([]);
  };

  const renderMessage = (message: Message) => {
    const isUser = message.type === 'user';
    const isSystem = message.type === 'system';

    return (
      <div
        key={message.id}
        className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}
      >
        <div
          className={`max-w-[80%] rounded-2xl px-4 py-3 ${
            isUser
              ? 'bg-gray-900 text-white'
              : isSystem
              ? 'bg-blue-50 text-blue-900 border border-blue-200'
              : 'bg-white text-gray-900 border border-gray-200'
          }`}
        >
          {!isUser && !isSystem && (
            <div className="flex items-center gap-2 mb-2 text-xs text-gray-500">
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-gray-700 to-gray-900 flex items-center justify-center text-white font-bold">
                AI
              </div>
              <span>Assistant</span>
            </div>
          )}

          <div className="whitespace-pre-wrap break-words">{message.content}</div>

          {message.metadata?.requiresApproval && (
            <div className="flex gap-2 mt-3">
              <button
                onClick={handleApproveScript}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                <CheckCircle className="w-4 h-4" />
                Approve
              </button>
              <button
                onClick={handleRejectScript}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                <XCircle className="w-4 h-4" />
                Reject & Start Over
              </button>
            </div>
          )}

          {message.metadata?.downloadUrl && (
            <div className="mt-3">
              <a
                href={message.metadata.downloadUrl}
                download
                className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors inline-flex"
              >
                <Download className="w-4 h-4" />
                Download {message.metadata.fileType === 'image' ? 'Images' : message.metadata.fileType === 'audio' ? 'Audio' : message.metadata.fileType === 'video' ? 'Video' : 'Assets'}
              </a>
            </div>
          )}

          {message.metadata?.previewUrl && message.metadata.fileType === 'audio' && (
            <div className="mt-3">
              <audio controls className="w-full">
                <source src={message.metadata.previewUrl} type="audio/mpeg" />
              </audio>
            </div>
          )}

          <div className="text-xs text-gray-400 mt-2">
            {message.timestamp.toLocaleTimeString()}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto h-[calc(100vh-200px)] flex flex-col bg-white rounded-3xl shadow-2xl border border-gray-200">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200 bg-gradient-to-r from-gray-900 to-gray-800 rounded-t-3xl">
        <h2 className="text-xl font-semibold text-white">AI Video Chat</h2>
        <p className="text-sm text-gray-300">Describe your video and I'll create it for you</p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 mt-20">
            <Video className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <p className="text-lg font-medium text-gray-600">Start a conversation</p>
            <p className="text-sm mt-2">Enter a prompt like "10 creepypastas about garfield"</p>
          </div>
        )}
        {messages.map(renderMessage)}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 border-t border-gray-200 bg-gray-50 rounded-b-3xl">
        {/* Script Length Selector */}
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

        {/* Input */}
        <div className="flex gap-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
            placeholder="Enter your video prompt..."
            disabled={generationState.stage !== 'idle'}
            className="flex-1 px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-gray-900 disabled:bg-gray-100 disabled:cursor-not-allowed"
          />
          <button
            onClick={handleSendMessage}
            disabled={!inputValue.trim() || generationState.stage !== 'idle'}
            className="px-6 py-3 bg-gray-900 text-white rounded-xl hover:bg-gray-800 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
          >
            {generationState.stage === 'idle' ? (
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

        {/* Status */}
        {generationState.stage !== 'idle' && (
          <div className="mt-3 text-sm flex items-center gap-2">
            {generationState.stage === 'partial' || generationState.stage === 'failed' ? (
              <>
                <AlertTriangle className={`w-4 h-4 ${generationState.stage === 'partial' ? 'text-orange-600' : 'text-red-600'}`} />
                <span className={generationState.stage === 'partial' ? 'text-orange-600' : 'text-red-600'}>
                  {generationState.stage === 'partial' && 'Partially completed - some assets available'}
                  {generationState.stage === 'failed' && 'Generation failed - check for partial assets'}
                </span>
              </>
            ) : generationState.stage === 'complete' ? (
              <>
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span className="text-green-600">Complete! ✓</span>
              </>
            ) : (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-gray-600" />
                <span className="text-gray-600">
                  {generationState.stage === 'generating-script' && 'Writing your script...'}
                  {generationState.stage === 'awaiting-approval' && 'Awaiting your approval...'}
                  {generationState.stage === 'generating-images' && 'Generating images...'}
                  {generationState.stage === 'generating-audio' && 'Generating voiceover...'}
                  {generationState.stage === 'generating-video' && 'Assembling final video...'}
                </span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default ChatInterface;

