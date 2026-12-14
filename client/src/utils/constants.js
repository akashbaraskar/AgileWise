export const ROLE_OPTIONS = [
  { value: 'project_owner', label: 'Project Owner' },
  { value: 'product_owner', label: 'Product Owner / BA' },
  { value: 'developer', label: 'Developer' },
  { value: 'stakeholder', label: 'Stakeholder' },
];

export const ROLE_LABELS = {
  project_owner: 'Project Owner',
  product_owner: 'Product Owner / BA',
  developer: 'Developer',
  stakeholder: 'Stakeholder',
};

export const ROLE_BADGE_CLASSES = {
  project_owner: 'bg-[#EE703F]/15 text-[#F7966F] border-[#EE703F]/35',
  product_owner: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
  developer: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
  stakeholder: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
};

export const PROJECT_STATUS_CLASSES = {
  active: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
  on_hold: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
  archived: 'bg-white/5 text-[#8796A0] border-white/15',
};

export const PROJECT_STATUS_LABELS = {
  active: 'Active',
  on_hold: 'On Hold',
  archived: 'Archived',
};

export const SOURCE_TYPE_OPTIONS = [
  { value: 'stakeholder_form', label: 'Stakeholder Form' },
  { value: 'meeting_notes', label: 'Meeting Notes' },
  { value: 'email', label: 'Email' },
  { value: 'interview', label: 'Interview' },
  { value: 'document', label: 'Document' },
  { value: 'other', label: 'Other' },
];

export const SOURCE_TYPE_LABELS = {
  stakeholder_form: 'Stakeholder Form',
  meeting_notes: 'Meeting Notes',
  email: 'Email',
  interview: 'Interview',
  document: 'Document',
  other: 'Other',
};

export const REQUIREMENT_TYPE_OPTIONS = [
  { value: 'unclassified', label: 'Unclassified' },
  { value: 'functional', label: 'Functional' },
  { value: 'non_functional', label: 'Non-Functional' },
  { value: 'business', label: 'Business' },
  { value: 'user', label: 'User' },
  { value: 'technical', label: 'Technical' },
  { value: 'mixed', label: 'Mixed' },
];

export const REQUIREMENT_TYPE_LABELS = {
  unclassified: 'Unclassified',
  functional: 'Functional',
  non_functional: 'Non-Functional',
  business: 'Business',
  user: 'User',
  technical: 'Technical',
  mixed: 'Mixed',
};

export const REQUIREMENT_TYPE_CLASSES = {
  unclassified: 'bg-white/5 text-[#8796A0] border-white/15',
  functional: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
  non_functional: 'bg-[#9CA8FF]/15 text-[#B8C2FF] border-[#9CA8FF]/35',
  business: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
  user: 'bg-[#EE703F]/15 text-[#F7966F] border-[#EE703F]/35',
  technical: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
  mixed: 'bg-teal-400/15 text-teal-300 border-teal-400/35',
};

export const PRIORITY_OPTIONS = [
  { value: 'unset', label: 'Unset' },
  { value: 'must', label: 'Must Have' },
  { value: 'should', label: 'Should Have' },
  { value: 'could', label: 'Could Have' },
  { value: 'wont', label: "Won't Have" },
];

export const PRIORITY_LABELS = {
  unset: 'Unset',
  must: 'Must Have',
  should: 'Should Have',
  could: 'Could Have',
  wont: "Won't Have",
};

export const PRIORITY_CLASSES = {
  unset: 'bg-white/5 text-[#8796A0] border-white/15',
  must: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
  should: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
  could: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
  wont: 'bg-white/5 text-[#66757F] border-white/10',
};

export const REQUIREMENT_STATUS_OPTIONS = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'analyzed', label: 'Analyzed' },
  { value: 'clarification_needed', label: 'Clarification Needed' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'implemented', label: 'Implemented' },
];

export const REQUIREMENT_STATUS_LABELS = {
  submitted: 'Submitted',
  analyzing: 'Analyzing',
  analyzed: 'Analyzed',
  clarification_needed: 'Clarification Needed',
  approved: 'Approved',
  rejected: 'Rejected',
  implemented: 'Implemented',
};

