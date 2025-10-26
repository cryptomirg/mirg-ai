import { useState } from 'react';
import ConfigPanel from './ConfigPanel';
import ProgressTracker from './ProgressTracker';
import ScriptApprovalView from './ScriptApprovalView';
import ResultsView from './ResultsView';
import { VideoConfig } from '../types';
import { generateVideo } from '../services/api';

type Step = 'config' | 'progress' | 'approval' | 'results';

function VideoGenerator() {
  const [currentStep, setCurrentStep] = useState<Step>('config');
  const [jobId, setJobId] = useState<string>('');
  const [config, setConfig] = useState<VideoConfig | null>(null);
  const [generatedScript, setGeneratedScript] = useState<string>('');

  const handleGenerate = async (configuration: VideoConfig) => {
    try {
      setConfig(configuration);
      setCurrentStep('progress');
      
      const response = await generateVideo(configuration);
      setJobId(response.jobId);
    } catch (error) {
      console.error('Error starting video generation:', error);
      alert('Failed to start video generation. Please check your configuration and try again.');
      setCurrentStep('config');
    }
  };

  const handleAwaitingApproval = (script: string) => {
    setGeneratedScript(script);
    setCurrentStep('approval');
  };

  const handleScriptApproved = () => {
    // Return to progress view to watch asset generation
    setCurrentStep('progress');
  };

  const handleScriptRejected = () => {
    // Start over
    handleReset();
  };

  const handleComplete = () => {
    setCurrentStep('results');
  };

  const handleReset = () => {
    setCurrentStep('config');
    setJobId('');
    setConfig(null);
    setGeneratedScript('');
  };

  return (
    <div className="max-w-6xl mx-auto">
      {currentStep === 'config' && (
        <ConfigPanel onGenerate={handleGenerate} />
      )}

      {currentStep === 'progress' && jobId && (
        <ProgressTracker 
          jobId={jobId} 
          onComplete={handleComplete}
          onAwaitingApproval={handleAwaitingApproval}
        />
      )}

      {currentStep === 'approval' && jobId && generatedScript && (
        <ScriptApprovalView 
          jobId={jobId}
          script={generatedScript}
          onApproved={handleScriptApproved}
          onRejected={handleScriptRejected}
        />
      )}

      {currentStep === 'results' && jobId && (
        <ResultsView 
          jobId={jobId}
          onReset={handleReset}
        />
      )}
    </div>
  );
}

export default VideoGenerator;

