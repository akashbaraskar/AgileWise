import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertOctagon,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Code2,
  FileText,
  GitBranch,
  GripVertical,
  History,
  Kanban,
  Layers,
  ListChecks,
  Lock,
  MessageSquare,
  Plus,
  Search,
  User,
} from 'lucide-react';
import { Link, useSearchParams, useParams } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';
import Spinner from '../../components/Spinner';
import CompleteSprintModal from '../../components/kanban/CompleteSprintModal';
import KanbanProjectReportModal from '../../components/kanban/KanbanProjectReportModal';
import SprintAiInsightsPanel from '../../components/kanban/SprintAiInsightsPanel';
import SprintProgressSection from '../../components/kanban/SprintProgressSection';
import SprintReviewPanel from '../../components/kanban/SprintReviewPanel';
import StoryKanbanDetailModal from '../../components/kanban/StoryKanbanDetailModal';
import TaskDetailPanel from '../../components/kanban/TaskDetailPanel';
import TeamWorkloadSection from '../../components/kanban/TeamWorkloadSection';
import { useProject } from '../../hooks/useProject';
import * as kanbanService from '../../services/kanbanService';
import * as sprintService from '../../services/sprintService';
import {
  KANBAN_COLUMNS,
  SPRINT_EXECUTION_STATUS_CLASSES,
  SPRINT_EXECUTION_STATUS_LABELS,
  STORY_KANBAN_COLUMNS,
  STORY_WORKFLOW_CLASSES,
  STORY_WORKFLOW_LABELS,
  TASK_EXECUTION_STATUS_LABELS,
  TASK_PRIORITY_CLASSES,
  TASK_PRIORITY_LABELS,
  TASK_PRIORITY_OPTIONS,
} from '../../utils/constants';

const TASK_RETURN_REASON_PAIRS = new Set([
  'in_review->in_progress',
  'testing->in_progress',
  'testing->in_review',
  'done->in_progress',
  'done->testing',
]);

const STORY_RETURN_REASON_PAIRS = new Set([
  'code_review->in_progress',
  'testing->in_progress',
  'testing->code_review',
  'done->testing',
  'done->in_progress',
]);

function formatShortDate(value) {
  if (!value) return null;
  try {
    return new Date(value).toLocaleDateString();
  } catch {
    return null;
  }
}