export const REQUIREMENT_STATUS_CLASSES = {
  submitted: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
  analyzing: 'bg-[#EE703F]/15 text-[#F7966F] border-[#EE703F]/35',
  analyzed: 'bg-[#9CA8FF]/15 text-[#B8C2FF] border-[#9CA8FF]/35',
  clarification_needed: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
  approved: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
  rejected: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
  implemented: 'bg-teal-400/15 text-teal-300 border-teal-400/35',
};

export const REQUIREMENT_CATEGORY_OPTIONS = [
  { value: '', label: 'Unspecified / Auto' },
  { value: 'Functional', label: 'Functional' },
  { value: 'Non-Functional', label: 'Non-Functional' },
  { value: 'Security & Compliance', label: 'Security & Compliance' },
  { value: 'Performance & Scalability', label: 'Performance & Scalability' },
  { value: 'UX / Usability', label: 'UX / Usability' },
  { value: 'Integration / API', label: 'Integration / API' },
  { value: 'Business Rule', label: 'Business Rule' },
  { value: 'Other', label: 'Other' },
];

export const STORY_POINT_OPTIONS = [1, 2, 3, 5, 8, 13, 21];

export const APPROVAL_STATUS_LABELS = {
  pending_review: 'Pending Review',
  approved: 'Approved',
  rejected: 'Rejected',
};

export const APPROVAL_STATUS_CLASSES = {
  pending_review: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
  approved: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
  rejected: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
};

export const GENERATION_STATUS_LABELS = {
  generated: 'AI Generated',
  edited: 'Edited',
  manual: 'Manual',
};

export const GENERATION_STATUS_CLASSES = {
  generated: 'bg-[#EE703F]/15 text-[#F7966F] border-[#EE703F]/35',
  edited: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
  manual: 'bg-white/5 text-[#B7C3CA] border-white/15',
};

export const WORKFLOW_STAGE_STATUS_CLASSES = {
  not_started: 'bg-white/5 text-[#8796A0] border-white/15',
  in_progress: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
  generated: 'bg-[#EE703F]/15 text-[#F7966F] border-[#EE703F]/35',
  pending_review: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
  approved: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
  completed: 'bg-[#5ECBB0]/20 text-[#8CE5CE] border-[#5ECBB0]/40',
};

export const TECH_CATEGORY_LABELS = {
  frontend: 'Frontend',
  backend: 'Backend',
  database: 'Database',
  authentication: 'Authentication',
  ai_ml: 'AI / ML',
  cloud_hosting: 'Cloud & Hosting',
  devops: 'DevOps',
  testing: 'Testing',
  external_integrations: 'External Integrations',
};

export const TEAM_ROLE_CATEGORY_LABELS = {
  pm_scrum_master: 'PM / Scrum Master',
  product_owner: 'Product Owner',
  business_analyst: 'Business Analyst',
  frontend: 'Frontend',
  backend: 'Backend',
  ui_ux: 'UI / UX',
  qa: 'QA Engineering',
  devops: 'DevOps',
  ai_ml: 'AI / ML',
  other: 'Other',
};

export const RISK_SEVERITY_CLASSES = {
  high: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
  medium: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
  low: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
};

export const COMPLEXITY_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'very_high', label: 'Very High' },
];

export const COMPLEXITY_LABELS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  very_high: 'Very High',
};

export const COMPLEXITY_CLASSES = {
  low: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
  medium: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
  high: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
  very_high: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
};

export const MVP_CLASSIFICATION_OPTIONS = [
  { value: 'mvp', label: 'MVP' },
  { value: 'post_mvp', label: 'Post-MVP' },
  { value: 'future_scope', label: 'Future Scope' },
];

export const MVP_CLASSIFICATION_LABELS = {
  mvp: 'MVP',
  post_mvp: 'Post-MVP',
  future_scope: 'Future Scope',
};

export const MVP_CLASSIFICATION_CLASSES = {
  mvp: 'bg-[#EE703F]/15 text-[#F7966F] border-[#EE703F]/35',
  post_mvp: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
  future_scope: 'bg-white/5 text-[#8796A0] border-white/15',
};

