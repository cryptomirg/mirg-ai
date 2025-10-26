import { useState } from 'react';
import { Play, Download, Loader, CheckCircle, XCircle } from 'lucide-react';
import axios from 'axios';

function VeoTestPanel() {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [status, setStatus] = useState<'idle' | 'generating' | 'success' | 'error'>('idle');
  const [videoUrl, setVideoUrl] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      alert('Please enter a prompt');
      return;
    }

    setIsGenerating(true);
    setStatus('generating');
    setErrorMessage('');
    setVideoUrl('');

    try {
      const response = await axios.post('/api/veo-test/generate', {
        prompt: prompt.trim()
      });

      setVideoUrl(response.data.downloadUrl);
      setStatus('success');
    } catch (error: any) {
      console.error('Veo test error:', error);
      setErrorMessage(error.response?.data?.message || error.message || 'Unknown error');
      setStatus('error');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="glass rounded-3xl apple-shadow-lg overflow-hidden border border-purple-300">
      <div className="bg-gradient-to-r from-purple-600 to-purple-500 px-8 py-6">
        <h3 className="text-2xl font-semibold text-white tracking-tight">
          🧪 Veo 3.1 Test
        </h3>
        <p className="text-purple-100 mt-1 text-sm">
          Test Google Veo 3.1 video generation independently
        </p>
      </div>

      <div className="p-8 space-y-6 bg-white">
        {/* Prompt Input */}
        <div className="space-y-3">
          <label className="block text-sm font-semibold text-gray-900">
            Video Prompt
          </label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Example: A cinematic shot of a majestic lion walking through the savannah at sunset"
            rows={4}
            className="w-full px-5 py-4 bg-white border-2 border-purple-200 rounded-2xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10 transition-all resize-none"
            disabled={isGenerating}
          />
          <p className="text-xs text-gray-500">
            💡 Be descriptive: Include subject, action, camera movement, and style
          </p>
        </div>

        {/* Generate Button */}
        <button
          onClick={handleGenerate}
          disabled={isGenerating || !prompt.trim()}
          className="w-full flex items-center justify-center gap-3 px-8 py-5 bg-gradient-to-r from-purple-600 to-purple-500 hover:from-purple-700 hover:to-purple-600 disabled:from-gray-400 disabled:to-gray-400 disabled:cursor-not-allowed text-white font-semibold rounded-2xl apple-shadow-lg transition-all duration-200 transform hover:scale-[1.02]"
        >
          {isGenerating ? (
            <>
              <Loader className="w-5 h-5 animate-spin" strokeWidth={2} />
              Generating Video... (this may take 1-6 minutes)
            </>
          ) : (
            <>
              <Play className="w-5 h-5" strokeWidth={2} />
              Generate Video
            </>
          )}
        </button>

        {/* Status Messages */}
        {status === 'generating' && (
          <div className="bg-blue-50 border-2 border-blue-200 rounded-2xl p-4">
            <div className="flex items-start gap-3">
              <Loader className="w-5 h-5 text-blue-600 animate-spin mt-0.5" strokeWidth={2} />
              <div>
                <p className="text-blue-900 font-semibold">Generating with Veo 3.1...</p>
                <p className="text-blue-700 text-sm mt-1">
                  This usually takes 30-60 seconds, but can take up to 6 minutes during peak times.
                </p>
              </div>
            </div>
          </div>
        )}

        {status === 'success' && videoUrl && (
          <div className="space-y-4">
            <div className="bg-green-50 border-2 border-green-200 rounded-2xl p-4">
              <div className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-green-600 mt-0.5" strokeWidth={2} />
                <div>
                  <p className="text-green-900 font-semibold">Video generated successfully! ✅</p>
                  <p className="text-green-700 text-sm mt-1">
                    Your 8-second video is ready to view and download.
                  </p>
                </div>
              </div>
            </div>

            {/* Video Preview */}
            <div className="bg-black rounded-2xl overflow-hidden apple-shadow-lg">
              <video
                controls
                autoPlay
                className="w-full"
                src={videoUrl}
              >
                Your browser does not support the video tag.
              </video>
            </div>

            {/* Download Button */}
            <a
              href={videoUrl}
              download
              className="w-full flex items-center justify-center gap-3 px-8 py-4 bg-white border-2 border-purple-300 hover:border-purple-400 hover:bg-purple-50 text-purple-700 font-semibold rounded-2xl transition-all duration-200"
            >
              <Download className="w-5 h-5" strokeWidth={2} />
              Download Video
            </a>
          </div>
        )}

        {status === 'error' && (
          <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-4">
            <div className="flex items-start gap-3">
              <XCircle className="w-5 h-5 text-red-600 mt-0.5" strokeWidth={2} />
              <div className="flex-1">
                <p className="text-red-900 font-semibold">Generation Failed</p>
                <p className="text-red-700 text-sm mt-1 break-words font-mono">
                  {errorMessage}
                </p>
                <details className="mt-3">
                  <summary className="text-red-600 text-xs cursor-pointer hover:text-red-800 font-semibold">
                    🔍 Troubleshooting Tips
                  </summary>
                  <div className="text-red-700 text-xs mt-3 space-y-3">
                    <div className="bg-red-100 p-3 rounded-lg">
                      <p className="font-semibold mb-2">Common Issues:</p>
                      <ul className="space-y-1 ml-4">
                        <li>• <strong>404 Error:</strong> Veo API might not be available in your region or requires special access</li>
                        <li>• <strong>403 Error:</strong> Enable "Generative Language API" in Google Cloud Console</li>
                        <li>• <strong>API Key:</strong> Check that GEMINI_API_KEY is set in your .env file</li>
                        <li>• <strong>Quota:</strong> Verify you have quota remaining in Google Cloud</li>
                      </ul>
                    </div>
                    <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
                      <p className="font-semibold text-yellow-900 mb-2">⚠️ Note about Veo 3.1:</p>
                      <p className="text-yellow-800">
                        Veo 3.1 is currently in preview and may not be available to all users or regions yet. 
                        You may need to apply for access through Google AI Studio or use Vertex AI instead.
                      </p>
                    </div>
                    <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg">
                      <p className="font-semibold text-blue-900 mb-2">📚 Check Backend Logs:</p>
                      <p className="text-blue-800">
                        Look at your backend terminal for detailed error messages including the exact API response.
                      </p>
                    </div>
                  </div>
                </details>
              </div>
            </div>
          </div>
        )}

        {/* Example Prompts */}
        <div className="bg-purple-50 border-2 border-purple-200 rounded-2xl p-4">
          <p className="text-purple-900 font-semibold mb-2 text-sm">📝 Example Prompts:</p>
          <div className="space-y-2">
            <button
              onClick={() => setPrompt("A cinematic shot of a majestic lion walking through the savannah at sunset")}
              className="text-left w-full text-xs text-purple-700 hover:text-purple-900 hover:bg-purple-100 p-2 rounded-lg transition-colors"
            >
              "A cinematic shot of a majestic lion walking through the savannah at sunset"
            </button>
            <button
              onClick={() => setPrompt("Camera panning across a futuristic cityscape at night with neon lights")}
              className="text-left w-full text-xs text-purple-700 hover:text-purple-900 hover:bg-purple-100 p-2 rounded-lg transition-colors"
            >
              "Camera panning across a futuristic cityscape at night with neon lights"
            </button>
            <button
              onClick={() => setPrompt("Close-up of raindrops falling on a window, bokeh effect in the background")}
              className="text-left w-full text-xs text-purple-700 hover:text-purple-900 hover:bg-purple-100 p-2 rounded-lg transition-colors"
            >
              "Close-up of raindrops falling on a window, bokeh effect in the background"
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default VeoTestPanel;

