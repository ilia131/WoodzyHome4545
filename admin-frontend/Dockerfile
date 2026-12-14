FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY frontend/src ./frontend/src
COPY admin-frontend ./admin-frontend

WORKDIR /app/admin-frontend

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_OPTIONS=--max-old-space-size=768

RUN npm ci
RUN npm run build
RUN npm prune --omit=dev

FROM node:22-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV WOODZY_APP=admin
ENV NODE_OPTIONS=--max-old-space-size=256
ENV PORT=3001
ENV HOSTNAME=0.0.0.0

COPY --from=build --chown=node:node /app/admin-frontend ./

USER node

EXPOSE 3001

CMD ["npm", "start"]
