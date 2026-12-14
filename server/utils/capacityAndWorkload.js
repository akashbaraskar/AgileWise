/**
 * Pure calculation helpers for Team Capacity and Sprint/Task Workload Balancing.
 * Keeps story point capacity strictly separate from hour-based task capacity,
 * and handles missing/zero capacity safely without division-by-zero errors.
 */

function round1(num) {
  return Math.round((Number(num) || 0) * 10) / 10;
}

function computeRoleCapacityHours({
  headcount = 1,
  workingDaysPerSprint = 10,
  workingHoursPerDay = 6,
  allocationPercent = 100,
  ceremonyAndBufferPercent = 20,
}) {
  const gross =
    Math.max(0, Number(headcount) || 0) *
    Math.max(1, Number(workingDaysPerSprint) || 10) *
    Math.max(1, Number(workingHoursPerDay) || 6) *
    (Math.min(100, Math.max(0, Number(allocationPercent) ?? 100)) / 100);
  const buffer = gross * (Math.min(60, Math.max(0, Number(ceremonyAndBufferPercent) ?? 20)) / 100);
  const available = Math.max(0, gross - buffer);

  return {
    grossHoursPerSprint: round1(gross),
    reservedBufferHours: round1(buffer),
    availableDevHoursPerSprint: round1(available),
  };
}

function recalculateTeamCapacityFields(capacityInput) {
  const workingDaysPerSprint = Math.max(1, Number(capacityInput.workingDaysPerSprint) || 10);
  const workingHoursPerDay = Math.max(1, Number(capacityInput.workingHoursPerDay) || 6);
  const ceremonyAndBufferPercent = Math.min(
    60,
    Math.max(0, Number(capacityInput.ceremonyAndBufferPercent ?? 20))
  );

  const roleCapacities = (capacityInput.roleCapacities || []).map((rc) => {
    const computed = computeRoleCapacityHours({
      headcount: rc.headcount,
      workingDaysPerSprint,
      workingHoursPerDay,
      allocationPercent: rc.allocationPercent ?? 100,
      ceremonyAndBufferPercent,
    });
    return {
      ...rc,
      headcount: Number(rc.headcount) || 0,
      allocationPercent: Number(rc.allocationPercent ?? 100),
      ...computed,
    };
  });

  const totalGrossHoursPerSprint = round1(
    roleCapacities.reduce((s, r) => s + r.grossHoursPerSprint, 0)
  );
  const totalReservedBufferHours = round1(
    roleCapacities.reduce((s, r) => s + r.reservedBufferHours, 0)
  );
  const totalAvailableDevHoursPerSprint = round1(
    roleCapacities.reduce((s, r) => s + r.availableDevHoursPerSprint, 0)
  );

  return {
    ...capacityInput,
    workingDaysPerSprint,
    workingHoursPerDay,
    ceremonyAndBufferPercent,
    roleCapacities,
    totalGrossHoursPerSprint,
    totalReservedBufferHours,
    totalAvailableDevHoursPerSprint,
  };
}

function classifyUtilization(utilizationPercent, assignedHours, availableHours) {
  if (availableHours <= 0) {
    return assignedHours > 0 ? 'missing_capacity' : 'no_capacity';
  }
  if (utilizationPercent > 100) return 'overloaded';
  if (utilizationPercent >= 60) return 'balanced';
  return 'underutilized';
}

function computeUtilizationPercent(assignedHours, availableHours) {
  if (!availableHours || availableHours <= 0) {
    return assignedHours > 0 ? null : 0;
  }
  return round1((assignedHours / availableHours) * 100);
}

/**
 * Computes comprehensive workload analytics per Sprint, per Team Role, and per Actual Project Member.
 */