export const DEPENDENCY_TYPE_OPTIONS = [
  { value: 'technical', label: 'Technical' },
  { value: 'functional', label: 'Functional' },
  { value: 'data', label: 'Data' },
  { value: 'security', label: 'Security' },
  { value: 'infrastructure', label: 'Infrastructure' },
  { value: 'external', label: 'External' },
];

export const DEPENDENCY_TYPE_LABELS = {
  technical: 'Technical',
  functional: 'Functional',
  data: 'Data',
  security: 'Security',
  infrastructure: 'Infrastructure',
  external: 'External',
};

export const BACKLOG_ANALYSIS_CATEGORY_LABELS = {
  missing_feature: 'Missing Essential Feature',
  duplicate_item: 'Duplicate Backlog Item',
  incorrect_priority: 'Incorrect Priority',
  unclear_story: 'Unclear User Story',
  oversized_story: 'Oversized Story',
  dependency_conflict: 'Dependency Conflict',
  mvp_scope_issue: 'MVP Scope Issue',
  technical_risk: 'Technical Risk',
  estimation_inconsistency: 'Estimation Inconsistency',
};

export const TASK_CATEGORY_OPTIONS = [
  { value: 'frontend', label: 'Frontend' },
  { value: 'backend', label: 'Backend' },
  { value: 'database', label: 'Database' },
  { value: 'api_integration', label: 'API Integration' },
  { value: 'ui_ux', label: 'UI/UX Design' },
  { value: 'testing_qa', label: 'Testing & QA' },
  { value: 'security', label: 'Security' },
  { value: 'devops', label: 'DevOps' },
  { value: 'documentation', label: 'Documentation' },
];

export const TASK_CATEGORY_LABELS = {
  frontend: 'Frontend',
  backend: 'Backend',
  database: 'Database',
  api_integration: 'API Integration',
  ui_ux: 'UI/UX Design',
  testing_qa: 'Testing & QA',
  security: 'Security',
  devops: 'DevOps',
  documentation: 'Documentation',
};

