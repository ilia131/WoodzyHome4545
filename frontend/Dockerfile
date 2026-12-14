FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_OPTIONS=--max-old-space-size=768
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG DJANGO_API_URL=https://api.woodzyhome.ir/api/v1
ARG DJANGO_MEDIA_URL=https://api.woodzyhome.ir/media
ARG STORE_CURRENCY=IRR
ARG WOODZY_TEST_PAYMENTS=0
ARG WOODZY_SHOWCASE=0
ENV DJANGO_API_URL=$DJANGO_API_URL
ENV DJANGO_MEDIA_URL=$DJANGO_MEDIA_URL
ENV STORE_CURRENCY=$STORE_CURRENCY
ENV WOODZY_TEST_PAYMENTS=$WOODZY_TEST_PAYMENTS
ENV WOODZY_SHOWCASE=$WOODZY_SHOWCASE
RUN npm run build
RUN npm prune --omit=dev

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app ./
USER node
EXPOSE 3000
CMD ["npm", "start"]
