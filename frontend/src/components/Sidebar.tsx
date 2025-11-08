import { useState } from 'react';
import { MessageSquare, Plus, Home, Menu, X, Trash2, Edit2, Check, User, LogOut, Settings } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import ProfileSettings from './ProfileSettings';

export interface ChatSession {
  id: string;
  title: string;
  createdAt: Date;
  lastMessageAt: Date;
  messageCount: number;
}

interface SidebarProps {
  sessions: ChatSession[];
  currentSessionId: string | null;
  onNewChat: () => void;
  onSelectSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onRenameSession: (sessionId: string, newTitle: string) => void;
  onHome: () => void;
  onShowAuth?: () => void;
}

function Sidebar({
  sessions,
  currentSessionId,
  onNewChat,
  onSelectSession,
  onDeleteSession,
  onRenameSession,
  onHome,
  onShowAuth
}: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showProfileSettings, setShowProfileSettings] = useState(false);
  const { currentUser, logout } = useAuth();

  const handleLogout = async () => {
    try {
      await logout();
      setShowProfileMenu(false);
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const handleStartEdit = (session: ChatSession) => {
    setEditingId(session.id);
    setEditTitle(session.title);
  };

  const handleSaveEdit = (sessionId: string) => {
    if (editTitle.trim()) {
      onRenameSession(sessionId, editTitle.trim());
    }
    setEditingId(null);
  };

  const formatDate = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - new Date(date).getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
    return new Date(date).toLocaleDateString();
  };

  // Group sessions by date
  const groupedSessions = sessions.reduce((acc, session) => {
    const date = formatDate(session.lastMessageAt);
    if (!acc[date]) acc[date] = [];
    acc[date].push(session);
    return acc;
  }, {} as Record<string, ChatSession[]>);

  // Debug: Log sessions
  console.log('[Sidebar] Rendering with sessions:', sessions.map(s => ({ id: s.id, title: s.title, count: s.messageCount })));

  if (isCollapsed) {
    return (
      <div className="w-16 bg-gray-900 text-white flex flex-col items-center py-4 gap-4">
        <button
          onClick={() => setIsCollapsed(false)}
          className="p-3 hover:bg-gray-800 rounded-lg transition-colors"
          title="Expand sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>
        <button
          onClick={onHome}
          className="p-3 hover:bg-gray-800 rounded-lg transition-colors"
          title="Home"
        >
          <Home className="w-5 h-5" />
        </button>
        <button
          onClick={onNewChat}
          className="p-3 hover:bg-gray-800 rounded-lg transition-colors"
          title="New chat"
        >
          <Plus className="w-5 h-5" />
        </button>
        
        {/* Spacer to push profile to bottom */}
        <div className="flex-1"></div>
        
        {/* Collapsed Profile */}
        {currentUser ? (
          <button
            onClick={() => setIsCollapsed(false)}
            className="p-3 hover:bg-gray-800 rounded-lg transition-colors"
            title={currentUser.email || 'Profile'}
          >
            <div className="w-5 h-5 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white text-xs font-semibold">
              {currentUser.displayName?.[0]?.toUpperCase() || currentUser.email?.[0]?.toUpperCase() || 'U'}
            </div>
          </button>
        ) : (
          <button
            onClick={onShowAuth}
            className="p-3 bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            title="Sign In"
          >
            <User className="w-5 h-5" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="w-64 bg-gray-900 text-white flex flex-col h-screen">
      {/* Header */}
      <div className="p-4 border-b border-gray-800">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5" />
            <span className="font-semibold">Mirg</span>
          </div>
          <button
            onClick={() => setIsCollapsed(true)}
            className="p-1 hover:bg-gray-800 rounded transition-colors"
            title="Collapse sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <button
          onClick={onNewChat}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors font-medium"
        >
          <Plus className="w-4 h-4" />
          New Chat
        </button>
      </div>

      {/* Navigation */}
      <div className="px-2 py-2 border-b border-gray-800">
        <button
          onClick={onHome}
          className="w-full flex items-center gap-3 px-3 py-2 hover:bg-gray-800 rounded-lg transition-colors text-sm"
        >
          <Home className="w-4 h-4" />
          Home
        </button>
      </div>

      {/* Chat History */}
      <div className="flex-1 overflow-y-auto px-2 py-2">
        {Object.keys(groupedSessions).length === 0 ? (
          <div className="text-center text-gray-500 text-sm mt-8">
            <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>No chat history yet</p>
            <p className="text-xs mt-1">Start a new chat to begin</p>
          </div>
        ) : (
          Object.entries(groupedSessions).map(([date, sessions]) => (
            <div key={date} className="mb-4">
              <div className="text-xs text-gray-500 font-medium px-3 py-1 mb-1">
                {date}
              </div>
              {sessions.map((session) => (
                <div
                  key={session.id}
                  onMouseEnter={() => setHoveredId(session.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className="relative group mb-1"
                >
                  {editingId === session.id ? (
                    <div className="flex items-center gap-1 px-2 py-1">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        onKeyPress={(e) => {
                          if (e.key === 'Enter') handleSaveEdit(session.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className="flex-1 px-2 py-1 text-sm bg-gray-800 border border-gray-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                        autoFocus
                      />
                      <button
                        onClick={() => handleSaveEdit(session.id)}
                        className="p-1 hover:bg-gray-700 rounded"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => onSelectSession(session.id)}
                      className={`w-full text-left px-3 py-2 rounded-lg transition-colors text-sm ${
                        currentSessionId === session.id
                          ? 'bg-gray-800 text-white'
                          : 'hover:bg-gray-800 text-gray-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 flex-shrink-0" />
                        <span className="flex-1 truncate">{session.title}</span>
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        {session.messageCount} message{session.messageCount !== 1 ? 's' : ''}
                      </div>
                    </button>
                  )}

                  {/* Action buttons on hover */}
                  {hoveredId === session.id && editingId !== session.id && (
                    <div className="absolute right-2 top-2 flex items-center gap-1 bg-gray-800 rounded px-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartEdit(session);
                        }}
                        className="p-1 hover:bg-gray-700 rounded transition-colors"
                        title="Rename"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm('Delete this chat?')) {
                            onDeleteSession(session.id);
                          }
                        }}
                        className="p-1 hover:bg-red-600 rounded transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))
        )}
      </div>

      {/* Profile Section */}
      <div className="border-t border-gray-800">
        {currentUser ? (
          /* Logged In - Show Profile */
          <div className="p-2">
            <div className="relative">
              <button
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className="w-full flex items-center gap-3 px-3 py-3 hover:bg-gray-800 rounded-lg transition-colors"
              >
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold">
                  {currentUser.displayName?.[0]?.toUpperCase() || currentUser.email?.[0]?.toUpperCase() || 'U'}
                </div>
                <div className="flex-1 text-left overflow-hidden">
                  <p className="text-sm font-medium text-white truncate">
                    {currentUser.displayName || 'User'}
                  </p>
                  <p className="text-xs text-gray-400 truncate">
                    {currentUser.email}
                  </p>
                </div>
                <Settings className="w-4 h-4 text-gray-400" />
              </button>

              {/* Profile Dropdown Menu */}
              {showProfileMenu && (
                <div className="absolute bottom-full left-2 right-2 mb-2 bg-gray-800 rounded-lg shadow-xl border border-gray-700 py-2">
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      setShowProfileSettings(true);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2 hover:bg-gray-700 transition-colors text-sm text-gray-300"
                  >
                    <User className="w-4 h-4" />
                    Profile Settings
                  </button>
                  <div className="border-t border-gray-700 my-1"></div>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-4 py-2 hover:bg-gray-700 transition-colors text-sm text-red-400"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Not Logged In - Show Sign In Button */
          <div className="p-3">
            <button
              onClick={onShowAuth}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-medium"
            >
              <User className="w-4 h-4" />
              Sign In / Sign Up
            </button>
          </div>
        )}

        {/* Footer - Chat Count */}
        <div className="px-4 py-3 border-t border-gray-800">
          <div className="text-xs text-gray-500">
            <p>{sessions.length} chat{sessions.length !== 1 ? 's' : ''}</p>
          </div>
        </div>
      </div>

      {/* Profile Settings Modal */}
      <ProfileSettings 
        isOpen={showProfileSettings}
        onClose={() => setShowProfileSettings(false)}
      />
    </div>
  );
}

export default Sidebar;

