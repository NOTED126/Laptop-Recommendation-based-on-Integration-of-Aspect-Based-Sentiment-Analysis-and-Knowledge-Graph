# FastAPI Backend

The API serving the **[Evidence-Aware Laptop Recommendation System](../README.md)**. It connects to a **previously populated Neo4j/AuraDB** instance, applies hard specification filters, performs weighted recommendation ranking from precomputed `HAS_ASPECT_SCORE` relationships, and retrieves supporting review evidence.

> DistilBERT inference, canonical aspect aggregation, and aspect-score preparation happen offline, **not** inside API requests.

## Local setup (PowerShell)

For a new installation, follow [local setup](../README.md#local-application-setup) to create the virtual environment and populate Neo4j. For a compatible existing graph, use its credentials and skip the imports.

Run the API from the repository root after configuring `backend/.env`.

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

Set `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD` and `NEO4J_DATABASE` to your own instance values. `CORS_ORIGINS` is a comma-separated list of permitted browser origins. Include `http://localhost:5173` for the local interface. Existing environment variables override the file.

Open [API docs](http://127.0.0.1:8000/docs). Check [connectivity](http://127.0.0.1:8000/api/health) and confirm [the aspect list](http://127.0.0.1:8000/api/aspects) contains 23 entries before requesting recommendations.

## Implemented endpoints

| Method | Route | Function |
|---|---|---|
| GET | `/api/health` | Checks graph connectivity |
| GET | `/api/aspects` | Returns selectable canonical experience aspects |
| GET | `/api/filters` | Reads available specification filter values |
| GET | `/api/laptops/{laptop_id}` | Returns specifications, scores and explanatory metadata |
| GET | `/api/laptops/{laptop_id}/aspects/{aspect_id}/evidence` | Returns sentiment-diverse source review snippets |
| POST | `/api/recommendations` | Filters and ranks laptop candidates using normalized weights |
| POST | `/api/recommendations/refine` | Independently verifies the initial shortlist and reranks only its members |

Example JSON body for `POST /api/recommendations`

```json
{
  "filters": {"min_ram": 16, "min_storage": 512, "max_price": 1500},
  "weights": {"BATTERY_LIFE": 50, "PERFORMANCE": 30, "THERMAL_PERFORMANCE": 20},
  "top_n": 5
}
```

Recommendation score and evidence confidence are distinct outputs. The backend rejects unknown/retired aspects as active preferences and prevents guided Stage 2 from introducing out-of-shortlist laptops.

## Operational precautions

- `backend/.env` is secret and excluded from Git. Do **not** place credentials in frontend variables.
- Confirm the database contains the current corrected research artifacts before interpreting its results.
- Never run graph-import scripts against a production database without confirming the intended target and backup.
- Deploy the backend with `backend` as the root directory and `python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT` on Render. Configure database settings and the deployed frontend origin in the service environment.
