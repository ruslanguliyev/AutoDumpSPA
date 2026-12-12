# AutoBaz frontend: a Next.js server (standalone output). Build context: ./frontend
FROM node:24-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# "/graphql" is relative: in production Caddy sends /graphql, /uploads, /socket.io,
# /ai and /payments to the backend (deploy/Caddyfile), so the same image works on
# any domain without CORS.
ARG NEXT_PUBLIC_API_URL=/graphql
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
# Public origin for login and account links, baked in at build time.
ARG NEXT_PUBLIC_PUBLIC_APP_URL=https://autobaz.az
ENV NEXT_PUBLIC_PUBLIC_APP_URL=$NEXT_PUBLIC_PUBLIC_APP_URL
# Where the server reaches the API inside docker compose.
ARG BACKEND_ORIGIN=http://backend:4000
ENV BACKEND_ORIGIN=$BACKEND_ORIGIN
RUN npm run build

FROM node:24-slim
WORKDIR /app
# Azerbaijan only: dates the server prints are Baku time, as in the browser.
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 TZ=Asia/Baku
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
