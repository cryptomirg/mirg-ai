import { useState, useEffect } from 'react';
import { Template } from '../types/template';
import { ChevronDown, CheckCircle } from 'lucide-react';

interface TemplateSelectorProps {
  selectedTemplate?: string;
  onSelect: (templateId: string | undefined) => void;
}

export const TemplateSelector = ({ selectedTemplate, onSelect }: TemplateSelectorProps) => {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/video/templates');
      const data = await response.json();
      if (data.success) {
        setTemplates(data.templates);
      }
    } catch (error) {
      console.error('Failed to fetch templates:', error);
    } finally {
      setLoading(false);
    }
  };

  const selected = templates.find(t => t.id === selectedTemplate);

  return (
    <div className="relative w-full">
      <label className="block text-sm font-medium text-gray-300 mb-2">
        Script Template (Optional)
      </label>
      
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-4 py-3 bg-[#1e1e1e] border border-gray-700 rounded-lg hover:border-blue-500 transition-colors"
      >
        <div className="flex-1 text-left">
          {selected ? (
            <div>
              <div className="text-white font-medium">{selected.name}</div>
              <div className="text-sm text-gray-400">{selected.description}</div>
            </div>
          ) : (
            <div className="text-gray-400">No template (standard generation)</div>
          )}
        </div>
        <ChevronDown className={`ml-2 text-gray-400 transition-transform ${isOpen ? 'transform rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute z-10 mt-2 w-full bg-[#1e1e1e] border border-gray-700 rounded-lg shadow-xl max-h-80 overflow-y-auto">
          {/* No Template Option */}
          <button
            type="button"
            onClick={() => {
              onSelect(undefined);
              setIsOpen(false);
            }}
            className="w-full px-4 py-3 text-left hover:bg-[#2a2a2a] transition-colors border-b border-gray-800 flex items-center justify-between"
          >
            <div>
              <div className="text-white font-medium">No Template</div>
              <div className="text-sm text-gray-400">Use standard script generation</div>
            </div>
            {!selectedTemplate && <CheckCircle className="text-blue-500 w-5 h-5" />}
          </button>

          {loading ? (
            <div className="px-4 py-8 text-center text-gray-400">
              Loading templates...
            </div>
          ) : templates.length === 0 ? (
            <div className="px-4 py-8 text-center text-gray-400">
              No templates available
            </div>
          ) : (
            templates.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => {
                  onSelect(template.id);
                  setIsOpen(false);
                }}
                className="w-full px-4 py-3 text-left hover:bg-[#2a2a2a] transition-colors border-b border-gray-800 last:border-b-0 flex items-center justify-between"
              >
                <div className="flex-1">
                  <div className="text-white font-medium">{template.name}</div>
                  <div className="text-sm text-gray-400">{template.description}</div>
                  <div className="text-xs text-gray-500 mt-1">
                    {template.category} • Default: {template.defaults.storyCount} stories, {template.defaults.wordCount} words
                  </div>
                </div>
                {selectedTemplate === template.id && (
                  <CheckCircle className="text-blue-500 ml-2 flex-shrink-0 w-5 h-5" />
                )}
              </button>
            ))
          )}
        </div>
      )}

      {/* Click outside to close */}
      {isOpen && (
        <div
          className="fixed inset-0 z-0"
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
};

