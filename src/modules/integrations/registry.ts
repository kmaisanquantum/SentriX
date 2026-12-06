import type { IntegrationAdapter } from "./adapter";
import { createStubAdapters } from "./stubs";

const registry = new Map<string, IntegrationAdapter>();

for (const adapter of createStubAdapters()) {
  registry.set(adapter.key, adapter);
}

export function registerAdapter(adapter: IntegrationAdapter): void {
  registry.set(adapter.key, adapter);
}

export function getAdapter(key: string): IntegrationAdapter | undefined {
  return registry.get(key);
}

export function listAdapters(): IntegrationAdapter[] {
  return [...registry.values()];
}