function StoryCardContent({ story, onOpenDetails, isDraggingOverlay = false, dragHandleProps = {} }) {
  return (
    <div
      className={`rounded-xl border bg-[#171E23] p-3 transition ${
        story.isBlocked
          ? 'border-[#E55B4D]/55 bg-[#221618]/80 ring-1 ring-[#E55B4D]/30'
          : 'border-white/[0.08] hover:border-[#EE703F]/45'
      } ${isDraggingOverlay ? 'rotate-1 shadow-2xl shadow-black/60 ring-1 ring-[#EE703F]/50' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded border border-white/10 bg-[#11171B] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#77D9C1]">
            {story.code}
          </span>
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
              TASK_PRIORITY_CLASSES[story.normalizedPriority] || ''
            }`}
          >
            {story.priorityLabel}
          </span>
        </div>

        <button
          type="button"
          {...dragHandleProps}
          className="cursor-grab rounded p-0.5 text-[#66757F] transition hover:bg-white/[0.06] hover:text-[#B7C3CA] active:cursor-grabbing"
          title="Drag story card"
          aria-label={`Drag story ${story.code}`}
        >
          <GripVertical className="h-4 w-4" />
        </button>
      </div>

      <button
        type="button"
        onClick={() => onOpenDetails && onOpenDetails(story)}
        className="mt-1.5 block w-full text-left"
      >
        <h3 className="text-xs font-bold text-[#F2F5F7] transition hover:text-[#EE703F]">
          {story.title}
        </h3>
        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#8796A0]">
          {story.description}
        </p>
      </button>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
            STORY_WORKFLOW_CLASSES[story.workflowStatus] || ''
          }`}
        >
          {STORY_WORKFLOW_LABELS[story.workflowStatus] || story.workflowStatus}
        </span>
        {story.isBlocked ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#E55B4D]/40 bg-[#E55B4D]/15 px-2 py-0.5 text-[10px] font-bold text-[#F4A69E]">
            <AlertOctagon className="h-3 w-3" />
            Blocked
          </span>
        ) : null}
      </div>

      <div className="mt-2.5 space-y-1 border-t border-white/[0.06] pt-2 text-[11px] text-[#8796A0]">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 truncate font-medium text-[#B7C3CA]">
            <User className="h-3 w-3 shrink-0 text-[#66757F]" />
            <span className="truncate">{story.assignedDeveloperId?.name || 'Unassigned'}</span>
          </span>
          <span className="shrink-0 font-mono text-[10px] font-semibold text-[#F7966F]">
            {story.sprint?.code || 'Backlog'}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-[10px] text-[#66757F]">
          <span className="tw-tabular inline-flex items-center gap-1">
            <ListChecks className="h-3 w-3" />
            {story.checklistStats?.completed || 0}/{story.checklistStats?.total || 0} · {story.storyPoints || 0} pts
          </span>
          <button
            type="button"
            onClick={() => onOpenDetails && onOpenDetails(story)}
            className="font-semibold text-[#F69B78] transition hover:text-[#EE703F]"
          >
            Inspect
          </button>
        </div>
      </div>
    </div>
  );
}

function DraggableStoryCard({ story, disabled, onOpenDetails }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: story._id,
    disabled,
    data: { story },
  });

  const style = transform
    ? { transform: CSS.Translate.toString(transform), opacity: isDragging ? 0.35 : 1 }
    : undefined;

  return (
    <div ref={setNodeRef} style={style}>
      <StoryCardContent
        story={story}
        onOpenDetails={onOpenDetails}
        dragHandleProps={disabled ? {} : { ...attributes, ...listeners }}
      />
    </div>
  );
}

function TaskCardContent({ task, onOpenDetails, isDraggingOverlay = false, dragHandleProps = {} }) {
  const dueFormatted = formatShortDate(task.dueDate);

  return (
    <div
      className={`rounded-xl border bg-[#171E23] p-3 transition ${
        task.isBlocked
          ? 'border-[#E55B4D]/45 ring-1 ring-[#E55B4D]/25'
          : task.isOverdue
            ? 'border-[#E8B84B]/45'
            : 'border-white/[0.08] hover:border-[#EE703F]/40'
      } ${isDraggingOverlay ? 'rotate-1 shadow-2xl shadow-black/60 ring-1 ring-[#EE703F]/50' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded border border-white/10 bg-[#11171B] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#77D9C1]">
            {task.code}
          </span>
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
              TASK_PRIORITY_CLASSES[task.priority] || ''
            }`}
          >
            {TASK_PRIORITY_LABELS[task.priority] || task.priority}
          </span>
        </div>

        <button
          type="button"
          {...dragHandleProps}
          className="cursor-grab rounded p-0.5 text-[#66757F] transition hover:bg-white/[0.06] hover:text-[#B7C3CA] active:cursor-grabbing"
          title="Drag card"
          aria-label={`Drag task ${task.code}`}
        >
          <GripVertical className="h-4 w-4" />
        </button>
      </div>

      <button
        type="button"
        onClick={() => onOpenDetails && onOpenDetails(task)}
        className="mt-1.5 block w-full text-left"
      >
        <h3 className="text-xs font-bold text-[#F2F5F7] transition hover:text-[#EE703F]">{task.title}</h3>
        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#8796A0]">
          {task.description}
        </p>
      </button>

      {(task.isBlocked || task.isOverdue || (task.dependencies || []).length > 0) ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {task.isBlocked ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E55B4D]/35 bg-[#E55B4D]/15 px-2 py-0.5 text-[10px] font-bold text-[#F4A69E]">
              <AlertOctagon className="h-3 w-3" />
              Blocked ({task.openBlockersCount || 1})
            </span>
          ) : null}
          {task.isOverdue ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E8B84B]/35 bg-[#E8B84B]/15 px-2 py-0.5 text-[10px] font-bold text-[#F4D078]">
              <CalendarClock className="h-3 w-3" />
              Overdue
            </span>
          ) : null}
          {(task.dependencies || []).length > 0 ? (
            <span
              className={`tw-tabular inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                task.incompleteDependenciesCount > 0
                  ? 'border-[#E8B84B]/30 bg-[#E8B84B]/12 text-[#F4D078]'
                  : 'border-[#5ECBB0]/30 bg-[#5ECBB0]/12 text-[#77D9C1]'
              }`}
            >
              <GitBranch className="h-3 w-3" />
              Deps: {task.dependencies.length}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-2.5 space-y-1 border-t border-white/[0.06] pt-2 text-[11px] text-[#8796A0]">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 truncate font-medium text-[#B7C3CA]">
            <User className="h-3 w-3 shrink-0 text-[#66757F]" />
            <span className="truncate">{task.assigneeId?.name || 'Unassigned'}</span>
          </span>
          <span className="shrink-0 font-mono text-[10px] font-semibold text-[#66757F]">
            {task.userStoryId?.code || 'STORY'}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-[#66757F]">
          <span className="truncate">{task.recommendedTeamRole}</span>
          <span className="tw-tabular inline-flex items-center gap-1 font-semibold text-[#B7C3CA]">
            <Clock className="h-3 w-3 text-[#66757F]" />
            {task.actualHours || 0}/{task.estimatedHours}h
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-[10px]">
          <span className="text-[#66757F]">
            {dueFormatted ? `Due ${dueFormatted}` : TASK_EXECUTION_STATUS_LABELS[task.boardColumn]}
          </span>
          <button
            type="button"
            onClick={() => onOpenDetails && onOpenDetails(task)}
            className="inline-flex items-center gap-1 font-semibold text-[#F69B78] transition hover:text-[#EE703F]"
          >
            <MessageSquare className="h-3 w-3" />
            {task.commentCount || 0} · Open
          </button>
        </div>
      </div>
    </div>
  );
}

function DraggableTaskCard({ task, disabled, onOpenDetails }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task._id,
    disabled,
    data: { task },
  });

  const style = transform
    ? { transform: CSS.Translate.toString(transform), opacity: isDragging ? 0.35 : 1 }
    : undefined;

  return (
    <div ref={setNodeRef} style={style}>
      <TaskCardContent
        task={task}
        onOpenDetails={onOpenDetails}
        dragHandleProps={disabled ? {} : { ...attributes, ...listeners }}
      />
    </div>
  );
}

function KanbanColumnContainer({ column, itemsCount, emptyLabel, children }) {
  const { isOver, setNodeRef } = useDroppable({
    id: column.key,
    data: { columnKey: column.key },
  });

  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-[420px] flex-col rounded-2xl border p-3 transition ${column.accent} ${
        isOver ? 'ring-2 ring-[#EE703F]' : ''
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-1 px-1">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#F2F5F7]">
          {column.label}
        </h3>
        <span className={`tw-tabular rounded-full px-2 py-0.5 text-[11px] font-bold ${column.badge}`}>
          {itemsCount}
        </span>
      </div>

      <div className="flex-1 space-y-2.5">
        {itemsCount === 0 ? (
          <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#11171B]/60 text-[11px] text-[#66757F]">
            {emptyLabel}
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

export default function KanbanBoardPage() {
  const { projectId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeProject, selectProject } = useProject();

  const urlSprintId = searchParams.get('sprintId') || '';

  const [boardMode, setBoardMode] = useState('stories'); // 'stories' | 'tasks'
  const [sprintsList, setSprintsList] = useState([]);
  const [selectedSprintId, setSelectedSprintId] = useState(urlSprintId);
  const selectedSprintIdRef = useRef(selectedSprintId);
  useEffect(() => {
    selectedSprintIdRef.current = selectedSprintId;
  }, [selectedSprintId]);

  const [storyBoard, setStoryBoard] = useState(null);
  const [storySprintFilter, setStorySprintFilter] = useState(urlSprintId || 'all');

  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  // Shared Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [blockedOnly, setBlockedOnly] = useState(false);

  // Modals & Drag state
  const [selectedStory, setSelectedStory] = useState(null);
  const [activeDragStory, setActiveDragStory] = useState(null);
  const [pendingStoryReturnMove, setPendingStoryReturnMove] = useState(null);

  const [selectedTask, setSelectedTask] = useState(null);
  const [selectedTaskInitialTab, setSelectedTaskInitialTab] = useState('overview');
  const [activeDragTask, setActiveDragTask] = useState(null);
  const [pendingReturnMove, setPendingReturnMove] = useState(null);
  const [returnReasonDraft, setReturnReasonDraft] = useState('');

  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [createTaskModalOpen, setCreateTaskModalOpen] = useState(false);
  const [newTaskDraft, setNewTaskDraft] = useState({
    userStoryId: '',
    title: '',
    description: '',
    category: 'backend',
    recommendedTeamRole: 'Developer',
    estimatedHours: 4,
    priority: 'medium',
    executionStatus: 'todo',
    gitBranch: '',
    assigneeId: '',
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  const permissions = useMemo(
    () =>
      activeProject?._id === projectId
        ? activeProject.permissions || activeProject.myPermissions || []
        : activeProject?.permissions || activeProject?.myPermissions || [],
    [activeProject, projectId]
  );
  const canMove = permissions.includes('task:move');
  const canAnalyze = permissions.includes('sprint:analyze');
  const canReallocate = permissions.includes('task:reallocate');
  const canCompleteSprint = permissions.includes('sprint:complete');
  const canGenerateReview = permissions.includes('sprint:review');
  const canSubmitFeedback = permissions.includes('feedback:create');
  const canCreateTask = permissions.includes('task:create');
  const canGenerateReport = permissions.includes('report:generate');

  const fetchBoardData = useCallback(
    async (explicitSprintId = null, explicitStoryFilter = null) => {
      const [, sprintsRes, storyKanbanRes] = await Promise.all([
        selectProject(projectId),
        sprintService.getSprintOverview(projectId),
        kanbanService.getStoryKanbanBoard(
          projectId,
          explicitStoryFilter || storySprintFilter || 'all'
        ),
      ]);
      const list = sprintsRes.sprints || [];

      const preferredId =
        explicitSprintId ||
        urlSprintId ||
        selectedSprintIdRef.current ||
        list.find((s) => s.executionStatus === 'active')?._id ||
        list.find((s) => s.executionStatus === 'completed')?._id ||
        list[0]?._id ||
        '';

      const boardData = preferredId
        ? await kanbanService.getKanbanBoard(projectId, preferredId)
        : null;

      return { list, preferredId, boardData, storyKanbanRes };
    },
    [projectId, selectProject, urlSprintId, storySprintFilter]
  );

  const loadBoard = useCallback(
    async (explicitSprintId = null, explicitStoryFilter = null) => {
      setLoading(true);
      setError(null);
      try {
        const { list, preferredId, boardData, storyKanbanRes } = await fetchBoardData(
          explicitSprintId,
          explicitStoryFilter
        );
        setSprintsList(list);
        if (preferredId) setSelectedSprintId(preferredId);
        setBoard(boardData);
        setStoryBoard(storyKanbanRes);
      } catch (err) {
        setError({ message: err.message, details: err.details || [] });
      } finally {
        setLoading(false);
      }
    },
    [fetchBoardData]
  );

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const { list, preferredId, boardData, storyKanbanRes } = await fetchBoardData();
        if (!active) return;
        setSprintsList(list);
        if (preferredId) setSelectedSprintId(preferredId);
        setBoard(boardData);
        setStoryBoard(storyKanbanRes);
      } catch (err) {
        if (active) setError({ message: err.message, details: err.details || [] });
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [fetchBoardData]);

  async function refreshAllBoards() {
    const [storyKanbanRes, taskBoardRes] = await Promise.all([
      kanbanService.getStoryKanbanBoard(projectId, storySprintFilter || 'all'),
      selectedSprintId ? kanbanService.getKanbanBoard(projectId, selectedSprintId) : Promise.resolve(null),
    ]);
    setStoryBoard(storyKanbanRes);
    if (taskBoardRes) setBoard(taskBoardRes);
    if (selectedStory) {
      const updatedStory = (storyKanbanRes.stories || []).find((s) => s._id === selectedStory._id);
      if (updatedStory) setSelectedStory(updatedStory);
    }
    if (selectedTask && taskBoardRes) {
      const updatedTask = (taskBoardRes.tasks || []).find((t) => t._id === selectedTask._id);
      if (updatedTask) setSelectedTask(updatedTask);
    }
  }

  function handleSelectSprint(nextId) {
    setSelectedSprintId(nextId);
    setSearchParams(nextId ? { sprintId: nextId } : {});
    loadBoard(nextId, storySprintFilter);
  }

  async function handleStorySprintFilterChange(nextFilter) {
    setStorySprintFilter(nextFilter);
    try {
      const data = await kanbanService.getStoryKanbanBoard(projectId, nextFilter);
      setStoryBoard(data);
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  // --- User Story Board Filtering & DnD ---
  const filteredStories = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return (storyBoard?.stories || []).filter((s) => {
      if (blockedOnly && !s.isBlocked) return false;
      if (priorityFilter !== 'all' && s.normalizedPriority !== priorityFilter) return false;
      if (statusFilter !== 'all' && s.workflowStatus !== statusFilter) return false;
      if (assigneeFilter === 'unassigned' && s.assignedDeveloperId) return false;
      if (
        assigneeFilter !== 'all' &&
        assigneeFilter !== 'unassigned' &&
        String(s.assignedDeveloperId?._id || s.assignedDeveloperId || '') !== assigneeFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${s.code} ${s.title} ${s.description} ${s.sprint?.code || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [storyBoard, blockedOnly, priorityFilter, statusFilter, assigneeFilter, searchTerm]);

  const storyColumnsByKey = useMemo(() => {
    const grouped = {
      product_backlog: [],
      ready_for_development: [],
      in_progress: [],
      code_review: [],
      testing: [],
      done: [],
      blocked: [],
    };
    for (const st of filteredStories) {
      const col = grouped[st.workflowStatus] ? st.workflowStatus : 'product_backlog';
      grouped[col].push(st);
    }
    return grouped;
  }, [filteredStories]);

  async function executeStoryMove(story, targetColumn, reason = '', targetOrder = undefined) {
    const prevBoard = storyBoard;
    setStoryBoard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        stories: prev.stories.map((s) =>
          s._id === story._id
            ? {
                ...s,
                workflowStatus: targetColumn,
                isBlocked: targetColumn === 'blocked',
              }
            : s
        ),
      };
    });

    try {
      await kanbanService.moveStoryOnKanbanBoard(projectId, story._id, {
        targetColumn,
        targetOrder,
        reason,
        expectedVersion: story.devVersion,
      });
      await refreshAllBoards();
      setNotice({
        variant: 'success',
        message:
          targetColumn === story.workflowStatus
            ? `Reordered ${story.code} inside ${STORY_WORKFLOW_LABELS[targetColumn]}.`
            : `Moved ${story.code} to ${STORY_WORKFLOW_LABELS[targetColumn]} and synchronized with Development.`,
      });
    } catch (err) {
      setStoryBoard(prevBoard);
      setError({ message: err.message, details: err.details || [] });
    }
  }

  function handleStoryDragStart(event) {
    const st = event.active?.data?.current?.story;
    if (st) setActiveDragStory(st);
  }

  function handleStoryDragEnd(event) {
    setActiveDragStory(null);
    const { active, over } = event;
    if (!active || !over) return;

    const draggedStory = (storyBoard?.stories || []).find((s) => s._id === active.id);
    if (!draggedStory) return;

    const overStory = (storyBoard?.stories || []).find((s) => s._id === over.id);
    let targetColumn = over.id;
    if (!STORY_KANBAN_COLUMNS.some((c) => c.key === targetColumn)) {
      targetColumn = overStory?.workflowStatus || draggedStory.workflowStatus;
    }

    const colStories = (storyBoard?.stories || [])
      .filter((s) => s.workflowStatus === targetColumn && s._id !== draggedStory._id)
      .sort((a, b) => (a.boardOrder ?? 0) - (b.boardOrder ?? 0));

    let targetOrder;
    if (overStory && overStory._id !== draggedStory._id) {
      const overIdx = colStories.findIndex((s) => s._id === overStory._id);
      targetOrder = overIdx >= 0 ? overIdx : colStories.length;
    } else if (targetColumn !== draggedStory.workflowStatus) {
      targetOrder = colStories.length;
    } else {
      return;
    }

    if (targetColumn === draggedStory.workflowStatus) {
      executeStoryMove(draggedStory, targetColumn, '', targetOrder);
      return;
    }

    const transitionKey = `${draggedStory.workflowStatus}->${targetColumn}`;
    if (STORY_RETURN_REASON_PAIRS.has(transitionKey) || targetColumn === 'blocked') {
      setPendingStoryReturnMove({ story: draggedStory, targetColumn, targetOrder });
      setReturnReasonDraft('');
      return;
    }

    executeStoryMove(draggedStory, targetColumn, '', targetOrder);
  }

  // --- Sprint Task Board Filtering & DnD (Preserved) ---
  const filteredTasks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return (board?.tasks || []).filter((t) => {
      if (blockedOnly && !t.isBlocked) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (statusFilter !== 'all' && t.boardColumn !== statusFilter) return false;
      if (assigneeFilter === 'unassigned' && t.assigneeId) return false;
      if (
        assigneeFilter !== 'all' &&
        assigneeFilter !== 'unassigned' &&
        String(t.assigneeId?._id || t.assigneeId || '') !== assigneeFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${t.code} ${t.title} ${t.description} ${t.userStoryId?.code || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [board, blockedOnly, priorityFilter, statusFilter, assigneeFilter, searchTerm]);

  const taskColumnsByKey = useMemo(() => {
    const grouped = {
      backlog: [],
      todo: [],
      in_progress: [],
      in_review: [],
      testing: [],
      done: [],
      blocked: [],
    };
    for (const task of filteredTasks) {
      const col = grouped[task.boardColumn] ? task.boardColumn : 'todo';
      grouped[col].push(task);
    }
    return grouped;
  }, [filteredTasks]);

  async function executeTaskMove(task, targetColumn, reason = '', targetOrder = undefined) {
    const previousBoard = board;
    setBoard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t._id === task._id
            ? { ...t, boardColumn: targetColumn, executionStatus: targetColumn }
            : t
        ),
      };
    });

    try {
      await kanbanService.moveTaskOnBoard(projectId, task._id, {
        targetStatus: targetColumn,
        targetOrder,
        reason: reason || undefined,
        expectedVersion: task.version,
      });
      await refreshAllBoards();
      setNotice({
        variant: 'success',
        message: `Moved ${task.code} to ${TASK_EXECUTION_STATUS_LABELS[targetColumn] || targetColumn}.`,
      });
    } catch (err) {
      setBoard(previousBoard);
      setError({ message: err.message, details: err.details || [] });
    }
  }

  function handleTaskDragStart(event) {
    const task = event.active?.data?.current?.task;
    if (task) setActiveDragTask(task);
  }

  function handleTaskDragEnd(event) {
    setActiveDragTask(null);
    const { active, over } = event;
    if (!active || !over) return;

    const draggedTask = (board?.tasks || []).find((t) => t._id === active.id);
    if (!draggedTask) return;

    const overTask = (board?.tasks || []).find((t) => t._id === over.id);
    let targetColumn = over.id;
    if (!KANBAN_COLUMNS.some((c) => c.key === targetColumn)) {
      targetColumn = overTask?.boardColumn || draggedTask.boardColumn;
    }

    const colTasks = (board?.tasks || [])
      .filter((t) => t.boardColumn === targetColumn && t._id !== draggedTask._id)
      .sort((a, b) => (a.boardOrder ?? 0) - (b.boardOrder ?? 0));

    let targetOrder;
    if (overTask && overTask._id !== draggedTask._id) {
      const overIdx = colTasks.findIndex((t) => t._id === overTask._id);
      targetOrder = overIdx >= 0 ? overIdx : colTasks.length;
    } else if (targetColumn !== draggedTask.boardColumn) {
      targetOrder = colTasks.length;
    } else {
      return;
    }

    if (targetColumn === draggedTask.boardColumn) {
      executeTaskMove(draggedTask, targetColumn, '', targetOrder);
      return;
    }

    const transitionKey = `${draggedTask.boardColumn}->${targetColumn}`;
    if (TASK_RETURN_REASON_PAIRS.has(transitionKey)) {
      setPendingReturnMove({ task: draggedTask, targetColumn, targetOrder });
      setReturnReasonDraft('');
      return;
    }

    executeTaskMove(draggedTask, targetColumn, '', targetOrder);
  }

  async function handleConfirmReturnReason(e) {
    e.preventDefault();
    if (returnReasonDraft.trim().length < 3) return;
    if (pendingStoryReturnMove) {
      const { story, targetColumn, targetOrder } = pendingStoryReturnMove;
      setPendingStoryReturnMove(null);
      await executeStoryMove(story, targetColumn, returnReasonDraft.trim(), targetOrder);
    } else if (pendingReturnMove) {
      const { task, targetColumn, targetOrder } = pendingReturnMove;
      setPendingReturnMove(null);
      await executeTaskMove(task, targetColumn, returnReasonDraft.trim(), targetOrder);
    }
    setReturnReasonDraft('');
  }

  async function handleAnalyzeProgress() {
    setBusyAction('analyze');
    setError(null);
    try {
      await kanbanService.analyzeSprintProgress(projectId, selectedSprintId);
      await refreshAllBoards();
      setNotice({ variant: 'success', message: 'AI Sprint Progress Analysis updated.' });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleGenerateReallocation() {
    setBusyAction('reallocate');
    setError(null);
    try {
      await kanbanService.generateTaskReallocations(projectId, selectedSprintId);
      await refreshAllBoards();
      setNotice({
        variant: 'success',
        message: 'AI Task Reallocation recommendations generated. Review and approve below.',
      });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDecideReallocation(recommendationId, itemId, decision) {
    setError(null);
    try {
      await kanbanService.decideTaskReallocation(
        projectId,
        selectedSprintId,
        recommendationId,
        itemId,
        { decision }
      );
      await refreshAllBoards();
      setNotice({
        variant: decision === 'approved' ? 'success' : 'info',
        message:
          decision === 'approved'
            ? 'Reallocation approved and task reassigned.'
            : 'Reallocation recommendation rejected.',
      });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleCompleteSprint(payload) {
    setError(null);
    try {
      const res = await kanbanService.completeSprint(projectId, selectedSprintId, payload);
      setCompleteModalOpen(false);
      await loadBoard(selectedSprintId);
      setNotice({
        variant: 'success',
        message: `${res.sprint.code} completed and archived as snapshot!`,
      });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    }
  }

  async function handleGenerateReview() {
    setBusyAction('review');
    setError(null);
    try {
      await kanbanService.generateSprintReview(projectId, selectedSprintId);
      await refreshAllBoards();
      setNotice({ variant: 'success', message: 'AI Sprint Review & Retrospective Report generated.' });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSubmitReviewFeedback(payload) {
    setError(null);
    try {
      await kanbanService.submitSprintReviewFeedback(projectId, selectedSprintId, payload);
      await refreshAllBoards();
      return true;
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
      return false;
    }
  }

  async function handleCreateBoardTask(e) {
    e.preventDefault();
    if (!board?.sprint?._id) return;
    setBusyAction('create-task');
    setError(null);
    try {
      await sprintService.createManualTask(projectId, {
        sprintId: board.sprint._id,
        userStoryId: newTaskDraft.userStoryId,
        title: newTaskDraft.title.trim(),
        description: newTaskDraft.description.trim(),
        category: newTaskDraft.category,
        recommendedTeamRole: newTaskDraft.recommendedTeamRole.trim() || 'Developer',
        estimatedHours: Number(newTaskDraft.estimatedHours) || 4,
        priority: newTaskDraft.priority,
        executionStatus: newTaskDraft.executionStatus || 'todo',
        gitBranch: newTaskDraft.gitBranch.trim(),
        assigneeId: newTaskDraft.assigneeId || null,
        approveImmediately: true,
      });
      setCreateTaskModalOpen(false);
      setNewTaskDraft({
        userStoryId: '',
        title: '',
        description: '',
        category: 'backend',
        recommendedTeamRole: 'Developer',
        estimatedHours: 4,
        priority: 'medium',
        executionStatus: 'todo',
        gitBranch: '',
        assigneeId: '',
      });
      await refreshAllBoards();
      setNotice({ variant: 'success', message: 'Task created on Sprint Tasks board.' });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setBusyAction(null);
    }
  }

  if (loading && !storyBoard) {
    return (
      <div className="tw-card flex justify-center py-16">
        <Spinner size="lg" label="Loading Project Kanban Board..." />
      </div>
    );
  }

  const sprint = board?.sprint;
  const isReadOnly = Boolean(board?.isReadOnly);
  const taskDndDisabled = !canMove || isReadOnly || sprint?.executionStatus !== 'active';
  const plannedSprints = sprintsList.filter(
    (s) => s._id !== sprint?._id && s.executionStatus === 'planned'
  );
  const membersList = storyBoard?.members || board?.members || [];
  const storySummary = storyBoard?.summary || {};
  const recentActivities = storyBoard?.activities || [];

  return (
    <div className="tw-animate-enter space-y-6">
      {/* Dedicated Kanban Board Header */}
      <div className="tw-card flex flex-col justify-between gap-4 p-6 lg:flex-row lg:items-center">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-[#5ECBB0]/15 px-2.5 py-0.5 text-xs font-semibold text-[#77D9C1]">
              <Kanban className="h-3.5 w-3.5" />
              Independent Project Tracking Board
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-[#B7C3CA]">
              Synced with Development &amp; QA
            </span>
          </div>
          <h1 className="text-[28px] font-bold leading-tight text-[#F2F5F7]">Kanban Board</h1>
          <p className="max-w-3xl text-sm text-[#8796A0]">
            Visual overview of the complete workflow from Product Backlog &amp; Prioritisation through Development, Code Review, Testing / QA, and Done.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to={`/projects/${projectId}/development${selectedSprintId ? `?sprintId=${selectedSprintId}` : ''}`}
            className="tw-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <Code2 className="h-4 w-4" />
            Open Development Workspace
          </Link>

          {sprint ? (
            <button
              type="button"
              onClick={() => setReportModalOpen(true)}
              className="tw-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              <FileText className="h-4 w-4 text-[#67B8E3]" />
              Project Report
            </button>
          ) : null}

          {canCompleteSprint && sprint?.executionStatus === 'active' ? (
            <button
              type="button"
              onClick={() => setCompleteModalOpen(true)}
              className="tw-btn-mint inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <CheckCircle2 className="h-4 w-4" />
              Complete Sprint
            </button>
          ) : null}
        </div>
      </div>

      {/* Board Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="tw-pill-group w-fit">
          <button
            type="button"
            onClick={() => {
              setBoardMode('stories');
              setStatusFilter('all');
            }}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
              boardMode === 'stories'
                ? 'bg-[#EE703F] text-[#0E1316]'
                : 'text-[#8796A0] hover:text-[#F2F5F7]'
            }`}
          >
            <Kanban className="h-4 w-4" />
            User Stories Board (7 Columns)
          </button>
          <button
            type="button"
            onClick={() => {
              setBoardMode('tasks');
              setStatusFilter('all');
            }}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
              boardMode === 'tasks'
                ? 'bg-[#EE703F] text-[#0E1316]'
                : 'text-[#8796A0] hover:text-[#F2F5F7]'
            }`}
          >
            <Layers className="h-4 w-4" />
            Sprint Tasks &amp; AI Analytics
          </button>
        </div>

        {boardMode === 'stories' ? (
          <div className="grid grid-cols-4 gap-2 text-xs">
            <div className="rounded-xl border border-white/10 bg-[#171E23] px-3 py-1.5">
              <span className="text-[#8796A0]">Total: </span>
              <strong className="tw-tabular text-[#F2F5F7]">{storySummary.totalStories || 0}</strong>
            </div>
            <div className="rounded-xl border border-[#67B8E3]/25 bg-[#152028] px-3 py-1.5">
              <span className="text-[#8BCBF0]">Active: </span>
              <strong className="tw-tabular text-[#F2F5F7]">{storySummary.inProgressCount || 0}</strong>
            </div>
            <div className="rounded-xl border border-[#5ECBB0]/25 bg-[#13201E] px-3 py-1.5">
              <span className="text-[#77D9C1]">Done: </span>
              <strong className="tw-tabular text-[#F2F5F7]">{storySummary.doneCount || 0}</strong>
            </div>
            <div className="rounded-xl border border-[#E55B4D]/30 bg-[#221618] px-3 py-1.5">
              <span className="text-[#F38074]">Blocked: </span>
              <strong className="tw-tabular text-[#F2F5F7]">{storySummary.blockedCount || 0}</strong>
            </div>
          </div>
        ) : null}
      </div>

      {error ? (
        <AlertBanner
          variant="error"
          title="Workflow Transition Blocked"
          message={error.message}
          details={error.details}
          onDismiss={() => setError(null)}
        />
      ) : null}
      {notice ? (
        <AlertBanner
          variant={notice.variant}
          message={notice.message}
          onDismiss={() => setNotice(null)}
        />
      ) : null}

      {boardMode === 'stories' ? (
        <>
          {/* Story Board Filters */}
          <div className="tw-card flex flex-wrap items-center justify-between gap-3 p-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#66757F]" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search story ID or title..."
                  className="tw-input py-1.5 pl-8 pr-3 text-xs"
                />
              </div>

              <select
                aria-label="Filter by Sprint"
                value={storySprintFilter}
                onChange={(e) => handleStorySprintFilterChange(e.target.value)}
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Sprints &amp; Backlog</option>
                <option value="backlog">Product Backlog (Unassigned)</option>
                {(storyBoard?.sprints || sprintsList).map((sp) => (
                  <option key={sp._id} value={sp._id}>
                    {sp.code}: {sp.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by Priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Priorities</option>
                {TASK_PRIORITY_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by Developer"
                value={assigneeFilter}
                onChange={(e) => setAssigneeFilter(e.target.value)}
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Developers</option>
                <option value="unassigned">Unassigned Only</option>
                {membersList.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Statuses</option>
                {STORY_KANBAN_COLUMNS.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-[#11171B] px-2.5 py-1.5 text-xs font-medium text-[#B7C3CA] transition hover:border-white/20">
                <input
                  type="checkbox"
                  checked={blockedOnly}
                  onChange={(e) => setBlockedOnly(e.target.checked)}
                  className="accent-[#E55B4D]"
                />
                Blocked Only
              </label>
            </div>

            <span className="tw-tabular text-xs text-[#8796A0]">
              Showing <strong className="text-[#F2F5F7]">{filteredStories.length}</strong> of{' '}
              <strong className="text-[#F2F5F7]">{(storyBoard?.stories || []).length}</strong> stories
            </span>
          </div>

          {(storyBoard?.stories || []).length === 0 ? (
            <EmptyState
              icon={Kanban}
              title="No Approved User Stories on Board"
              description="Approve user stories in User Stories / Product Backlog & Prioritisation so they appear on the Kanban Board."
              action={
                <Link
                  to={`/projects/${projectId}/product-backlog`}
                  className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
                >
                  Go to Product Backlog &amp; Prioritisation
                  <ArrowRight className="h-4 w-4" />
                </Link>
              }
            />
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCorners}
              onDragStart={handleStoryDragStart}
              onDragEnd={handleStoryDragEnd}
            >
              <div className="overflow-x-auto pb-2">
                <div className="grid min-w-[1540px] grid-cols-7 gap-3">
                  {STORY_KANBAN_COLUMNS.map((col) => {
                    const colItems = storyColumnsByKey[col.key] || [];
                    return (
                      <KanbanColumnContainer
                        key={col.key}
                        column={col}
                        itemsCount={colItems.length}
                        emptyLabel="Drop stories here"
                      >
                        {colItems.map((st) => (
                          <DraggableStoryCard
                            key={st._id}
                            story={st}
                            disabled={!canMove}
                            onOpenDetails={(s) => setSelectedStory(s)}
                          />
                        ))}
                      </KanbanColumnContainer>
                    );
                  })}
                </div>
              </div>

              <DragOverlay>
                {activeDragStory ? (
                  <StoryCardContent story={activeDragStory} isDraggingOverlay />
                ) : null}
              </DragOverlay>
            </DndContext>
          )}

          {/* Board Activity History */}
          <section className="tw-card space-y-3 p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#F2F5F7]">
              <History className="h-4 w-4 text-[#E8B84B]" />
              Recent Workflow &amp; Kanban Activity ({recentActivities.length})
            </h2>
            {recentActivities.length === 0 ? (
              <p className="text-xs text-[#8796A0]">
                Activity logs will appear here whenever stories change status across Development, Code Review, QA, or Kanban.
              </p>
            ) : (
              <div className="max-h-56 space-y-1.5 overflow-y-auto text-xs">
                {recentActivities.slice(0, 15).map((act) => (
                  <div
                    key={act._id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#171E23] px-3 py-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[#77D9C1]">
                        {act.userStoryId?.code || 'STORY'}
                      </span>
                      <span className="text-[#F2F5F7]">{act.summary}</span>
                      {act.reason ? (
                        <span className="text-[11px] text-[#8796A0]">— {act.reason}</span>
                      ) : null}
                    </div>
                    <span className="text-[11px] text-[#66757F]">
                      {act.actorId?.name || 'Team'} · {new Date(act.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      ) : sprintsList.length === 0 || !sprint ? (
        <EmptyState
          icon={Lock}
          title="No Sprints Available for Sprint Tasks Board"
          description="Generate, approve, and start a sprint in Sprint Planning first before managing sprint tasks."
          action={
            <Link
              to={`/projects/${projectId}/sprint-planning`}
              className="tw-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
            >
              Go to Sprint Planning
            </Link>
          }
        />
      ) : (
        <>
          <div className="tw-card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Select Sprint"
                  value={selectedSprintId}
                  onChange={(e) => handleSelectSprint(e.target.value)}
                  className="tw-input px-3 py-1.5 text-xs font-semibold"
                >
                  {sprintsList.map((sp) => (
                    <option key={sp._id} value={sp._id}>
                      {sp.code}: {sp.name} ({SPRINT_EXECUTION_STATUS_LABELS[sp.executionStatus] || sp.executionStatus})
                    </option>
                  ))}
                </select>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    SPRINT_EXECUTION_STATUS_CLASSES[sprint.executionStatus] || ''
                  }`}
                >
                  {SPRINT_EXECUTION_STATUS_LABELS[sprint.executionStatus] || sprint.executionStatus}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#8796A0]">{sprint.goal}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canCreateTask && !isReadOnly ? (
                <button
                  type="button"
                  onClick={() => setCreateTaskModalOpen(true)}
                  className="tw-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                >
                  <Plus className="h-4 w-4" />
                  New Task
                </button>
              ) : null}
              {sprint.executionStatus === 'planned' ? (
                <Link
                  to={`/projects/${projectId}/sprint-planning`}
                  className="tw-btn-secondary inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                >
                  Start Sprint in Sprint Planning
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ) : null}
            </div>
          </div>

          <SprintProgressSection progress={board.progress} sprint={sprint} />

          {/* Task Filters */}
          <div className="tw-card flex flex-wrap items-center justify-between gap-3 p-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#66757F]" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search code, title, story..."
                  className="tw-input py-1.5 pl-8 pr-3 text-xs"
                />
              </div>
              <select
                value={assigneeFilter}
                onChange={(e) => setAssigneeFilter(e.target.value)}
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Assignees</option>
                <option value="unassigned">Unassigned Only</option>
                {(board.members || []).map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name}
                  </option>
                ))}
              </select>
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Priorities</option>
                {TASK_PRIORITY_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="tw-input px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Statuses</option>
                {KANBAN_COLUMNS.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <span className="tw-tabular text-xs text-[#8796A0]">
              Showing <strong className="text-[#F2F5F7]">{filteredTasks.length}</strong> of{' '}
              <strong className="text-[#F2F5F7]">{(board.tasks || []).length}</strong> approved tasks
            </span>
          </div>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleTaskDragStart}
            onDragEnd={handleTaskDragEnd}
          >
            <div className="overflow-x-auto pb-2">
              <div className="grid min-w-[1540px] grid-cols-7 gap-3">
                {KANBAN_COLUMNS.map((col) => {
                  const colTasks = taskColumnsByKey[col.key] || [];
                  return (
                    <KanbanColumnContainer
                      key={col.key}
                      column={col}
                      itemsCount={colTasks.length}
                      emptyLabel="Drop tasks here"
                    >
                      {colTasks.map((task) => (
                        <DraggableTaskCard
                          key={task._id}
                          task={task}
                          disabled={taskDndDisabled}
                          onOpenDetails={(t) => setSelectedTask(t)}
                        />
                      ))}
                    </KanbanColumnContainer>
                  );
                })}
              </div>
            </div>

            <DragOverlay>
              {activeDragTask ? (
                <TaskCardContent task={activeDragTask} isDraggingOverlay />
              ) : null}
            </DragOverlay>
          </DndContext>

          <TeamWorkloadSection workload={board.workload} />

          <SprintAiInsightsPanel
            analysis={board.latestAnalysis}
            reallocationPlan={board.latestReallocation}
            canAnalyze={canAnalyze}
            canReallocate={canReallocate}
            isReadOnly={isReadOnly}
            busyAction={busyAction}
            onAnalyzeProgress={handleAnalyzeProgress}
            onGenerateReallocation={handleGenerateReallocation}
            onDecideReallocation={handleDecideReallocation}
          />

          <SprintReviewPanel
            sprint={sprint}
            sprintReview={board.sprintReview}
            canGenerateReview={canGenerateReview}
            canSubmitFeedback={canSubmitFeedback}
            busyAction={busyAction}
            onGenerateReview={handleGenerateReview}
            onSubmitFeedback={handleSubmitReviewFeedback}
          />
        </>
      )}

      {/* Story Kanban Detail Modal */}
      {selectedStory ? (
        <StoryKanbanDetailModal
          isOpen={Boolean(selectedStory)}
          projectId={projectId}
          story={selectedStory}
          permissions={permissions}
          onClose={() => setSelectedStory(null)}
          onBoardRefresh={refreshAllBoards}
        />
      ) : null}

      {/* Task Detail Modal (Sprint Tasks mode) */}
      {selectedTask ? (
        <TaskDetailPanel
          key={`${selectedTask._id}-${selectedTask.version}-${selectedTask.executionStatus}-${selectedTaskInitialTab}`}
          isOpen={Boolean(selectedTask)}
          projectId={projectId}
          task={selectedTask}
          members={board?.members || []}
          isReadOnly={isReadOnly}
          permissions={permissions}
          initialTab={selectedTaskInitialTab}
          onClose={() => {
            setSelectedTask(null);
            setSelectedTaskInitialTab('overview');
          }}
          onBoardRefresh={refreshAllBoards}
        />
      ) : null}

      {/* Mandatory Return / Block Reason Modal */}
      <Modal
        isOpen={Boolean(pendingStoryReturnMove || pendingReturnMove)}
        onClose={() => {
          setPendingStoryReturnMove(null);
          setPendingReturnMove(null);
        }}
        title={
          pendingStoryReturnMove
            ? `Update ${pendingStoryReturnMove.story?.code || ''}`
            : `Return Task ${pendingReturnMove?.task?.code || ''}`
        }
        subtitle="Provide a clear reason for returning or blocking this item."
      >
        <form onSubmit={handleConfirmReturnReason} className="space-y-4">
          <textarea
            rows={3}
            required
            minLength={3}
            value={returnReasonDraft}
            onChange={(e) => setReturnReasonDraft(e.target.value)}
            placeholder="Describe failing test case, missing edge case, review feedback, or blocker..."
            className="tw-input w-full px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setPendingStoryReturnMove(null);
                setPendingReturnMove(null);
              }}
              className="tw-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button type="submit" className="tw-btn-primary rounded-xl px-4 py-2 text-xs font-semibold">
              Confirm Move
            </button>
          </div>
        </form>
      </Modal>

      {reportModalOpen && sprint ? (
        <KanbanProjectReportModal
          isOpen={reportModalOpen}
          onClose={() => setReportModalOpen(false)}
          projectId={projectId}
          sprintId={sprint._id}
          canGenerate={canGenerateReport}
        />
      ) : null}

      {createTaskModalOpen && sprint ? (
        <Modal
          isOpen={createTaskModalOpen}
          onClose={() => setCreateTaskModalOpen(false)}
          title="Create Sprint Task"
          subtitle={`Sprint: ${sprint.code} — ${sprint.name}`}
        >
          <form onSubmit={handleCreateBoardTask} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Linked User Story *</label>
              <select
                required
                value={newTaskDraft.userStoryId}
                onChange={(e) => setNewTaskDraft((p) => ({ ...p, userStoryId: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              >
                <option value="">Select User Story...</option>
                {(board?.stories || []).map((st) => (
                  <option key={st._id} value={st._id}>
                    {st.code}: {st.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Task Title *</label>
              <input
                type="text"
                required
                minLength={3}
                value={newTaskDraft.title}
                onChange={(e) => setNewTaskDraft((p) => ({ ...p, title: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#B7C3CA]">Description *</label>
              <textarea
                rows={2}
                required
                minLength={5}
                value={newTaskDraft.description}
                onChange={(e) => setNewTaskDraft((p) => ({ ...p, description: e.target.value }))}
                className="tw-input mt-1 w-full px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">Priority</label>
                <select
                  value={newTaskDraft.priority}
                  onChange={(e) => setNewTaskDraft((p) => ({ ...p, priority: e.target.value }))}
                  className="tw-input mt-1 w-full px-3 py-2 text-sm"
                >
                  {TASK_PRIORITY_OPTIONS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#B7C3CA]">Estimated Hours</label>
                <input
                  type="number"
                  min={0.5}
                  max={200}
                  step={0.5}
                  value={newTaskDraft.estimatedHours}
                  onChange={(e) => setNewTaskDraft((p) => ({ ...p, estimatedHours: e.target.value }))}
                  className="tw-input tw-tabular mt-1 w-full px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
              <button
                type="button"
                onClick={() => setCreateTaskModalOpen(false)}
                className="tw-btn-secondary rounded-xl px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction === 'create-task'}
                className="tw-btn-primary rounded-xl px-4 py-2 text-sm font-semibold"
              >
                {busyAction === 'create-task' ? 'Creating...' : 'Create Task'}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      <CompleteSprintModal
        key={sprint?._id || 'complete'}
        open={completeModalOpen}
        sprint={sprint}
        progress={board?.progress}
        plannedSprints={plannedSprints}
        onClose={() => setCompleteModalOpen(false)}
        onConfirm={handleCompleteSprint}
      />
    </div>
  );
}
