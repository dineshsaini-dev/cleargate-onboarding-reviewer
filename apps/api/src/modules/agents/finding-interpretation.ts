import { type Finding, FindingSchema } from '@cleargate/contracts';
import { z } from 'zod';
import { InvalidAgentOutputError } from './agent.js';

const EXPLANATION_MAX = 500;

export const FindingInterpretationSchema = z.strictObject({
  explanations: z.array(
    z.strictObject({ findingId: z.string(), explanation: z.string().min(1).max(EXPLANATION_MAX) }),
  ),
  additionalFindings: z.array(FindingSchema),
  missing: z.array(z.string().min(1)),
});
export type FindingInterpretation = z.infer<typeof FindingInterpretationSchema>;

/** Keeps every checked finding as it is. The LLM can only add an explanation or new findings. */
export function mergeFindings(facts: Finding[], interpretation: FindingInterpretation): Finding[] {
  const factIds = new Set(facts.map(({ id }) => id));
  const explanations = new Map(
    interpretation.explanations.map(({ findingId, explanation }) => [findingId, explanation]),
  );
  const unknownIds = [...explanations.keys()].filter((id) => !factIds.has(id));
  const reusedIds = interpretation.additionalFindings.filter(({ id }) => factIds.has(id));
  if (unknownIds.length > 0 || reusedIds.length > 0) {
    throw new InvalidAgentOutputError(
      'Explanations must use existing finding IDs, and additional findings must use new ones.',
    );
  }
  const explained = facts.map((fact) => {
    const explanation = explanations.get(fact.id);
    return explanation === undefined
      ? fact
      : { ...fact, rationale: `${fact.rationale} ${explanation}` };
  });
  return [...explained, ...interpretation.additionalFindings];
}
