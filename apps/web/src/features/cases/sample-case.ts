import type { CreateCaseRequest } from '@cleargate/contracts';

const MS_PER_DAY = 86_400_000;

function daysFromToday(days: number): string {
  return new Date(Date.now() + days * MS_PER_DAY).toISOString().slice(0, 10);
}

/** A clean synthetic case. Its dates follow today, so a downloaded sample is valid. */
export function buildSampleCase(): CreateCaseRequest {
  const person = { fullName: 'Jonas Example', dateOfBirth: '1991-02-17' };
  const idNumber = 'SYNTH200001';
  return {
    customerProfile: {
      ...person,
      nationality: 'GB',
      email: 'jonas.example@example.com',
      phone: '+44 20 7946 0123',
    },
    identity: { documentType: 'PASSPORT', idNumber, ...person },
    address: { line1: '8 Sample Lane', city: 'Leeds', postalCode: 'ZZ2 2ZZ', country: 'GB' },
    employment: {
      status: 'EMPLOYED',
      occupation: 'Accountant',
      employerName: 'Example Accounts Ltd',
      annualIncome: 47_000,
    },
    documents: [
      {
        type: 'IDENTITY_PROOF',
        issueDate: daysFromToday(-700),
        expiryDate: daysFromToday(2_900),
        legible: true,
        extracted: { ...person, idNumber },
      },
      {
        type: 'ADDRESS_PROOF',
        issueDate: daysFromToday(-20),
        legible: true,
        extracted: { fullName: person.fullName },
      },
      {
        type: 'EMPLOYMENT_PROOF',
        issueDate: daysFromToday(-15),
        legible: true,
        extracted: { fullName: person.fullName },
      },
    ],
    riskIndicators: { politicallyExposed: false, sanctionsMatch: 'NONE', adverseMedia: false },
  };
}