function computeWorkloadSummary({ sprints = [], tasks = [], teamCapacity = null, members = [] }) {
  const activeTasks = tasks.filter((t) => t.approvalStatus !== 'rejected');
  const totalAvailablePerSprint = Number(teamCapacity?.totalAvailableDevHoursPerSprint) || 0;
  const roleCaps = teamCapacity?.roleCapacities || [];

  const roleCapByName = new Map();
  for (const rc of roleCaps) {
    roleCapByName.set(rc.roleName.trim().toLowerCase(), rc);
  }

  const memberById = new Map();
  for (const m of members) {
    const uid = String(m.userId?._id || m.userId);
    memberById.set(uid, {
      userId: uid,
      name: m.userId?.name || 'Member',
      email: m.userId?.email || '',
      role: m.role,
    });
  }

  const sprintSummaries = sprints.map((sp) => {
    const spTasks = activeTasks.filter((t) => String(t.sprintId) === String(sp._id));
    const assignedHours = round1(spTasks.reduce((s, t) => s + (Number(t.estimatedHours) || 0), 0));
    const availableHours = round1(
      sp.estimatedCapacityHours > 0 ? sp.estimatedCapacityHours : totalAvailablePerSprint
    );
    const utilizationPercent = computeUtilizationPercent(assignedHours, availableHours);
    const status = classifyUtilization(utilizationPercent, assignedHours, availableHours);

    const unassignedTasks = spTasks.filter((t) => !t.assigneeId);

    // Role breakdown within sprint
    const roleMap = new Map();
    for (const rc of roleCaps) {
      roleMap.set(rc.roleName, {
        roleName: rc.roleName,
        category: rc.category,
        availableHours: rc.availableDevHoursPerSprint,
        assignedHours: 0,
        taskCount: 0,
      });
    }
    for (const t of spTasks) {
      const rName = t.recommendedTeamRole || 'Unclassified';
      if (!roleMap.has(rName)) {
        const matched = roleCapByName.get(rName.toLowerCase());
        roleMap.set(rName, {
          roleName: rName,
          category: matched?.category || 'other',
          availableHours: matched?.availableDevHoursPerSprint || 0,
          assignedHours: 0,
          taskCount: 0,
        });
      }
      const entry = roleMap.get(rName);
      entry.assignedHours = round1(entry.assignedHours + (Number(t.estimatedHours) || 0));
      entry.taskCount += 1;
    }

    const byRole = Array.from(roleMap.values()).map((r) => {
      const util = computeUtilizationPercent(r.assignedHours, r.availableHours);
      return {
        ...r,
        remainingHours: round1(Math.max(0, r.availableHours - r.assignedHours)),
        utilizationPercent: util,
        status: classifyUtilization(util, r.assignedHours, r.availableHours),
      };
    });

    // Member breakdown within sprint
    const memberMap = new Map();
    for (const m of memberById.values()) {
      memberMap.set(m.userId, {
        ...m,
        assignedHours: 0,
        taskCount: 0,
      });
    }
    for (const t of spTasks) {
      if (!t.assigneeId) continue;
      const uid = String(t.assigneeId?._id || t.assigneeId);
      if (!memberMap.has(uid)) {
        memberMap.set(uid, {
          userId: uid,
          name: t.assigneeId?.name || 'Member',
          email: t.assigneeId?.email || '',
          role: 'member',
          assignedHours: 0,
          taskCount: 0,
        });
      }
      const mEntry = memberMap.get(uid);
      mEntry.assignedHours = round1(mEntry.assignedHours + (Number(t.estimatedHours) || 0));
      mEntry.taskCount += 1;
    }

    const perPersonBaselineHours =
      teamCapacity?.workingDaysPerSprint && teamCapacity?.workingHoursPerDay
        ? round1(
            teamCapacity.workingDaysPerSprint *
              teamCapacity.workingHoursPerDay *
              (1 - (teamCapacity.ceremonyAndBufferPercent ?? 20) / 100)
          )
        : 0;

    const byMember = Array.from(memberMap.values()).map((m) => {
      const util = computeUtilizationPercent(m.assignedHours, perPersonBaselineHours);
      return {
        ...m,
        availableHours: perPersonBaselineHours,
        remainingHours: round1(Math.max(0, perPersonBaselineHours - m.assignedHours)),
        utilizationPercent: util,
        status: classifyUtilization(util, m.assignedHours, perPersonBaselineHours),
      };
    });

    return {
      sprintId: sp._id,
      sprintNumber: sp.sprintNumber,
      code: sp.code,
      name: sp.name,
      totalStoryPoints: sp.totalStoryPoints || 0,
      estimatedCapacityPoints: sp.estimatedCapacityPoints || 0,
      availableHours,
      assignedHours,
      remainingHours: round1(Math.max(0, availableHours - assignedHours)),
      totalTasks: spTasks.length,
      unassignedTasksCount: unassignedTasks.length,
      unassignedHours: round1(
        unassignedTasks.reduce((s, t) => s + (Number(t.estimatedHours) || 0), 0)
      ),
      utilizationPercent,
      status,
      byRole,
      byMember,
    };
  });

  // Aggregate across all planned/active sprints
  const nonCancelledSprints = sprintSummaries.filter((s) => {
    const orig = sprints.find((x) => String(x._id) === String(s.sprintId));
    return orig?.executionStatus !== 'cancelled';
  });
  const totalAvailableHours = round1(
    nonCancelledSprints.reduce((s, sp) => s + sp.availableHours, 0)
  );
  const totalAssignedHours = round1(
    nonCancelledSprints.reduce((s, sp) => s + sp.assignedHours, 0)
  );
  const overallUtilizationPercent = computeUtilizationPercent(
    totalAssignedHours,
    totalAvailableHours
  );

  // Aggregate by role across all sprints
  const aggRoleMap = new Map();
  for (const sp of nonCancelledSprints) {
    for (const r of sp.byRole) {
      if (!aggRoleMap.has(r.roleName)) {
        aggRoleMap.set(r.roleName, {
          roleName: r.roleName,
          category: r.category,
          availableHours: 0,
          assignedHours: 0,
          taskCount: 0,
        });
      }
      const agg = aggRoleMap.get(r.roleName);
      agg.availableHours = round1(agg.availableHours + r.availableHours);
      agg.assignedHours = round1(agg.assignedHours + r.assignedHours);
      agg.taskCount += r.taskCount;
    }
  }
  const roleWorkload = Array.from(aggRoleMap.values()).map((r) => {
    const util = computeUtilizationPercent(r.assignedHours, r.availableHours);
    return {
      ...r,
      remainingHours: round1(Math.max(0, r.availableHours - r.assignedHours)),
      utilizationPercent: util,
      status: classifyUtilization(util, r.assignedHours, r.availableHours),
    };
  });

  // Advisory rebalancing recommendations
  const recommendations = [];
  for (const sp of nonCancelledSprints) {
    if (sp.status === 'overloaded') {
      recommendations.push({
        type: 'rebalance_sprint',
        severity: 'high',
        sprintNumber: sp.sprintNumber,
        message: `${sp.code} (${sp.name}) is overloaded at ${sp.utilizationPercent}% (${sp.assignedHours}h assigned vs ${sp.availableHours}h available). Consider moving lower-priority tasks/stories to a later sprint or extending sprint plan duration.`,
      });
    }
    if (sp.totalStoryPoints > sp.estimatedCapacityPoints && sp.estimatedCapacityPoints > 0) {
      recommendations.push({
        type: 'adjust_sprint_scope',
        severity: 'medium',
        sprintNumber: sp.sprintNumber,
        message: `${sp.code} commits ${sp.totalStoryPoints} story points vs ${sp.estimatedCapacityPoints} suggested capacity points. Consider splitting large stories or adjusting sprint scope.`,
      });
    }
    for (const r of sp.byRole) {
      if (r.status === 'overloaded') {
        recommendations.push({
          type: 'rebalance_role',
          severity: 'medium',
          sprintNumber: sp.sprintNumber,
          roleName: r.roleName,
          message: `Role "${r.roleName}" in ${sp.code} is overloaded at ${r.utilizationPercent}% (${r.assignedHours}h / ${r.availableHours}h). Reassign tasks or move stories to another sprint.`,
        });
      }
    }
  }

  return {
    overall: {
      totalAvailableHours,
      totalAssignedHours,
      remainingHours: round1(Math.max(0, totalAvailableHours - totalAssignedHours)),
      totalTasks: activeTasks.length,
      unassignedTasksCount: activeTasks.filter((t) => !t.assigneeId).length,
      utilizationPercent: overallUtilizationPercent,
      status: classifyUtilization(overallUtilizationPercent, totalAssignedHours, totalAvailableHours),
    },
    sprints: sprintSummaries,
    roleWorkload,
    overloadedRoles: roleWorkload.filter((r) => r.status === 'overloaded'),
    underutilizedRoles: roleWorkload.filter((r) => r.status === 'underutilized'),
    recommendations,
  };
}

module.exports = {
  round1,
  computeRoleCapacityHours,
  recalculateTeamCapacityFields,
  computeUtilizationPercent,
  classifyUtilization,
  computeWorkloadSummary,
};
