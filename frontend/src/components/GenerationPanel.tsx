import { useState, useEffect } from 'react';
import { FileText, Music, Image as ImageIcon, Video, Loader2, CheckCircle, Clock, Download, Package } from 'lucide-react';

interface GenerationPanelProps {
  jobId: string;
  activeAssets: {
    script?: { status: 'generating' | 'completed'; content?: string };
    audio?: { status: 'generating' | 'completed'; path?: string; duration?: number };
    images?: { status: 'generating' | 'completed'; paths?: string[]; current?: number; total?: number };
    videos?: { status: 'generating' | 'completed'; paths?: string[]; current?: number; total?: number };
    thumbnail?: { status: 'generating' | 'completed'; path?: string };
  };
  isAwaitingApproval?: boolean;
  onScriptEdit?: (script: string) => void;
  onApprove?: (voice: string) => void;
  onReject?: () => void;
  editedScript?: string;
  isComplete?: boolean;
  downloadUrl?: string;
}

type TabType = 'script' | 'audio' | 'images' | 'videos' | 'thumbnail';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

function GenerationPanel({ 
  jobId, 
  activeAssets, 
  isAwaitingApproval, 
  onScriptEdit,
  onApprove, 
  onReject, 
  editedScript,
  isComplete,
  downloadUrl 
}: GenerationPanelProps) {
  const [activeTab, setActiveTab] = useState<TabType>('script');
  const [localEditedScript, setLocalEditedScript] = useState(editedScript || '');
  const [selectedVoice, setSelectedVoice] = useState('Adam');

  useEffect(() => {
    if (editedScript) {
      setLocalEditedScript(editedScript);
    }
  }, [editedScript]);

  // Auto-switch to the latest active tab
  useEffect(() => {
    if (activeAssets.images?.status === 'generating') setActiveTab('images');
    else if (activeAssets.videos?.status === 'generating') setActiveTab('videos');
    else if (activeAssets.thumbnail?.status === 'generating') setActiveTab('thumbnail');
    else if (activeAssets.audio?.status === 'generating') setActiveTab('audio');
    else if (activeAssets.script?.status === 'generating') setActiveTab('script');
  }, [activeAssets]);

  const tabs = [
    { 
      id: 'script' as TabType, 
      label: 'Script', 
      icon: FileText,
      visible: !!activeAssets.script
    },
    { 
      id: 'audio' as TabType, 
      label: 'Voiceover', 
      icon: Music,
      visible: !!activeAssets.audio
    },
    { 
      id: 'images' as TabType, 
      label: 'Images', 
      icon: ImageIcon,
      visible: !!activeAssets.images
    },
    { 
      id: 'videos' as TabType, 
      label: 'Videos', 
      icon: Video,
      visible: !!activeAssets.videos
    },
    { 
      id: 'thumbnail' as TabType, 
      label: 'Thumbnail', 
      icon: ImageIcon,
      visible: !!activeAssets.thumbnail
    }
  ].filter(tab => tab.visible);

  const getTabStatus = (tabId: TabType) => {
    const asset = activeAssets[tabId];
    if (!asset) return 'pending';
    return asset.status;
  };

  const getTabIcon = (tabId: TabType) => {
    const status = getTabStatus(tabId);
    if (status === 'completed') return CheckCircle;
    if (status === 'generating') return Loader2;
    return Clock;
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'script':
        return (
          <div className="h-full overflow-auto p-6">
            {activeAssets.script?.status === 'generating' && (
              <div className="flex items-center gap-3 mb-4 text-blue-600">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="font-medium">Generating script...</span>
              </div>
            )}
            
            {/* Script Approval Mode */}
            {isAwaitingApproval && localEditedScript ? (
              <div className="space-y-4">
                {/* Download Script Button */}
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Review & Edit Script</h3>
                  <a
                    href={`data:text/plain;charset=utf-8,${encodeURIComponent(localEditedScript)}`}
                    download="script.txt"
                    className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors text-sm"
                  >
                    <Download className="w-4 h-4" />
                    Download
                  </a>
                </div>
                
                <textarea
                  value={localEditedScript}
                  onChange={(e) => {
                    setLocalEditedScript(e.target.value);
                    onScriptEdit?.(e.target.value);
                  }}
                  className="w-full h-96 p-4 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 font-mono text-sm"
                  placeholder="Edit your script here..."
                />
                
                {/* Voice Selection */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <label className="block text-sm font-semibold text-gray-900 mb-3">
                    Select Voice for Narration:
                  </label>
                  <select
                    value={selectedVoice}
                    onChange={(e) => setSelectedVoice(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900"
                  >
                    <option value="Adam">Adam (Deep, narrative)</option>
                    <option value="Antoni">Antoni (Well-rounded, pleasant)</option>
                    <option value="Arnold">Arnold (Crisp, clear)</option>
                    <option value="Bill">Bill (Strong, authoritative)</option>
                    <option value="Callum">Callum (Smooth, intense)</option>
                    <option value="Charlie">Charlie (Natural, casual)</option>
                    <option value="Chris">Chris (American, conversational)</option>
                    <option value="Daniel">Daniel (Deep, authoritative)</option>
                    <option value="Dave">Dave (British, conversational)</option>
                    <option value="Drew">Drew (Well-rounded, energetic)</option>
                    <option value="Emily">Emily (Calm, pleasant)</option>
                    <option value="Ethan">Ethan (Warm, documentary)</option>
                    <option value="Fin">Fin (Irish, sailor-like)</option>
                    <option value="Freya">Freya (Young, composed)</option>
                    <option value="George">George (Warm, baritone)</option>
                    <option value="Gigi">Gigi (Youthful, dynamic)</option>
                    <option value="Giovanni">Giovanni (Italian, foreigner)</option>
                    <option value="Glinda">Glinda (Witchy, mischievous)</option>
                    <option value="Grace">Grace (Southern, warm)</option>
                    <option value="Harry">Harry (Anxious, expressive)</option>
                    <option value="James">James (Calm, Australian)</option>
                    <option value="Jeremy">Jeremy (Excited, British)</option>
                    <option value="Jessie">Jessie (Raspy, old-man)</option>
                    <option value="Joseph">Joseph (British, educational)</option>
                    <option value="Josh">Josh (Young, energetic)</option>
                    <option value="Lily">Lily (British, warm)</option>
                    <option value="Liam">Liam (Neutral, expressive)</option>
                    <option value="Matilda">Matilda (British, warm)</option>
                    <option value="Michael">Michael (Deep, American)</option>
                    <option value="Nicole">Nicole (Gentle, soft)</option>
                    <option value="Patrick">Patrick (Smooth, American)</option>
                    <option value="Rachel">Rachel (Calm, American)</option>
                    <option value="Sam">Sam (Raspy, dynamic)</option>
                    <option value="Sarah">Sarah (Soft, well-rounded)</option>
                    <option value="Thomas">Thomas (Calm, expressive)</option>
                  </select>
                </div>
                
                {/* Approval Buttons */}
                <div className="flex gap-3">
                  <button
                    onClick={() => onApprove?.(selectedVoice)}
                    className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg transition-colors"
                  >
                    <CheckCircle className="w-5 h-5" />
                    Approve & Generate Voiceover
                  </button>
                  <button
                    onClick={onReject}
                    className="px-6 py-4 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg transition-colors"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ) : activeAssets.script?.content ? (
              /* Read-Only Mode */
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-semibold text-gray-900">Script</h3>
                  <a
                    href={`${API_URL}/api/video/${jobId}/assets/script.txt`}
                    download
                    className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors text-sm"
                  >
                    <Download className="w-4 h-4" />
                    Download
                  </a>
                </div>
                <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
                  <pre className="whitespace-pre-wrap font-sans text-gray-800 leading-relaxed">
                    {activeAssets.script.content}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-64 text-gray-400">
                <div className="text-center">
                  <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>Waiting for script...</p>
                </div>
              </div>
            )}
          </div>
        );

      case 'audio':
        return (
          <div className="h-full overflow-auto p-6">
            {activeAssets.audio?.status === 'generating' && (
              <div className="flex items-center gap-3 mb-4 text-blue-600">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="font-medium">Generating voiceover...</span>
              </div>
            )}
            {activeAssets.audio?.path ? (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-semibold text-gray-900">Voiceover Audio</h3>
                  <a
                    href={`${API_URL}/api/video/${jobId}/assets/voiceover.mp3`}
                    download
                    className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors text-sm"
                  >
                    <Download className="w-4 h-4" />
                    Download
                  </a>
                </div>
                <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
                  <audio controls className="w-full">
                    <source src={`${API_URL}/api/video/${jobId}/assets/${activeAssets.audio.path}`} type="audio/mpeg" />
                  </audio>
                  {activeAssets.audio.duration && (
                    <p className="text-sm text-gray-600 mt-3">
                      Duration: {Math.round(activeAssets.audio.duration)}s
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-64 text-gray-400">
                <div className="text-center">
                  <Music className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>Waiting for voiceover...</p>
                </div>
              </div>
            )}
          </div>
        );

      case 'images':
        return (
          <div className="h-full overflow-auto p-6">
            {activeAssets.images?.status === 'generating' && (
              <div className="flex items-center gap-3 mb-4 text-blue-600">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="font-medium">
                  Generating images... {activeAssets.images.current}/{activeAssets.images.total}
                </span>
              </div>
            )}
            {activeAssets.images?.paths && activeAssets.images.paths.length > 0 ? (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-semibold text-gray-900">Generated Images</h3>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {activeAssets.images.paths.map((imagePath, index) => (
                    <div key={index} className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden group relative">
                      <img
                        src={`${API_URL}/api/video/${jobId}/assets/${imagePath}`}
                        alt={`Generated image ${index + 1}`}
                        className="w-full h-48 object-cover"
                      />
                      <div className="p-3 flex justify-between items-center">
                        <span className="text-sm text-gray-600">Image {index + 1}</span>
                        <a
                          href={`${API_URL}/api/video/${jobId}/assets/${imagePath}`}
                          download
                          className="flex items-center gap-1 px-2 py-1 text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 rounded transition-colors"
                        >
                          <Download className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-64 text-gray-400">
                <div className="text-center">
                  <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>Waiting for images...</p>
                </div>
              </div>
            )}
          </div>
        );

      case 'videos':
        return (
          <div className="h-full overflow-auto p-6">
            {activeAssets.videos?.status === 'generating' && (
              <div className="flex items-center gap-3 mb-4 text-blue-600">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="font-medium">
                  Generating videos... {activeAssets.videos.current}/{activeAssets.videos.total}
                </span>
              </div>
            )}
            {activeAssets.videos?.paths && activeAssets.videos.paths.length > 0 ? (
              <div className="grid grid-cols-1 gap-4">
                {activeAssets.videos.paths.map((videoPath, index) => (
                  <div key={index} className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                    <video controls className="w-full">
                      <source src={`${API_URL}/api/video/${jobId}/assets/${videoPath}`} type="video/mp4" />
                    </video>
                    <div className="p-3 text-sm text-gray-600">
                      Video {index + 1}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-center h-64 text-gray-400">
                <div className="text-center">
                  <Video className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>Waiting for videos...</p>
                </div>
              </div>
            )}
          </div>
        );

      case 'thumbnail':
        return (
          <div className="h-full overflow-auto p-6">
            {activeAssets.thumbnail?.status === 'generating' && (
              <div className="flex items-center gap-3 mb-4 text-blue-600">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="font-medium">Generating thumbnail...</span>
              </div>
            )}
            {activeAssets.thumbnail?.path ? (
              <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden max-w-2xl mx-auto">
                <img
                  src={`${API_URL}/api/video/${jobId}/assets/${activeAssets.thumbnail.path}`}
                  alt="Generated thumbnail"
                  className="w-full"
                />
                <div className="p-4 text-sm text-gray-600">
                  Thumbnail Preview
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-64 text-gray-400">
                <div className="text-center">
                  <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>Waiting for thumbnail...</p>
                </div>
              </div>
            )}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="h-full flex flex-col bg-gray-50">
      {/* Tabs with Download All Button */}
      <div className="flex border-b border-gray-200 bg-white px-4 justify-between items-center">
        <div className="flex">
          {tabs.map((tab) => {
            const Icon = getTabIcon(tab.id);
            const status = getTabStatus(tab.id);
            const TabIcon = tab.icon;
            
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-3 border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-gray-900 text-gray-900'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <TabIcon className="w-4 h-4" />
                <span className="font-medium text-sm">{tab.label}</span>
                {status === 'generating' && (
                  <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
                )}
                {status === 'completed' && (
                  <CheckCircle className="w-3 h-3 text-green-600" />
                )}
              </button>
            );
          })}
        </div>
        
        {/* Download All Button - only show when complete */}
        {isComplete && downloadUrl && (
          <a
            href={downloadUrl}
            download
            className="flex items-center gap-2 px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white rounded-lg transition-colors text-sm font-medium mr-2"
          >
            <Package className="w-4 h-4" />
            Download All
          </a>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {renderTabContent()}
      </div>
    </div>
  );
}

export default GenerationPanel;

