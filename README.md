# Ad-Pilote (`AdPilot(e)`)

Meta Marketing & AI Automation Agency Workspace prototype built with Next.js 16, React 19, Tailwind CSS v4, and Lucide icons.

## Features

- **Workspace & Accounts:** Overview dashboard, client profiles & workspaces, Meta Integrations, and connected Ad Accounts.
- **Advertising:** 5-step Campaign Creation wizard, Campaigns, Ad Sets, Ads & Creatives, and Creative Library.
- **Analytics & Reporting:** Overview, Campaigns, Ad Sets, Ads, Audience, Budget, Creatives, Lead Analytics, Custom Reports, Report Preview, and Scheduled Reports.
- **AI & Automation:** AdPilot AI Assistant, AI Recommendations, Campaign Analysis, Budget Planner, Automation Rules, Workflow Builder, Pending Approvals, and Execution History.
- **Business & Account:** Leads/CRM (Overview, Kanban, Table, Assignment, Follow-ups), Team Members & Roles, Media Library, Notifications Center, Billing & Plans, Workspace Settings, and Security & Activity Logs.
- **Platform Admin:** Super-Admin Dashboard, Organization Management, User Management, Subscription Management, Meta API Usage Monitoring, AI Usage Monitoring, System Health Monitoring, and Platform Activity Logs.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start local development server |
| `npm run build` | Build production Next.js bundle (Turbopack) |
| `npm run start` | Serve production build |
| `npm run typecheck` | Run TypeScript compiler (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across the repository |
| `npm run test:e2e` | Run Playwright end-to-end smoke tests |

> **Windows / Node 26 Note:** On Windows environments where Turbopack PostCSS workers hit an IPC exit error, build with the webpack fallback:
>
> ```powershell
> $env:NEXT_WEBPACK="1"; npx next build --webpack
> ```

## Mockup Archive

Reference UI screenshots are stored locally in `docs/` (gitignored).
