import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createGenerator } from 'ts-json-schema-generator';

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export function generateSchema(): string {
  const schema = createGenerator({ path: at('../src/spec/types.ts'), type: 'Draft' }).createSchema('Draft');
  return JSON.stringify(schema, null, 2) + '\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(at('../schema/figure.schema.json'), generateSchema());
