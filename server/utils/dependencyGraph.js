/**
 * Dependency graph utilities for Product Backlog items:
 * - Self-dependency prevention
 * - DFS 3-color cycle detection
 * - Cycle breaking + resolution recommendation generation for AI outputs
 * - Topological implementation order conflict detection
 */

/**
 * Detects all elementary directed cycles in a dependency graph where
 * nodeId -> [prerequisiteNodeId, ...].
 *
 * @param {Map<string, string[]>} adjacencyMap
 * @returns {string[][]} array of cycles, each an array of nodeIds e.g. ['A', 'B', 'A']
 */
function detectCycles(adjacencyMap) {
  const WHITE = 0;
  const GRAY = 1;
  const BLACK = 2;

  const color = new Map();
  for (const node of adjacencyMap.keys()) {
    color.set(node, WHITE);
  }

  const stack = [];
  const cycles = [];
  const seenCycleKeys = new Set();

  function dfs(u) {
    color.set(u, GRAY);
    stack.push(u);

    const neighbors = adjacencyMap.get(u) || [];
    for (const v of neighbors) {
      if (!adjacencyMap.has(v)) continue;
      const vColor = color.get(v) || WHITE;
      if (vColor === GRAY) {
        const startIdx = stack.indexOf(v);
        if (startIdx !== -1) {
          const rawCycle = [...stack.slice(startIdx), v];
          // Canonicalize rotation so duplicate cycle detections collapse cleanly
          const core = rawCycle.slice(0, -1);
          const minVal = [...core].sort()[0];
          const minIdx = core.indexOf(minVal);
          const rotated = [...core.slice(minIdx), ...core.slice(0, minIdx)];
          const key = rotated.join('->');
          if (!seenCycleKeys.has(key)) {
            seenCycleKeys.add(key);
            cycles.push(rawCycle);
          }
        }
      } else if (vColor === WHITE) {
        dfs(v);
      }
    }

    stack.pop();
    color.set(u, BLACK);
  }

  for (const node of adjacencyMap.keys()) {
    if (color.get(node) === WHITE) {
      dfs(node);
    }
  }

  return cycles;
}

/**
 * Resolves AI-suggested dependencies across a set of stories, stripping self/invalid references
 * and breaking circular edges while recording actionable warnings and recommendations.
 *
 * @param {Array<{ storyId: string, storyCode: string, dependencies: Array<{ prerequisiteStoryId: string, prerequisiteStoryCode: string, dependencyType: string, reason: string }> }>} nodes
 */
function sanitizeAndDetectDependencyCycles(nodes) {
  const codeById = new Map(nodes.map((n) => [String(n.storyId), n.storyCode]));
  const adjacency = new Map();

  for (const node of nodes) {
    const id = String(node.storyId);
    const deduped = [];
    const seenPrereqs = new Set();
    for (const dep of node.dependencies || []) {
      const prereqId = String(dep.prerequisiteStoryId);
      if (!codeById.has(prereqId)) continue; // Ignore unknown / cross-project
      if (prereqId === id) continue; // Ignore self-dependency
      if (seenPrereqs.has(prereqId)) continue;
      seenPrereqs.add(prereqId);
      deduped.push({ ...dep, prerequisiteStoryId: prereqId });
    }
    node.dependencies = deduped;
    adjacency.set(id, deduped.map((d) => d.prerequisiteStoryId));
  }

  const cycles = detectCycles(adjacency);
  const warnings = [];

  if (cycles.length > 0) {
    // Break each detected cycle by removing the last edge in the cycle path
    for (const cycle of cycles) {
      const cycleCodes = cycle.map((id) => codeById.get(id) || id);
      const fromId = cycle[cycle.length - 2];
      const toId = cycle[cycle.length - 1];
      const fromNode = nodes.find((n) => String(n.storyId) === fromId);
      if (fromNode) {
        fromNode.dependencies = fromNode.dependencies.filter(
          (d) => String(d.prerequisiteStoryId) !== toId
        );
      }
      const fromCode = codeById.get(fromId) || fromId;
      const toCode = codeById.get(toId) || toId;

      warnings.push({
        cycleCodes,
        description: `Circular dependency detected: ${cycleCodes.join(' -> ')}.`,
        resolutionRecommendation: `Break the cycle by removing or decoupling the dependency from ${fromCode} to ${toCode} (for example, introduce an interface/shared foundation or split ${fromCode} into smaller stories).`,
      });
    }
  }

  return {
    hasCircularDependencies: warnings.length > 0,
    circularDependencyWarnings: warnings,
  };
}

