import { useEffect, useState } from 'react';
import { Download, RefreshCw, CheckCircle, FileText, Music, Image as ImageIcon, Package } from 'lucide-react';
import { getVideoStatus } from '../services/api';
import PartialResultsView from './PartialResultsView';
import { PartialAssets } from '../types';

interface ResultsViewProps {
  jobId: string;
  onReset: () => void;
}

interface VideoResult {
  status: 'completed' | 'partial' | 'failed';
  downloadUrl: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  duration?: string;
  size?: string;
  partialAssets?: PartialAssets;
  error?: string;
}

function ResultsView({ jobId, onReset }: ResultsViewProps) {
  const [result, setResult] = useState<VideoResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchResult = async () => {
      try {
        const status = await getVideoStatus(jobId);
        if (status.status === 'completed' || status.status === 'partial' || status.status === 'failed') {
          setResult({
            status: status.status,
            downloadUrl: status.downloadUrl || '',
            videoUrl: status.videoUrl,
            thumbnailUrl: status.thumbnailUrl,
            partialAssets: status.partialAssets,
            error: status.error
          });
        }
      } catch (error) {
        console.error('Error fetching results:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchResult();
  }, [jobId]);

  if (loading) {
    return (
      <div className="glass rounded-3xl apple-shadow-lg p-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-apple-gray-200 border-t-primary-500 mx-auto"></div>
          <p className="text-apple-gray-600 mt-6 font-medium">Loading results...</p>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="glass rounded-3xl apple-shadow-lg border border-red-200/50 p-10">
        <div className="text-center">
          <p className="text-red-600 mb-6 font-medium">Failed to load video results</p>
          <button
            onClick={onReset}
            className="px-8 py-4 bg-primary-500 hover:bg-primary-600 text-white font-semibold rounded-2xl apple-shadow transition-all duration-200"
          >
            Start Over
          </button>
        </div>
      </div>
    );
  }

  // Show PartialResultsView for partial or failed statuses
  if (result.status === 'partial' || result.status === 'failed') {
    return (
      <PartialResultsView
        jobId={jobId}
        status={result.status}
        partialAssets={result.partialAssets}
        error={result.error}
        downloadUrl={result.downloadUrl}
        onReset={onReset}
      />
    );
  }

  return (
    <div className="glass rounded-3xl apple-shadow-lg overflow-hidden border border-gray-200 animate-scale-in">
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 px-10 py-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
            <CheckCircle className="w-8 h-8 text-white" strokeWidth={2} />
          </div>
          <div>
            <h2 className="text-3xl font-semibold text-white tracking-tight">Assets Ready!</h2>
            <p className="text-gray-200 mt-1 font-light">All your content has been generated</p>
          </div>
        </div>
      </div>

      <div className="p-10 space-y-8 bg-white/60">
        {/* What's Included */}
        <div className="bg-gradient-to-br from-purple-50 to-blue-50 rounded-2xl p-8 border-2 border-purple-200/50">
          <h3 className="text-xl font-semibold text-purple-900 mb-6 flex items-center gap-2">
            <Package className="w-6 h-6" strokeWidth={2} />
            Package Contents
          </h3>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="flex items-start gap-3 bg-white rounded-xl p-4 border border-purple-100">
              <FileText className="w-5 h-5 text-purple-600 mt-1" strokeWidth={2} />
              <div>
                <p className="font-semibold text-apple-gray-900">Script</p>
                <p className="text-sm text-apple-gray-600">script.txt</p>
              </div>
            </div>
            <div className="flex items-start gap-3 bg-white rounded-xl p-4 border border-purple-100">
              <Music className="w-5 h-5 text-purple-600 mt-1" strokeWidth={2} />
              <div>
                <p className="font-semibold text-apple-gray-900">Voiceover</p>
                <p className="text-sm text-apple-gray-600">voiceover.mp3</p>
              </div>
            </div>
            <div className="flex items-start gap-3 bg-white rounded-xl p-4 border border-purple-100">
              <ImageIcon className="w-5 h-5 text-purple-600 mt-1" strokeWidth={2} />
              <div>
                <p className="font-semibold text-apple-gray-900">Images</p>
                <p className="text-sm text-apple-gray-600">Multiple PNG files</p>
              </div>
            </div>
            <div className="flex items-start gap-3 bg-white rounded-xl p-4 border border-purple-100">
              <FileText className="w-5 h-5 text-purple-600 mt-1" strokeWidth={2} />
              <div>
                <p className="font-semibold text-apple-gray-900">Metadata</p>
                <p className="text-sm text-apple-gray-600">metadata.json</p>
              </div>
            </div>
          </div>
        </div>

        {/* Job Info */}
        <div className="bg-apple-gray-50 rounded-2xl p-5 border border-apple-gray-200">
          <p className="text-apple-gray-500 text-xs font-semibold uppercase tracking-wide mb-2">Job ID</p>
          <p className="text-apple-gray-900 font-mono text-sm">{jobId}</p>
        </div>

        {/* Download Button */}
        <a
          href={result.downloadUrl}
          download
          className="w-full flex items-center justify-center gap-3 px-8 py-6 bg-gradient-to-r from-gray-900 to-gray-800 hover:from-gray-800 hover:to-gray-700 text-white font-semibold rounded-2xl apple-shadow-lg transition-all duration-200 transform hover:scale-[1.02]"
        >
          <Download className="w-6 h-6" strokeWidth={2} />
          Download All Assets (ZIP)
        </a>

        <button
          onClick={onReset}
          className="w-full flex items-center justify-center gap-3 px-8 py-5 bg-apple-gray-100 hover:bg-apple-gray-200 text-apple-gray-900 font-semibold rounded-2xl transition-all duration-200"
        >
          <RefreshCw className="w-5 h-5" strokeWidth={2} />
          Create Another Project
        </button>

        {/* Tips */}
        <div className="bg-gradient-to-br from-blue-50 to-purple-50 border-2 border-blue-200/50 rounded-2xl p-6">
          <h4 className="text-blue-700 font-semibold mb-3 flex items-center gap-2">
            <span className="text-xl">💡</span>
            Next Steps
          </h4>
          <ul className="text-blue-600 text-sm space-y-2 ml-7">
            <li className="flex items-start gap-2">
              <span className="text-blue-400 mt-1">•</span>
              <span>Review the generated script and make any edits needed</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-400 mt-1">•</span>
              <span>Use the images and voiceover to create your video in your editor of choice</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-400 mt-1">•</span>
              <span>Check the metadata.json file for timing and configuration details</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-400 mt-1">•</span>
              <span>Customize and enhance your video before publishing</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default ResultsView;

