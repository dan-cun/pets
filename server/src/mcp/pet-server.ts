import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createPetMcpServer } from './pet-tools.js';

const server = createPetMcpServer();
const transport = new StdioServerTransport();

await server.connect(transport);
console.error('[pet-mcp] ready (stdio): solve_trip / lookup_policy / check_material');
