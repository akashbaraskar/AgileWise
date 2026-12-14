export const WORKFLOW_STAGES = [
  {
    order: 1,
    key: 'vision',
    title: 'Product Vision',
    shortTitle: 'Vision',
    routeSegment: 'vision',
    group: 'Discovery & Planning',
    description: 'Define overall product vision, business objectives, target users, and expected outcomes.',
  },
  {
    order: 2,
    key: 'plan',
    title: 'Project Planning',
    shortTitle: 'Planning',
    routeSegment: 'planning',
    aliasKeys: ['planning'],
    group: 'Discovery & Planning',
    description: 'Establish actionable scope, technology stack recommendations, team structure, and milestones.',
  },
  {
    order: 3,
    key: 'requirements',
    title: 'Requirements',
    shortTitle: 'Requirements',
    routeSegment: 'requirements',
    group: 'Discovery & Planning',
    description: 'Collect, validate, deduplicate, and approve functional and non-functional requirements.',
  },
  {
    order: 4,
    key: 'epics',
    title: 'Epic Creation',
    shortTitle: 'Epics',
    routeSegment: 'epics',
    group: 'Backlog Engineering',
    description: 'Group approved requirements into high-level epics and refine them iteratively.',
  },
  {
    order: 5,
    key: 'stories',
    title: 'User Stories',
    shortTitle: 'Stories',
    routeSegment: 'user-stories',
    aliasKeys: ['user-stories'],
    group: 'Backlog Engineering',
    description: 'Break approved epics into actionable user stories following As a / I want / So that.',
  },
  {
    order: 6,
    key: 'acceptance-criteria',
    title: 'Acceptance Criteria',
    shortTitle: 'Criteria',
    routeSegment: 'acceptance-criteria',
    group: 'Backlog Engineering',
    description: 'Define verifiable Given / When / Then conditions mapped to every user story.',
  },
  {
    order: 7,
    key: 'backlog',
    title: 'Product Backlog & Prioritisation',
    shortTitle: 'Backlog',
    routeSegment: 'product-backlog',
    aliasKeys: ['product-backlog'],
    group: 'Backlog Engineering',
    description: 'Prioritize with MoSCoW, business value and urgency, Fibonacci story points, dependencies, and sprint readiness.',
  },
  {
    order: 8,
    key: 'sprint-planning',
    title: 'Sprint Planning',
    shortTitle: 'Sprint Plan',
    routeSegment: 'sprint-planning',
    group: 'Execution & QA',
    description: 'Plan sprints manually or with AI, balance team capacity, allocate tasks, and launch execution.',
  },
  {
    order: 9,
    key: 'development',
    title: 'Development',
    shortTitle: 'Development',
    routeSegment: 'development',
    group: 'Execution & QA',
    description: 'Develop prioritized sprint user stories, manage implementation checklists, submit code reviews, and synchronize progress.',
  },
  {
    order: 10,
    key: 'testing',
    title: 'Testing / QA',
    shortTitle: 'Testing / QA',
    routeSegment: 'testing',
    group: 'Execution & QA',
    description: 'Execute automated & manual test suites against implemented code, track defects, and validate QA exit criteria.',
  },
  {
    order: 11,
    key: 'sprint-review',
    title: 'Sprint Review',
    shortTitle: 'Review',
    routeSegment: 'sprint-review',
    group: 'Review & Iteration',
    description: 'Evaluate delivered vs incomplete work, review QA & development outcomes, and capture stakeholder sign-off.',
  },
  {
    order: 12,
    key: 'feedback',
    title: 'Stakeholder Feedback',
    shortTitle: 'Feedback',
    routeSegment: 'stakeholder-feedback',
    aliasKeys: ['stakeholder-feedback'],
    group: 'Review & Iteration',
    description: 'Capture stakeholder observations, triage priorities, and convert approved feedback into change requests.',
  },
  {
    order: 13,
    key: 'changes',
    title: 'Requirement Changes',
    shortTitle: 'Changes',
    routeSegment: 'requirement-changes',
    aliasKeys: ['requirement-changes'],
    group: 'Review & Iteration',
    description: 'Manage change requests, run impact analysis, preserve version history, and flag affected items.',
  },
  {
    order: 14,
    key: 'next-sprint',
    title: 'Next Sprint',
    shortTitle: 'Next Sprint',
    routeSegment: 'next-sprint',
    group: 'Review & Iteration',
    description: 'Carry forward incomplete work, integrate feedback and changes into the backlog, and launch the next sprint.',
  },
];

