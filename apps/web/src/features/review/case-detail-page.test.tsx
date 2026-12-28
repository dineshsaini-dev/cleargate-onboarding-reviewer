import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app.js';
import { finishedRun, reviewedCase } from '../../testing/run-fixtures.js';

const responses: Record<string, unknown> = {
  [`/api/cases/${reviewedCase.id}`]: reviewedCase,
  [`/api/runs/${finishedRun.id}`]: finishedRun,
};

const scrollIntoView = vi.fn();

describe('case detail', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', (path: string) => Promise.resolve(Response.json(responses[path])));
    // jsdom has no layout, so it does not implement scrolling.
    Element.prototype.scrollIntoView = scrollIntoView;
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('UI-01 shows the trace, the findings with evidence, and the outcome of a finished run', async () => {
    render(
      <MemoryRouter initialEntries={[`/cases/${reviewedCase.id}`]}>
        <App />
      </MemoryRouter>,
    );

    const outcomes = within(await screen.findByRole('region', { name: 'Outcome' }));
    expect(outcomes.getAllByText('Refer')).toHaveLength(2);
    expect(outcomes.getByText('Rejected')).toBeTruthy();
    expect(outcomes.getByText(/Priya Example/)).toBeTruthy();

    const trace = within(screen.getByRole('region', { name: 'Agent pipeline' }));
    for (const name of [
      'Document completeness',
      'Identity consistency',
      'Risk indicator',
      'Recommendation',
      'PolicyGate',
    ]) {
      expect(trace.getByRole('heading', { name })).toBeTruthy();
    }
    expect(trace.getByText('2 attempts')).toBeTruthy();

    const findings = within(screen.getByRole('region', { name: /^Findings/ }));
    expect(findings.getByText('Critical')).toBeTruthy();
    await userEvent.click(findings.getByRole('button', { name: 'Identity: Date of birth' }));

    const field = document.getElementById('field-identity.dateOfBirth');
    expect(field?.dataset['highlighted']).toBe('true');
    expect(scrollIntoView.mock.contexts).toEqual([field]);
    expect(document.activeElement).toBe(field);
  });
});