/**
 * Validates that setting dependencies on `targetStoryId` within `existingItems`
 * does not introduce a cycle.
 */
function wouldCreateCycle(existingItems, targetStoryId, proposedPrerequisiteIds) {
  const adjacency = new Map();
  const codeById = new Map();

  for (const item of existingItems) {
    const sId = String(item.userStoryId?._id || item.userStoryId);
    const code = item.userStoryId?.code || item.code || sId;
    codeById.set(sId, code);
    adjacency.set(
      sId,
      (item.dependencies || []).map((d) => String(d.prerequisiteStoryId?._id || d.prerequisiteStoryId))
    );
  }

  const targetKey = String(targetStoryId);
  adjacency.set(
    targetKey,
    proposedPrerequisiteIds.map((id) => String(id))
  );

  const cycles = detectCycles(adjacency);
  if (cycles.length === 0) {
    return null;
  }

  const cycle = cycles[0];
  const cycleCodes = cycle.map((id) => codeById.get(id) || id);
  return {
    cycleCodes,
    message: `Circular dependency detected: ${cycleCodes.join(' -> ')}`,
    resolutionRecommendation:
      'Remove the cyclical prerequisite or split the shared foundation into an independent story.',
  };
}

/**
 * Checks whether any approved backlog item has unresolved dependencies
 * (missing/rejected/unapproved prerequisite, or prerequisite ordered after dependent).
 */
function evaluateDependencyConflicts(items) {
  const itemByStoryId = new Map();
  for (const item of items) {
    const sId = String(item.userStoryId?._id || item.userStoryId);
    itemByStoryId.set(sId, item);
  }

  const conflicts = [];
  for (const item of items) {
    if (item.approvalStatus === 'rejected') continue;
    for (const dep of item.dependencies || []) {
      const prereqStoryId = String(dep.prerequisiteStoryId?._id || dep.prerequisiteStoryId);
      const prereqItem = itemByStoryId.get(prereqStoryId);
      if (!prereqItem || prereqItem.approvalStatus === 'rejected') {
        conflicts.push({
          itemCode: item.code,
          prerequisiteCode: dep.prerequisiteStoryId?.code || prereqStoryId,
          type: 'missing_or_rejected_prerequisite',
          message: `${item.code} depends on a missing or rejected prerequisite story.`,
        });
        continue;
      }

      if (item.approvalStatus === 'approved' && prereqItem.approvalStatus !== 'approved') {
        conflicts.push({
          itemCode: item.code,
          prerequisiteCode: prereqItem.code,
          type: 'unapproved_prerequisite',
          message: `Approved item ${item.code} depends on ${prereqItem.code}, which is not yet approved.`,
        });
      }

      if (prereqItem.implementationOrder >= item.implementationOrder) {
        conflicts.push({
          itemCode: item.code,
          prerequisiteCode: prereqItem.code,
          type: 'implementation_order_conflict',
          message: `${item.code} (Order #${item.implementationOrder}) depends on ${prereqItem.code} (Order #${prereqItem.implementationOrder}), which should be implemented earlier.`,
        });
      }
    }
  }

  return conflicts;
}

/**
 * Validates that setting dependencies on `targetTaskId` within `existingTasks`
 * does not introduce a circular task dependency.
 */
