const Project = require('../models/Project');
const { ProjectPlan } = require('../models/ProjectPlan');
const { TechnologyRecommendation } = require('../models/TechnologyRecommendation');
const { Requirement } = require('../models/Requirement');
const { Epic } = require('../models/Epic');
const { UserStory } = require('../models/UserStory');
const { AcceptanceCriteria } = require('../models/AcceptanceCriteria');
const { BacklogItem } = require('../models/BacklogItem');
const { SprintPlan } = require('../models/SprintPlan');
const { Task } = require('../models/Task');
const { TaskBlocker } = require('../models/TaskBlocker');
const { Sprint } = require('../models/Sprint');
const { DevelopmentWorkspace } = require('../models/DevelopmentWorkspace');
const { DevelopmentGuide } = require('../models/DevelopmentGuide');
const sprintService = require('./sprintService');
const kanbanService = require('./kanbanService');
const storyWorkflowService = require('./storyWorkflowService');
const { round1 } = require('../utils/capacityAndWorkload');
const AppError = require('../utils/AppError');

function detectStackFromPlan(plan, technologyRec) {
  const techs = technologyRec?.technologies || [];
  const findCat = (cat, fallback) => {
    const matches = techs.filter((t) => t.category === cat).map((t) => t.technologyName);
    return matches.length > 0 ? matches.join(' + ') : fallback;
  };

  const frontend = findCat('frontend', 'React + Vite + Tailwind CSS');
  const backend = findCat('backend', 'Node.js + Express.js');
  const database = findCat('database', 'MongoDB');
  const auth = findCat('auth_security', 'JWT + RBAC Middleware');
  const testing = findCat('testing', 'Vitest + Supertest');
  const architectureStyle = plan?.architecture?.architectureStyle || 'Modular REST Architecture';

  return {
    frontend,
    backend,
    database,
    auth,
    testing,
    architectureStyle,
  };
}

