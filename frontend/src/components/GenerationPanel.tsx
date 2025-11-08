import { useState, useEffect } from 'react';
import { FileText, Music, Image as ImageIcon, Video, Loader2, CheckCircle, Clock, Download, Package, Tag } from 'lucide-react';
import ThumbnailGenerator from './ThumbnailGenerator';

interface GenerationOptions {
  generateVoiceover: boolean;
  generateImages: boolean;
  generateTitleTags: boolean;
  generateVideos: boolean;
  generateThumbnail: boolean;
}

interface GenerationPanelProps {
  jobId: string;
  activeAssets: {
    script?: { status: 'generating' | 'completed'; content?: string };
    audio?: { status: 'generating' | 'completed'; path?: string; duration?: number };
    images?: { status: 'generating' | 'completed'; paths?: string[]; current?: number; total?: number };
    titleTags?: { status: 'generating' | 'completed'; titles?: string[]; tags?: string[] };
    videos?: { status: 'generating' | 'completed'; paths?: string[]; current?: number; total?: number };
    thumbnail?: { status: 'generating' | 'completed'; path?: string };
  };
  isAwaitingApproval?: boolean;
  onScriptEdit?: (script: string) => void;
  onApprove?: (voice: string, options?: GenerationOptions) => void;
  onReject?: () => void;
  editedScript?: string;
  isComplete?: boolean;
  downloadUrl?: string;
}

