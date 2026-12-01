"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import {
  acceptStoredProposal,
  rejectStoredProposal,
  replyInThread,
  type AgentAcceptResult,
  type AgentReplyResult,
} from "@/lib/services/agentService";
import { agentAskSchema, agentMessageSchema } from "@/lib/validators/agent";

/** Requires a signed-in user id. */
async function requireUserId(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/login");
  return userId;
}

/** Refreshes the plan and the objective list after an accepted proposal. */
function revalidatePlan(objectiveId: string) {
  revalidatePath(`/objetivos/${objectiveId}`);
  revalidatePath("/objetivos");
  revalidatePath("/");
}

/** Adds the person's line and the agent's reply. The plan stays as it is. */
export async function askAgentAction(objectiveId: string, prompt: string): Promise<AgentReplyResult> {
  const userId = await requireUserId();
  const parsed = agentAskSchema.safeParse({ objectiveId, prompt });
  if (!parsed.success) return { ok: false, error: "ask", messages: [] };
  return replyInThread(userId, parsed.data.objectiveId, parsed.data.prompt);
}

/** Writes the proposal from that chat line onto the plan. */
export async function acceptAgentAction(objectiveId: string, messageId: string): Promise<AgentAcceptResult> {
  const userId = await requireUserId();
  const parsed = agentMessageSchema.safeParse({ objectiveId, messageId });
  if (!parsed.success) return { ok: false, error: "save" };
  const result = await acceptStoredProposal(userId, parsed.data.objectiveId, parsed.data.messageId);
  if (result.ok || result.error === "partial") revalidatePlan(parsed.data.objectiveId);
  return result;
}

/** Marks that chat proposal as declined. */
export async function rejectAgentAction(objectiveId: string, messageId: string): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = agentMessageSchema.safeParse({ objectiveId, messageId });
  if (!parsed.success) return false;
  revalidatePath(`/objetivos/${parsed.data.objectiveId}`);
  return rejectStoredProposal(userId, parsed.data.objectiveId, parsed.data.messageId);
}
