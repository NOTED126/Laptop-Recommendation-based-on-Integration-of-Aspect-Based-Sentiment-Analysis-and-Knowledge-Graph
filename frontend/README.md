# React/Vite Frontend

User interface for the **[Evidence-Aware Laptop Recommendation System](../README.md)**. It calls the Neo4j-backed FastAPI backend; the browser does **not** connect directly to Neo4j and never handles database credentials.

## Current features

- **Balanced:** equal weights across the 23 selectable experience aspects.
- **Custom Preferences:** user-selected aspects and weights.
- **Guided Two-Stage Refinement:** verified initial shortlist of up to 10 laptops, with the second stage reranking only its original members after adding preferences.
- Hardware filters, ranked results, image/product links, aspect evidence information, and evidence-supported strengths/weaknesses summaries.
- Two-/three-laptop comparison with specification extremes, coverage highlighting, sorted aspect scores, and top/bottom sentiment radar charts.
- Inline evidence details with source review snippets; missing direct aspect evidence appears as N/A.
- Client-only highlighting of key phrases in previously approved summaries; no online AI generation.

## Run locally

Start Neo4j and the API using the [local setup guide](../README.md#local-application-setup). In a second PowerShell terminal at the repository root, run the following commands. Install dependencies once per fresh copy or after lockfile changes.

```powershell
Set-Location frontend
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm.cmd ci
npm.cmd run dev -- --port 5173 --strictPort
```

Use `VITE_API_BASE_URL=http://127.0.0.1:8000` in `frontend/.env.local`. Restart Vite after edits. Open http://localhost:5173. Never put credentials in frontend variables. Product images and retailer links can require internet access.

## Build and regression tests

Start in a new terminal at the project root. Stop the development server before reinstalling dependencies.

```powershell
Set-Location frontend
npm.cmd ci
node test_display_all.mjs
node test_laptop_comparison.mjs
node test_comparison_radar_and_summary.mjs
node test_summary_coverage.mjs
npm.cmd run build
```

The production output is written to `frontend/dist/` and is not committed to Git. Production uses the `VITE_API_BASE_URL` set at build time (`frontend/.env.production` currently contains the deployed API endpoint). Set the Render frontend service's root directory to `frontend` and publish directory to `dist` if deploying as a Static Site.

See the [root README](../README.md) and [environment guide](../docs/ENVIRONMENT_SETUP.md) for ML data dependencies and full deployment context.
