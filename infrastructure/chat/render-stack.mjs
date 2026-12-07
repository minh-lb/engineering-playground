import { readFileSync } from 'node:fs';

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const stack = JSON.parse(read('./stack.base.json'));
stack.Resources.Authorizer.Properties.Code = {
  ZipFile: read('./authorizer.cjs'),
};
process.stdout.write(`${JSON.stringify(stack, null, 2)}\n`);
