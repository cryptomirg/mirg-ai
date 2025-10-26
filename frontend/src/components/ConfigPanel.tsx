import { useState } from 'react';
import { VideoConfig } from '../types';
import { Youtube, FileText, Settings, Mic, Image as ImageIcon, Sparkles } from 'lucide-react';

interface ConfigPanelProps {
  onGenerate: (config: VideoConfig) => void;
}

function ConfigPanel({ onGenerate }: ConfigPanelProps) {
  const [sourceType, setSourceType] = useState<'url' | 'transcript' | 'prompt'>('prompt');
  const [source, setSource] = useState('');
  const [videoLength, setVideoLength] = useState(10000);
  const [genre, setGenre] = useState('horror');
  const [voice, setVoice] = useState('onyx');
  const [numberOfImages, setNumberOfImages] = useState(10);
  const [numberOfVideos, setNumberOfVideos] = useState(0);
  const [platform, setPlatform] = useState('youtube-creepypasta');
  const [customInstructions, setCustomInstructions] = useState('');
  const [autoSubtitles, setAutoSubtitles] = useState(false);
  const [kenBurnsEffect, setKenBurnsEffect] = useState(true);
  const [generateThumbnail, setGenerateThumbnail] = useState(false);
  const [generateVeoVideos, setGenerateVeoVideos] = useState(false);
  const [veoAspectRatio, setVeoAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [veoResolution, setVeoResolution] = useState<'720p' | '1080p'>('720p');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!source.trim()) {
      alert('Please provide content for your video');
      return;
    }

    const config: VideoConfig = {
      sourceType,
      source,
      videoLength,
      genre,
      voice,
      numberOfImages,
      numberOfVideos: generateVeoVideos ? numberOfVideos : 0,
      platform,
      customInstructions: customInstructions.trim() || undefined,
      options: {
        autoSubtitles,
        kenBurnsEffect,
        generateThumbnail,
        generateVeoVideos,
        veoAspectRatio,
        veoResolution
      }
    };

    onGenerate(config);
  };

  return (
    <div className="glass rounded-3xl apple-shadow-lg overflow-hidden border border-gray-200">
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 px-10 py-8">
        <h2 className="text-3xl font-semibold text-white flex items-center gap-3 tracking-tight">
          <Settings className="w-8 h-8" strokeWidth={1.5} />
          Create Your Video
        </h2>
        <p className="text-gray-200 mt-2 font-light">
          Configure settings to generate your perfect documentary
        </p>
      </div>

      <form onSubmit={handleSubmit} className="p-10 space-y-8 bg-white/60">
        {/* Source Selection */}
        <div className="space-y-5">
          <label className="block text-lg font-semibold text-apple-gray-900 flex items-center gap-2 tracking-tight">
            <FileText className="w-5 h-5" strokeWidth={2} />
            Source Content
          </label>
          
          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setSourceType('url')}
              className={`px-6 py-5 rounded-2xl transition-all duration-200 ${
                sourceType === 'url'
                  ? 'bg-gray-900 text-white apple-shadow scale-105'
                  : 'bg-white border-2 border-gray-300 text-gray-700 hover:border-gray-400 hover:scale-102'
              }`}
            >
              <Youtube className="w-6 h-6 mx-auto mb-2" strokeWidth={1.5} />
              <span className="font-medium">YouTube</span>
            </button>
            <button
              type="button"
              onClick={() => setSourceType('transcript')}
              className={`px-6 py-5 rounded-2xl transition-all duration-200 ${
                sourceType === 'transcript'
                  ? 'bg-gray-900 text-white apple-shadow scale-105'
                  : 'bg-white border-2 border-gray-300 text-gray-700 hover:border-gray-400 hover:scale-102'
              }`}
            >
              <FileText className="w-6 h-6 mx-auto mb-2" strokeWidth={1.5} />
              <span className="font-medium">Transcript</span>
            </button>
            <button
              type="button"
              onClick={() => setSourceType('prompt')}
              className={`px-6 py-5 rounded-2xl transition-all duration-200 ${
                sourceType === 'prompt'
                  ? 'bg-gray-900 text-white apple-shadow scale-105'
                  : 'bg-white border-2 border-gray-300 text-gray-700 hover:border-gray-400 hover:scale-102'
              }`}
            >
              <Sparkles className="w-6 h-6 mx-auto mb-2" strokeWidth={1.5} />
              <span className="font-medium">AI Prompt</span>
            </button>
          </div>

          {sourceType === 'url' ? (
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="https://youtube.com/watch?v=..."
              className="w-full px-5 py-4 bg-white border-2 border-apple-gray-200 rounded-2xl text-apple-gray-900 placeholder-apple-gray-400 focus:outline-none focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 transition-all"
            />
          ) : sourceType === 'transcript' ? (
            <textarea
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="Paste the transcript here..."
              rows={6}
              className="w-full px-5 py-4 bg-white border-2 border-apple-gray-200 rounded-2xl text-apple-gray-900 placeholder-apple-gray-400 focus:outline-none focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 transition-all resize-none"
            />
          ) : (
            <div className="space-y-3">
              <textarea
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="Example: 'Create a gripping crime documentary about a detective investigating a series of art heists in a small coastal town. Include plot twists, character development, and a shocking revelation at the end.'"
                rows={6}
                className="w-full px-5 py-4 bg-white border-2 border-apple-gray-200 rounded-2xl text-apple-gray-900 placeholder-apple-gray-400 focus:outline-none focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 transition-all resize-none"
              />
              <p className="text-sm text-apple-gray-500 font-light">
                💡 Be specific with setting, characters, tone, and plot points
              </p>
            </div>
          )}
        </div>

        {/* Custom Instructions (Optional) */}
        <div className="space-y-3">
          <label className="block text-sm font-semibold text-apple-gray-900">
            Custom Instructions (Optional)
          </label>
          <textarea
            value={customInstructions}
            onChange={(e) => setCustomInstructions(e.target.value)}
            placeholder="Add any specific instructions for the AI (e.g., 'Focus on paranormal experiences', 'Include timestamps', 'Make it extra creepy')"
            rows={3}
            className="w-full px-5 py-4 bg-white border-2 border-apple-gray-200 rounded-2xl text-apple-gray-900 placeholder-apple-gray-400 focus:outline-none focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 transition-all resize-none"
          />
          <p className="text-xs text-apple-gray-500 font-light">
            💡 Optional: Provide additional guidance for the AI scriptwriter
          </p>
        </div>

        {/* Video Settings */}
        <div className="grid md:grid-cols-2 gap-5">
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-apple-gray-900">
              Video Length
            </label>
            <select
              value={videoLength}
              onChange={(e) => setVideoLength(Number(e.target.value))}
              className="w-full px-5 py-4 bg-white border-2 border-apple-gray-200 rounded-2xl text-apple-gray-900 focus:outline-none focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 transition-all appearance-none cursor-pointer"
            >
              <option value={150}>~20 seconds (150 words) - Quick Test</option>
              <option value={800}>~1 minute (800 words)</option>
              <option value={5000}>~30 minutes (5,000 words)</option>
              <option value={10000}>~1 hour (10,000 words)</option>
              <option value={20000}>~2 hours (20,000 words)</option>
              <option value={30000}>~3 hours (30,000 words)</option>
            </select>
          </div>

          <div className="space-y-3">
            <label className="block text-sm font-semibold text-apple-gray-900">
              Platform / Format
            </label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="w-full px-5 py-4 bg-white border-2 border-apple-gray-200 rounded-2xl text-apple-gray-900 focus:outline-none focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 transition-all appearance-none cursor-pointer"
            >
              <option value="youtube-creepypasta">YouTube Creepypasta</option>
              <option value="youtube-documentary">YouTube Documentary</option>
              <option value="youtube-educational">YouTube Educational</option>
              <option value="tiktok-storytelling">TikTok Storytelling</option>
              <option value="podcast-narrative">Podcast Narrative</option>
            </select>
          </div>

          <div className="space-y-3">
            <label className="block text-sm font-semibold text-apple-gray-900">
              Genre / Style
            </label>
            <select
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="w-full px-5 py-4 bg-white border-2 border-apple-gray-200 rounded-2xl text-apple-gray-900 focus:outline-none focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 transition-all appearance-none cursor-pointer"
            >
              <option value="horror">Horror</option>
              <option value="creepy">Creepy/Unsettling</option>
              <option value="crime">Crime Documentary</option>
              <option value="mystery">Mystery</option>
              <option value="thriller">Thriller</option>
              <option value="history">Historical</option>
              <option value="educational">Educational</option>
            </select>
          </div>

          <div className="space-y-3">
            <label className="block text-sm font-semibold text-apple-gray-900 flex items-center gap-2">
              <Mic className="w-4 h-4" strokeWidth={2} />
              Voice
            </label>
            <select
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              className="w-full px-5 py-4 bg-white border-2 border-apple-gray-200 rounded-2xl text-apple-gray-900 focus:outline-none focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 transition-all appearance-none cursor-pointer"
            >
              <option value="onyx">Onyx (Deep Male)</option>
              <option value="echo">Echo (Male)</option>
              <option value="fable">Fable (British Male)</option>
              <option value="alloy">Alloy (Neutral)</option>
              <option value="nova">Nova (Female)</option>
              <option value="shimmer">Shimmer (Female)</option>
            </select>
          </div>

          <div className="space-y-3">
            <label className="block text-sm font-semibold text-apple-gray-900 flex items-center gap-2">
              <ImageIcon className="w-4 h-4" strokeWidth={2} />
              Images
            </label>
            <input
              type="number"
              value={numberOfImages}
              onChange={(e) => setNumberOfImages(Number(e.target.value))}
              min={0}
              max={20}
              className="w-full px-5 py-4 bg-white border-2 border-apple-gray-200 rounded-2xl text-apple-gray-900 focus:outline-none focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 transition-all"
            />
            <p className="text-xs text-apple-gray-500 font-light mt-1">
              0-20 images (0 = no images)
            </p>
          </div>
        </div>

        {/* Veo Video Generation */}
        <div className="space-y-4 bg-purple-50 rounded-2xl p-6 border-2 border-purple-200">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-3 cursor-pointer group">
              <input
                type="checkbox"
                checked={generateVeoVideos}
                onChange={(e) => setGenerateVeoVideos(e.target.checked)}
                className="w-5 h-5 text-purple-600 bg-white border-2 border-purple-300 rounded-lg focus:ring-4 focus:ring-purple-500/20 transition-all"
              />
              <div>
                <span className="text-purple-900 font-semibold text-base">
                  Generate Veo 3.1 Videos
                </span>
                <p className="text-purple-600 text-xs mt-1">
                  🎬 Google's AI video generation from images
                </p>
              </div>
            </label>
          </div>

          {generateVeoVideos && (
            <div className="grid md:grid-cols-3 gap-4 pt-2">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-purple-900">
                  Number of Videos
                </label>
                <input
                  type="number"
                  value={numberOfVideos}
                  onChange={(e) => setNumberOfVideos(Number(e.target.value))}
                  min={0}
                  max={20}
                  className="w-full px-4 py-3 bg-white border-2 border-purple-200 rounded-xl text-purple-900 focus:outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10 transition-all"
                />
                <p className="text-xs text-purple-600 font-light">
                  0-20 videos (8 sec each)
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-purple-900">
                  Aspect Ratio
                </label>
                <select
                  value={veoAspectRatio}
                  onChange={(e) => setVeoAspectRatio(e.target.value as '16:9' | '9:16')}
                  className="w-full px-4 py-3 bg-white border-2 border-purple-200 rounded-xl text-purple-900 focus:outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10 transition-all appearance-none cursor-pointer"
                >
                  <option value="16:9">16:9 (Landscape)</option>
                  <option value="9:16">9:16 (Portrait)</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-purple-900">
                  Resolution
                </label>
                <select
                  value={veoResolution}
                  onChange={(e) => setVeoResolution(e.target.value as '720p' | '1080p')}
                  className="w-full px-4 py-3 bg-white border-2 border-purple-200 rounded-xl text-purple-900 focus:outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10 transition-all appearance-none cursor-pointer"
                >
                  <option value="720p">720p (Faster)</option>
                  <option value="1080p">1080p (Higher Quality)</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Advanced Options */}
        <div className="space-y-4 bg-apple-gray-50 rounded-2xl p-6">
          <label className="block text-base font-semibold text-apple-gray-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5" strokeWidth={2} />
            Advanced Options
          </label>

          <div className="space-y-4">
            <label className="flex items-center gap-3 cursor-pointer group">
              <input
                type="checkbox"
                checked={kenBurnsEffect}
                onChange={(e) => setKenBurnsEffect(e.target.checked)}
                className="w-5 h-5 text-primary-600 bg-white border-2 border-apple-gray-300 rounded-lg focus:ring-4 focus:ring-primary-500/20 transition-all"
              />
              <span className="text-apple-gray-700 font-medium">
                Ken Burns Effect
              </span>
            </label>

            <label className="flex items-center gap-3 cursor-pointer group">
              <input
                type="checkbox"
                checked={generateThumbnail}
                onChange={(e) => setGenerateThumbnail(e.target.checked)}
                className="w-5 h-5 text-primary-600 bg-white border-2 border-apple-gray-300 rounded-lg focus:ring-4 focus:ring-primary-500/20 transition-all"
              />
              <span className="text-apple-gray-700 font-medium">
                Generate Thumbnail
              </span>
            </label>

            <label className="flex items-center gap-3 cursor-pointer group opacity-50">
              <input
                type="checkbox"
                checked={autoSubtitles}
                onChange={(e) => setAutoSubtitles(e.target.checked)}
                className="w-5 h-5 text-primary-600 bg-white border-2 border-apple-gray-300 rounded-lg"
                disabled
              />
              <span className="text-apple-gray-600 text-sm">
                Auto Subtitles (Coming Soon)
              </span>
            </label>
          </div>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          className="w-full py-5 px-8 bg-gradient-to-r from-gray-900 to-gray-800 hover:from-gray-800 hover:to-gray-700 text-white font-semibold text-lg rounded-2xl apple-shadow-lg transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] hover:apple-shadow"
        >
          <span className="flex items-center justify-center gap-2">
            <Sparkles className="w-5 h-5" />
            Generate Video
          </span>
        </button>

        <p className="text-sm text-apple-gray-500 text-center font-light">
          Typical generation time: 2-3 minutes for 1-minute video
        </p>
      </form>
    </div>
  );
}

export default ConfigPanel;

