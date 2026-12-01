"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PlanBoard } from "@/features/plan/components/PlanBoard";
import { PlanChat } from "@/features/agent/components/PlanChat";
import { acceptAgentAction, askAgentAction, rejectAgentAction } from "@/features/agent/actions";
import { announceHistory, dropHistoryLine } from "@/features/plan/components/PlanHistory";
import { agentContent } from "@/lib/content/agent";
import type { AgentMessageView } from "@/lib/services/agentService";
import type { PlanRoadItem, PlanTaskView } from "@/lib/services/planService";
import type { Proposal } from "@/lib/validators/agent";

interface ObjectiveRoadProps {
  objectiveId: string;
  items: PlanRoadItem[];
  messages: AgentMessageView[];
  targetDate: string;
  locked: boolean;
}

interface AcceptedProposal {
  proposal: Proposal;
  stages: Map<string, number>;
  milestones: Map<string, number>;
  historyIds: string[];
}

/** Counts stage or milestone names already on the road. */
function nameCount(items: PlanRoadItem[], kind: "stage" | "milestone"): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    if (item.kind !== kind) continue;
    const name = item.kind === "stage" ? item.stage.name : item.milestone.name;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return counts;
}

/** True when the saved road includes every name the proposal added. */
function covers(items: PlanRoadItem[], accepted: AcceptedProposal): boolean {
  const stages = nameCount(items, "stage");
  const milestones = nameCount(items, "milestone");
  const stageNeed = new Map<string, number>();
  const milestoneNeed = new Map<string, number>();
  for (const stage of accepted.proposal.stages) {
    stageNeed.set(stage.name, (stageNeed.get(stage.name) ?? 0) + 1);
  }
  for (const milestone of accepted.proposal.milestones) {
    milestoneNeed.set(milestone.name, (milestoneNeed.get(milestone.name) ?? 0) + 1);
  }
  for (const [name, extra] of stageNeed) {
    if ((stages.get(name) ?? 0) < (accepted.stages.get(name) ?? 0) + extra) return false;
  }
  for (const [name, extra] of milestoneNeed) {
    if ((milestones.get(name) ?? 0) < (accepted.milestones.get(name) ?? 0) + extra) return false;
  }
  return true;
}

/** A leaf task preview. It is not saved until the proposal is accepted. */
function previewTask(id: string, name: string): PlanTaskView {
  return { id, name, done: false, weight: 1, progress: null, dependsOn: [], subtasks: [] };
}

/** Inserts an unsaved proposal where it will land. Pending rows are not stored. */
function previewRoad(road: PlanRoadItem[], proposal: Proposal, targetDate: string): PlanRoadItem[] {
  const next = road.filter((item) => !item.id.startsWith("pending-"));
    proposal.stages.forEach((stage, stageIndex) => {
    if (stage.tasksOnly) {
      const hostIndex = next.findIndex((item) => item.kind === "stage" && item.stage.name === stage.name);
      const host = next[hostIndex];
      if (host?.kind === "stage") {
        next[hostIndex] = {
          ...host,
          stage: {
            ...host.stage,
            tasks: [
              ...host.stage.tasks,
              ...stage.tasks.map((task, taskIndex) =>
                previewTask(`pending-task-${stageIndex}-${taskIndex}`, task.name),
              ),
            ],
          },
        };
        return;
      }
    }
    const row: PlanRoadItem = {
      id: `pending-stage-${stageIndex}`,
      kind: "stage",
      stage: {
        id: `pending-stage-${stageIndex}`,
        name: stage.name,
        progress: null,
        tasks: stage.tasks.map((task, taskIndex) =>
          previewTask(`pending-task-${stageIndex}-${taskIndex}`, task.name),
        ),
      },
    };
    const anchor = stage.beforeStageName
      ? next.findIndex((item) => item.kind === "stage" && item.stage.name === stage.beforeStageName)
      : stage.beforeMilestoneName
        ? next.findIndex(
            (item) => item.kind === "milestone" && item.milestone.name === stage.beforeMilestoneName,
          )
        : -1;
    if (anchor >= 0) next.splice(anchor, 0, row);
    else next.push(row);
  });
  proposal.milestones.forEach((milestone, index) => {
    const row: PlanRoadItem = {
      id: `pending-milestone-${index}`,
      kind: "milestone",
      milestone: {
        id: `pending-milestone-${index}`,
        name: milestone.name,
        status: "PENDIENTE",
        reached: false,
        cancelled: false,
        targetDate,
      },
    };
    let at = next.length;
    if (milestone.afterStageName) {
      for (let cursor = next.length - 1; cursor >= 0; cursor -= 1) {
        const item = next[cursor];
        if (item?.kind === "stage" && item.stage.name === milestone.afterStageName) {
          at = cursor + 1;
          break;
        }
      }
    }
    next.splice(at, 0, row);
  });
  return next;
}

