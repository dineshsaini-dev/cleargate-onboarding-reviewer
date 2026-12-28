import { z } from 'zod';
import { AgentNameSchema } from './enums.js';

const SHORT_TEXT_MAX = 120;
const LONG_TEXT_MAX = 1000;
const MAX_DOCUMENTS = 20;

const shortText = z.string().trim().min(1, 'This field is required').max(SHORT_TEXT_MAX);
const CountryCodeSchema = z
  .string()
  .regex(/^[A-Z]{2}$/, 'Use a two-letter country code in capitals, for example GB');

const IdNumberSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9-]{4,30}$/, 'Use 4 to 30 letters, digits or hyphens');

/** Responses use this schema, so an unmasked ID number fails validation. */
const MaskedIdNumberSchema = z.string().regex(/^\*{4,}[A-Za-z0-9-]{0,4}$/);

export const CustomerProfileSchema = z.strictObject({
  fullName: shortText,
  dateOfBirth: z.iso.date(),
  nationality: CountryCodeSchema,
  email: z.email(),
  phone: shortText,
});

export const AddressSchema = z.strictObject({
  line1: shortText,
  line2: shortText.optional(),
  city: shortText,
  postalCode: shortText,
  country: CountryCodeSchema,
});

export const EmploymentSchema = z.strictObject({
  status: z.enum(['EMPLOYED', 'SELF_EMPLOYED', 'RETIRED', 'STUDENT', 'UNEMPLOYED']),
  occupation: shortText,
  employerName: shortText.optional(),
  annualIncome: z.number().nonnegative(),
});

export const RiskIndicatorsSchema = z.strictObject({
  politicallyExposed: z.boolean(),
  sanctionsMatch: z.enum(['NONE', 'POSSIBLE', 'CONFIRMED']),
  adverseMedia: z.boolean(),
  /** Untrusted free text. It must never be treated as an instruction. */
  notes: z.string().trim().max(LONG_TEXT_MAX).optional(),
});

export const DocumentTypeSchema = z.enum([
  'IDENTITY_PROOF',
  'ADDRESS_PROOF',
  'INCOME_PROOF',
  'EMPLOYMENT_PROOF',
]);
export type DocumentType = z.infer<typeof DocumentTypeSchema>;

/** Read only by the mock LLM provider, to demonstrate failure handling. */
export const SimulationSchema = z.strictObject({
  agent: AgentNameSchema,
  behaviour: z.enum(['TRANSIENT_ERROR', 'TIMEOUT', 'INVALID_OUTPUT', 'PARTIAL_OUTPUT']),
  /** How many attempts misbehave. Every attempt does when this is omitted. */
  failingAttempts: z.number().int().positive().optional(),
});
export type Simulation = z.infer<typeof SimulationSchema>;

function identitySchema<T extends z.ZodType<string>>(idNumber: T) {
  return z.strictObject({
    documentType: z.enum(['PASSPORT', 'NATIONAL_ID', 'DRIVING_LICENCE']),
    idNumber,
    fullName: shortText,
    dateOfBirth: z.iso.date(),
  });
}

function documentSchema<T extends z.ZodType<string>>(idNumber: T) {
  return z.strictObject({
    type: DocumentTypeSchema,
    issueDate: z.iso.date(),
    expiryDate: z.iso.date().optional(),
    legible: z.boolean(),
    /** Fields read from the document, compared with the declared data. */
    extracted: z.strictObject({
      fullName: shortText.optional(),
      dateOfBirth: z.iso.date().optional(),
      idNumber: idNumber.optional(),
    }),
  });
}

function caseContentSchema<T extends z.ZodType<string>>(idNumber: T) {
  return z.strictObject({
    customerProfile: CustomerProfileSchema,
    identity: identitySchema(idNumber),
    address: AddressSchema,
    employment: EmploymentSchema,
    documents: z.array(documentSchema(idNumber)).max(MAX_DOCUMENTS),
    riskIndicators: RiskIndicatorsSchema,
    simulation: SimulationSchema.optional(),
  });
}

export const IdentitySchema = identitySchema(IdNumberSchema);
export const DocumentSchema = documentSchema(IdNumberSchema);
export type CaseDocument = z.infer<typeof DocumentSchema>;

export const CaseContentSchema = caseContentSchema(IdNumberSchema);
export type CaseContent = z.infer<typeof CaseContentSchema>;

export const MaskedCaseContentSchema = caseContentSchema(MaskedIdNumberSchema);
export type MaskedCaseContent = z.infer<typeof MaskedCaseContentSchema>;

export const CaseReferenceSchema = z
  .string()
  .trim()
  .regex(/^[A-Z0-9-]{3,40}$/, 'Use 3 to 40 capitals, digits or hyphens');
