import { Download, RefreshCw, CheckCircle, XCircle, FileText, Music, Image as ImageIcon, Video, AlertTriangle, Package } from 'lucide-react';
import { PartialAssets } from '../types';

interface PartialResultsViewProps {
  jobId: string;
  status: 'partial' | 'failed';
  partialAssets?: PartialAssets;
  error?: string;
  downloadUrl?: string;
  onReset: () => void;
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

function PartialResultsView({ jobId, status, partialAssets, error, downloadUrl, onReset }: PartialResultsViewProps) {
  // Count successes and failures
  const successCount = partialAssets ? Object.values(partialAssets).filter(asset => asset?.status === 'success').length : 0;
  const failureCount = partialAssets ? Object.values(partialAssets).filter(asset => asset?.status === 'failed').length : 0;

  const assetItems = [
    {
      key: 'script',
      name: 'Script',
      icon: FileText,
      asset: partialAssets?.script,
      downloadUrl: partialAssets?.script?.status === 'success' ? `${API_URL}/api/video/${jobId}/assets/script.txt` : null
    },
    {
      key: 'audio',
      name: 'Voiceover',
      icon: Music,
      asset: partialAssets?.audio,
      downloadUrl: partialAssets?.audio?.status === 'success' ? `${API_URL}/api/video/${jobId}/assets/voiceover.mp3` : null,
      details: partialAssets?.audio?.duration ? `${Math.round(partialAssets.audio.duration)}s` : null
    },
    {
      key: 'images',
      name: 'Images',
      icon: ImageIcon,
      asset: partialAssets?.images,
      downloadUrl: null, // Will download as ZIP
      details: partialAssets?.images?.count ? `${partialAssets.images.count} images` : null
    },
    {
      key: 'thumbnail',
      name: 'Thumbnail',
      icon: ImageIcon,
      asset: partialAssets?.thumbnail,
      downloadUrl: partialAssets?.thumbnail?.status === 'success' ? `${API_URL}/api/video/${jobId}/assets/thumbnail.png` : null
    },
    {
      key: 'videos',
      name: 'Veo Videos',
      icon: Video,
      asset: partialAssets?.videos,
      downloadUrl: null, // Will download as ZIP
      details: partialAssets?.videos?.count ? `${partialAssets.videos.count} videos` : null
    }
  ];

  // Filter only attempted assets (not default 'failed' status)
  const attemptedAssets = assetItems.filter(item => item.asset && (item.asset.status === 'success' || item.asset.error));

  return (
    <div className="glass rounded-3xl apple-shadow-lg overflow-hidden border border-orange-200 animate-scale-in">
      <div className={`bg-gradient-to-r ${status === 'partial' ? 'from-orange-600 to-orange-500' : 'from-red-600 to-red-500'} px-10 py-8`}>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
            <AlertTriangle className="w-8 h-8 text-white" strokeWidth={2} />
          </div>
          <div>
            <h2 className="text-3xl font-semibold text-white tracking-tight">
              {status === 'partial' ? 'Partially Completed' : 'Generation Failed'}
            </h2>
            <p className="text-white/90 mt-1 font-light">
              {status === 'partial' 
                ? `${successCount} asset${successCount !== 1 ? 's' : ''} generated successfully, ${failureCount} failed`
                : 'Some assets may have been generated before the failure'}
            </p>
          </div>
        </div>
      </div>

      <div className="p-10 space-y-8 bg-white/60">
        {/* Error Message */}
        {error && status === 'failed' && (
          <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-6">
            <h3 className="text-red-900 font-semibold mb-2 flex items-center gap-2">
              <XCircle className="w-5 h-5" strokeWidth={2} />
              Error Details
            </h3>
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        )}

        {/* Assets Status */}
        {attemptedAssets.length > 0 && (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold text-gray-900 mb-5 flex items-center gap-2">
              <Package className="w-6 h-6" strokeWidth={2} />
              Asset Status
            </h3>
            
            <div className="grid gap-3">
              {attemptedAssets.map((item) => {
                const Icon = item.icon;
                const isSuccess = item.asset?.status === 'success';
                
                return (
                  <div
                    key={item.key}
                    className={`flex items-center gap-4 p-5 rounded-2xl transition-all ${
                      isSuccess
                        ? 'bg-green-50 border-2 border-green-200'
                        : 'bg-red-50 border-2 border-red-200'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                      isSuccess ? 'bg-green-500' : 'bg-red-500'
                    }`}>
                      {isSuccess ? (
                        <CheckCircle className="w-6 h-6 text-white" strokeWidth={2.5} />
                      ) : (
                        <XCircle className="w-6 h-6 text-white" strokeWidth={2.5} />
                      )}
                    </div>
                    
                    <Icon className={`w-6 h-6 ${isSuccess ? 'text-green-600' : 'text-red-600'}`} strokeWidth={2} />
                    
                    <div className="flex-grow">
                      <h4 className={`font-semibold ${isSuccess ? 'text-green-900' : 'text-red-900'}`}>
                        {item.name}
                      </h4>
                      <p className={`text-sm ${isSuccess ? 'text-green-700' : 'text-red-700'}`}>
                        {isSuccess 
                          ? item.details || 'Generated successfully' 
                          : item.asset?.error || 'Generation failed'}
                      </p>
                    </div>

                    {isSuccess && item.downloadUrl && (
                      <a
                        href={item.downloadUrl}
                        download
                        className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors flex items-center gap-2"
                      >
                        <Download className="w-4 h-4" />
                        Download
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Success Summary */}
        {successCount > 0 && (
          <div className="bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-200/50 rounded-2xl p-6">
            <h3 className="text-green-900 font-semibold mb-3 flex items-center gap-2">
              <CheckCircle className="w-5 h-5" strokeWidth={2} />
              Good News!
            </h3>
            <p className="text-green-700 text-sm mb-4">
              {successCount === 1 
                ? 'One asset was successfully generated and saved.'
                : `${successCount} assets were successfully generated and saved.`}
              {' '}You can download {successCount === 1 ? 'it' : 'them'} individually above or get everything as a ZIP file below.
            </p>
          </div>
        )}

        {/* Download All Button */}
        {successCount > 0 && downloadUrl && (
          <a
            href={downloadUrl}
            download
            className="w-full flex items-center justify-center gap-3 px-8 py-6 bg-gradient-to-r from-gray-900 to-gray-800 hover:from-gray-800 hover:to-gray-700 text-white font-semibold rounded-2xl apple-shadow-lg transition-all duration-200 transform hover:scale-[1.02]"
          >
            <Download className="w-6 h-6" strokeWidth={2} />
            Download All Successful Assets (ZIP)
          </a>
        )}

        {/* Retry Button */}
        <button
          onClick={onReset}
          className="w-full flex items-center justify-center gap-3 px-8 py-5 bg-apple-gray-100 hover:bg-apple-gray-200 text-apple-gray-900 font-semibold rounded-2xl transition-all duration-200"
        >
          <RefreshCw className="w-5 h-5" strokeWidth={2} />
          Try Again with New Project
        </button>

        {/* Help Text */}
        <div className="bg-gradient-to-br from-blue-50 to-purple-50 border-2 border-blue-200/50 rounded-2xl p-6">
          <h4 className="text-blue-700 font-semibold mb-3 flex items-center gap-2">
            <span className="text-xl">💡</span>
            What to do next
          </h4>
          <ul className="text-blue-600 text-sm space-y-2 ml-7">
            {successCount > 0 && (
              <li className="flex items-start gap-2">
                <span className="text-blue-400 mt-1">•</span>
                <span>Download the successful assets and use them in your video editor</span>
              </li>
            )}
            <li className="flex items-start gap-2">
              <span className="text-blue-400 mt-1">•</span>
              <span>Try generating again - sometimes API issues are temporary</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-400 mt-1">•</span>
              <span>Check your API keys and rate limits if failures persist</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-400 mt-1">•</span>
              <span>You can manually regenerate failed assets using the successful script</span>
            </li>
          </ul>
        </div>

        {/* Job ID */}
        <div className="text-center text-apple-gray-500 text-sm bg-apple-gray-50 rounded-2xl p-4 border border-apple-gray-200">
          <p>Job ID: <span className="text-apple-gray-700 font-mono font-semibold">{jobId}</span></p>
        </div>
      </div>
    </div>
  );
}

export default PartialResultsView;