function buildStackScaffold(project, stack, stories = []) {
  const slug = String(project.name || 'project')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'agilewise-app';

  const dbLower = (stack.database || '').toLowerCase();
  const beLower = (stack.backend || '').toLowerCase();
  const feLower = (stack.frontend || '').toLowerCase();

  const isPythonBackend = /python|fastapi|django|flask/.test(beLower);
  const isSqlDb = /postgres|mysql|sqlite|sql|prisma|typeorm|sequelize/.test(dbLower);
  const isNextFrontend = /next/.test(feLower);

  const feRoot = isNextFrontend ? 'frontend/app' : 'client/src';
  const beRoot = isPythonBackend ? 'backend/app' : 'server';

  const folderTree = [
    { path: `${feRoot}/components/`, category: 'frontend', purpose: 'Reusable UI components & form controls' },
    { path: `${feRoot}/pages/`, category: 'frontend', purpose: 'Page views and route screens' },
    { path: `${feRoot}/layouts/`, category: 'frontend', purpose: 'Authenticated & public shell layouts' },
    { path: `${feRoot}/hooks/`, category: 'frontend', purpose: 'Custom state & API hooks' },
    { path: `${feRoot}/services/`, category: 'frontend', purpose: 'HTTP API client & resource services' },
    { path: `${feRoot}/context/`, category: 'frontend', purpose: 'Auth & project context providers' },
    { path: `${feRoot}/utils/`, category: 'frontend', purpose: 'Formatters, constants & validators' },
    { path: `${beRoot}/config/`, category: 'backend', purpose: `Environment & ${stack.database} connection setup` },
    { path: `${beRoot}/controllers/`, category: 'backend', purpose: 'Request handlers & response mapping' },
    { path: `${beRoot}/models/`, category: 'database', purpose: `${stack.database} schemas, indexes & relations` },
    { path: `${beRoot}/routes/`, category: 'backend', purpose: 'Versioned REST API endpoints' },
    { path: `${beRoot}/middleware/`, category: 'auth', purpose: 'JWT/session auth, RBAC, error handler & rate limit' },
    { path: `${beRoot}/services/`, category: 'backend', purpose: 'Core domain business logic' },
    { path: `${beRoot}/utils/`, category: 'backend', purpose: 'AppError, asyncHandler & shared helpers' },
    { path: '.env.example', category: 'config', purpose: 'Required environment variable template' },
    { path: 'README.md', category: 'docs', purpose: 'Architecture & local setup guide' },
    { path: '.gitignore', category: 'config', purpose: 'Git ignore rules for secrets & build artifacts' },
  ];

  const envSample = isSqlDb
    ? `PORT=5000\nDATABASE_URL=postgresql://user:password@localhost:5432/${slug}\nJWT_SECRET=change_this_secret\nCLIENT_URL=http://localhost:5173\n`
    : `PORT=5000\nMONGO_URI=mongodb://localhost:27017/${slug}\nJWT_SECRET=change_this_secret\nCLIENT_URL=http://localhost:5173\n`;

  const dbFile = isSqlDb
    ? {
        path: `${beRoot}/models/schema.sql`,
        language: 'sql',
        area: 'database',
        content: `-- ${project.name} (${stack.database}) Schema\nCREATE TABLE IF NOT EXISTS users (\n  id SERIAL PRIMARY KEY,\n  name VARCHAR(120) NOT NULL,\n  email VARCHAR(160) UNIQUE NOT NULL,\n  password_hash TEXT NOT NULL,\n  role VARCHAR(40) NOT NULL DEFAULT 'member',\n  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n);\n`,
      }
    : {
        path: `${beRoot}/models/User.js`,
        language: 'javascript',
        area: 'database',
        content: `const mongoose = require('mongoose');\n\nconst userSchema = new mongoose.Schema({\n  name: { type: String, required: true, trim: true },\n  email: { type: String, required: true, unique: true, lowercase: true },\n  passwordHash: { type: String, required: true },\n  role: { type: String, default: 'member' },\n}, { timestamps: true });\n\nmodule.exports = mongoose.model('User', userSchema);\n`,
      };

  const backendEntry = isPythonBackend
    ? {
        path: `${beRoot}/main.py`,
        language: 'python',
        area: 'backend',
        content: `from fastapi import FastAPI\n\napp = FastAPI(title="${project.name} API")\n\n@app.get("/api/v1/health")\ndef health_check():\n    return {"status": "ok", "service": "${slug}"}\n`,
      }
    : {
        path: `${beRoot}/app.js`,
        language: 'javascript',
        area: 'backend',
        content: `const express = require('express');\nconst cors = require('cors');\n\nconst app = express();\napp.use(cors());\napp.use(express.json());\n\napp.get('/api/v1/health', (_req, res) => {\n  res.json({ success: true, service: '${slug}' });\n});\n\nmodule.exports = app;\n`,
      };

  const authFile = isPythonBackend
    ? {
        path: `${beRoot}/middleware/auth.py`,
        language: 'python',
        area: 'auth',
        content: `# ${stack.auth} middleware stub\ndef verify_token(token: str) -> dict:\n    if not token:\n        raise ValueError("Missing authorization token")\n    return {"authenticated": True}\n`,
      }
    : {
        path: `${beRoot}/middleware/authMiddleware.js`,
        language: 'javascript',
        area: 'auth',
        content: `const jwt = require('jsonwebtoken');\n\nfunction authenticate(req, res, next) {\n  const header = req.headers.authorization || '';\n  const token = header.startsWith('Bearer ') ? header.slice(7) : null;\n  if (!token) return res.status(401).json({ success: false, message: 'Unauthorized' });\n  try {\n    req.user = jwt.verify(token, process.env.JWT_SECRET);\n    return next();\n  } catch {\n    return res.status(401).json({ success: false, message: 'Invalid token' });\n  }\n}\n\nmodule.exports = { authenticate };\n`,
      };

  const frontendFile = {
    path: isNextFrontend ? `${feRoot}/page.tsx` : `${feRoot}/App.jsx`,
    language: isNextFrontend ? 'typescript' : 'javascript',
    area: 'frontend',
    content: `export default function App() {\n  return (\n    <main className="min-h-screen bg-slate-50 p-8">\n      <h1 className="text-3xl font-bold text-slate-900">${project.name}</h1>\n      <p className="mt-2 text-slate-600">Initialized with ${stack.frontend} + ${stack.backend} + ${stack.database}.</p>\n    </main>\n  );\n}\n`,
  };

  const pkgFile = isPythonBackend
    ? {
        path: 'requirements.txt',
        language: 'text',
        area: 'config',
        content: `fastapi\nuvicorn\npydantic\npython-dotenv\n`,
      }
    : {
        path: 'package.json',
        language: 'json',
        area: 'config',
        content: JSON.stringify(
          {
            name: slug,
            version: '1.0.0',
            private: true,
            scripts: {
              dev: 'node server/index.js',
              test: 'node --test',
            },
          },
          null,
          2
        ),
      };

  const readmeFile = {
    path: 'README.md',
    language: 'markdown',
    area: 'docs',
    content: `# ${project.name}\n\n${project.description || ''}\n\n## Selected Stack\n- Frontend: ${stack.frontend}\n- Backend: ${stack.backend}\n- Database: ${stack.database}\n- Auth: ${stack.auth}\n\n## Setup\n1. Copy \`.env.example\` to \`.env\` and configure credentials.\n2. Install dependencies and start backend & frontend servers.\n`,
  };

  const storyCodes = stories.slice(0, 6).map((s) => s.code);

  const modules = [
    {
      code: 'DEV-INIT-01',
      name: 'Project Initialization & Environment Setup',
      area: 'initialization',
      description: `Initialize ${stack.frontend} / ${stack.backend} repository, dependencies, .env.example, Git config, and README.`,
      status: 'in_progress',
      gitBranch: 'chore/project-init',
      linkedStoryCodes: storyCodes.slice(0, 2),
      checklist: [
        { label: `Initialize ${stack.frontend} & ${stack.backend} project folders`, done: true },
        { label: 'Configure .env.example, .gitignore, and README setup guide', done: true },
        { label: 'Configure coding standards & version control repository', done: false },
      ],
    },
    {
      code: 'DEV-FE-01',
      name: `Frontend Implementation (${stack.frontend})`,
      area: 'frontend',
      description: 'Build responsive pages, reusable components, forms with validation, error/loading states, and dashboard UI.',
      status: 'not_started',
      gitBranch: 'feat/frontend-ui',
      linkedStoryCodes: storyCodes,
      checklist: [
        { label: 'Create layouts, pages, and shared UI component library', done: false },
        { label: 'Implement forms with client validation & error states', done: false },
        { label: 'Connect frontend API services & context state', done: false },
      ],
    },
    {
      code: 'DEV-BE-01',
      name: `Backend Services & APIs (${stack.backend})`,
      area: 'backend',
      description: 'Implement controllers, services, request validation, structured error handling, and REST endpoints.',
      status: 'not_started',
      gitBranch: 'feat/backend-apis',
      linkedStoryCodes: storyCodes,
      checklist: [
        { label: 'Set up versioned router, controllers, and service layer', done: false },
        { label: 'Add schema request validation & centralized error handler', done: false },
        { label: 'Verify health, core CRUD endpoints, and logging', done: false },
      ],
    },
    {
      code: 'DEV-DB-01',
      name: `Database Layer & Models (${stack.database})`,
      area: 'database',
      description: `Configure ${stack.database} connection, schemas/tables, indexes, relationships, and integrity constraints.`,
      status: 'not_started',
      gitBranch: 'feat/database-models',
      linkedStoryCodes: storyCodes,
      checklist: [
        { label: `Configure ${stack.database} connection & pooling`, done: false },
        { label: 'Implement domain models, indexes, and foreign/ref keys', done: false },
        { label: 'Verify database CRUD operations & validation rules', done: false },
      ],
    },
    {
      code: 'DEV-AUTH-01',
      name: `Authentication & Authorization (${stack.auth})`,
      area: 'auth',
      description: 'Implement user registration, login, password hashing, token/session expiry, and role-based access control.',
      status: 'not_started',
      gitBranch: 'feat/auth-rbac',
      linkedStoryCodes: storyCodes.slice(0, 3),
      checklist: [
        { label: 'Implement registration & login with secure password hashing', done: false },
        { label: 'Add auth middleware & RBAC permission checks on API routes', done: false },
        { label: 'Protect private frontend routes and handle token expiry', done: false },
      ],
    },
    {
      code: 'DEV-API-01',
      name: 'Frontend/Backend API Integration',
      area: 'api_integration',
      description: 'Connect UI flows with backend endpoints, handle API errors, and verify end-to-end persistence.',
      status: 'not_started',
      gitBranch: 'feat/api-integration',
      linkedStoryCodes: storyCodes,
      checklist: [
        { label: 'Connect UI forms & tables to backend REST endpoints', done: false },
        { label: 'Verify auth token forwarding and error notifications', done: false },
        { label: 'Confirm end-to-end data persistence across page refreshes', done: false },
      ],
    },
  ];

  const scaffoldFiles = [
    pkgFile,
    { path: '.env.example', language: 'text', area: 'config', content: envSample },
    readmeFile,
    backendEntry,
    dbFile,
    authFile,
    frontendFile,
  ];

  return {
    repositoryName: slug,
    folderTree,
    modules,
    scaffoldFiles,
    codingStandards: `Use modular components/services, strict request validation, centralized error handling, no hardcoded secrets, and clear code documentation (${stack.frontend} + ${stack.backend} + ${stack.database}).`,
  };
}

