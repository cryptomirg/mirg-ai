import { useEffect, useState } from 'react';
import { CheckCircle, Circle, Loader, AlertCircle } from 'lucide-react';
import { connectSocket, disconnectSocket } from '../services/socket';
import { getVideoStatus } from '../services/api';

interface ProgressTrackerProps {
  jobId: string;
  onComplete: () => void;
  onAwaitingApproval?: (script: string) => void;
}

interface ProgressUpdate {
  message: string;
  progress: number;
  error?: boolean;
}

function ProgressTracker({ jobId, onComplete, onAwaitingApproval }: ProgressTrackerProps) {
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState('Initializing...');
  const [error, setError] = useState<string | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [estimatedTotal, setEstimatedTotal] = useState(0);
  const [estimatedRemaining, setEstimatedRemaining] = useState(0);
  const [startTime] = useState(Date.now());
  const [steps, setSteps] = useState([
    { id: 1, name: 'Script Generation', status: 'pending', progress: 28, time: '' },
    { id: 2, name: 'Voiceover Creation', status: 'pending', progress: 48, time: '' },
    { id: 3, name: 'Image Generation', status: 'pending', progress: 68, time: '' },
    { id: 4, name: 'Video Assembly', status: 'pending', progress: 88, time: '' },
    { id: 5, name: 'Thumbnail Creation', status: 'pending', progress: 98, time: '' }
  ]);

  useEffect(() => {
    const socket = connectSocket();

    socket.emit('subscribe', jobId);

    socket.on('progress', (data: ProgressUpdate) => {
      console.log('Progress update:', data);
      
      if (data.error) {
        setError(data.message);
        return;
      }

      setCurrentStep(data.message);
      setProgress(data.progress);

      // Update timing info
      if (data.timing) {
        if (data.timing.elapsedSeconds !== undefined) {
          setElapsedTime(data.timing.elapsedSeconds);
        }
        if (data.timing.estimatedTotalSeconds) {
          setEstimatedTotal(data.timing.estimatedTotalSeconds);
        }
        if (data.timing.estimatedRemainingSeconds !== undefined) {
          setEstimatedRemaining(data.timing.estimatedRemainingSeconds);
        }
      }

      // Update step statuses with timing
      setSteps(prevSteps =>
        prevSteps.map(step => {
          if (data.progress >= step.progress) {
            return { ...step, status: 'completed', time: '✓' };
          } else if (data.progress >= step.progress - 20) {
            const timing = data.timing?.estimatedRemainingSeconds 
              ? `~${Math.floor(data.timing.estimatedRemainingSeconds / 60)}m ${data.timing.estimatedRemainingSeconds % 60}s`
              : '';
            return { ...step, status: 'processing', time: timing };
          }
          return step;
        })
      );

      // Check for awaiting approval status
      if (data.message.includes('awaiting approval') || data.message.includes('ready for review')) {
        // Fetch the generated script
        const checkApproval = async () => {
          try {
            const status = await getVideoStatus(jobId);
            if (status.generatedScript && onAwaitingApproval) {
              onAwaitingApproval(status.generatedScript);
            }
          } catch (error) {
            console.error('Error fetching script:', error);
          }
        };
        checkApproval();
      }

      // Complete when we get 100% or partial completion
      if (data.progress >= 100 && (data.message.includes('Completed') || data.message.includes('Partially completed'))) {
        setTimeout(() => {
          onComplete();
        }, 1000);
      }
    });

    // Polling fallback
    const interval = setInterval(async () => {
      try {
        const status = await getVideoStatus(jobId);
        if (status.status === 'completed' || status.status === 'partial') {
          clearInterval(interval);
          setProgress(100);
          setTimeout(() => {
            onComplete();
          }, 1000);
        } else if (status.status === 'failed') {
          clearInterval(interval);
          // Check if there are partial assets
          const hasPartialAssets = status.partialAssets && Object.values(status.partialAssets).some(
            (asset: any) => asset?.status === 'success'
          );
          if (hasPartialAssets) {
            // Still navigate to results to show partial assets
            setTimeout(() => {
              onComplete();
            }, 1000);
          } else {
            setError(status.error || 'Video generation failed');
          }
        } else if (status.progress) {
          // Update progress from polling if websocket is behind
          setProgress(status.progress);
          setCurrentStep(status.currentStep);
        }
      } catch (err) {
        console.error('Error polling status:', err);
      }
    }, 3000);

    return () => {
      socket.emit('unsubscribe', jobId);
      disconnectSocket();
      clearInterval(interval);
    };
  }, [jobId, onComplete]);

  const getStepIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-6 h-6 text-green-500" />;
      case 'processing':
        return <Loader className="w-6 h-6 text-primary-500 animate-spin" />;
      default:
        return <Circle className="w-6 h-6 text-gray-600" />;
    }
  };

  if (error) {
    return (
      <div className="glass rounded-3xl apple-shadow-lg border border-red-200/50 p-10">
        <div className="text-center">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-10 h-10 text-red-600" strokeWidth={2} />
          </div>
          <h3 className="text-2xl font-semibold text-apple-gray-900 mb-3">Generation Failed</h3>
          <p className="text-red-600 mb-8 max-w-md mx-auto">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-8 py-4 bg-primary-500 hover:bg-primary-600 text-white font-semibold rounded-2xl apple-shadow transition-all duration-200 transform hover:scale-105"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="glass rounded-3xl apple-shadow-lg overflow-hidden border border-gray-200">
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 px-10 py-8">
        <h2 className="text-3xl font-semibold text-white flex items-center gap-3 tracking-tight">
          <Loader className="w-8 h-8 animate-spin" strokeWidth={2} />
          Creating Your Video
        </h2>
        <p className="text-gray-200 mt-2 font-light">AI is working its magic...</p>
      </div>

      <div className="p-10 space-y-8 bg-white/60">
        {/* Timing Info */}
        <div className="grid grid-cols-3 gap-4 bg-gradient-to-br from-apple-gray-50 to-blue-50/50 rounded-2xl p-6 border border-apple-gray-100">
          <div className="text-center">
            <p className="text-apple-gray-500 text-xs font-semibold uppercase tracking-wide mb-2">Elapsed</p>
            <p className="text-apple-gray-900 text-3xl font-semibold tabular-nums">
              {Math.floor(elapsedTime / 60)}:{String(elapsedTime % 60).padStart(2, '0')}
            </p>
          </div>
          <div className="text-center border-x border-apple-gray-200">
            <p className="text-apple-gray-500 text-xs font-semibold uppercase tracking-wide mb-2">Total Est.</p>
            <p className="text-apple-gray-900 text-3xl font-semibold tabular-nums">
              {estimatedTotal ? `${Math.floor(estimatedTotal / 60)}:${String(estimatedTotal % 60).padStart(2, '0')}` : '--:--'}
            </p>
          </div>
          <div className="text-center">
            <p className="text-apple-gray-500 text-xs font-semibold uppercase tracking-wide mb-2">Remaining</p>
            <p className="text-primary-600 text-3xl font-semibold tabular-nums">
              {estimatedRemaining > 0 ? `${Math.floor(estimatedRemaining / 60)}:${String(estimatedRemaining % 60).padStart(2, '0')}` : '--:--'}
            </p>
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <span className="text-apple-gray-700 text-lg font-medium">{currentStep}</span>
            <span className="text-primary-600 text-lg font-semibold">{progress.toFixed(0)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-gray-900 to-gray-700 h-full transition-all duration-500 ease-out rounded-full"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Step List */}
        <div className="space-y-3">
          <h3 className="text-lg font-semibold text-apple-gray-900 mb-5">Generation Steps</h3>
          {steps.map((step, index) => (
            <div
              key={step.id}
              className={`flex items-center gap-4 p-5 rounded-2xl transition-all duration-300 ${
                step.status === 'completed'
                  ? 'bg-green-50 border-2 border-green-200'
                  : step.status === 'processing'
                  ? 'bg-blue-50 border-2 border-primary-300 apple-shadow'
                  : 'bg-white border-2 border-apple-gray-200'
              }`}
            >
              {step.status === 'completed' ? (
                <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
                  <CheckCircle className="w-5 h-5 text-white" strokeWidth={2.5} />
                </div>
              ) : step.status === 'processing' ? (
                <div className="w-8 h-8 bg-primary-500 rounded-full flex items-center justify-center flex-shrink-0 animate-pulse">
                  <Loader className="w-5 h-5 text-white animate-spin" strokeWidth={2.5} />
                </div>
              ) : (
                <div className="w-8 h-8 bg-apple-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <Circle className="w-5 h-5 text-apple-gray-400" strokeWidth={2} />
                </div>
              )}
              <div className="flex-grow">
                <h3 className={`font-semibold ${
                  step.status === 'completed' ? 'text-green-700' :
                  step.status === 'processing' ? 'text-primary-700' :
                  'text-apple-gray-500'
                }`}>{step.name}</h3>
                <p className={`text-sm ${
                  step.status === 'completed' ? 'text-green-600' :
                  step.status === 'processing' ? 'text-primary-600' :
                  'text-apple-gray-400'
                }`}>
                  {step.status === 'completed'
                    ? '✓ Completed'
                    : step.status === 'processing'
                    ? step.time || '⚡ Processing...'
                    : 'Pending'}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Info Box */}
        <div className="bg-gradient-to-br from-blue-50 to-purple-50 border-2 border-blue-200/50 rounded-2xl p-6">
          <p className="text-blue-700 text-sm font-medium">
            <span className="text-lg mr-2">💡</span>
            <strong>Tip:</strong> This process typically takes 2-3 minutes for a 1-minute video. 
            Feel free to grab a coffee while AI works its magic!
          </p>
        </div>

        {/* Job ID */}
        <div className="text-center text-apple-gray-500 text-sm bg-apple-gray-50 rounded-2xl p-4 border border-apple-gray-200">
          <p>Job ID: <span className="text-apple-gray-700 font-mono font-semibold">{jobId}</span></p>
        </div>
      </div>
    </div>
  );
}

export default ProgressTracker;

