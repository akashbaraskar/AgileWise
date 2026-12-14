import { useEffect, useState } from 'react';
import { ArrowLeft, Trash2, UserPlus, Users } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import Modal from '../components/Modal';
import RoleBadge from '../components/RoleBadge';
import Spinner from '../components/Spinner';
import { useProject } from '../hooks/useProject';
import * as projectService from '../services/projectService';
import {
  PROJECT_STATUS_CLASSES,
  PROJECT_STATUS_LABELS,
  ROLE_OPTIONS,
} from '../utils/constants';

export default function ProjectDetailsPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { selectProject, updateProject, deleteProject } = useProject();

  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('active');
  const [savingProject, setSavingProject] = useState(false);
  const [projectNotice, setProjectNotice] = useState(null);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('developer');
  const [inviting, setInviting] = useState(false);
  const [memberNotice, setMemberNotice] = useState(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;

    async function fetchDetails() {
      setLoading(true);
      setPageError(null);
      try {
        const [projData, memberList] = await Promise.all([
          projectService.getProjectDetails(projectId),
          projectService.listProjectMembers(projectId),
        ]);
        if (!active) return;
        setProject(projData);
        setMembers(memberList);
        setName(projData.name);
        setDescription(projData.description || '');
        setStatus(projData.status || 'active');
        selectProject(projData._id);
      } catch (err) {
        if (!active) return;
        setPageError({ message: err.message, details: err.details || [] });
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchDetails();
    return () => {
      active = false;
    };
  }, [projectId, selectProject]);

  const canUpdateProject = project?.permissions?.includes('project:update');
  const canDeleteProject = project?.permissions?.includes('project:delete');
  const canManageMembers = project?.permissions?.includes('member:manage');

  async function handleSaveProject(e) {
    e.preventDefault();
    setProjectNotice(null);
    setSavingProject(true);
    try {
      const updated = await updateProject(projectId, {
        name: name.trim(),
        description: description.trim(),
        status,
      });
      setProject((prev) => ({ ...prev, ...updated }));
      setProjectNotice({ variant: 'success', message: 'Project settings saved.' });
    } catch (err) {
      setProjectNotice({
        variant: 'error',
        message: err.message,
        details: err.details || [],
      });
    } finally {
      setSavingProject(false);
    }
  }

  async function handleInviteMember(e) {
    e.preventDefault();
    setMemberNotice(null);
    setInviting(true);
    try {
      const created = await projectService.addProjectMember(projectId, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setMembers((prev) => [...prev, created]);
      setInviteEmail('');
      setMemberNotice({ variant: 'success', message: 'Member added to project.' });
    } catch (err) {
      setMemberNotice({
        variant: 'error',
        message: err.message,
        details: err.details || [],
      });
    } finally {
      setInviting(false);
    }
  }

  async function handleRoleChange(memberId, newRole) {
    setMemberNotice(null);
    try {
      const updated = await projectService.updateProjectMemberRole(projectId, memberId, {
        role: newRole,
      });
      setMembers((prev) => prev.map((m) => (m._id === memberId ? updated : m)));
      setMemberNotice({ variant: 'success', message: 'Member role updated.' });
    } catch (err) {
      setMemberNotice({
        variant: 'error',
        message: err.message,
        details: err.details || [],
      });
    }
  }

  async function handleRemoveMember(memberId) {
    setMemberNotice(null);
    try {
      await projectService.removeProjectMember(projectId, memberId);
      setMembers((prev) => prev.filter((m) => m._id !== memberId));
      setMemberNotice({ variant: 'success', message: 'Member removed from project.' });
    } catch (err) {
      setMemberNotice({
        variant: 'error',
        message: err.message,
        details: err.details || [],
      });
    }
  }

  async function handleConfirmDelete() {
    setDeleting(true);
    try {
      await deleteProject(projectId);
      navigate('/projects', { replace: true });
    } catch (err) {
      setProjectNotice({ variant: 'error', message: err.message });
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Loading project details..." />
      </div>
    );
  }

  if (pageError) {
    return (
      <div className="space-y-4">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#8796A0] hover:text-[#F2F5F7]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Projects
        </Link>
        <AlertBanner variant="error" message={pageError.message} details={pageError.details} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8796A0] hover:text-[#F2F5F7]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> All Projects
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <span className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-0.5 font-mono text-xs font-bold text-[#F2F5F7]">
              {project.key}
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-[#F2F5F7]">{project.name}</h1>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                PROJECT_STATUS_CLASSES[project.status] || PROJECT_STATUS_CLASSES.active
              }`}
            >
              {PROJECT_STATUS_LABELS[project.status] || project.status}
            </span>
            <RoleBadge role={project.myRole} />
          </div>
        </div>

        {canDeleteProject ? (
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E55B4D]/35 bg-[#E55B4D]/12 px-3.5 py-2 text-sm font-semibold text-[#F38074] transition hover:bg-[#E55B4D]/22"
          >
            <Trash2 className="h-4 w-4" />
            Delete Project
          </button>
        ) : null}
      </div>

      {/* Project Settings Form */}
      <section className="tw-card p-6">
        <h2 className="text-base font-semibold text-[#F2F5F7]">Project Settings</h2>
        <p className="mt-0.5 text-sm text-[#8796A0]">
          {canUpdateProject
            ? 'Update project details and lifecycle status.'
            : 'Read-only view. Only a Project Owner can modify project settings.'}
        </p>

        <form onSubmit={handleSaveProject} className="mt-4 space-y-4">
          {projectNotice ? (
            <AlertBanner
              variant={projectNotice.variant}
              message={projectNotice.message}
              details={projectNotice.details}
              onDismiss={() => setProjectNotice(null)}
            />
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="detail-name" className="block text-sm font-medium text-[#B7C3CA]">
                Project Name
              </label>
              <input
                id="detail-name"
                type="text"
                required
                minLength={3}
                maxLength={120}
                disabled={!canUpdateProject}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="detail-status" className="block text-sm font-medium text-[#B7C3CA]">
                Project Status
              </label>
              <select
                id="detail-status"
                disabled={!canUpdateProject}
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              >
                <option value="active">Active</option>
                <option value="on_hold">On Hold</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="detail-desc" className="block text-sm font-medium text-[#B7C3CA]">
              Description
            </label>
            <textarea
              id="detail-desc"
              rows={3}
              maxLength={2000}
              disabled={!canUpdateProject}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
            />
          </div>

          {canUpdateProject ? (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingProject}
                className="tw-btn-primary px-4 py-2 text-sm disabled:opacity-60"
              >
                {savingProject ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          ) : null}
        </form>
      </section>

      {/* Team Members & Roles */}
      <section className="tw-card p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#F2F5F7]">
              <Users className="h-4 w-4 text-[#EE703F]" />
              Team Members &amp; Roles ({members.length})
            </h2>
            <p className="mt-0.5 text-sm text-[#8796A0]">
              Project-scoped roles control access to requirements, AI analysis, backlog, and tasks.
            </p>
          </div>
        </div>

        {memberNotice ? (
          <div className="mt-4">
            <AlertBanner
              variant={memberNotice.variant}
              message={memberNotice.message}
              details={memberNotice.details}
              onDismiss={() => setMemberNotice(null)}
            />
          </div>
        ) : null}

        {canManageMembers ? (
          <form
            onSubmit={handleInviteMember}
            className="tw-card-inset mt-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label htmlFor="invite-email" className="block text-xs font-semibold text-[#B7C3CA]">
                Registered User Email
              </label>
              <input
                id="invite-email"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="teammate@company.com"
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              />
            </div>
            <div className="sm:w-52">
              <label htmlFor="invite-role" className="block text-xs font-semibold text-[#B7C3CA]">
                Project Role
              </label>
              <select
                id="invite-role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={inviting}
              className="tw-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2 text-sm disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              {inviting ? 'Adding...' : 'Add Member'}
            </button>
          </form>
        ) : null}

        <div className="mt-5 divide-y divide-white/[0.07]">
          {members.map((member) => (
            <div
              key={member._id}
              className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-sm font-semibold text-[#F2F5F7]">
                  {member.userId?.name || 'Unknown User'}
                </p>
                <p className="text-xs text-[#8796A0]">{member.userId?.email}</p>
              </div>

              <div className="flex items-center gap-3">
                {canManageMembers ? (
                  <>
                    <select
                      aria-label={`Role for ${member.userId?.name}`}
                      value={member.role}
                      onChange={(e) => handleRoleChange(member._id, e.target.value)}
                      className="tw-input px-2.5 py-1.5 text-xs font-medium"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(member._id)}
                      className="rounded-lg border border-[#E55B4D]/30 bg-[#E55B4D]/10 px-2.5 py-1.5 text-xs font-medium text-[#F38074] hover:bg-[#E55B4D]/20"
                    >
                      Remove
                    </button>
                  </>
                ) : (
                  <RoleBadge role={member.role} />
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <Modal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete Project"
        subtitle={`Are you sure you want to permanently delete "${project.name}" (${project.key})? This removes all project memberships and cannot be undone.`}
      >
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setDeleteOpen(false)}
            className="tw-btn-secondary px-4 py-2 text-sm"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirmDelete}
            className="rounded-xl bg-[#E55B4D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#EB6E61] disabled:opacity-60"
          >
            {deleting ? 'Deleting...' : 'Confirm Delete'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
