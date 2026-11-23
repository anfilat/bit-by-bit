import type { CustomEntry } from '@earendil-works/pi-coding-agent';
import type {
  PiReadonlySessionManager,
  BitByBitState,
  BitByBitInitData,
  BitByBitEntryData,
  PiSessionTreeNode,
} from './types.js';
import { ENTRY_TYPE } from './constants.js';
import { groupKey } from './task-group.js';
import { findBranchInSubtree, findTaskByLeaf } from './branching.js';

export function reconstructState(sm: PiReadonlySessionManager): BitByBitState | null {
  const entries = sm.getEntries();

  // Find last init entry (and its index)
  let initData: BitByBitInitData | null = null;
  let lastInitIndex = -1;
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    if (e.type === 'custom' && e.customType === ENTRY_TYPE.INIT) {
      const d = e.data as BitByBitInitData;
      if (d && typeof d.rootEntryId === 'string' && Array.isArray(d.tasks)) {
        initData = d;
        lastInitIndex = i;
      }
      break;
    }
  }
  if (!initData) return null;

  const { rootEntryId, tasks } = initData;

  // Apply done/undone/off/resume entries after the last init for this rootEntryId
  let active = true;
  for (let i = lastInitIndex + 1; i < entries.length; i++) {
    const e = entries[i];
    if (e.type !== 'custom') continue;
    const ce = e as CustomEntry;
    const data = ce.data as BitByBitEntryData | undefined;
    if (data?.rootEntryId !== rootEntryId) continue;

    switch (ce.customType) {
      case ENTRY_TYPE.DONE:
        if (data.taskIndex !== undefined && data.taskIndex >= 0 && data.taskIndex < tasks.length)
          tasks[data.taskIndex].done = true;
        break;
      case ENTRY_TYPE.UNDONE:
        if (data.taskIndex !== undefined && data.taskIndex >= 0 && data.taskIndex < tasks.length)
          tasks[data.taskIndex].done = false;
        break;
      case ENTRY_TYPE.OFF:
        active = false;
        break;
      case ENTRY_TYPE.RESUME:
        active = true;
        break;
    }
  }

  // Compute branchLeafId / groupBranchLeafIds by traversing tree children of rootEntryId
  const groupBranchLeafIds = new Map<string, string>();
  const rootChildren = findTreeNode(sm.getTree(), rootEntryId)?.children ?? [];
  for (const child of rootChildren) {
    const result = findBranchInSubtree(child, rootEntryId);
    if (!result) continue;

    const inBounds = (i: number) => i >= 0 && i < tasks.length;
    if (result.taskIndexes.length === 1 && inBounds(result.taskIndexes[0])) {
      tasks[result.taskIndexes[0]].branchLeafId = result.leafId;
    } else if (result.taskIndexes.every(inBounds)) {
      groupBranchLeafIds.set(groupKey(result.taskIndexes), result.leafId);
    }
  }

  // Compute currentTaskIndexes and insideBbb from the current leaf
  const state: BitByBitState = {
    initialized: true,
    active,
    insideBbb: false,
    skipSessionTree: false,
    rootEntryId,
    source: initData.source,
    currentTaskIndexes: [],
    tasks,
    groupBranchLeafIds,
  };

  const currentLeafId = sm.getLeafId();
  if (currentLeafId) {
    const taskOnCurrentBranch = findTaskByLeaf(state, currentLeafId, sm);
    if (taskOnCurrentBranch !== null) {
      state.insideBbb = true;
      state.currentTaskIndexes = taskOnCurrentBranch;
    }
  }

  return state;
}

/** Find a tree node by entry id, searching depth-first. */
function findTreeNode(nodes: PiSessionTreeNode[], targetId: string): PiSessionTreeNode | null {
  for (const node of nodes) {
    if (node.entry.id === targetId) return node;
    const found = findTreeNode(node.children, targetId);
    if (found) return found;
  }
  return null;
}
