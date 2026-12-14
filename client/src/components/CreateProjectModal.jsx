import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useProject } from '../hooks/useProject';
import * as projectService from '../services/projectService';
import AlertBanner from './AlertBanner';
import Modal from './Modal';
import Spinner from './Spinner';

export default function CreateProjectModal({ isOpen, onClose, onCreated }) {
  const { refreshProjects, selectProject } = useProject();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  function resetForm() {
    setName('');
    setDescription('');
    setError(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await projectService.createProjectWithAiPlan({
        name: name.trim(),
        description: description.trim(),
      });
      await refreshProjects();
      selectProject(result.project._id);
      resetForm();
      onClose();
      if (onCreated) onCreated(result.project);
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!submitting) {
          resetForm();
          onClose();
        }
      }}
      maxWidth="max-w-xl"
      title="Create Project with AI Planning"
      subtitle="Provide only the Project Name and Description. Gemini AI will generate your complete project plan."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <AlertBanner variant="error" message={error.message} details={error.details} />
        ) : null}

        <div>
          <label htmlFor="modal-project-name" className="block text-sm font-medium text-[#B7C3CA]">
            Project Name <span className="text-[#E55B4D]">*</span>
          </label>
          <input
            id="modal-project-name"
            type="text"
            required
            minLength={3}
            maxLength={120}
            disabled={submitting}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., TeleHealth Patient Portal"
            className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="modal-project-desc" className="block text-sm font-medium text-[#B7C3CA]">
            Project Description <span className="text-[#E55B4D]">*</span>
          </label>
          <textarea
            id="modal-project-desc"
            rows={4}
            required
            minLength={10}
            maxLength={2500}
            disabled={submitting}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what the application does, its users, and core goals..."
            className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
          />
        </div>

        {submitting ? (
          <div className="rounded-xl border border-[#EE703F]/30 bg-[#EE703F]/10 p-4 text-center">
            <Spinner label="Generating complete AI Project Plan..." />
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              resetForm();
              onClose();
            }}
            className="tw-btn-secondary px-4 py-2 text-sm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="tw-btn-primary inline-flex items-center gap-2 px-5 py-2 text-sm disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            {submitting ? 'Generating...' : 'Generate Project Plan with AI'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
