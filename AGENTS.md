# AGENTS.md — BayBridge AI Engineering Guidelines

You are working inside **BayBridge AI（宠物行李箱）**, a TypeScript pnpm monorepo built for Zhihu Hackathon S3 (Track 3: AI × Cross-Cultural / Greater Bay Area). The repository now contains **one business module only: 携宠跨境 (`pet`)**.

## Mandatory Rules for All AI Agents & Developers

1. **Respect Module Ownership Boundaries** (see `TEAM_CONTRACT.md`):
   - The `pet` module owns `server/src/modules/pet/**`, `web/src/modules/pet/**`, and `web/src/pet-cabinet/**`.
   - Core/shared files (`shared/**`, `server/src/core/**`, `server/src/routes/**`, `web/src/components/shared/**`) are owned by the Release Captain.

2. **Never Bypass Shared Adapters**:
   - Do NOT call `https://developer.zhihu.com` or external LLM APIs directly from module code.
   - Always return structured data conforming to `@baybridge/shared` Zod schemas (`StandardCalcResult`, `IntelCompareResponse`, `ActionCardResponse`).

3. **Security & Compliance**:
   - NEVER commit `.env`, `ZHIHU_ACCESS_SECRET`, `ZHIHU_OAUTH_APP_KEY`, or LLM API keys.
   - Never expose OAuth access tokens to frontend responses or logs.
   - Keep `uid` from Zhihu `/user` as a lossless string (never parse 64-bit integer as JS `Number`).
   - All deterministic compliance/policy red-light rules (chip order, rabies/titer windows, HK quarantine, Macau port hours, breed bans) must execute deterministically in TypeScript, not rely solely on LLM output.

4. **Verification Before Commit**:
   - Always run `pnpm run typecheck` before pushing a feature branch.
   - Release Captain runs `pnpm run verify` (secret scan + typecheck + build + smoke test) before merging into `main`.
