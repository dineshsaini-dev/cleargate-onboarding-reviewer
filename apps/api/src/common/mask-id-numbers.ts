import {
  type CaseContent,
  type MaskedCaseContent,
  MaskedCaseContentSchema,
} from '@cleargate/contracts';

const MASK = '****';
const VISIBLE_CHARACTERS = 4;
const MIN_LENGTH_TO_SHOW_ANY = 9;

function maskIdNumber(idNumber: string): string {
  const visible = idNumber.length >= MIN_LENGTH_TO_SHOW_ANY ? idNumber.slice(-VISIBLE_CHARACTERS) : '';
  return `${MASK}${visible}`;
}

/** Serialises a value with every `idNumber` field masked, at any depth. */
export function stringifyMasked(value: unknown): string {
  return JSON.stringify(value, (key, field: unknown) =>
    key === 'idNumber' && typeof field === 'string' ? maskIdNumber(field) : field,
  );
}

export function maskCaseContent(content: CaseContent): MaskedCaseContent {
  return MaskedCaseContentSchema.parse(JSON.parse(stringifyMasked(content)));
}