export const TASK_PRIORITY_OPTIONS = [
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

export const TASK_PRIORITY_LABELS = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const TASK_PRIORITY_CLASSES = {
  critical: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
  high: 'bg-[#EE703F]/15 text-[#F7966F] border-[#EE703F]/35',
  medium: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
  low: 'bg-white/5 text-[#8796A0] border-white/15',
};

export const SPRINT_EXECUTION_STATUS_LABELS = {
  planned: 'Planned',
  active: 'Active',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const SPRINT_EXECUTION_STATUS_CLASSES = {
  planned: 'bg-white/5 text-[#B7C3CA] border-white/15',
  active: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
  completed: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
  cancelled: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
};

export const SPRINT_ANALYSIS_CATEGORY_LABELS = {
  overloaded_sprint: 'Overloaded Sprint',
  unrealistic_deadline: 'Unrealistic Deadline',
  missing_task: 'Missing Task',
  incorrect_allocation: 'Incorrect Task Allocation',
  dependency_conflict: 'Dependency Conflict',
  insufficient_testing: 'Insufficient Testing Coverage',
  unbalanced_workload: 'Unbalanced Workload',
  missing_skills: 'Missing Technical Skills',
  delivery_risk: 'Delivery Risk',
  capacity_limitation: 'Capacity Limitation',
};

export const STORY_DEVELOPMENT_STATUS_OPTIONS = [
  { value: 'ready_for_development', label: 'Ready for Development' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'code_review', label: 'Code Review' },
  { value: 'development_completed', label: 'Development Completed' },
  { value: 'blocked', label: 'Blocked' },
];

export const STORY_DEVELOPMENT_STATUS_LABELS = {
  ready_for_development: 'Ready for Development',
  in_progress: 'In Progress',
  code_review: 'Code Review',
  development_completed: 'Development Completed',
  blocked: 'Blocked',
};

export const STORY_DEVELOPMENT_STATUS_CLASSES = {
  ready_for_development: 'bg-white/5 text-[#B7C3CA] border-white/15',
  in_progress: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
  code_review: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
  development_completed: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
  blocked: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
};

export const STORY_KANBAN_COLUMNS = [
  { key: 'product_backlog', label: 'Product Backlog', accent: 'border-white/10 bg-[#141B20]/90', badge: 'bg-white/10 text-[#B7C3CA]' },
  { key: 'ready_for_development', label: 'Ready for Development', accent: 'border-white/10 bg-[#141B20]/90', badge: 'bg-white/10 text-[#F2F5F7]' },
  { key: 'in_progress', label: 'In Progress', accent: 'border-[#67B8E3]/25 bg-[#152028]/90', badge: 'bg-[#67B8E3]/20 text-[#8BCBF0]' },
  { key: 'code_review', label: 'Code Review', accent: 'border-[#E8B84B]/25 bg-[#1E1E17]/90', badge: 'bg-[#E8B84B]/20 text-[#F2CA6B]' },
  { key: 'testing', label: 'Testing / QA', accent: 'border-[#9CA8FF]/25 bg-[#191C28]/90', badge: 'bg-[#9CA8FF]/20 text-[#B8C2FF]' },
  { key: 'done', label: 'Done', accent: 'border-[#5ECBB0]/25 bg-[#13201E]/90', badge: 'bg-[#5ECBB0]/20 text-[#77D9C1]' },
  { key: 'blocked', label: 'Blocked', accent: 'border-[#E55B4D]/30 bg-[#221618]/90', badge: 'bg-[#E55B4D]/20 text-[#F38074]' },
];

export const STORY_WORKFLOW_LABELS = {
  product_backlog: 'Product Backlog',
  ready_for_development: 'Ready for Development',
  in_progress: 'In Progress',
  code_review: 'Code Review',
  testing: 'Testing / QA',
  done: 'Done',
  blocked: 'Blocked',
};

export const STORY_WORKFLOW_CLASSES = {
  product_backlog: 'bg-white/5 text-[#8796A0] border-white/15',
  ready_for_development: 'bg-white/5 text-[#B7C3CA] border-white/15',
  in_progress: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
  code_review: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
  testing: 'bg-[#9CA8FF]/15 text-[#B8C2FF] border-[#9CA8FF]/35',
  done: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
  blocked: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
};

export const KANBAN_COLUMNS = [
  { key: 'backlog', label: 'Backlog', accent: 'border-white/10 bg-[#141B20]/90', badge: 'bg-white/10 text-[#B7C3CA]' },
  { key: 'todo', label: 'To Do', accent: 'border-white/10 bg-[#141B20]/90', badge: 'bg-white/10 text-[#F2F5F7]' },
  { key: 'in_progress', label: 'In Progress', accent: 'border-[#67B8E3]/25 bg-[#152028]/90', badge: 'bg-[#67B8E3]/20 text-[#8BCBF0]' },
  { key: 'in_review', label: 'In Review', accent: 'border-[#E8B84B]/25 bg-[#1E1E17]/90', badge: 'bg-[#E8B84B]/20 text-[#F2CA6B]' },
  { key: 'testing', label: 'Testing', accent: 'border-[#9CA8FF]/25 bg-[#191C28]/90', badge: 'bg-[#9CA8FF]/20 text-[#B8C2FF]' },
  { key: 'done', label: 'Done', accent: 'border-[#5ECBB0]/25 bg-[#13201E]/90', badge: 'bg-[#5ECBB0]/20 text-[#77D9C1]' },
  { key: 'blocked', label: 'Blocked', accent: 'border-[#E55B4D]/30 bg-[#221618]/90', badge: 'bg-[#E55B4D]/20 text-[#F38074]' },
];

export const TASK_EXECUTION_STATUS_LABELS = {
  backlog: 'Backlog',
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  testing: 'Testing',
  blocked: 'Blocked',
  done: 'Done',
};

export const TASK_EXECUTION_STATUS_CLASSES = {
  backlog: 'bg-white/5 text-[#8796A0] border-white/15',
  todo: 'bg-white/5 text-[#B7C3CA] border-white/15',
  in_progress: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
  in_review: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
  testing: 'bg-[#9CA8FF]/15 text-[#B8C2FF] border-[#9CA8FF]/35',
  blocked: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
  done: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
};

export const TASK_CODE_STATUS_OPTIONS = [
  { value: 'not_started', label: 'Not Started' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'code_completed', label: 'Code Completed' },
  { value: 'in_review', label: 'In Review' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'completed', label: 'Completed' },
];

export const BLOCKER_SEVERITY_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
];

export const BLOCKER_CATEGORY_OPTIONS = [
  { value: 'technical', label: 'Technical Issue' },
  { value: 'dependency', label: 'Dependency Wait' },
  { value: 'requirement_ambiguity', label: 'Requirement Ambiguity' },
  { value: 'environment', label: 'Environment / Infra' },
  { value: 'resource', label: 'Resource Constraint' },
  { value: 'external', label: 'External Dependency' },
];

export const AC_VERIFICATION_LABELS = {
  pending: 'Pending QA',
  passed: 'Passed',
  failed: 'Failed',
};

export const AC_VERIFICATION_CLASSES = {
  pending: 'bg-white/5 text-[#8796A0] border-white/15',
  passed: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
  failed: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
};

export const SPRINT_HEALTH_LABELS = {
  on_track: 'On Track',
  at_risk: 'At Risk',
  critical: 'Critical',
};

export const SPRINT_HEALTH_CLASSES = {
  on_track: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
  at_risk: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
  critical: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
  insufficient_data: 'bg-white/5 text-[#8796A0] border-white/15',
};

export const PROJECT_HEALTH_LABELS = {
  on_track: 'On Track',
  at_risk: 'At Risk',
  critical: 'Critical',
  insufficient_data: 'Insufficient Data',
};

export const RISK_CATEGORY_OPTIONS = [
  { value: 'schedule_delay', label: 'Schedule Delay' },
  { value: 'technical_complexity', label: 'Technical Complexity' },
  { value: 'scope_expansion', label: 'Scope Expansion' },
  { value: 'dependency_conflict', label: 'Dependency Conflict' },
  { value: 'team_capacity', label: 'Team Capacity' },
  { value: 'external_integration', label: 'External Integration' },
  { value: 'security', label: 'Security' },
  { value: 'testing_quality', label: 'Testing & Quality' },
  { value: 'resource_availability', label: 'Resource Availability' },
];

export const RISK_STATUS_OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'monitoring', label: 'Monitoring' },
  { value: 'mitigating', label: 'Mitigating' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'accepted', label: 'Accepted' },
];

