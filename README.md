# Clinic Backend

REST API and real-time queue services for the Sarana Medika Clinic App.

## Stack
Node.js, Express, TypeScript, Prisma, PostgreSQL, Socket.IO.

## Development
1. Copy `.env.example` to `.env` and set PostgreSQL and service credentials.
2. Run `npm ci`.
3. Run `npx prisma generate` and apply migrations to a local PostgreSQL database.
4. Run `npm run dev`.
5. Run `npm run build` for a TypeScript compilation check.

Never commit `.env` or production credentials.
