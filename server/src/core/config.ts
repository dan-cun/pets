import { config as loadDotenv } from 'dotenv';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

// Load .env from repo root or current working directory
for (const candidate of [resolve(process.cwd(), '.env'), resolve(process.cwd(), '../.env')]) {
  if (existsSync(candidate)) {
    loadDotenv({ path: candidate });
    break;
  }
}

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  APP_ORIGIN: z.string().default('http://localhost:5173'),
  SQLITE_PATH: z.string().default('./data/baybridge.db'),
  ENABLE_DEV_MOCK_OAUTH: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v === 'true'),

  ZHIHU_ACCESS_SECRET: z.string().optional().default(''),
  ZHIHU_OAUTH_APP_ID: z.string().optional().default(''),
  ZHIHU_OAUTH_APP_KEY: z.string().optional().default(''),
  ZHIHU_OAUTH_REDIRECT_URI: z
    .string()
    .optional()
    .default('http://localhost:3001/api/auth/zhihu/callback'),

  FAST_LLM_BASE_URL: z.string().optional().default('https://api.openai.com/v1'),
  FAST_LLM_API_KEY: z.string().optional().default(''),
  FAST_LLM_MODEL: z.string().optional().default('deepseek-v4-flash'),

  DEEP_LLM_BASE_URL: z.string().optional().default('https://api.openai.com/v1'),
  DEEP_LLM_API_KEY: z.string().optional().default(''),
  DEEP_LLM_MODEL: z.string().optional().default('gpt-6.1-sol'),

  INTEL_CACHE_TTL_SECONDS: z.coerce.number().int().positive().default(21600),
  HKGOV_CACHE_TTL_SECONDS: z.coerce.number().int().positive().default(120),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),

  GUIDE_TRANSPORT: z.enum(['direct', 'mcp']).default('direct'),
  GUIDE_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),

  /** 额外允许的跨域来源，逗号分隔，例如 APK 的 https://localhost。 */
  CORS_ORIGINS: z.string().optional().default(''),
  /** 演示环境显式开启 Mock 登录；production 默认关闭，需显式设为 true。 */
  ALLOW_MOCK_LOGIN: z.string().optional().default(''),
});

const parsed = EnvSchema.parse(process.env);

const corsOrigins = parsed.CORS_ORIGINS.split(',')
  .map((v) => v.trim())
  .filter((v) => v.length > 0);

export const appConfig = {
  ...parsed,
  corsOrigins,
  flags: {
    hasZhihuSecret: parsed.ZHIHU_ACCESS_SECRET.trim().length > 0,
    hasZhihuOAuth:
      parsed.ZHIHU_OAUTH_APP_ID.trim().length > 0 &&
      parsed.ZHIHU_OAUTH_APP_KEY.trim().length > 0,
    hasFastLlm: parsed.FAST_LLM_API_KEY.trim().length > 0,
    hasDeepLlm: parsed.DEEP_LLM_API_KEY.trim().length > 0,
    allowMockOAuth:
      (parsed.NODE_ENV !== 'production' && parsed.ENABLE_DEV_MOCK_OAUTH) ||
      parsed.ALLOW_MOCK_LOGIN.trim() === 'true',
  },
} as const;