async function ensureWorkspace(projectId) {
  let workspace = await DevelopmentWorkspace.findOne({ projectId });
  if (workspace) return workspace;

  const [project, plan, technologyRec, stories] = await Promise.all([
    Project.findById(projectId).lean(),
    ProjectPlan.findOne({ projectId }).lean(),
    TechnologyRecommendation.findOne({ projectId }).lean(),
    UserStory.find({ projectId, approvalStatus: 'approved' }).select('code title').lean(),
  ]);
  if (!project) {
    throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  }

  const stackSummary = detectStackFromPlan(plan, technologyRec);
  const scaffold = buildStackScaffold(project, stackSummary, stories);

  workspace = await DevelopmentWorkspace.create({
    projectId,
    repositoryName: scaffold.repositoryName,
    defaultBranch: 'main',
    stackSummary,
    folderTree: scaffold.folderTree,
    modules: scaffold.modules,
    scaffoldFiles: scaffold.scaffoldFiles,
    codingStandards: scaffold.codingStandards,
  });

  return workspace;
}

async function computeDevelopmentReadiness(projectId, workspace) {
  const [tasks, sprints] = await Promise.all([
    Task.find({ projectId, approvalStatus: 'approved' })
      .select('executionStatus codeStatus gitBranch gitCommitRef estimatedHours actualHours category')
      .lean(),
    Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } })
      .select('code name executionStatus')
      .lean(),
  ]);

  const activeSprint = sprints.find((s) => s.executionStatus === 'active') || sprints[0] || null;
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.executionStatus === 'done').length;
  const inProgressTasks = tasks.filter((t) =>
    ['in_progress', 'in_review', 'testing'].includes(t.executionStatus)
  ).length;
  const blockedTasks = tasks.filter((t) => t.executionStatus === 'blocked').length;

  const modules = workspace.modules || [];
  const completedModules = modules.filter((m) =>
    ['code_completed', 'completed'].includes(m.status)
  ).length;

  const blockers = [];
  if (!workspace.gitInitialized) blockers.push('Initialize version control (Git) setup.');
  if (!workspace.envConfigured) blockers.push('Confirm environment variables (.env) configuration.');
  if (workspace.buildStatus === 'failed') blockers.push('Fix failing build validation check.');
  if (workspace.buildStatus === 'not_run') blockers.push('Run build validation check before completing development.');
  if (completedModules === 0 && modules.length > 0) {
    blockers.push('Mark at least core development modules as code completed or completed.');
  }
  if (totalTasks > 0 && completedTasks === 0) {
    blockers.push('Complete at least one approved development task before concluding Development.');
  }
  if (blockedTasks > 0) {
    blockers.push(`Resolve ${blockedTasks} blocked task(s) on the Kanban board.`);
  }

  return {
    activeSprint,
    totalTasks,
    completedTasks,
    inProgressTasks,
    blockedTasks,
    totalModules: modules.length,
    completedModules,
    gitRefsCount: tasks.filter((t) => Boolean(t.gitBranch || t.gitCommitRef)).length,
    readyToComplete: blockers.length === 0,
    blockingReasons: blockers,
  };
}

