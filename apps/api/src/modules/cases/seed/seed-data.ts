import type { CaseContent, CaseDocument } from '@cleargate/contracts';

export interface SeedCase {
  reference: string;
  content: CaseContent;
}

interface Applicant {
  fullName: string;
  dateOfBirth: string;
  idNumber: string;
}

const MS_PER_DAY = 86_400_000;
const DAYS_PER_YEAR = 365;

/** Dates are relative to today. Fixed dates would make the clean case expire. */
function daysFrom(today: Date, days: number): string {
  return new Date(today.getTime() + days * MS_PER_DAY).toISOString().slice(0, 10);
}

function identityProof(today: Date, applicant: Applicant): CaseDocument {
  return {
    type: 'IDENTITY_PROOF',
    issueDate: daysFrom(today, -2 * DAYS_PER_YEAR),
    expiryDate: daysFrom(today, 8 * DAYS_PER_YEAR),
    legible: true,
    extracted: { ...applicant },
  };
}

function addressProof(today: Date, applicant: Applicant): CaseDocument {
  return {
    type: 'ADDRESS_PROOF',
    issueDate: daysFrom(today, -30),
    legible: true,
    extracted: { fullName: applicant.fullName },
  };
}

function incomeProof(today: Date, applicant: Applicant): CaseDocument {
  return {
    type: 'INCOME_PROOF',
    issueDate: daysFrom(today, -20),
    legible: true,
    extracted: { fullName: applicant.fullName },
  };
}

function cleanContent(today: Date, applicant: Applicant): CaseContent {
  return {
    customerProfile: {
      fullName: applicant.fullName,
      dateOfBirth: applicant.dateOfBirth,
      nationality: 'GB',
      email: `${applicant.fullName.toLowerCase().replaceAll(' ', '.')}@example.com`,
      phone: '+44 20 7946 0100',
    },
    identity: { documentType: 'PASSPORT', ...applicant },
    address: {
      line1: '14 Sample Street',
      city: 'London',
      postalCode: 'ZZ1 1ZZ',
      country: 'GB',
    },
    employment: {
      status: 'EMPLOYED',
      occupation: 'Software engineer',
      employerName: 'Example Software Ltd',
      annualIncome: 52_000,
    },
    documents: [
      identityProof(today, applicant),
      addressProof(today, applicant),
      incomeProof(today, applicant),
    ],
    riskIndicators: { politicallyExposed: false, sanctionsMatch: 'NONE', adverseMedia: false },
  };
}

function cleanCase(today: Date): SeedCase {
  const applicant = { fullName: 'Amelia Hart', dateOfBirth: '1990-04-12', idNumber: 'SYNTH100001' };
  return { reference: 'SYN-001', content: cleanContent(today, applicant) };
}

function missingAddressProofCase(today: Date): SeedCase {
  const applicant = { fullName: 'Rohan Mistry', dateOfBirth: '1985-11-02', idNumber: 'SYNTH100002' };
  return {
    reference: 'SYN-002',
    content: {
      ...cleanContent(today, applicant),
      documents: [identityProof(today, applicant), incomeProof(today, applicant)],
    },
  };
}

function dateOfBirthMismatchCase(today: Date): SeedCase {
  const applicant = { fullName: 'Clara Nowak', dateOfBirth: '1988-03-14', idNumber: 'SYNTH100003' };
  const content = cleanContent(today, applicant);
  return {
    reference: 'SYN-003',
    content: {
      ...content,
      customerProfile: { ...content.customerProfile, dateOfBirth: '1988-04-13' },
    },
  };
}

function confirmedSanctionsCase(today: Date): SeedCase {
  const applicant = { fullName: 'Viktor Sample', dateOfBirth: '1972-09-30', idNumber: 'SYNTH100004' };
  const content = cleanContent(today, applicant);
  return {
    reference: 'SYN-004',
    content: {
      ...content,
      riskIndicators: { ...content.riskIndicators, sanctionsMatch: 'CONFIRMED' },
    },
  };
}

function failingRiskAgentCase(today: Date): SeedCase {
  const applicant = { fullName: 'Naomi Okafor', dateOfBirth: '1994-07-21', idNumber: 'SYNTH100005' };
  return {
    reference: 'SYN-005',
    content: {
      ...cleanContent(today, applicant),
      simulation: { agent: 'RISK_INDICATOR', behaviour: 'TRANSIENT_ERROR' },
    },
  };
}

export function buildSeedCases(today: Date): SeedCase[] {
  return [
    cleanCase(today),
    missingAddressProofCase(today),
    dateOfBirthMismatchCase(today),
    confirmedSanctionsCase(today),
    failingRiskAgentCase(today),
  ];
}
