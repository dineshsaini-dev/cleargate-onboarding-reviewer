interface Tree {
  [key: string]: Tree | string | number | boolean;
}

const OPTIONAL_FIELDS =
  /^(reference|address\.line2|employment\.employerName|riskIndicators\.notes|documents\.\d+\.(expiryDate|extracted\.\w+)|simulation\..+)$/;
const BOOLEAN_FIELDS = /^(riskIndicators\.(politicallyExposed|adverseMedia)|documents\.\d+\.legible)$/;
const NUMBER_FIELDS = /^(employment\.annualIncome|simulation\.failingAttempts)$/;

function convert(path: string, text: string): string | number | boolean {
  if (BOOLEAN_FIELDS.test(path)) {
    return text === 'true';
  }
  return NUMBER_FIELDS.test(path) && text !== '' ? Number(text) : text;
}

function child(parent: Tree, key: string): Tree {
  const existing = parent[key];
  if (typeof existing === 'object') {
    return existing;
  }
  const created: Tree = {};
  parent[key] = created;
  return created;
}

/**
 * Builds a case from inputs that are named after their field path. The result still needs
 * validation: empty required fields stay empty, so the schema can report them.
 */
export function formToCase(form: FormData): unknown {
  const root: Tree = {};
  for (const [path, value] of form) {
    const text = typeof value === 'string' ? value.trim() : '';
    if (text === '' && OPTIONAL_FIELDS.test(path)) {
      continue;
    }
    const keys = path.split('.');
    const parent = keys.slice(0, -1).reduce(child, root);
    parent[keys.at(-1) ?? path] = convert(path, text);
  }
  const { simulation, ...content } = root;
  const documents = Object.values(child(root, 'documents')).map((document) => ({
    extracted: {},
    ...(document as Tree),
  }));
  const hasSimulation = typeof simulation === 'object' && 'agent' in simulation;
  return { ...content, documents, ...(hasSimulation ? { simulation } : {}) };
}