async function computeDevelopmentProgressSummary(projectId, { sprintId = null } = {}) {
  const [
    sprints,
    tasks,
    stories,
    backlogItems,
    criteria,
    openBlockers,
  ] = await Promise.all([
    Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } })
      .sort({ sprintNumber: 1 })
      .lean(),
    Task.find({ projectId, approvalStatus: 'approved' }).lean(),
    UserStory.find({ projectId, approvalStatus: 'approved' }).lean(),
    BacklogItem.find({ projectId, approvalStatus: 'approved' })
      .select('userStoryId priority mvpClassification estimatedStoryPoints')
      .lean(),
    AcceptanceCriteria.find({ projectId, approvalStatus: 'approved' }).lean(),
    TaskBlocker.find({ projectId, status: 'open' }).lean(),
  ]);

  const activeSprint = sprints.find((s) => s.executionStatus === 'active') || null;
  const targetSprint =
    (sprintId && sprints.find((s) => String(s._id) === String(sprintId))) ||
    activeSprint ||
    sprints.find((s) => s.executionStatus === 'planned' && s.approvalStatus === 'approved') ||
    sprints[0] ||
    null;

  const sprintTasks = targetSprint
    ? tasks.filter((t) => String(t.sprintId || '') === String(targetSprint._id))
    : [];
  const sprintStoryIds = new Set(
    (targetSprint?.assignedStories || []).map((a) => String(a.userStoryId))
  );
  const sprintStories = stories.filter((s) => sprintStoryIds.has(String(s._id)));
  const sprintCriteria = criteria.filter((c) => sprintStoryIds.has(String(c.userStoryId)));

  const sprintMetrics = targetSprint
    ? kanbanService.computeSprintProgressMetrics({
        sprint: targetSprint,
        tasks: sprintTasks,
        stories: sprintStories,
        criteria: sprintCriteria,
        openBlockersCount: openBlockers.filter(
          (b) => String(b.sprintId || '') === String(targetSprint._id)
        ).length,
      })
    : {
        totalTasks: 0,
        completedTasks: 0,
        remainingTasks: 0,
        taskCompletionPercent: 0,
        columnCounts: { backlog: 0, todo: 0, in_progress: 0, in_review: 0, testing: 0, done: 0, blocked: 0 },
        blockedTasksCount: 0,
        overdueTasksCount: 0,
        unresolvedBlockersCount: 0,
        totalStoriesCount: 0,
        completedStoriesCount: 0,
        storyCompletionPercent: 0,
        totalStoryPoints: 0,
        completedStoryPoints: 0,
        remainingStoryPoints: 0,
        storyPointsCompletionPercent: 0,
        totalEstimatedHours: 0,
        totalActualHours: 0,
        hoursProgressPercent: 0,
        acceptanceCriteriaSummary: { total: 0, passed: 0, failed: 0, pending: 0 },
        daysElapsed: null,
        daysRemaining: null,
        timelineNote: 'No sprint available yet.',
      };

  // Project-wide persisted development progress (never conflates planning approval with execution)
  const deferredStoryIds = new Set(
    backlogItems
      .filter((b) => b.priority === 'wont' || b.mvpClassification === 'future_scope')
      .map((b) => String(b.userStoryId))
  );
  const committedStories = stories.filter((s) => !deferredStoryIds.has(String(s._id)));

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.executionStatus === 'done').length;
  const pendingTasks = tasks.filter((t) =>
    ['backlog', 'todo'].includes(t.executionStatus)
  ).length;
  const inProgressTasks = tasks.filter((t) =>
    ['in_progress', 'in_review', 'testing'].includes(t.executionStatus)
  ).length;
  const blockedTasks = tasks.filter(
    (t) => t.isBlocked || t.executionStatus === 'blocked'
  ).length;

  const completedUserStories = committedStories.filter(
    (s) => s.executionStatus === 'completed'
  ).length;
  const totalCommittedStoryPoints = round1(
    committedStories.reduce((sum, s) => sum + (Number(s.estimatedStoryPoints) || 0), 0)
  );
  const completedStoryPoints = round1(
    committedStories
      .filter((s) => s.executionStatus === 'completed')
      .reduce((sum, s) => sum + (Number(s.estimatedStoryPoints) || 0), 0)
  );
  const passedAcceptanceCriteria = criteria.filter(
    (c) => c.verificationStatus === 'passed'
  ).length;

  const taskProgressPercent =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const storyPointProgressPercent =
    totalCommittedStoryPoints > 0
      ? Math.round((completedStoryPoints / totalCommittedStoryPoints) * 100)
      : 0;
  const projectExecutionProgress =
    totalCommittedStoryPoints > 0 && completedStoryPoints > 0
      ? storyPointProgressPercent
      : taskProgressPercent;

  return {
    activeSprint,
    targetSprint,
    sprintMetrics,
    sprintProgress: {
      sprintId: targetSprint?._id || null,
      sprintCode: targetSprint?.code || null,
      sprintName: targetSprint?.name || null,
      totalTasks: sprintMetrics.totalTasks,
      completedTasks: sprintMetrics.completedTasks,
      pendingTasks:
        (sprintMetrics.columnCounts?.backlog || 0) + (sprintMetrics.columnCounts?.todo || 0),
      inProgressTasks:
        (sprintMetrics.columnCounts?.in_progress || 0) +
        (sprintMetrics.columnCounts?.in_review || 0) +
        (sprintMetrics.columnCounts?.testing || 0),
      blockedTasks: sprintMetrics.blockedTasksCount,
      completedUserStories: sprintMetrics.completedStoriesCount,
      totalUserStories: sprintMetrics.totalStoriesCount,
      completedStoryPoints: sprintMetrics.completedStoryPoints,
      totalCommittedStoryPoints: sprintMetrics.totalStoryPoints,
      passedAcceptanceCriteria: sprintMetrics.acceptanceCriteriaSummary.passed,
      totalAcceptanceCriteria: sprintMetrics.acceptanceCriteriaSummary.total,
      sprintCompletionPercent: sprintMetrics.taskCompletionPercent,
      storyPointProgressPercent: sprintMetrics.storyPointsCompletionPercent,
    },
    projectProgress: {
      totalTasks,
      completedTasks,
      pendingTasks,
      inProgressTasks,
      blockedTasks,
      completedUserStories,
      totalUserStories: committedStories.length,
      completedStoryPoints,
      totalCommittedStoryPoints,
      passedAcceptanceCriteria,
      totalAcceptanceCriteria: criteria.length,
      taskProgressPercent,
      storyPointProgressPercent,
      completedSprintsCount: sprints.filter((s) => s.executionStatus === 'completed').length,
      totalSprintsCount: sprints.length,
      projectExecutionProgress,
    },
  };
}

