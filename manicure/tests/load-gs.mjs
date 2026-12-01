// Carrega Code.gs (Apps Script) num contexto vm, com globais opcionais (stubs).
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const CODE = readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8');

export function loadGs(globals = {}) {
  const ctx = vm.createContext({ ...globals });
  vm.runInContext(CODE, ctx, { filename: 'Code.gs' });
  return ctx;
}
