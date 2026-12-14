import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Project, ProjectIcon } from '../types';
import { PROJECT_ICONS } from '../utils/format';
import { ProjectIconGlyph } from './ProjectIconGlyph';

interface ProjectModalProps {
  open: boolean;
  initialProject?: Project | null;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    description: string;
    summary: string;
    icon: ProjectIcon;
    tags: string[];
  }) => Promise<void>;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  open,
  initialProject,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [summary, setSummary] = useState('');
  const [icon, setIcon] = useState<ProjectIcon>('layers');
  const [tagsInput, setTagsInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName(initialProject?.name ?? '');
      setDescription(initialProject?.description ?? '');
      setSummary(initialProject?.summary ?? '');
      setIcon(initialProject?.icon ?? 'layers');
      setTagsInput(initialProject?.tags.join(', ') ?? '');
      setError(null);
    }
  }, [open, initialProject]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Project name is required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      await onSubmit({
        name: name.trim(),
        description: description.trim(),
        summary: summary.trim() || description.trim(),
        icon,
        tags,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save project.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-lg border border-neutral-200 bg-white p-6 shadow-xl dark:border-[#232631] dark:bg-[#12141A]">
        <div className="flex items-center justify-between border-b border-neutral-200 pb-4 dark:border-[#232631]">
          <div>
            <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
              {initialProject ? 'Edit Project' : 'Create Project'}
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
              Each project maintains an isolated knowledge space accessible across AI clients.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Project Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Atlas Auth Migration"
              className="mt-1.5 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Icon Identity
            </label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {PROJECT_ICONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setIcon(item)}
                  className={`flex h-9 w-9 items-center justify-center rounded-md border transition-colors ${
                    icon === item
                      ? 'border-[#5E6AD2] bg-[#5E6AD2]/15 text-[#5E6AD2] dark:text-[#818CF8]'
                      : 'border-neutral-200 bg-white text-neutral-500 hover:border-neutral-300 hover:text-neutral-800 dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-400 dark:hover:text-neutral-200'
                  }`}
                  title={item}
                >
                  <ProjectIconGlyph icon={item} className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Concise scope of what this project builds or governs."
              className="mt-1.5 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Context Summary (shared with AI clients)
            </label>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="High-level architectural brief returned at the top of MCP context payloads."
              className="mt-1.5 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Tags (comma separated)
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="security, oauth2, backend"
              className="mt-1.5 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-neutral-200 pt-4 dark:border-[#232631]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-neutral-200 bg-white px-4 py-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-[#232631] dark:bg-[#181B22] dark:text-neutral-300 dark:hover:bg-[#1F232C] whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[#5E6AD2] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#4F5BC2] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {submitting
                ? 'Saving...'
                : initialProject
                ? 'Save Changes'
                : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