async function runRelationshipAudit(projectId) {
  const [reqs, epics, stories, criteria, backlogItems, sprints, tasks, guides] = await Promise.all([
    Requirement.find({ projectId }).select('_id').lean(),
    Epic.find({ projectId }).select('_id relatedRequirementIds').lean(),
    UserStory.find({ projectId }).select('_id epicId relatedRequirementIds').lean(),
    AcceptanceCriteria.find({ projectId }).select('_id userStoryId').lean(),
    BacklogItem.find({ projectId }).select('_id userStoryId').lean(),
    Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } }).select('_id assignedStories').lean(),
    Task.find({ projectId }).select('_id sprintId userStoryId epicId backlogItemId').lean(),
    DevelopmentGuide.find({ projectId }).select('_id taskId').lean(),
  ]);

  const epicIds = new Set(epics.map((e) => String(e._id)));
  const storyIds = new Set(stories.map((s) => String(s._id)));
  const sprintIds = new Set(sprints.map((s) => String(s._id)));
  const taskIds = new Set(tasks.map((t) => String(t._id)));

  return {
    counts: {
      requirements: reqs.length,
      epics: epics.length,
      userStories: stories.length,
      acceptanceCriteria: criteria.length,
      backlogItems: backlogItems.length,
      sprints: sprints.length,
      tasks: tasks.length,
      developmentGuides: guides.length,
    },
    orphanedCounts: {
      storiesWithoutValidEpic: stories.filter((s) => !epicIds.has(String(s.epicId))).length,
      criteriaWithoutValidStory: criteria.filter((c) => !storyIds.has(String(c.userStoryId))).length,
      backlogItemsWithoutValidStory: backlogItems.filter((b) => !storyIds.has(String(b.userStoryId))).length,
      tasksWithoutValidStory: tasks.filter((t) => !storyIds.has(String(t.userStoryId))).length,
      tasksWithoutValidSprint: tasks.filter((t) => t.sprintId && !sprintIds.has(String(t.sprintId))).length,
      guidesWithoutValidTask: guides.filter((g) => !taskIds.has(String(g.taskId))).length,
    },
  };
}

async function getDevelopmentWorkspace(projectId, { sprintId = null } = {}) {
  const workspace = await ensureWorkspace(projectId);
  const [readiness, project, plan, technologyRec, sprints, progressData, relationshipAudit] =
    await Promise.all([
      computeDevelopmentReadiness(projectId, workspace),
      Project.findById(projectId).select('_id name key description status workflowMeta').lean(),
      ProjectPlan.findOne({ projectId }).select('architecture vision approvalStatus').lean(),
      TechnologyRecommendation.findOne({ projectId }).select('technologies stackRationale').lean(),
      Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } })
        .sort({ sprintNumber: 1 })
        .select('_id sprintNumber code name goal relativeWindow durationWeeks plannedStartDate plannedEndDate actualStartDate actualEndDate executionStatus approvalStatus totalStoryPoints estimatedCapacityPoints')
        .lean(),
      computeDevelopmentProgressSummary(projectId, { sprintId }),
      runRelationshipAudit(projectId),
    ]);

  const targetSprint = progressData.targetSprint;
  const [boardContext, storyDevelopment] = await Promise.all([
    targetSprint ? kanbanService.getSprintKanbanBoard(projectId, targetSprint._id) : Promise.resolve(null),
    storyWorkflowService.getSprintDevelopmentStories(projectId, {
      sprintId: targetSprint?._id || sprintId || null,
    }),
  ]);

  const allTasks = boardContext?.tasks || [];
  const blockedTasks = allTasks.filter((t) => t.isBlocked || t.executionStatus === 'blocked');
  const upcomingTasks = allTasks.filter((t) => ['todo', 'backlog'].includes(t.boardColumn));

  return {
    workspace: workspace.toJSON(),
    readiness,
    project,
    activeSprint: progressData.activeSprint,
    selectedSprint: targetSprint,
    sprints,
    members: storyDevelopment.members || boardContext?.members || [],
    architecture: plan?.architecture || null,
    technologyStack: technologyRec?.technologies || [],
    stackRationale: technologyRec?.stackRationale || '',
    tasks: allTasks,
    stories: boardContext?.stories || [],
    storyQueue: storyDevelopment,
    acceptanceCriteria: boardContext?.criteria || [],
    blockedTasks,
    upcomingTasks,
    workload: boardContext?.workload || null,
    progress: {
      ...progressData.sprintMetrics,
      sprintProgress: progressData.sprintProgress,
      projectProgress: progressData.projectProgress,
    },
    relationshipAudit,
  };
}

