/**
 * Tests for the daily brief resource (resources.ts).
 */

import { describe, it, expect } from 'vitest';
import { registerResources } from '../resources.js';
import { loadConfig } from '../config.js';
import { MemoryStore } from '../store.js';

/** Reads brief://today once, with World Monitor's two feeds working or not. Returns what was saved. */
async function savedBrief(worldMonitorAnswers: boolean) {
  const store = new MemoryStore();
  const callTool = async (name: string) => {
    if (name !== 'scan_convergence' && !worldMonitorAnswers) throw new Error('key needed');
    return { results: [] };
  };
  let read: (uri: URL) => Promise<unknown> = async () => undefined;
  const server = {
    registerResource: (name: string, _uri: string, _meta: unknown, handler: typeof read) => {
      if (name === 'daily-brief') read = handler;
    },
  };
  registerResources(server as never, { store, callTool } as never, loadConfig());
  await read(new URL('brief://today'));
  return store.cacheGet('resource:brief:today');
}

describe('brief://today', () => {
  it('is saved when its feeds answer', async () => {
    expect(await savedBrief(true)).not.toBeNull();
  });

  it('is not saved when they fail, so a key added later counts at once', async () => {
    expect(await savedBrief(false)).toBeNull();
  });
});
