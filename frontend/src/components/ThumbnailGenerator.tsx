import { useState, useRef, useCallback } from 'react';
import { Plus, Wand2, Loader2, Download, AlertCircle, Sparkles, ArrowLeft, Package, X, ImageIcon } from 'lucide-react';

interface ThumbnailGeneratorProps {
  jobId: string;
  script?: string;
  onClose?: () => void;
  downloadUrl?: string;
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

function ThumbnailGenerator({ jobId, script, onClose, downloadUrl }: ThumbnailGeneratorProps) {
  const [prompt, setPrompt] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingPrompt, setIsGeneratingPrompt] = useState(false);
  const [generatedThumbnail, setGeneratedThumbnail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle file upload
  const handleFileSelect = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file');
      return;
    }

    setUploadedFile(file);
    setError(null);

    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      setUploadPreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Auto-generate prompt from script
  const handleAutoGenerate = async () => {
    if (!script) {
      setError('No script available for auto-generation');
      return;
    }

    setIsGeneratingPrompt(true);
    setError(null);

    try {
      // Use the backend service to generate a prompt from the script
      const response = await fetch(`${API_URL}/api/video/${jobId}/thumbnail/generate-auto-prompt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script })
      });

      if (!response.ok) {
        throw new Error('Failed to generate prompt from script');
      }

      const data = await response.json();
      setPrompt(data.prompt || '');
    } catch (err: any) {
      setError(err.message || 'Failed to auto-generate prompt');
    } finally {
      setIsGeneratingPrompt(false);
    }
  };

  // Generate thumbnail - always uses prompt, optionally with uploaded image
  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setError('Please enter a prompt');
      return;
    }

    setIsGenerating(true);
    setError(null);
    setGeneratedThumbnail(null);

    try {
      // If there's an uploaded image, send both prompt and image
      if (uploadedFile) {
        const formData = new FormData();
        formData.append('image', uploadedFile);
        formData.append('prompt', prompt.trim());

        const response = await fetch(`${API_URL}/api/video/${jobId}/thumbnail/upload-with-prompt`, {
          method: 'POST',
          body: formData
        });

        if (!response.ok) {
          throw new Error('Failed to generate thumbnail with uploaded image');
        }

        const data = await response.json();
        setGeneratedThumbnail(`${API_URL}/api/video/${jobId}/assets/${data.thumbnailPath}?t=${Date.now()}`);
      } else {
        // Generate from prompt only
        const response = await fetch(`${API_URL}/api/video/${jobId}/thumbnail/generate-prompt`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: prompt.trim() })
        });

        if (!response.ok) {
          throw new Error('Failed to generate thumbnail');
        }

        const data = await response.json();
        setGeneratedThumbnail(`${API_URL}/api/video/${jobId}/assets/${data.thumbnailPath}?t=${Date.now()}`);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to generate thumbnail');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    if (generatedThumbnail) {
      const link = document.createElement('a');
      link.href = generatedThumbnail;
      link.download = `thumbnail-${jobId}.png`;
      link.click();
    }
  };

  const examplePrompts = [
    "Dramatic close-up of determined person, cinematic lighting",
    "Dark mysterious forest with fog, moonlight filtering through trees",
    "Prison cell with dramatic shadows, documentary style",
    "Urban cityscape at golden hour, aerial view"
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200 bg-white flex items-center justify-between">
        <div className="flex items-center gap-4">
          {onClose && (
            <button
              onClick={onClose}
              className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
          )}
          <div>
            <h1 className="text-xl font-semibold text-gray-900">Thumbnail Generator</h1>
            <p className="text-sm text-gray-600">Create a custom YouTube thumbnail with AI</p>
          </div>
        </div>
        {downloadUrl && (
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

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto flex items-center justify-center p-6">
        <div className="w-full max-w-3xl">
          {/* If no thumbnail generated yet, show input interface */}
          {!generatedThumbnail ? (
            <div className="space-y-6">
              {/* Main Prompt Input */}
              <div className="bg-white rounded-xl shadow-sm p-6">
                <div className="mb-4">
                  <label className="block text-sm font-semibold text-gray-900 mb-3">
                    Describe Your Thumbnail
                  </label>
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="E.g., Dramatic close-up of a determined person looking at the camera, cinematic lighting, urban background, high contrast, professional photography..."
                    className="w-full h-32 p-4 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 resize-none text-gray-900"
                    disabled={isGenerating || isGeneratingPrompt}
                  />
                  <p className="text-xs text-gray-500 mt-2">
                    Powered by Nano Banana (Gemini 2.5 Flash Image)
                  </p>
                </div>

                {/* Options Row */}
                <div className="flex items-center justify-between gap-4 pt-4 border-t border-gray-200">
                  <div className="flex items-center gap-2">
                    {/* Upload Photo Button */}
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors text-sm font-medium"
                      disabled={isGenerating || isGeneratingPrompt}
                    >
                      <Plus className="w-4 h-4" />
                      {uploadedFile ? 'Change Photo' : 'Add Photo'}
                    </button>

                    {/* Auto-Generate Button */}
                    <button
                      onClick={handleAutoGenerate}
                      disabled={!script || isGenerating || isGeneratingPrompt}
                      className="flex items-center gap-2 px-4 py-2 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isGeneratingPrompt ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Generating...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          Auto-Generate Prompt
                        </>
                      )}
                    </button>
                  </div>

                  {/* Generate Button */}
                  <button
                    onClick={handleGenerate}
                    disabled={!prompt.trim() || isGenerating || isGeneratingPrompt}
                    className="px-6 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:bg-gray-300 disabled:cursor-not-allowed transition-all flex items-center gap-2 font-medium"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-4 h-4" />
                        Generate
                      </>
                    )}
                  </button>
                </div>

                {/* Hidden File Input */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileSelect(file);
                  }}
                  className="hidden"
                />
              </div>

              {/* Uploaded Image Preview */}
              {uploadedFile && uploadPreview && (
                <div className="bg-white rounded-xl shadow-sm p-6">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <ImageIcon className="w-5 h-5 text-gray-600" />
                      <span className="text-sm font-semibold text-gray-900">Uploaded Photo</span>
                    </div>
                    <button
                      onClick={() => {
                        setUploadedFile(null);
                        setUploadPreview(null);
                      }}
                      className="p-1 hover:bg-gray-100 rounded transition-colors"
                    >
                      <X className="w-4 h-4 text-gray-600" />
                    </button>
                  </div>
                  <img
                    src={uploadPreview}
                    alt="Upload preview"
                    className="w-full h-48 object-cover rounded-lg"
                  />
                  <p className="text-xs text-gray-500 mt-2">
                    This image will be used as a base for your thumbnail generation
                  </p>
                </div>
              )}

              {/* Error Display */}
              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <div className="flex items-center gap-3">
                    <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
                    <p className="text-sm text-red-800">{error}</p>
                  </div>
                </div>
              )}

              {/* Example Prompts */}
              <div className="text-center">
                <p className="text-sm text-gray-500 mb-3">Try these examples:</p>
                <div className="flex flex-wrap gap-2 justify-center">
                  {examplePrompts.map((example) => (
                    <button
                      key={example}
                      onClick={() => setPrompt(example)}
                      className="px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-full transition-colors"
                      disabled={isGenerating || isGeneratingPrompt}
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Generated Thumbnail Display */
            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Generated Thumbnail</h3>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setGeneratedThumbnail(null);
                      setError(null);
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors text-sm font-medium"
                  >
                    <Wand2 className="w-4 h-4" />
                    Generate New
                  </button>
                  <button
                    onClick={handleDownload}
                    className="flex items-center gap-2 px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white rounded-lg transition-colors text-sm font-medium"
                  >
                    <Download className="w-4 h-4" />
                    Download
                  </button>
                </div>
              </div>
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <img
                  src={generatedThumbnail}
                  alt="Generated thumbnail"
                  className="w-full"
                />
              </div>
              <div className="mt-4 text-center">
                <button
                  onClick={handleGenerate}
                  className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                  disabled={isGenerating}
                >
                  Regenerate with same prompt
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ThumbnailGenerator;