export const STAGE_STATUS_META = {
  completed: {
    label: 'Completed',
    badgeClass: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
    dotClass: 'bg-[#5ECBB0]',
    cardClass: 'border-[#5ECBB0]/25 bg-[#152220]',
    stepCircleClass: 'bg-[#2F9E84] text-white border-[#5ECBB0]/60',
  },
  approved: {
    label: 'Approved',
    badgeClass: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
    dotClass: 'bg-[#5ECBB0]',
    cardClass: 'border-[#5ECBB0]/25 bg-[#152220]',
    stepCircleClass: 'bg-[#2F9E84] text-white border-[#5ECBB0]/60',
  },
  ready: {
    label: 'Ready',
    badgeClass: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
    dotClass: 'bg-[#5ECBB0]',
    cardClass: 'border-[#5ECBB0]/25 bg-[#152220]',
    stepCircleClass: 'bg-[#2F9E84] text-white border-[#5ECBB0]/60',
  },
  in_progress: {
    label: 'In Progress',
    badgeClass: 'bg-[#EE703F]/15 text-[#F7966F] border-[#EE703F]/35',
    dotClass: 'bg-[#EE703F]',
    cardClass: 'border-[#EE703F]/30 bg-[#231B18]',
    stepCircleClass: 'bg-[#EE703F] text-white border-[#EE703F]',
  },
  generated: {
    label: 'Generated',
    badgeClass: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
    dotClass: 'bg-[#67B8E3]',
    cardClass: 'border-[#67B8E3]/25 bg-[#162027]',
    stepCircleClass: 'bg-[#3C8DBB] text-white border-[#67B8E3]/60',
  },
  pending_review: {
    label: 'Pending Review',
    badgeClass: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
    dotClass: 'bg-[#E8B84B]',
    cardClass: 'border-[#E8B84B]/25 bg-[#211E16]',
    stepCircleClass: 'bg-[#C49428] text-white border-[#E8B84B]/60',
  },
  changes_requested: {
    label: 'Changes Requested',
    badgeClass: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
    dotClass: 'bg-[#E8B84B]',
    cardClass: 'border-[#E8B84B]/25 bg-[#211E16]',
    stepCircleClass: 'bg-[#C49428] text-white border-[#E8B84B]/60',
  },
  blocked: {
    label: 'Blocked / Issues',
    badgeClass: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
    dotClass: 'bg-[#E55B4D]',
    cardClass: 'border-[#E55B4D]/30 bg-[#231718]',
    stepCircleClass: 'bg-[#C94538] text-white border-[#E55B4D]/60',
  },
  failed: {
    label: 'Failed',
    badgeClass: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
    dotClass: 'bg-[#E55B4D]',
    cardClass: 'border-[#E55B4D]/30 bg-[#231718]',
    stepCircleClass: 'bg-[#C94538] text-white border-[#E55B4D]/60',
  },
  not_started: {
    label: 'Not Started',
    badgeClass: 'bg-white/5 text-[#8796A0] border-white/15',
    dotClass: 'bg-[#66757F]',
    cardClass: 'border-white/10 bg-[#171E23]',
    stepCircleClass: 'bg-[#1D262C] text-[#8796A0] border-white/15',
  },
};

export function normalizeStageKey(stageKey) {
  if (!stageKey) return 'vision';
  const match = WORKFLOW_STAGES.find(
    (s) => s.key === stageKey || (Array.isArray(s.aliasKeys) && s.aliasKeys.includes(stageKey))
  );
  return match ? match.key : stageKey;
}

export function getStageMeta(stageKey) {
  const normalized = normalizeStageKey(stageKey);
  return WORKFLOW_STAGES.find((s) => s.key === normalized) || null;
}

export function getStageRoute(projectId, stageKey) {
  const meta = getStageMeta(stageKey);
  if (!meta) return `/projects/${projectId}/vision`;
  return `/projects/${projectId}/${meta.routeSegment}`;
}

export function getAdjacentStages(stageKey) {
  const normalized = normalizeStageKey(stageKey);
  const index = WORKFLOW_STAGES.findIndex((s) => s.key === normalized);
  if (index === -1) return { prev: null, current: null, next: null };
  return {
    prev: index > 0 ? WORKFLOW_STAGES[index - 1] : null,
    current: WORKFLOW_STAGES[index],
    next: index < WORKFLOW_STAGES.length - 1 ? WORKFLOW_STAGES[index + 1] : null,
  };
}

export function getStatusStyle(status) {
  return STAGE_STATUS_META[status] || STAGE_STATUS_META.not_started;
}
