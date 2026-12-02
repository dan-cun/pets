import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { appConfig } from '../core/config.js';

export interface PetToolClient {
  call<T>(name: string, args: Record<string, unknown>): Promise<T>;
  close(): Promise<void>;
}

function resolveEntry(): { command: string; args: string[] } {
  const jsEntry = fileURLToPath(new URL('./pet-server.js', import.meta.url));
  if (existsSync(jsEntry)) return { command: process.execPath, args: ['--use-system-ca', jsEntry] };
  const tsEntry = fileURLToPath(new URL('./pet-server.ts', import.meta.url));
  return { command: process.execPath, args: ['--use-system-ca', '--import', 'tsx', tsEntry] };
}

let cached: Promise<PetToolClient> | null = null;

async function connect(): Promise<PetToolClient> {
  const entry = resolveEntry();
  const env = Object.fromEntries(
    Object.entries(process.env).filter((pair): pair is [string, string] => typeof pair[1] === 'string')
  );
  const transport = new StdioClientTransport({
    command: entry.command,
    args: entry.args,
    env,
    stderr: 'pipe',
  });
  const client = new Client({ name: 'baybridge-guide', version: '1.0.0' });
  await client.connect(transport);

  return {
    async call<T>(name: string, args: Record<string, unknown>): Promise<T> {
      const raw = await client.callTool({ name, arguments: args }, undefined, {
        timeout: appConfig.GUIDE_TIMEOUT_MS,
      });
      const structured = (raw as { structuredContent?: { data?: unknown } }).structuredContent;
      if (structured && 'data' in structured) return structured.data as T;
      const text = (raw as { content?: Array<{ type: string; text?: string }> }).content?.find(
        (c) => c.type === 'text'
      )?.text;
      if (!text) throw new Error(`[pet-mcp] tool ${name} returned no content`);
      return JSON.parse(text) as T;
    },
    async close() {
      await client.close();
    },
  };
}

export function getPetToolClient(): Promise<PetToolClient> {
  if (!cached) {
    cached = connect().catch((err) => {
      cached = null;
      throw err;
    });
  }
  return cached;
}

export async function closePetToolClient(): Promise<void> {
  if (!cached) return;
  const client = await cached.catch(() => null);
  cached = null;
  await client?.close();
}
