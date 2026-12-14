import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import * as projectService from '../services/projectService';
import { ProjectContext } from './contexts';

const ACTIVE_PROJECT_KEY = 'agilewise_active_project_id';

export function ProjectProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [projects, setProjects] = useState([]);
  const [activeProjectId, setActiveProjectId] = useState(() =>
    localStorage.getItem(ACTIVE_PROJECT_KEY)
  );
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [projectError, setProjectError] = useState('');

  const selectProject = useCallback((projectId) => {
    setActiveProjectId(projectId || null);
    if (projectId) {
      localStorage.setItem(ACTIVE_PROJECT_KEY, projectId);
    } else {
      localStorage.removeItem(ACTIVE_PROJECT_KEY);
    }
  }, []);

  const syncProjectsList = useCallback((list) => {
    setProjects(list);
    setActiveProjectId((prevId) => {
      const stored = prevId || localStorage.getItem(ACTIVE_PROJECT_KEY);
      const match = list.find((p) => p._id === stored);
      const nextId = match ? match._id : list[0]?._id || null;
      if (nextId) {
        localStorage.setItem(ACTIVE_PROJECT_KEY, nextId);
      } else {
        localStorage.removeItem(ACTIVE_PROJECT_KEY);
      }
      return nextId;
    });
  }, []);

  const refreshProjects = useCallback(async () => {
    if (!isAuthenticated) {
      setProjects([]);
      setActiveProjectId(null);
      return [];
    }

    setLoadingProjects(true);
    setProjectError('');
    try {
      const list = await projectService.listProjects();
      syncProjectsList(list);
      return list;
    } catch (err) {
      setProjectError(err.message || 'Failed to load projects');
      return [];
    } finally {
      setLoadingProjects(false);
    }
  }, [isAuthenticated, syncProjectsList]);

  useEffect(() => {
    let active = true;

    async function loadOnAuthChange() {
      if (!isAuthenticated) {
        setProjects([]);
        selectProject(null);
        return;
      }

      setLoadingProjects(true);
      setProjectError('');
      try {
        const list = await projectService.listProjects();
        if (active) {
          syncProjectsList(list);
        }
      } catch (err) {
        if (active) {
          setProjectError(err.message || 'Failed to load projects');
        }
      } finally {
        if (active) {
          setLoadingProjects(false);
        }
      }
    }

    loadOnAuthChange();
    return () => {
      active = false;
    };
  }, [isAuthenticated, selectProject, syncProjectsList]);

  const createProject = useCallback(
    async (payload) => {
      const created = await projectService.createProject(payload);
      setProjects((prev) => [created, ...prev]);
      selectProject(created._id);
      return created;
    },
    [selectProject]
  );

  const updateProject = useCallback(async (projectId, payload) => {
    const updated = await projectService.updateProject(projectId, payload);
    setProjects((prev) =>
      prev.map((p) => (p._id === projectId ? { ...p, ...updated } : p))
    );
    return updated;
  }, []);

  const deleteProject = useCallback(
    async (projectId) => {
      await projectService.deleteProject(projectId);
      setProjects((prev) => {
        const remaining = prev.filter((p) => p._id !== projectId);
        if (activeProjectId === projectId) {
          selectProject(remaining[0]?._id || null);
        }
        return remaining;
      });
    },
    [activeProjectId, selectProject]
  );

  const activeProject = useMemo(
    () => projects.find((p) => p._id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const can = useCallback(
    (permission) => {
      if (!activeProject?.permissions) return false;
      return activeProject.permissions.includes(permission);
    },
    [activeProject]
  );

  const value = useMemo(
    () => ({
      projects,
      activeProject,
      activeProjectId,
      loadingProjects,
      projectError,
      selectProject,
      refreshProjects,
      createProject,
      updateProject,
      deleteProject,
      can,
    }),
    [
      projects,
      activeProject,
      activeProjectId,
      loadingProjects,
      projectError,
      selectProject,
      refreshProjects,
      createProject,
      updateProject,
      deleteProject,
      can,
    ]
  );

  return (
    <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>
  );
}
