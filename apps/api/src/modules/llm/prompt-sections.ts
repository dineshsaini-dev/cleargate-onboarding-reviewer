export type PromptSection = 'untrusted_data' | 'check_results' | 'validation_error';

/** Escaping `<` stops case text from closing its section early and posing as instructions. */
export function renderSection(section: PromptSection, json: string): string {
  return `<${section}>\n${json.replaceAll('<', '\\u003c')}\n</${section}>`;
}

export function readSection(prompt: string, section: PromptSection): unknown {
  const opening = `<${section}>\n`;
  const start = prompt.indexOf(opening);
  const end = prompt.indexOf(`\n</${section}>`);
  if (start === -1 || end === -1) {
    throw new Error(`Prompt has no ${section} section`);
  }
  return JSON.parse(prompt.slice(start + opening.length, end));
}
