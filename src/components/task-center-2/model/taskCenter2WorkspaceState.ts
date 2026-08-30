import type {
  TaskCenter2Plan,
  TaskCenter2PlanNode,
  TaskCenter2WorkOrder,
} from './taskCenter2Model';

/** Keep historical plan versions visible in history, but never mix them into the current workflow. */
export function selectCurrentPlanWorkOrders(
  activePlan: TaskCenter2Plan | null,
  workOrders: TaskCenter2WorkOrder[],
): TaskCenter2WorkOrder[] {
  if (!activePlan) return workOrders;
  const activeNodeKeys = new Set(activePlan.nodes.map((node) => node.nodeKey));
  return workOrders.filter((workOrder) => (
    workOrder.planId === activePlan.planId
    && workOrder.planVersionId === activePlan.currentVersionId
    && activeNodeKeys.has(workOrder.nodeKey)
  ));
}

/** Select the next sequential node only after every earlier/dependent node is verified. */
export function selectReadyPlanNode(
  activePlan: TaskCenter2Plan | null,
  planWorkOrders: TaskCenter2WorkOrder[],
  blocked: boolean,
): TaskCenter2PlanNode | null {
  if (!activePlan || blocked) return null;
  return activePlan.nodes.find((node, nodeIndex) => (
    node.executable
    && !planWorkOrders.some((workOrder) => workOrder.nodeKey === node.nodeKey)
    && activePlan.nodes.slice(0, nodeIndex).every((previousNode) => planWorkOrders.some((workOrder) => (
      workOrder.nodeKey === previousNode.nodeKey && workOrder.status === 'VERIFIED'
    )))
    && node.dependsOn.every((dependencyKey) => planWorkOrders.some((workOrder) => (
      workOrder.nodeKey === dependencyKey && workOrder.status === 'VERIFIED'
    )))
  )) ?? null;
}
