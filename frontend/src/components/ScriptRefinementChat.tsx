import { useState, useEffect } from 'react';
import { Send, Loader2, Zap } from 'lucide-react';
import { QuickAction } from '../types/template';

interface RefinementMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface ScriptRefinementChatProps {
  jobId: string;
  currentScript: string;
  templateId?: string;
  onScriptUpdate: (newScript: string) => void;
  isVisible: boolean;
}

export const ScriptRefinementChat = ({ 
  jobId, 
  currentScript, 
  templateId,
  onScriptUpdate, 
  isVisible 
}: ScriptRefinementChatProps) => {
  const [messages, setMessages] = useState<RefinementMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [quickActions, setQuickActions] = useState<QuickAction[]>([]);

  useEffect(() => {
    if (templateId && isVisible) {
      fetchQuickActions();
    }
  }, [templateId, isVisible]);

  const fetchQuickActions = async () => {
    if (!templateId) return;
    
    try {
      const response = await fetch(`http://localhost:3001/api/video/templates/${templateId}/quick-actions`);
      const data = await response.json();
      if (data.success) {
        setQuickActions(data.quickActions);
      }
    } catch (error) {
      console.error('Failed to fetch quick actions:', error);
    }
  };

  const refineScript = async (userRequest: string) => {
    setLoading(true);
    
    // Add user message
    const userMessage: RefinementMessage = {
      role: 'user',
      content: userRequest,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, userMessage]);

    try {
      const response = await fetch(`http://localhost:3001/api/video/${jobId}/refine`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userRequest,
          conversationHistory: messages.map(m => ({
            role: m.role,
            content: m.content
          }))
        }),
      });

      const data = await response.json();
      
      if (data.success) {
        // Add assistant message
        const assistantMessage: RefinementMessage = {
          role: 'assistant',
          content: 'Script updated successfully based on your request.',
          timestamp: new Date()
        };
        setMessages(prev => [...prev, assistantMessage]);
        
        // Update the script in parent component
        onScriptUpdate(data.refinedScript);
      } else {
        throw new Error(data.error || 'Refinement failed');
      }
    } catch (error: any) {
      console.error('Refinement error:', error);
      const errorMessage: RefinementMessage = {
        role: 'assistant',
        content: `Error: ${error.message}. Please try again.`,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
      setInput('');
    }
  };

  const handleQuickAction = async (action: QuickAction) => {
    setLoading(true);
    
    // Add user message
    const userMessage: RefinementMessage = {
      role: 'user',
      content: action.label,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, userMessage]);

    try {
      const response = await fetch(`http://localhost:3001/api/video/${jobId}/quick-action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          actionLabel: action.label
        }),
      });

      const data = await response.json();
      
      if (data.success) {
        const assistantMessage: RefinementMessage = {
          role: 'assistant',
          content: `Applied: ${action.label}`,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, assistantMessage]);
        onScriptUpdate(data.refinedScript);
      } else {
        throw new Error(data.error || 'Quick action failed');
      }
    } catch (error: any) {
      console.error('Quick action error:', error);
      const errorMessage: RefinementMessage = {
        role: 'assistant',
        content: `Error: ${error.message}. Please try again.`,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !loading) {
      refineScript(input);
    }
  };

  if (!isVisible) return null;

  return (
    <div className="flex flex-col h-full bg-[#1e1e1e] border-t border-gray-800">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-800">
        <h3 className="text-white font-medium">Refine Script</h3>
        <p className="text-xs text-gray-400 mt-1">
          Ask for changes to improve your script
        </p>
      </div>

      {/* Quick Actions */}
      {quickActions.length > 0 && messages.length === 0 && (
        <div className="px-4 py-3 border-b border-gray-800">
          <div className="text-xs text-gray-400 mb-2">Quick actions:</div>
          <div className="flex flex-wrap gap-2">
            {quickActions.slice(0, 4).map((action, index) => (
              <button
                key={index}
                onClick={() => handleQuickAction(action)}
                disabled={loading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Zap className="w-3 h-3" />
                {action.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 ? (
          <div className="text-center text-gray-500 text-sm py-8">
            No refinements yet. Ask for changes to improve your script.
          </div>
        ) : (
          messages.map((message, index) => (
            <div
              key={index}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] px-4 py-2 rounded-lg ${
                  message.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#2a2a2a] text-gray-200'
                }`}
              >
                <div className="text-sm">{message.content}</div>
                <div className="text-xs opacity-70 mt-1">
                  {message.timestamp.toLocaleTimeString()}
                </div>
              </div>
            </div>
          ))
        )}
        
        {loading && (
          <div className="flex justify-start">
            <div className="bg-[#2a2a2a] text-gray-200 px-4 py-2 rounded-lg flex items-center gap-2">
              <Loader2 className="animate-spin" />
              <span className="text-sm">Processing your request...</span>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="px-4 py-3 border-t border-gray-800">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask for changes (e.g., 'Make it more emotional')"
            disabled={loading}
            className="flex-1 px-4 py-2 bg-[#2a2a2a] text-white border border-gray-700 rounded-lg focus:outline-none focus:border-blue-500 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
};