type TabType = 'script' | 'audio' | 'images' | 'titleTags' | 'videos' | 'thumbnail';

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
  const [showThumbnailGenerator, setShowThumbnailGenerator] = useState(false);
  
  // Generation options
  const [generateVoiceover, setGenerateVoiceover] = useState(true);
  const [generateImages, setGenerateImages] = useState(true);
  const [generateTitleTags, setGenerateTitleTags] = useState(true);
  const [generateVideos, setGenerateVideos] = useState(false);
  const [generateThumbnail, setGenerateThumbnail] = useState(true);

  useEffect(() => {
    if (editedScript) {
      setLocalEditedScript(editedScript);
    }
  }, [editedScript]);

  // Auto-switch to the latest active tab
  useEffect(() => {
    // Priority 1: Currently generating assets (show progress)
    if (activeAssets.titleTags?.status === 'generating') {
      setActiveTab('titleTags');
    } else if (activeAssets.videos?.status === 'generating') {
      setActiveTab('videos');
    } else if (activeAssets.thumbnail?.status === 'generating') {
      setActiveTab('thumbnail');
    } else if (activeAssets.images?.status === 'generating') {
      setActiveTab('images');
    } else if (activeAssets.audio?.status === 'generating') {
      setActiveTab('audio');
    } else if (activeAssets.script?.status === 'generating') {
      setActiveTab('script');
    }
    // Priority 2: Recently completed assets (show results) - in reverse order of generation
    else if (activeAssets.titleTags?.status === 'completed') {
      setActiveTab('titleTags');
    } else if (activeAssets.images?.status === 'completed') {
      setActiveTab('images');
    } else if (activeAssets.audio?.status === 'completed') {
      setActiveTab('audio');
    } else if (activeAssets.script?.status === 'completed' && !isAwaitingApproval) {
      setActiveTab('script');
    }
  }, [activeAssets, isAwaitingApproval]);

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
      id: 'titleTags' as TabType, 
      label: 'Title & Tags', 
      icon: Tag,
      visible: !!activeAssets.titleTags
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
              <div className="flex flex-col space-y-4 h-full">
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
                  className="w-full flex-1 min-h-[500px] p-4 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 font-mono text-sm resize-y"
                  placeholder="Edit your script here..."
                />
                
                {/* Voice Selection */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <label className="block text-sm font-semibold text-gray-900 mb-3">
                    Select Voice for Narration:
                  </label>
                  
                  {/* Voice Grid with Previews */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-3 max-h-[300px] overflow-y-auto bg-white p-3 rounded-lg border border-gray-200">
                    {[
                      { id: 'Adam', name: 'Adam', desc: 'Deep, narrative', preview: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/pNInz6obpgDQGcFmaJgB/0d68a3cc-bc9d-4b7b-9c1b-a8eb78c8e914.mp3' },
                      { id: 'Antoni', name: 'Antoni', desc: 'Well-rounded, pleasant', preview: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/ErXwobaYiN019PkySvjV/38d8f8f0-1122-4333-b323-0b87478e6985.mp3' },
                      { id: 'Arnold', name: 'Arnold', desc: 'Crisp, clear', preview: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/VR6AewLTigWG4xSOukaG/2dcfb618-2ff1-45f1-8f6e-e915dd608fa9.mp3' },
                      { id: 'Bill', name: 'Bill', desc: 'Strong, authoritative', preview: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/pqHfZKP75CvOlQylNhV4/83a5a1a0-48f9-44d1-af1e-f0353ebe4d35.mp3' },
                      { id: 'Callum', name: 'Callum', desc: 'Smooth, intense', preview: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/N2lVS1w4EtoT3dr4eOWO/c05c8c01-ffd3-4637-88a1-3c69a0b4d321.mp3' },
                      { id: 'Charlie', name: 'Charlie', desc: 'Natural, casual', preview: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/IKne3meq5aSn9XLyUdCD/817aff7c-c622-4dc4-be57-c4ac82b61559.mp3' },
                      { id: 'Emily', name: 'Emily', desc: 'Calm, pleasant', preview: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/LcfcDJNUP1GQjkzn1xUU/b2a9fcf1-3d7c-4e5e-b9a9-99e1cfa0d0a7.mp3' },
                      { id: 'George', name: 'George', desc: 'Warm, baritone', preview: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/JBFqnCBsd6RMkjVDRZzb/74e2fae9-67f9-4f13-8eb0-af5fe9bf7dd8.mp3' },
                      { id: 'Josh', name: 'Josh', desc: 'Young, energetic', preview: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/TxGEqnHWrfWFTfGW9XjX/cae89c19-d0d7-4feb-a876-40bc0a32e5e8.mp3' },
                      { id: 'Lily', name: 'Lily', desc: 'British, warm', preview: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/pFZP5JQG7iQjIQuC4Bku/ab2a9fc1-5f4d-4c3f-a1a0-21b5e5a0a1e6.mp3' },
                      { id: 'Michael', name: 'Michael', desc: 'Deep, American', preview: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/flq6f7yk4E4fJM5XTYuZ/ba8cc48d-1a5f-4e2f-9c0f-4e92b3a2e6c9.mp3' },
                      { id: 'Rachel', name: 'Rachel', desc: 'Calm, American', preview: 'https://storage.googleapis.com/eleven-public-prod/premade/voices/21m00Tcm4TlvDq8ikWAM/dc639e51-3ce9-4975-81e9-2e1a2b2c6f3e.mp3' },
                    ].map((voice) => (
                      <button
                        key={voice.id}
                        onClick={() => setSelectedVoice(voice.id)}
                        className={`flex items-center justify-between p-3 rounded-lg border-2 transition-all ${
                          selectedVoice === voice.id
                            ? 'border-blue-600 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300 bg-white'
                        }`}
                      >
                        <div className="flex-1 text-left">
                          <div className="font-medium text-gray-900">{voice.name}</div>
                          <div className="text-xs text-gray-500">{voice.desc}</div>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            const audio = new Audio(voice.preview);
                            audio.play();
                          }}
                          className="ml-2 p-2 hover:bg-gray-100 rounded-full transition-colors"
                          title="Preview voice"
                        >
                          <svg className="w-4 h-4 text-gray-600" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" />
                          </svg>
                        </button>
                      </button>
                    ))}
                  </div>
                  
                  <p className="text-xs text-gray-600 mt-2">
                    Click the play button to preview each voice
                  </p>
                </div>
                
                {/* Generation Options */}
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <label className="block text-sm font-semibold text-gray-900 mb-3">
                    What would you like to generate?
                  </label>
                  
                  <div className="space-y-2">
                    <label className="flex items-center gap-3 p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={generateVoiceover}
                        onChange={(e) => setGenerateVoiceover(e.target.checked)}
                        className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-2 focus:ring-blue-500"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Music className="w-4 h-4 text-gray-600" />
                          <span className="text-sm font-medium text-gray-900">Voiceover / Narration</span>
                        </div>
                        <p className="text-xs text-gray-500 ml-6">Generate AI narration with selected voice</p>
                      </div>
                    </label>
                    
                    <label className="flex items-center gap-3 p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={generateImages}
                        onChange={(e) => setGenerateImages(e.target.checked)}
                        className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-2 focus:ring-blue-500"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <ImageIcon className="w-4 h-4 text-gray-600" />
                          <span className="text-sm font-medium text-gray-900">Images</span>
                        </div>
                        <p className="text-xs text-gray-500 ml-6">Generate AI images for the video</p>
                      </div>
                    </label>
                    
                    <label className="flex items-center gap-3 p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={generateTitleTags}
                        onChange={(e) => setGenerateTitleTags(e.target.checked)}
                        className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-2 focus:ring-blue-500"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Tag className="w-4 h-4 text-gray-600" />
                          <span className="text-sm font-medium text-gray-900">Title & Tags</span>
                        </div>
                        <p className="text-xs text-gray-500 ml-6">Generate YouTube title and tags</p>
                      </div>
                    </label>
                    
                    <label className="flex items-center gap-3 p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={generateVideos}
                        onChange={(e) => setGenerateVideos(e.target.checked)}
                        className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-2 focus:ring-blue-500"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Video className="w-4 h-4 text-gray-600" />
                          <span className="text-sm font-medium text-gray-900">AI Videos (Veo)</span>
                        </div>
                        <p className="text-xs text-gray-500 ml-6">Generate AI video clips (slow, experimental)</p>
                      </div>
                    </label>
                    
                    <label className="flex items-center gap-3 p-2 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={generateThumbnail}
                        onChange={(e) => setGenerateThumbnail(e.target.checked)}
                        className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-2 focus:ring-blue-500"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <ImageIcon className="w-4 h-4 text-gray-600" />
                          <span className="text-sm font-medium text-gray-900">Thumbnail</span>
                        </div>
                        <p className="text-xs text-gray-500 ml-6">Generate custom YouTube thumbnail</p>
                      </div>
                    </label>
                  </div>
                  
                  <p className="text-xs text-gray-500 mt-3">
                    Uncheck items you don't want to generate. You can always generate them later.
                  </p>
                </div>
                
                {/* Approval Buttons */}
                <div className="flex gap-3">
                  <button
                    onClick={() => onApprove?.(selectedVoice, {
                      generateVoiceover,
                      generateImages,
                      generateTitleTags,
                      generateVideos,
                      generateThumbnail
                    })}
                    className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg transition-colors"
                  >
                    <CheckCircle className="w-5 h-5" />
                    Approve & Continue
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

      case 'titleTags':
        return (
          <div className="h-full overflow-auto p-6">
            {activeAssets.titleTags?.status === 'generating' && (
              <div className="flex items-center gap-3 mb-4 text-blue-600">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="font-medium">Generating YouTube title and tags...</span>
              </div>
            )}
            {activeAssets.titleTags?.titles && activeAssets.titleTags.titles.length > 0 ? (
              <div className="space-y-6">
                {/* Titles Section */}
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold text-gray-900">YouTube Title Options</h3>
                    <a
                      href={`${API_URL}/api/video/${jobId}/assets/title-tags.json`}
                      download
                      className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors text-sm"
                    >
                      <Download className="w-4 h-4" />
                      Download JSON
                    </a>
                  </div>
                  <div className="space-y-3">
                    {activeAssets.titleTags.titles.map((title, index) => (
                      <div key={index} className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                        <div className="flex items-start gap-3">
                          <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-100 text-blue-600 text-sm font-medium flex items-center justify-center">
                            {index + 1}
                          </span>
                          <div className="flex-1">
                            <p className="text-gray-800 font-medium">{title}</p>
                            <p className="text-xs text-gray-500 mt-1">{title.length} characters</p>
                          </div>
                          <button
                            onClick={() => navigator.clipboard.writeText(title)}
                            className="flex-shrink-0 px-3 py-1 text-xs bg-blue-50 hover:bg-blue-100 text-blue-600 rounded transition-colors"
                          >
                            Copy
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Tags Section */}
                {activeAssets.titleTags.tags && activeAssets.titleTags.tags.length > 0 && (
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-900">YouTube Tags ({activeAssets.titleTags.tags.length})</h3>
                    <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
                      <div className="flex flex-wrap gap-2">
                        {activeAssets.titleTags.tags.map((tag, index) => (
                          <span
                            key={index}
                            className="px-3 py-1 bg-gray-100 text-gray-700 text-sm rounded-full hover:bg-gray-200 transition-colors cursor-default"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                      <button
                        onClick={() => navigator.clipboard.writeText(activeAssets.titleTags!.tags!.join(', '))}
                        className="mt-4 w-full px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg transition-colors text-sm font-medium"
                      >
                        Copy All Tags
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-center h-64 text-gray-400">
                <div className="text-center">
                  <Tag className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>Waiting for title and tags...</p>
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
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-semibold text-gray-900">Generated Thumbnail</h3>
                  <div className="flex items-center gap-2">
                    <a
                      href={`${API_URL}/api/video/${jobId}/assets/${activeAssets.thumbnail.path}`}
                      download
                      className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors text-sm"
                    >
                      <Download className="w-4 h-4" />
                      Download
                    </a>
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden max-w-2xl mx-auto">
                  <img
                    src={`${API_URL}/api/video/${jobId}/assets/${activeAssets.thumbnail.path}`}
                    alt="Generated thumbnail"
                    className="w-full"
                  />
                </div>
              </div>
            ) : activeAssets.thumbnail?.status === 'completed' ? (
              <div className="flex flex-col items-center justify-center h-64 text-gray-400">
                <div className="text-center">
                  <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p className="mb-4">No thumbnail generated yet</p>
                  <button
                    onClick={() => setShowThumbnailGenerator(true)}
                    className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm font-medium"
                  >
                    Create Thumbnail
                  </button>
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

  // Show thumbnail generator if requested
  if (showThumbnailGenerator) {
    return (
      <ThumbnailGenerator
        jobId={jobId}
        script={activeAssets.script?.content || localEditedScript}
        onClose={() => setShowThumbnailGenerator(false)}
        downloadUrl={downloadUrl}
      />
    );
  }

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
        
        {/* Right side buttons */}
        <div className="flex items-center gap-2 mr-2">
          {/* Thumbnail Generator Button - show when complete */}
          {isComplete && !showThumbnailGenerator && (
            <button
              onClick={() => setShowThumbnailGenerator(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm font-medium"
            >
              <ImageIcon className="w-4 h-4" />
              Create Thumbnail
            </button>
          )}
          
          {/* Download All Button - only show when complete and not in thumbnail generator */}
          {isComplete && downloadUrl && !showThumbnailGenerator && (
            <a
              href={downloadUrl}
              download
              className="flex items-center gap-2 px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white rounded-lg transition-colors text-sm font-medium"
            >
              <Package className="w-4 h-4" />
              Download All
            </a>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {renderTabContent()}
      </div>
    </div>
  );
}

export default GenerationPanel;