async function startDevelopment(
  projectId,
  userId,
  { sprintId = null, acknowledgeCapacityWarnings = false } = {}
) {
  const existingActive = await Sprint.findOne({
    projectId,
    executionStatus: 'active',
  })
    .sort({ sprintNumber: 1 })
    .lean();

  const workspace = await ensureWorkspace(projectId);

  if (existingActive) {
    const now = new Date();
    await Project.findOneAndUpdate(
      { _id: projectId, 'workflowMeta.developmentStartedAt': null },
      {
        $set: {
          'workflowMeta.developmentStartedAt': existingActive.actualStartDate || now,
          'workflowMeta.developmentStartedBy': userId,
          'workflowMeta.activeSprintId': existingActive._id,
          'workflowMeta.kanbanReady': true,
        },
      }
    );
    const fullWorkspace = await getDevelopmentWorkspace(projectId, {
      sprintId: existingActive._id,
    });
    return {
      resumed: true,
      sprint: existingActive,
      tasks: fullWorkspace.tasks,
      workspace: fullWorkspace.workspace,
      progress: fullWorkspace.progress,
      redirectUrl: `/projects/${projectId}/development?sprintId=${existingActive._id}`,
    };
  }

  const [sprintPlan, candidateSprints, allTasks] = await Promise.all([
    SprintPlan.findOne({ projectId }).lean(),
    Sprint.find({
      projectId,
      executionStatus: 'planned',
    })
      .sort({ sprintNumber: 1 })
      .lean(),
    Task.find({ projectId, approvalStatus: { $ne: 'rejected' } }).lean(),
  ]);

  if (candidateSprints.length === 0) {
    throw new AppError(
      'No planned sprints available to start development. Generate and approve a sprint plan first.',
      400,
      'NO_ELIGIBLE_SPRINT'
    );
  }

  const approvedSprints = candidateSprints.filter((s) => s.approvalStatus === 'approved');
  if (approvedSprints.length === 0) {
    throw new AppError(
      'Approve at least one sprint before starting development.',
      400,
      'SPRINT_APPROVAL_REQUIRED'
    );
  }

  if (sprintPlan && sprintPlan.approvalStatus !== 'approved') {
    const pendingTasks = allTasks.filter((t) => t.approvalStatus !== 'approved');
    if (pendingTasks.length > 0) {
      throw new AppError(
        `${pendingTasks.length} task(s) are still pending approval. Approve tasks and the Sprint Plan before starting development.`,
        400,
        'UNAPPROVED_TASKS_EXIST'
      );
    }
    throw new AppError(
      'Approve the complete Sprint Plan before starting development.',
      400,
      'SPRINT_PLAN_APPROVAL_REQUIRED'
    );
  }

  const targetSprint = sprintId
    ? approvedSprints.find((s) => String(s._id) === String(sprintId))
    : approvedSprints[0];

  if (!targetSprint) {
    throw new AppError(
      'Selected sprint is not eligible or not approved for development.',
      400,
      'SPRINT_NOT_ELIGIBLE'
    );
  }

  const started = await sprintService.startApprovedSprint(
    projectId,
    targetSprint._id,
    userId,
    { acknowledgeCapacityWarnings }
  );

  const now = new Date();
  await Project.findByIdAndUpdate(projectId, {
    $set: {
      'workflowMeta.developmentStartedAt': now,
      'workflowMeta.developmentStartedBy': userId,
      'workflowMeta.developmentUpdatedAt': now,
    },
  });

  const fullWorkspace = await getDevelopmentWorkspace(projectId, {
    sprintId: started.sprint._id,
  });

  return {
    resumed: false,
    sprint: started.sprint,
    unassignedTasksCount: started.unassignedTasksCount,
    unassignedTasks: started.unassignedTasks,
    tasks: fullWorkspace.tasks,
    workspace: workspace.toJSON(),
    progress: fullWorkspace.progress,
    redirectUrl: `/projects/${projectId}/development?sprintId=${started.sprint._id}`,
  };
}

async function resumeDevelopment(projectId, userId) {
  const activeSprint = await Sprint.findOne({
    projectId,
    executionStatus: 'active',
  })
    .sort({ sprintNumber: 1 })
    .lean();

  if (!activeSprint) {
    throw new AppError(
      'No active sprint is currently running. Start an approved sprint first.',
      404,
      'NO_ACTIVE_SPRINT'
    );
  }

  return startDevelopment(projectId, userId, { sprintId: activeSprint._id });
}

