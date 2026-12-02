# syntax=docker/dockerfile:1
# 湾区双城账 BayBridge AI — 单镜像构建（Hono API + 已构建的 React SPA）

FROM node:24-alpine AS build
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY web/package.json web/
RUN pnpm install --frozen-lockfile

COPY shared shared
COPY server server
COPY web web
RUN pnpm build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production \
    PORT=3001 \
    SQLITE_PATH=/data/baybridge.db
WORKDIR /app

COPY --from=build /app/package.json /app/pnpm-workspace.yaml ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/shared ./shared
COPY --from=build /app/server ./server
COPY --from=build /app/web/dist ./web/dist

RUN mkdir -p /data && addgroup -S baybridge && adduser -S baybridge -G baybridge \
    && chown -R baybridge:baybridge /data /app
USER baybridge

EXPOSE 3001
WORKDIR /app/server
CMD ["node", "--use-system-ca", "dist/index.js"]
