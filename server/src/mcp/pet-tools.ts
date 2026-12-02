import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { RouteIdSchema, PetSpeciesSchema } from '@baybridge/shared';
import { PetInputSchema } from '../modules/pet/input.js';
import { checkMaterials, lookupPolicy, solveTrip } from '../modules/pet/guide/lookup.js';
import type { RuleKind } from '../modules/pet/guide/types.js';

const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

function jsonResult(data: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(data) }],
    structuredContent: { data },
  };
}

export function registerPetTools(server: McpServer): void {
  server.registerTool(
    'solve_trip',
    {
      description: '确定性测算某条携宠路线的可行性、最早出发日与阻断项。不调用 LLM。',
      inputSchema: {
        route: RouteIdSchema,
        species: PetSpeciesSchema,
        travelDate: IsoDate.optional(),
        petCount: z.number().int().min(1).max(3).optional(),
        partySize: z.number().int().min(1).max(9).optional(),
        today: IsoDate.optional(),
      },
    },
    async (args) => jsonResult(solveTrip(args))
  );

  server.registerTool(
    'lookup_policy',
    {
      description: '按路线和主题查询政策包中的已确认/待核规则，返回 policyId、依据等级与来源。不调用 LLM。',
      inputSchema: {
        route: RouteIdSchema,
        topic: z.string().optional(),
        kind: z.enum(['species', 'timing', 'document', 'limit', 'transport', 'port', 'risk']).optional(),
        keyword: z.string().optional(),
        limit: z.number().int().min(1).max(5).optional(),
      },
    },
    async (args) => jsonResult(lookupPolicy(args.route, { ...args, kind: args.kind as RuleKind | undefined }))
  );

  server.registerTool(
    'check_material',
    {
      description: '按路线与已填资料核对材料清单状态（have/missing/expired/pending）。不调用 LLM。',
      inputSchema: {
        route: RouteIdSchema,
        species: PetSpeciesSchema,
        fields: z.record(z.unknown()).default({}),
        today: IsoDate.optional(),
      },
    },
    async (args) => {
      const input = PetInputSchema.parse({ ...args.fields, route: args.route, species: args.species });
      const today = args.today ?? new Date().toISOString().slice(0, 10);
      return jsonResult(checkMaterials(input, today));
    }
  );
}

export function createPetMcpServer(): McpServer {
  const server = new McpServer({ name: 'baybridge-pet-tools', version: '1.0.0' });
  registerPetTools(server);
  return server;
}