async function getActiveSprint(projectId) {
  const activeSprint = await Sprint.findOne({
    projectId,
    executionStatus: 'active',
  })
    .populate('assignedStories.userStoryId', 'code title executionStatus estimatedStoryPoints')
    .lean();

  if (!activeSprint) {
    return { activeSprint: null, tasks: [], progress: null };
  }

  const board = await kanbanService.getSprintKanbanBoard(projectId, activeSprint._id);
  return {
    activeSprint,
    tasks: board.tasks,
    progress: board.progress,
  };
}

async function getDevelopmentProgress(projectId, { sprintId = null } = {}) {
  return computeDevelopmentProgressSummary(projectId, { sprintId });
}

async function completeProject(projectId, userId, { summary = '' } = {}) {
  const project = await Project.findById(projectId);
  if (!project) {
    throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  }

  const [sprints, tasks, progressData] = await Promise.all([
    Sprint.find({ projectId, executionStatus: { $ne: 'cancelled' } }).lean(),
    Task.find({ projectId, approvalStatus: 'approved' }).lean(),
    computeDevelopmentProgressSummary(projectId, {}),
  ]);

  const activeSprints = sprints.filter((s) => s.executionStatus === 'active');
  const completedSprints = sprints.filter((s) => s.executionStatus === 'completed');
  const completedTasks = tasks.filter((t) => t.executionStatus === 'done');
  const blockedTasks = tasks.filter((t) => t.isBlocked || t.executionStatus === 'blocked');

  const blockers = [];
  if (activeSprints.length > 0) {
    blockers.push(
      `Complete active sprint (${activeSprints.map((s) => s.code).join(', ')}) before completing the project.`
    );
  }
  if (completedSprints.length === 0 && completedTasks.length === 0) {
    blockers.push(
      'Cannot complete a project before executing and completing at least one sprint or development task.'
    );
  }
  if (blockedTasks.length > 0) {
    blockers.push(`Resolve ${blockedTasks.length} blocked task(s) before completing the project.`);
  }

  if (blockers.length > 0) {
    throw new AppError(
      'Project completion prerequisites are not met.',
      400,
      'PROJECT_COMPLETION_BLOCKED',
      blockers.map((message) => ({ field: 'project', message }))
    );
  }

  const now = new Date();
  project.status = 'completed';
  if (!project.workflowMeta) project.workflowMeta = {};
  project.workflowMeta.projectCompletedAt = now;
  project.workflowMeta.projectCompletedBy = userId;
  await project.save();

  const workspace = await DevelopmentWorkspace.findOne({ projectId });
  if (workspace && summary) {
    workspace.developmentSummary = summary;
    await workspace.save();
  }

  return {
    project: project.toJSON(),
    projectProgress: progressData.projectProgress,
  };
}

async function initializeDevelopmentWorkspace(projectId, userId, payload = {}) {
  const [project, plan, technologyRec, stories] = await Promise.all([
    Project.findById(projectId).lean(),
    ProjectPlan.findOne({ projectId }).lean(),
    TechnologyRecommendation.findOne({ projectId }).lean(),
    UserStory.find({ projectId, approvalStatus: 'approved' }).select('code title').lean(),
  ]);
  if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');

  const stackSummary = detectStackFromPlan(plan, technologyRec);
  const scaffold = buildStackScaffold(project, stackSummary, stories);

  let workspace = await DevelopmentWorkspace.findOne({ projectId });
  if (!workspace) {
    workspace = await DevelopmentWorkspace.create({
      projectId,
      repositoryName: payload.repositoryName || scaffold.repositoryName,
      defaultBranch: payload.defaultBranch || 'main',
      codingStandards: payload.codingStandards || scaffold.codingStandards,
      stackSummary,
      folderTree: scaffold.folderTree,
      modules: scaffold.modules,
      scaffoldFiles: scaffold.scaffoldFiles,
      gitInitialized: true,
    });
  } else {
    workspace.stackSummary = stackSummary;
    workspace.folderTree = scaffold.folderTree;
    if (payload.repositoryName) workspace.repositoryName = payload.repositoryName;
    if (payload.defaultBranch) workspace.defaultBranch = payload.defaultBranch;
    if (payload.codingStandards) workspace.codingStandards = payload.codingStandards;
    workspace.gitInitialized = true;

    if (payload.forceResync || workspace.modules.length === 0) {
      workspace.modules = scaffold.modules;
    }
    const existingPaths = new Set((workspace.scaffoldFiles || []).map((f) => f.path));
    for (const sf of scaffold.scaffoldFiles) {
      if (payload.forceResync) {
        workspace.scaffoldFiles = scaffold.scaffoldFiles;
        break;
      }
      if (!existingPaths.has(sf.path)) {
        workspace.scaffoldFiles.push(sf);
      }
    }
    await workspace.save();
  }

  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.developmentUpdatedAt': new Date() },
  });

  const readiness = await computeDevelopmentReadiness(projectId, workspace);
  return { workspace: workspace.toJSON(), readiness };
}

