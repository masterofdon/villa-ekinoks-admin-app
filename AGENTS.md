<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Villa Ekinoks admin panel

**Do not add or modify test code unless the user explicitly requests it.**

Staff manage bookings, pricing and villa operations here. The production guest website is the Next.js app in `villa-ekinoks-webapp-v2`. Both clients share the Spring Boot service in `villa-ekinoks-api`.

- Keep App Router routes in `src/app` and feature UI in `src/components`. Follow `src/components/discount-codes` for typed props, named exports and colocated CSS Modules.
- Use `'use client'` where hooks, browser APIs or interactivity require it. Reuse controls from `src/components/ui` and design tokens from `src/app/globals.css`.
- Follow the existing Axios client in `src/lib/api.ts`, service functions in `src/lib/services.ts`, TanStack Query hooks in `src/hooks/api.ts` and shared types in `src/types`.
- Preserve the selected villa's scope in requests and query keys. After a mutation, refresh the affected data using the feature's existing invalidation pattern.

Use `npm run lint` and `npm run type-check` for static checks. Start local development with `npm run dev` on port 5001.

## Git workflow

All agents working on Villa Ekinoks must make edits and commits on local `main` in the repository’s primary checkout. Do not create or use other branches, additional worktrees, or pull requests. Apply the same rule to delegated work. When a push is requested, push from local `main` to `origin/main`.
