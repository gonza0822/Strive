import { z } from "zod";
import { metricKinds } from "@/lib/validators/metric";
import { resourceKinds, resourceTargets } from "@/lib/validators/resource";

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const itemName = z.string().trim().min(1).max(120);

const taskProposalSchema = z
  .object({
    name: itemName,
  })
  .strict();

const stageProposalSchema = z
  .object({
    name: itemName,
    tasks: z.array(taskProposalSchema).min(1).max(8),
    beforeStageName: z
      .string()
      .trim()
      .max(120)
      .nullish()
      .transform((value) => (value ? value : undefined)),
    beforeMilestoneName: z
      .string()
      .trim()
      .max(120)
      .nullish()
      .transform((value) => (value ? value : undefined)),
    tasksOnly: z
      .boolean()
      .nullish()
      .transform((value) => (value ? true : undefined)),
  })
  .strict();

const milestoneProposalSchema = z
  .object({
    name: itemName,
    afterStageName: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((value) => (value ? value : undefined)),
  })
  .strict();

const metricValue = z.number().finite().min(-1_000_000_000).max(1_000_000_000);

const metricProposalSchema = z
  .object({
    name: itemName,
    kind: z.enum(metricKinds),
    unit: z
      .string()
      .trim()
      .max(16)
      .nullish()
      .transform((value) => (value ? value : undefined)),
    currentValue: metricValue,
    targetValue: metricValue,
    successCriterion: z.boolean().optional().default(false),
  })
  .strict();

const resourceProposalSchema = z
  .object({
    name: itemName,
    kind: z.enum(resourceKinds),
    place: z.enum(resourceTargets),
    placeName: z
      .string()
      .trim()
      .max(120)
      .nullish()
      .transform((value) => (value ? value : undefined)),
  })
  .strict();

export const proposalSchema = z
  .object({
    stages: z.array(stageProposalSchema).max(6),
    milestones: z.array(milestoneProposalSchema).max(4),
    resources: z.array(resourceProposalSchema).max(6).optional().default([]),
    metrics: z.array(metricProposalSchema).max(6).optional().default([]),
  })
  .strict();

/** What the model may return. Unknown fields are dropped before the reply is saved. */
export const agentReplyDraftSchema = z.object({
  onTopic: z.boolean(),
  reply: z.string().trim().min(1).max(800),
  stages: z.array(stageProposalSchema).max(6),
  milestones: z.array(milestoneProposalSchema).max(4),
  resources: z.array(resourceProposalSchema).max(6).optional().default([]),
  metrics: z.array(metricProposalSchema).max(6).optional().default([]),
});

export const agentAskSchema = z
  .object({
    objectiveId: objectId,
    prompt: z.string().trim().min(1).max(500),
  })
  .strict();

export const agentMessageSchema = z
  .object({
    objectiveId: objectId,
    messageId: objectId,
  })
  .strict();

export type Proposal = z.infer<typeof proposalSchema>;