async function updateDevelopmentWorkspace(projectId, userId, payload = {}) {
  const workspace = await ensureWorkspace(projectId);

  if (payload.repositoryName !== undefined) workspace.repositoryName = payload.repositoryName;
  if (payload.defaultBranch !== undefined) workspace.defaultBranch = payload.defaultBranch;
  if (payload.gitInitialized !== undefined) workspace.gitInitialized = payload.gitInitialized;
  if (payload.envConfigured !== undefined) workspace.envConfigured = payload.envConfigured;
  if (payload.codingStandards !== undefined) workspace.codingStandards = payload.codingStandards;
  if (payload.codeReviewCompleted !== undefined) workspace.codeReviewCompleted = payload.codeReviewCompleted;
  if (payload.developmentSummary !== undefined) workspace.developmentSummary = payload.developmentSummary;

  if (payload.file) {
    const existing = (workspace.scaffoldFiles || []).find((f) => f.path === payload.file.path);
    if (existing) {
      existing.content = payload.file.content;
      existing.updatedAt = new Date();
    } else {
      workspace.scaffoldFiles.push({
        path: payload.file.path,
        language: payload.file.path.endsWith('.json')
          ? 'json'
          : payload.file.path.endsWith('.py')
            ? 'python'
            : payload.file.path.endsWith('.sql')
              ? 'sql'
              : 'javascript',
        area: 'custom',
        content: payload.file.content,
        updatedAt: new Date(),
      });
    }
  }

  await workspace.save();
  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.developmentUpdatedAt': new Date() },
  });

  const readiness = await computeDevelopmentReadiness(projectId, workspace);
  return { workspace: workspace.toJSON(), readiness };
}

async function updateDevelopmentModule(projectId, moduleId, userId, payload = {}) {
  const workspace = await ensureWorkspace(projectId);
  const mod = workspace.modules.id(moduleId);
  if (!mod) {
    throw new AppError('Development module not found.', 404, 'MODULE_NOT_FOUND');
  }

  if (payload.status !== undefined) mod.status = payload.status;
  if (payload.gitBranch !== undefined) mod.gitBranch = payload.gitBranch;
  if (payload.commitRef !== undefined) mod.commitRef = payload.commitRef;
  if (payload.assigneeName !== undefined) mod.assigneeName = payload.assigneeName;
  if (payload.description !== undefined) mod.description = payload.description;
  if (payload.checklist !== undefined) mod.checklist = payload.checklist;
  mod.updatedBy = userId;
  mod.updatedAt = new Date();

  await workspace.save();
  await Project.findByIdAndUpdate(projectId, {
    $set: { 'workflowMeta.developmentUpdatedAt': new Date() },
  });

  const readiness = await computeDevelopmentReadiness(projectId, workspace);
  return { workspace: workspace.toJSON(), readiness };
}

async function validateDevelopmentBuild(projectId) {
  const workspace = await ensureWorkspace(projectId);
  const issues = [];
  const checks = [];

  const pkg = (workspace.scaffoldFiles || []).find((f) => f.path === 'package.json');
  if (pkg) {
    try {
      JSON.parse(pkg.content || '{}');
      checks.push('package.json valid JSON');
    } catch (err) {
      issues.push(`Invalid package.json JSON syntax: ${err.message}`);
    }
  }

  const envFile = (workspace.scaffoldFiles || []).find((f) => f.path === '.env.example');
  if (!envFile || !envFile.content.trim()) {
    issues.push('.env.example template is empty or missing.');
  } else {
    checks.push('.env.example variables defined');
  }

  const codeFiles = (workspace.scaffoldFiles || []).filter(
    (f) => !['package.json', '.env.example', 'README.md'].includes(f.path)
  );
  if (codeFiles.length === 0 || codeFiles.some((f) => !String(f.content || '').trim())) {
    issues.push('One or more source implementation files are empty.');
  } else {
    checks.push(`${codeFiles.length} core source files verified non-empty`);
  }

  workspace.buildStatus = issues.length === 0 ? 'passed' : 'failed';
  workspace.lastBuildCheckedAt = new Date();
  workspace.buildSummary =
    issues.length === 0
      ? `Build verification passed (${checks.join('; ')}).`
      : `Build verification failed: ${issues.join(' ')}`;

  await workspace.save();
  const readiness = await computeDevelopmentReadiness(projectId, workspace);
  return { workspace: workspace.toJSON(), readiness, issues, checks };
}

async function completeDevelopmentStage(projectId, userId, { summary = '' } = {}) {
  const workspace = await ensureWorkspace(projectId);
  const readiness = await computeDevelopmentReadiness(projectId, workspace);

  if (!readiness.readyToComplete) {
    throw new AppError(
      'Development exit criteria are not met yet.',
      400,
      'DEVELOPMENT_NOT_READY',
      readiness.blockingReasons.map((msg) => ({ field: 'development', message: msg }))
    );
  }

  workspace.developmentCompleted = true;
  workspace.developmentCompletedAt = new Date();
  workspace.developmentCompletedBy = userId;
  workspace.developmentSummary =
    summary ||
    workspace.developmentSummary ||
    `Completed ${readiness.completedModules}/${readiness.totalModules} modules and ${readiness.completedTasks}/${readiness.totalTasks} approved tasks with passing build validation.`;
  await workspace.save();

  await Project.findByIdAndUpdate(projectId, {
    $set: {
      'workflowMeta.developmentCompletedAt': workspace.developmentCompletedAt,
      'workflowMeta.developmentUpdatedAt': workspace.developmentCompletedAt,
    },
  });

  return { workspace: workspace.toJSON(), readiness };
}

module.exports = {
  getDevelopmentWorkspace,
  initializeDevelopmentWorkspace,
  updateDevelopmentWorkspace,
  updateDevelopmentModule,
  validateDevelopmentBuild,
  completeDevelopmentStage,
  startDevelopment,
  resumeDevelopment,
  getActiveSprint,
  getDevelopmentProgress,
  completeProject,
};