/** Stable key so a server refresh replaces the chat only when it changed. */
function threadSignature(messages: AgentMessageView[]): string {
  return messages.map((message) => `${message.id}:${message.proposalState}`).join("|");
}

/** True when the saved thread matches the lines already on screen. */
function sameThread(local: AgentMessageView[], remote: AgentMessageView[]): boolean {
  if (local.length !== remote.length) return false;
  return local.every((message, index) => {
    const other = remote[index];
    return Boolean(other && other.id === message.id && other.proposalState === message.proposalState);
  });
}

/** The road, plus a side chat whose proposals are saved only after they are accepted. */
export function ObjectiveRoad({ objectiveId, items, messages, targetDate, locked }: ObjectiveRoadProps) {
  const router = useRouter();
  const [road, setRoad] = useState(items);
  const [thread, setThread] = useState(messages);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const accepted = useRef<AcceptedProposal | null>(null);
  const ahead = useRef(false);
  const threadRef = useRef(thread);
  threadRef.current = thread;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const signature = threadSignature(messages);

  useEffect(() => {
    if (accepted.current && covers(items, accepted.current)) accepted.current = null;
    if (!accepted.current) setRoad(items);
  }, [items]);

  useEffect(() => {
    if (ahead.current && !sameThread(threadRef.current, messages)) return;
    ahead.current = false;
    setThread(messages);
  }, [signature, messages]);

  /** Shows the line at once, then stores the reply. */
  async function send() {
    const text = draft.trim();
    if (!text || sending) return;
    ahead.current = true;
    setSending(true);
    setError(null);
    setDraft("");
    setThread((current) => [
      ...current,
      { id: `pending-user-${current.length}`, role: "user", body: text, proposal: null, proposalState: "none" },
    ]);
    const result = await askAgentAction(objectiveId, text);
    setSending(false);
    setThread(result.messages);
    if (!result.ok) setError(agentContent.errors.ask);
  }

  /** Marks the proposal declined before the server confirms it. */
  async function reject(messageId: string) {
    if (decidingId) return;
    const previous = thread;
    ahead.current = true;
    setDecidingId(messageId);
    setError(null);
    setThread((current) =>
      current.map((message) =>
        message.id === messageId ? { ...message, proposalState: "rejected" } : message,
      ),
    );
    const saved = await rejectAgentAction(objectiveId, messageId);
    setDecidingId(null);
    if (!saved) {
      setThread(previous);
      setError(agentContent.errors.decide);
    }
  }

  /** Shows the proposal on the road, then saves the line that was accepted. */
  async function accept(messageId: string) {
    const message = thread.find((item) => item.id === messageId);
    if (!message?.proposal || decidingId) return;
    const pending = message.proposal;
    const historyIds = [
      ...pending.stages.map((stage) => announceHistory("ALCANCE_SUMADO", stage.name)),
      ...pending.stages.flatMap((stage) => stage.tasks.map((task) => announceHistory("ALCANCE_SUMADO", task.name))),
      ...pending.milestones.map((milestone) => announceHistory("ALCANCE_SUMADO", milestone.name)),
    ];
    accepted.current = {
      proposal: pending,
      stages: nameCount(itemsRef.current, "stage"),
      milestones: nameCount(itemsRef.current, "milestone"),
      historyIds,
    };
    const previousRoad = road;
    const previousThread = thread;
    ahead.current = true;
    setDecidingId(messageId);
    setError(null);
    setThread((current) =>
      current.map((item) => (item.id === messageId ? { ...item, proposalState: "accepted" } : item)),
    );
    setRoad(previewRoad(road, pending, targetDate));
    const result = await acceptAgentAction(objectiveId, messageId);
    setDecidingId(null);
    if (!result.ok && result.error !== "partial") {
      accepted.current = null;
      historyIds.forEach((id) => dropHistoryLine(id));
      setRoad(previousRoad);
      setThread(previousThread);
      setError(agentContent.errors.save);
      return;
    }
    if (!result.ok) setError(agentContent.errors.partial);
    router.refresh();
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-6">
      {locked ? null : (
        <PlanChat
          open={open}
          messages={thread}
          draft={draft}
          sending={sending}
          decidingId={decidingId}
          error={error}
          targetDate={targetDate}
          onOpen={() => setOpen(true)}
          onClose={() => setOpen(false)}
          onDraft={setDraft}
          onSend={() => void send()}
          onAccept={(messageId) => void accept(messageId)}
          onReject={(messageId) => void reject(messageId)}
        />
      )}
      <PlanBoard objectiveId={objectiveId} items={road} locked={locked} />
    </div>
  );
}