function wouldCreateTaskCycle(existingTasks, targetTaskId, proposedPrerequisiteTaskIds) {
  const adjacency = new Map();
  const codeById = new Map();

  for (const task of existingTasks) {
    const tId = String(task._id);
    codeById.set(tId, task.code || task.title || tId);
    adjacency.set(
      tId,
      (task.dependencies || []).map((d) => String(d.prerequisiteTaskId?._id || d.prerequisiteTaskId))
    );
  }

  const targetKey = String(targetTaskId);
  adjacency.set(
    targetKey,
    proposedPrerequisiteTaskIds.map((id) => String(id))
  );

  const cycles = detectCycles(adjacency);
  if (cycles.length === 0) return null;

  const cycle = cycles[0];
  const cycleCodes = cycle.map((id) => codeById.get(id) || id);
  return {
    cycleCodes,
    message: `Circular task dependency detected: ${cycleCodes.join(' -> ')}`,
    resolutionRecommendation:
      'Remove one of the cyclical prerequisite links or split the shared technical step into an independent prerequisite task.',
  };
}

/**
 * Resolves AI-suggested task dependencies (within a project's task set), stripping self/invalid references
 * and breaking circular edges while returning any detected cycle warnings.
 */
function sanitizeAndDetectTaskDependencyCycles(taskNodes) {
  const codeById = new Map(taskNodes.map((n) => [String(n.taskId), n.taskCode]));
  const adjacency = new Map();

  for (const node of taskNodes) {
    const id = String(node.taskId);
    const deduped = [];
    const seen = new Set();
    for (const dep of node.dependencies || []) {
      const prereqId = String(dep.prerequisiteTaskId);
      if (!codeById.has(prereqId)) continue;
      if (prereqId === id) continue;
      if (seen.has(prereqId)) continue;
      seen.add(prereqId);
      deduped.push({ ...dep, prerequisiteTaskId: prereqId });
    }
    node.dependencies = deduped;
    adjacency.set(id, deduped.map((d) => d.prerequisiteTaskId));
  }

  const cycles = detectCycles(adjacency);
  const warnings = [];
  if (cycles.length > 0) {
    for (const cycle of cycles) {
      const cycleCodes = cycle.map((id) => codeById.get(id) || id);
      const fromId = cycle[cycle.length - 2];
      const toId = cycle[cycle.length - 1];
      const fromNode = taskNodes.find((n) => String(n.taskId) === fromId);
      if (fromNode) {
        fromNode.dependencies = fromNode.dependencies.filter(
          (d) => String(d.prerequisiteTaskId) !== toId
        );
      }
      warnings.push({
        cycleCodes,
        description: `Circular task dependency detected: ${cycleCodes.join(' -> ')}.`,
        resolutionRecommendation: `Break the cycle between ${codeById.get(fromId) || fromId} and ${codeById.get(toId) || toId}.`,
      });
    }
  }

  return {
    hasCircularDependencies: warnings.length > 0,
    circularDependencyWarnings: warnings,
  };
}

function evaluateTaskDependencyConflicts(tasks) {
  const taskById = new Map(tasks.map((t) => [String(t._id), t]));
  const conflicts = [];

  for (const task of tasks) {
    if (task.approvalStatus === 'rejected') continue;
    for (const dep of task.dependencies || []) {
      const prereqId = String(dep.prerequisiteTaskId?._id || dep.prerequisiteTaskId);
      const prereq = taskById.get(prereqId);
      if (!prereq || prereq.approvalStatus === 'rejected') {
        conflicts.push({
          taskCode: task.code,
          prerequisiteCode: dep.prerequisiteTaskId?.code || prereqId,
          type: 'missing_or_rejected_prerequisite',
          message: `Task ${task.code} depends on a missing or rejected prerequisite task.`,
        });
      }
    }
  }

  return conflicts;
}

module.exports = {
  detectCycles,
  sanitizeAndDetectDependencyCycles,
  wouldCreateCycle,
  evaluateDependencyConflicts,
  wouldCreateTaskCycle,
  sanitizeAndDetectTaskDependencyCycles,
  evaluateTaskDependencyConflicts,
};
