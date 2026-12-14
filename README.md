# Evidence-Aware Laptop Recommendation System

**Aspect Term Extraction · Aspect-Based Sentiment Analysis · Knowledge Graph · Explainable Recommendations**

An undergraduate thesis project that combines **DistilBERT-based Aspect Term Extraction (ATE) and Aspect-Based Sentiment Analysis (ABSA)** with a **Neo4j knowledge graph** to recommend laptops using hardware specifications, user preferences, and evidence from customer reviews.

Rather than assigning every laptop a single generic review rating, the system estimates sentiment for individual experience aspects—such as **battery life**, **performance**, and **thermal performance**—and explains both the resulting ranking and the amount of review evidence available.

**Project scope.** The study covers 30 laptops and 6,000 customer reviews. The graph stores 24 experience aspects and the interface offers 23. The public GitHub repository omits the research data and model weights.

> **Live demo:** [Open the deployed laptop recommendation website](https://laptop-recommendation-frontend.onrender.com). The deployed frontend requires a compatible populated Neo4j database.
> **Trained ATE/ABSA models:** See the [model downloads and setup instructions](#2-offline-research-dependencies-and-trained-models).
> **Screenshots:**
> <img width="1882" height="1032" alt="image" src="https://github.com/user-attachments/assets/9b0ca67c-d22a-4073-89fe-e48fa5b44bae" />
> <img width="1246" height="965" alt="image" src="https://github.com/user-attachments/assets/e62c3dc8-5867-4103-9de2-6546046c9953" />

## Contents

- [What the system does](#what-the-system-does)
- [Architecture and data flow](#architecture-and-data-flow)
- [Recommendation methodology](#recommendation-methodology)
- [Technology stack](#technology-stack)
- [Repository structure](#repository-structure)
- [Quick start: website](#quick-start-website)
- [Data collection: Best Buy web scraping](#data-collection-best-buy-web-scraping)
- [Datasets, models, and offline pipeline](#datasets-models-and-offline-pipeline)
- [Testing and research scope](#testing-and-research-scope)
- [Data availability and limitations](#data-availability-and-limitations)

## What the system does

| Capability | Implementation |
|---|---|
| **Balanced recommendations** | Ranks laptops using equal weights across all 23 selectable experience aspects. |
| **Custom preferences** | Lets users choose aspects and assign their own weights; the backend normalizes them. |
| **Guided two-stage refinement** | Generates a Stage 1 shortlist (up to 10 laptops), verifies it server-side, then reranks **only those shortlisted laptops** using refined preferences. |
| **Hardware filtering** | Filters by price, RAM, storage, screen size, touchscreen, brand, processor, and graphics options. |
| **Explainable results** | Separates personalized recommendation score from evidence confidence; exposes per-aspect sentiment and the reviews supporting it. |
| **Laptop comparison** | Compares two or three laptops with specification tables, favorable/unfavorable numeric extremes, aspect sorting, and strongest/weakest review-sentiment radar charts. |
| **Coverage and missing evidence** | Identifies whether selected aspects have direct review evidence; displays **N/A** for unsupported individual experience scores rather than treating missing reviews as negative sentiment. |
| **Experience summaries** | Displays previously generated, human-approved strengths and weaknesses summaries, with UI-only emphasis of key phrases. No live generative-AI call is made during recommendations. |

The comparison radar charts visualize **review-derived sentiment**, not measured hardware benchmark performance. Hardware specification comparisons are rule-based; processor and GPU names are not automatically ranked as superior or inferior.

## Architecture and data flow

The NLP extraction, canonical aspect categorization and normalization, and evidence-aware scoring happen **offline**. The deployed backend queries precomputed graph relationships and recalculates user-specific weighted rankings; it does **not** load DistilBERT for each website request.

See [Canonical aspect categorization and normalization](docs/CANONICAL_ASPECT_MAPPING.md)
for the mapping interface, `mapping_status` CSV schema, category tables, and
updated pipeline commands.

```mermaid
flowchart TD
    S[SemEval-2014 training CSVs] --> P[Preprocessing]
    P --> T[Train DistilBERT ATE and ABSA]
    R[Best Buy customer review CSVs] --> I[Offline ATE and ABSA inference]
    T --> I
    I --> RAW[Raw aspect predictions<br/>pipeline_output]
    RAW --> O[Canonical aspect v3 reaggregation<br/>pipeline_output_v3]
    O --> SC[Evidence-aware aspect scoring<br/>recommendation_scores]
    SP[Best Buy specification CSVs] --> KG[Knowledge graph CSV preparation]
    SC --> KG
    KG --> N[(Neo4j / AuraDB)]
    O --> EV[Review-to-aspect evidence preparation]
    R --> EV
    KG --> EV
    EV --> N
    SC --> SUM[Offline generated and approved summaries]
    SUM --> N
    N --> API[FastAPI recommendation service]
    API --> UI[React + Vite website]
```

The graph connects laptop entities to their manufacturer, processor, graphics processor, operating system, and canonical review aspects. Its `HAS_ASPECT_SCORE` relationships store adjusted sentiment scores and evidence statistics. Separately, `HAS_REVIEW` and `MENTIONS` relationships support traceable review-based explanations.

The graph preparation and recommendation pipeline can be investigated in `prepare_kg_data.py`, `recommendation_scoring.py`, `knowledge_graph/scripts/`, and `backend/app/services.py`.

## Recommendation methodology

For a given laptop–aspect pair, let **P**, **N**, **U**, and **M** represent counts of positive, negative, neutral, and mixed review-level sentiment, respectively, and let **n = P + N + U + M**.

The raw aspect sentiment is:

$$
R = \frac{P + 0.5U + 0.5M}{n}\quad (n>0)
$$

To reduce instability when an aspect has few reviews, the system uses an aspect-specific corpus-wide prior **G** and a prior strength of **k = 10** review equivalents:

$$
A = \frac{nR + kG}{n+k}
$$

Evidence confidence is recorded **separately**:

$$
C = \frac{n}{n+k}
$$

The user's active aspect weights are normalized to sum to 1, then applied to adjusted scores **A** for personalized ranking. Higher review counts imply greater support; **C is not a calibrated probability that a recommendation is correct**. Evidence support is also categorized as no evidence (0), insufficient (1–4), limited (5–9), moderate (10–19), or strong (20+).

For zero direct mentions, the scorer retains the corpus-wide prior internally with confidence 0. The website treats the laptop's *directly observed* aspect score as **N/A**. These behaviors avoid confusing missing review evidence with negative feedback.

### Guided refinement safeguards

Guided Stage 2 retains the original Stage 1 aspects, adds at least one new preference, verifies the Stage 1 shortlist on the server, and restricts Stage 2 ranking to that frozen candidate set. Changing preferences cannot silently introduce laptops that were never shortlisted.

## Technology stack

| Layer | Main technologies |
|---|---|
| Data preparation, scraping and analysis | Python 3.11, Pandas, NumPy, Selenium, scikit-learn, Matplotlib |
| ATE / ABSA | PyTorch, Hugging Face Transformers, DistilBERT |
| Canonical aspect mapping and scoring | Python, canonical aspect mapping, evidence-adjusted sentiment aggregation |
| Knowledge graph | Neo4j / AuraDB, Cypher, Neo4j Python driver |
| API | FastAPI, Pydantic, Uvicorn |
| Website | React, Vite, JavaScript, CSS |
| Deployment | GitHub-connected Render services (frontend and backend) |

## Repository structure

```text
.
├── backend/                       # FastAPI service and Neo4j configuration template
├── frontend/                      # React/Vite UI, frontend tests and npm lockfile
├── knowledge_graph/
│   ├── scripts/                   # Graph import, review evidence and summary workflows
│   ├── data/                      # Placeholder: prepared graph CSVs
│   ├── review_evidence/           # Placeholder: review evidence CSVs
│   └── generated_summaries/       # Placeholder: offline approved summaries
├── SemEval_2014_dataset/          # Placeholder: downloaded training CSVs
├── aspect_extraction/             # Placeholder: ATE best_model download
├── aspect_sentiment/              # Placeholder: ABSA best_model download
├── reviews/                        # Placeholder: original laptop review CSVs
├── specifications/                # Placeholder: original laptop specification CSVs
├── pipeline_output/               # Raw ATE/ABSA predictions
├── pipeline_output_v3/            # Final canonical aspect normalized outputs
├── recommendation_scores/         # Final evidence-adjusted aspect scores
├── tests/                         # Python regression tests
├── docs/                          # Environment, data and verification documentation
├── Data_preprocessing.py          # SemEval data preparation
├── ATE_train_model.py             # ATE model training/evaluation
├── ABSA_train_model.py            # ABSA model training/evaluation
├── ATE_ABSA_Pipeline.py           # Offline inference on laptop reviews
├── canonical_aspect_mapping.py             # Canonical aspect mapping
├── reaggregate_canonical_aspects_v3.py     # Final canonical aspect reaggregation
├── recommendation_scoring.py      # Global priors, adjustment and confidence
├── prepare_kg_data.py            # Neo4j-ready CSV generation
├── requirements-ml.txt            # Offline Python direct dependencies
└── README.md
```

Other retained source modules include the review/specification scrapers and standalone graph verification or query scripts. Placeholder directories contain `.gitkeep` so their paths remain available after cloning.

## Quick start: website

Choose the path that matches your files. Use Windows PowerShell at the repository root.

| Starting point | Instructions |
|---|---|
| Prepared graph and evidence CSVs | Follow [Local application setup](#local-application-setup). Include approved drafts and matching scores if you want to restore the optional summaries. |
| Already populated Neo4j or AuraDB instance | Use your own connection details in [Local application setup](#local-application-setup). Skip the import steps. |
| Fresh public clone | The data folders are placeholders. To run the website, supply a compatible database or obtain the permitted data files. The [model demo](#2-offline-research-dependencies-and-trained-models) runs separately with the downloaded models. |
| Rebuild from inputs | Follow the [offline processing sequence](docs/ENVIRONMENT_SETUP.md#4-offline-data-processing-directories) before importing. |

The website uses Python 3.11, Node.js with npm and Neo4j. It reads precomputed scores, evidence and optional summaries. It does not require a GPU, model training or a Gemini API key.

After startup, open [the local website](http://localhost:5173) and [API documentation](http://127.0.0.1:8000/docs). Check both [database connectivity](http://127.0.0.1:8000/api/health) and [the 23 selectable aspects](http://127.0.0.1:8000/api/aspects). See the [backend](backend/README.md) and [frontend](frontend/README.md) guides for service-specific instructions.

### Local application setup

Run the PowerShell commands from the project root. Use Python 3.11, Node.js with npm and a running Neo4j instance. A fresh clone contains no graph data. Use a compatible populated database or provide the [required CSV files](#4-prepare-and-populate-neo4j).

**1. Install the application dependencies.** If you already created `.venv`, skip the first line.

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt pandas==3.0.6 python-dotenv==1.2.3
.\.venv\Scripts\python.exe -m pip check
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
if (!(Test-Path frontend/.env.local)) { Copy-Item frontend/.env.example frontend/.env.local }
```

If the Windows launcher is unavailable, use `python -m venv .venv` with Python 3.11. Set `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD` and `NEO4J_DATABASE` in `backend/.env`. Use your own Bolt address (for example `bolt://127.0.0.1:7687` for a local instance). Check for environment overrides with `Get-ChildItem Env:NEO4J_* | Select-Object Name` before writing. Include `http://localhost:5173` in `CORS_ORIGINS`. Set `VITE_API_BASE_URL=http://127.0.0.1:8000` in `frontend/.env.local`. Keep database credentials off the frontend.

**2. Populate a new, empty database only.** Skip this step if you already have a populated graph. The first two commands write to the configured database. They read the prepared files in `knowledge_graph/data/` and `knowledge_graph/review_evidence/`. Stop if any command fails.

```powershell
.\.venv\Scripts\python.exe knowledge_graph/scripts/create_neo4j_graph.py
.\.venv\Scripts\python.exe knowledge_graph/scripts/import_review_evidence.py
.\.venv\Scripts\python.exe knowledge_graph/scripts/verify_neo4j_graph.py
.\.venv\Scripts\python.exe knowledge_graph/scripts/verify_review_evidence.py
```

Compare the reported counts with [the study totals](#testing-and-research-scope) when using the original study data.

**3. Optionally restore summaries.** For a new graph, provide the matching score CSV and 30 approved drafts described in [Laptop summaries](docs/ENVIRONMENT_SETUP.md#laptop-summaries). Run the first command to check the files. Only after it passes, use the second command, verify the displayed target and type `UPDATE` to confirm.

```powershell
.\.venv\Scripts\python.exe knowledge_graph/scripts/import_laptop_summaries.py
.\.venv\Scripts\python.exe knowledge_graph/scripts/import_laptop_summaries.py --apply
```

**4. Run the API.** Keep this terminal and Neo4j running.

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

**5. Start the frontend** in a second terminal at the root. Skip `npm.cmd ci` on later runs unless dependencies changed.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev -- --port 5173 --strictPort
```

Open [the local website](http://localhost:5173) and try a recommendation with broad filters. Verify that opening a laptop shows supporting review excerpts for aspects with evidence.

### API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Database connectivity health check |
| `GET` | `/api/aspects` | Available canonical experience aspects |
| `GET` | `/api/filters` | Supported filter values from the graph |
| `GET` | `/api/laptops/{laptop_id}` | Laptop specifications and aspect detail |
| `GET` | `/api/laptops/{laptop_id}/aspects/{aspect_id}/evidence` | Sentiment-diverse source review evidence |
| `POST` | `/api/recommendations` | Weighted ranking with hard specification filters |
| `POST` | `/api/recommendations/refine` | Verified two-stage shortlist refinement |

## Data collection: Best Buy web scraping

The repository includes the original Selenium-based scripts used to collect Best Buy laptop customer reviews and product specifications. **The validated 30-laptop research dataset is not included** in this source-only release. Running the scrapers now may produce different results—or fail—if Best Buy's URLs, page structure, or available data have changed.

**Before running:** use Python 3.11 with `selenium` and `pandas`, Mozilla Firefox, and a compatible GeckoDriver. Both scripts contain Windows-specific default paths for Firefox and GeckoDriver inside their scraper class constructors; update those paths for your machine. Verify configured product URLs and comply with the website's applicable access requirements.

| Script | Product configuration | Command (from repository root) | Output |
|---|---|---|---|
| `review_scraping.py` | `PRODUCT_DICT` (`brand`, `model`, `URL`, optional `URL_pages`) | `python review_scraping.py` | One CSV per product in `reviews/`; maximum 200 reviews per laptop, subject to availability |
| `specification_scraping.py` | `LAPTOPS_TO_SCRAPE` (`brand`, `model`, `name`, `URL`) | `python specification_scraping.py` | One CSV per product in `specifications/`, containing price, image URL, and selected hardware specifications |

**These commands process every product configured in their respective scripts.** Page-specific selectors and URLs may need maintenance; no guarantee is made that today's output reproduces the original research records. The corrected final thesis datasets and correction audit remain privately archived.

See [Data collection instructions](docs/DATA_COLLECTION.md) for exact configuration fields, CSV column names, prerequisites, limitations, and verification guidance.

## Datasets, models, and offline pipeline

Commands below assume the project root and an active Python 3.11 virtual environment. Set up the [research dependencies](docs/ENVIRONMENT_SETUP.md#1-local-windows-powershell-setup) first. For a supplied private snapshot, skip steps whose outputs are already present. Work in a separate copy to avoid replacing trained models or validated data.

### 1. SemEval-2014 training data

Install the offline dependencies in [step 2](#2-offline-research-dependencies-and-trained-models) before running preprocessing or training.

If the training files are already supplied, skip the download. The public repository excludes this dataset. Download `archive.zip` from the [Kaggle SemEval-2014 Task 4 dataset](https://www.kaggle.com/datasets/charitarth/semeval-2014-task-4-aspectbasedsentimentanalysis) used in this project. Its required CSV files are in the archive's top level. Copy **only** these two files into the existing `SemEval_2014_dataset/` placeholder:

```text
SemEval_2014_dataset/
├── Laptop_Train_v2.csv
└── Restaurants_Train_v2.csv
```

From the repository root:

```powershell
python Data_preprocessing.py
```

This creates `SemEval_2014_dataset/Final_SemEval.csv`, the input expected by both training scripts. The preprocessing combines the laptop and restaurant examples, removes examples without annotated aspects, and excludes the `conflict` class. The script displays interactive sentiment charts.

### 2. Offline research dependencies and trained models

For model work, follow the [Windows installation commands](docs/ENVIRONMENT_SETUP.md#install-the-research-dependencies). Install the correct **PyTorch CPU/CUDA build** from the [official PyTorch selector](https://pytorch.org/get-started/locally/) before installing:

```powershell
python -m pip install -r requirements-ml.txt
```

The author's development environment was **Python 3.11.0** with a CUDA-specific PyTorch build. The requirements file includes Accelerate, which both training scripts need for Hugging Face `Trainer`, and lets you install PyTorch separately for your platform. See [Dependency notes](docs/DEPENDENCY_NOTES.md).

If the exports are absent, use the `best_model.zip` downloads below. Extract each archive into its corresponding model directory.

| Model | Extracted path | Download folder |
|---|---|---|
| Aspect extraction (ATE) | `aspect_extraction/best_model/` | [Aspect extraction model](https://drive.google.com/drive/folders/1INEYwpwrYqCw5ks8sDdhQP5tYZE7KnJ-?usp=sharing) |
| Aspect sentiment (ABSA) | `aspect_sentiment/best_model/` | [Aspect sentiment model](https://drive.google.com/drive/folders/1nGYaOyhrtXZxJSndjqfF2s4Cf5Py8nCp?usp=sharing) |

Check that each `best_model/` directory directly contains `config.json`, model weights, and tokenizer files. Intermediate `checkpoint-*` directories are unnecessary for inference. From the repository root, run `python ATE_ABSA_Pipeline.py` without arguments to load both exports and run the built-in examples. Once the training CSV exists, `python ATE_train_model.py` and `python ABSA_train_model.py` retrain and replace their corresponding saved exports.

### 3. Regenerate prediction, canonical aspect mapping and scoring artifacts

**Full inference requires** the 30 original review CSVs under `reviews/` and both trained models. If saved raw predictions are available, start with the second command. These full review files are **not** distributed in this repository.

```powershell
python ATE_ABSA_Pipeline.py --reviews-dir reviews --output-dir pipeline_output
python reaggregate_canonical_aspects_v3.py --raw pipeline_output/raw_aspect_predictions.csv --output-dir pipeline_output_v3
python recommendation_scoring.py
```

`pipeline_output/` is the raw-inference output location. `reaggregate_canonical_aspects_v3.py` does **not** infer the input path: its `--raw` option is mandatory. The script writes the final canonical aspect aggregations to `pipeline_output_v3/`, and `recommendation_scoring.py` reads its experience summary by default.

### 4. Prepare and populate Neo4j

If the graph and review-evidence CSVs are supplied, skip both preparation commands. Otherwise, prepare them in this order from the project root.

```powershell
python prepare_kg_data.py
python knowledge_graph/scripts/prepare_review_evidence.py
```

The first script reads the specification CSVs and aspect scores. The second joins original reviews to the final canonical review records and prepared laptop IDs. See [review evidence](REVIEW_EVIDENCE_README.md) for file names and expected counts.

Follow [local setup](#local-application-setup) to configure an empty database, import both sets of CSVs, verify counts and restore the approved summaries. Verify your target before any database write. Avoid `--clear-existing`, which erases the target graph.

For a **read-only summary check**, run `python knowledge_graph/scripts/import_laptop_summaries.py`. It requires `recommendation_scores/laptop_aspect_scores.csv` and the 30 approved JSON drafts. The [summary workflow](docs/ENVIRONMENT_SETUP.md#laptop-summaries) covers new generation, review and stale evidence.

## Testing and research scope

- [Python tests and private dataset checks](docs/ENVIRONMENT_SETUP.md#5-test-the-source-only-package) cover recommendation refinement, review identifiers and summary handling. Tests using the private score CSV skip when it is absent.
- [Frontend tests and build](frontend/README.md#build-and-regression-tests) cover result display, comparison, summaries and evidence.
- [Local demonstration](#local-application-setup) verifies the populated graph and application. The validated snapshot contains 30 laptops, 24 experience aspects, 720 laptop–aspect scores, 6,000 review nodes and 15,943 review–aspect links. Of the reviews, 5,083 have at least one experience-aspect link.

## Data availability and limitations

- **SemEval-2014:** Obtain from the linked source, subject to its distribution terms. Only two CSVs are required by the project's existing preprocessing script.
- **ATE and ABSA model weights:** Available separately on Google Drive as [final model exports](#2-offline-research-dependencies-and-trained-models).
- **Laptop reviews and specifications:** The public clone excludes the complete 30-laptop source datasets. Consequently, this repository alone does **not** reproduce the populated knowledge graph end-to-end.
- **Neo4j credentials:** Never included. The website requires a populated graph supplied or reconstructed separately.
- **Review provenance:** Full scraped consumer review text/evidence snippets are not published here; redistribution permissions must be checked before sharing them.
- **Results interpretation:** Review sentiment and available evidence are not direct performance measurements. The study covers a fixed dataset and product specifications/prices may become outdated.

The validated final dataset and historical correction/audit materials are retained in a **separate private research archive**. This repository presents the finalized source code and does not distribute obsolete intermediate datasets. See [Data setup and limitations](docs/DATA_SETUP_AND_LIMITATIONS.md).

---

**Academic project:** This public repository presents the source code and documentation for an undergraduate Final Year Project on explainable laptop recommendations. The complete original research datasets are not distributed here. An explicit repository license is pending.