export const RISK_STATUS_CLASSES = {
  open: 'bg-[#E55B4D]/15 text-[#F38074] border-[#E55B4D]/35',
  monitoring: 'bg-[#E8B84B]/15 text-[#F2CA6B] border-[#E8B84B]/35',
  mitigating: 'bg-[#67B8E3]/15 text-[#8BCBF0] border-[#67B8E3]/35',
  resolved: 'bg-[#5ECBB0]/15 text-[#77D9C1] border-[#5ECBB0]/35',
  accepted: 'bg-white/5 text-[#8796A0] border-white/15',
};

export const FEEDBACK_CATEGORY_OPTIONS = [
  { value: 'feature_request', label: 'Feature Request' },
  { value: 'bug_report', label: 'Bug Report' },
  { value: 'improvement', label: 'Improvement' },
  { value: 'requirement_clarification', label: 'Requirement Clarification' },
  { value: 'general_feedback', label: 'General Feedback' },
];

export const FEEDBACK_STATUS_OPTIONS = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'deferred', label: 'Deferred' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'rejected', label: 'Rejected' },
];

export const REPORT_TYPE_OPTIONS = [
  { value: 'project_status', label: 'Project Status Report' },
  { value: 'sprint_performance', label: 'Sprint Performance Report' },
  { value: 'team_workload', label: 'Team Workload Report' },
  { value: 'requirement_coverage', label: 'Requirement Coverage Report' },
  { value: 'risk_assessment', label: 'Risk Assessment Report' },
  { value: 'sprint_review', label: 'Sprint Review Report' },
  { value: 'ai_project_analysis', label: 'AI Project Analysis Report' },
];

export function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'AW';
}
