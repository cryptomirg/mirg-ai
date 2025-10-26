import { useState } from 'react';
import { CheckCircle, XCircle, FileText, Edit3 } from 'lucide-react';
import { approveScript } from '../services/api';

interface ScriptApprovalViewProps {
  jobId: string;
  script: string;
  onApproved: () => void;
  onRejected: () => void;
}

function ScriptApprovalView({ jobId, script, onApproved, onRejected }: ScriptApprovalViewProps) {
  const [editedScript, setEditedScript] = useState(script);
  const [isEditing, setIsEditing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleApprove = async () => {
    setIsSubmitting(true);
    try {
      await approveScript(jobId, editedScript);
      onApproved();
    } catch (error) {
      console.error('Error approving script:', error);
      alert('Failed to approve script. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = () => {
    if (confirm('Are you sure you want to reject this script? You will need to start over.')) {
      onRejected();
    }
  };

  const wordCount = editedScript.trim().split(/\s+/).length;

  return (
    <div className="glass rounded-3xl apple-shadow-lg overflow-hidden border border-gray-200 animate-scale-in">
      <div className="bg-gradient-to-r from-purple-900 to-purple-800 px-10 py-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
            <FileText className="w-8 h-8 text-white" strokeWidth={2} />
          </div>
          <div>
            <h2 className="text-3xl font-semibold text-white tracking-tight">Script Ready for Review</h2>
            <p className="text-purple-200 mt-1 font-light">Review and edit the generated script before continuing</p>
          </div>
        </div>
      </div>

      <div className="p-10 space-y-8 bg-white/60">
        {/* Script Stats */}
        <div className="grid md:grid-cols-3 gap-4">
          <div className="bg-apple-gray-50 rounded-2xl p-5 border border-apple-gray-200">
            <p className="text-apple-gray-500 text-xs font-semibold uppercase tracking-wide mb-2">Word Count</p>
            <p className="text-apple-gray-900 font-semibold text-2xl">{wordCount.toLocaleString()}</p>
          </div>
          <div className="bg-apple-gray-50 rounded-2xl p-5 border border-apple-gray-200">
            <p className="text-apple-gray-500 text-xs font-semibold uppercase tracking-wide mb-2">Job ID</p>
            <p className="text-apple-gray-900 font-mono text-sm">{jobId}</p>
          </div>
          <div className="bg-apple-gray-50 rounded-2xl p-5 border border-apple-gray-200">
            <p className="text-apple-gray-500 text-xs font-semibold uppercase tracking-wide mb-2">Status</p>
            <p className="text-purple-600 font-semibold">Awaiting Approval</p>
          </div>
        </div>

        {/* Edit Toggle */}
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-semibold text-apple-gray-900">Generated Script</h3>
          <button
            onClick={() => setIsEditing(!isEditing)}
            className="flex items-center gap-2 px-4 py-2 bg-purple-100 hover:bg-purple-200 text-purple-700 rounded-xl transition-all"
          >
            <Edit3 className="w-4 h-4" strokeWidth={2} />
            {isEditing ? 'Preview Mode' : 'Edit Mode'}
          </button>
        </div>

        {/* Script Display/Edit */}
        {isEditing ? (
          <textarea
            value={editedScript}
            onChange={(e) => setEditedScript(e.target.value)}
            className="w-full h-96 px-5 py-4 bg-white border-2 border-purple-200 rounded-2xl text-apple-gray-900 focus:outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10 transition-all resize-none font-mono text-sm"
          />
        ) : (
          <div className="bg-white rounded-2xl p-6 border-2 border-apple-gray-200 max-h-96 overflow-y-auto">
            <pre className="whitespace-pre-wrap font-sans text-apple-gray-900 text-sm leading-relaxed">
              {editedScript}
            </pre>
          </div>
        )}

        {/* Instructions */}
        <div className="bg-gradient-to-br from-purple-50 to-blue-50 border-2 border-purple-200/50 rounded-2xl p-6">
          <h4 className="text-purple-700 font-semibold mb-3 flex items-center gap-2">
            <span className="text-xl">📝</span>
            Review Instructions
          </h4>
          <ul className="text-purple-600 text-sm space-y-2 ml-7">
            <li className="flex items-start gap-2">
              <span className="text-purple-400 mt-1">•</span>
              <span>Read through the script carefully</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-purple-400 mt-1">•</span>
              <span>Click "Edit Mode" to make any changes to the script</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-purple-400 mt-1">•</span>
              <span>Once satisfied, approve to continue with voiceover and image generation</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-purple-400 mt-1">•</span>
              <span>Reject if you want to start over with different settings</span>
            </li>
          </ul>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4">
          <button
            onClick={handleApprove}
            disabled={isSubmitting || !editedScript.trim()}
            className="flex-1 flex items-center justify-center gap-3 px-8 py-5 bg-gradient-to-r from-green-600 to-green-500 hover:from-green-700 hover:to-green-600 disabled:from-gray-400 disabled:to-gray-400 disabled:cursor-not-allowed text-white font-semibold rounded-2xl apple-shadow-lg transition-all duration-200 transform hover:scale-[1.02]"
          >
            <CheckCircle className="w-5 h-5" strokeWidth={2} />
            {isSubmitting ? 'Approving...' : 'Approve & Continue'}
          </button>

          <button
            onClick={handleReject}
            disabled={isSubmitting}
            className="flex-1 flex items-center justify-center gap-3 px-8 py-5 bg-white border-2 border-red-300 hover:border-red-400 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed text-red-700 font-semibold rounded-2xl transition-all duration-200"
          >
            <XCircle className="w-5 h-5" strokeWidth={2} />
            Reject & Start Over
          </button>
        </div>
      </div>
    </div>
  );
}

export default ScriptApprovalView;

