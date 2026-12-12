# AutoBaz frontend (Next.js)

## Local dev

```bash
npm install
npm run dev
```

## Backend connection

All GraphQL calls go through `src/lib/graphql.ts`. Set the endpoint in `.env`:

```bash
NEXT_PUBLIC_API_URL=http://localhost:4000/graphql
```

Parts, services and specialists use the real backend by default. Each can be
switched to local mock data with `NEXT_PUBLIC_USE_PARTS_MOCKS=true`,
`NEXT_PUBLIC_USE_SERVICES_MOCKS=true` or `NEXT_PUBLIC_USE_SPECIALISTS_MOCKS=true`.
Memberships have no backend yet. They stay hidden (no mock rows) unless
`NEXT_PUBLIC_USE_MEMBERSHIPS_MOCKS=true`.

Useful scripts: `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`.
