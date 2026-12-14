# Python and frontend environment setup

Use [the local setup guide](../README.md#local-application-setup) for the website, database, API and approved summaries. This guide covers the additional research steps for Windows PowerShell. Run the commands from the **project root** unless stated otherwise. Use a separate working copy for regeneration. Scraping, training, scoring and preparation can replace existing files.

## 1. Local Windows PowerShell setup

Use 64-bit Python 3.11. If the local application guide already created `.venv`, reuse it. Otherwise create it once.

```powershell
py -3.11 -m venv .venv
```

If `py` cannot find Python, check `python --version` and use `python -m venv .venv` with Python 3.11. This guide uses the virtual environment interpreter explicitly. When another page uses `python` alone, activate the environment with `.\.venv\Scripts\Activate.ps1` first or substitute `.\.venv\Scripts\python.exe`.

### Install the research dependencies

Only the offline model code and tests importing it require PyTorch. For a CPU installation use the following command. For NVIDIA acceleration use a compatible command from the [PyTorch selector](https://pytorch.org/get-started/locally/) with the same virtual environment interpreter.

```powershell
.\.venv\Scripts\python.exe -m pip install torch --index-url https://download.pytorch.org/whl/cpu
```

Then install the research and API requirements. The backend package is needed by the recommendation tests. These requirements are a reference environment, not a complete lockfile.

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-ml.txt -r backend/requirements.txt
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -c "import torch, transformers, accelerate; print(torch.__version__, transformers.__version__, accelerate.__version__)"
```

For the website alone, use the smaller installation in [local setup](../README.md#local-application-setup). The frontend uses Node.js and npm. Keep Neo4j credentials exclusively on the backend.

## 2. Place the downloaded SemEval-2014 data

**Only for training.** Use the supplied files if present. Otherwise obtain the [SemEval-2014 dataset](https://www.kaggle.com/datasets/charitarth/semeval-2014-task-4-aspectbasedsentimentanalysis) and place `Laptop_Train_v2.csv` and `Restaurants_Train_v2.csv` directly under `SemEval_2014_dataset/`.

```powershell
.\.venv\Scripts\python.exe Data_preprocessing.py
```

Close the chart windows as they appear. The original training inputs produce 5,915 rows in `SemEval_2014_dataset/Final_SemEval.csv`. If this final file is already present, training can start directly. Training downloads the base `distilbert-base-uncased` model and tokenizer unless cached. Run only if you intend to replace the saved exports.

```powershell
.\.venv\Scripts\python.exe ATE_train_model.py
.\.venv\Scripts\python.exe ABSA_train_model.py
```

Retraining can produce different predictions. Preserve a separate copy of the original exports and results.

## 3. Place the final trained models (external Google Drive archives)

Use supplied exports or the [two model downloads](../README.md#2-offline-research-dependencies-and-trained-models). Each `best_model/` must directly contain `config.json`, the model weights and tokenizer files. Avoid a second nested `best_model/` directory. Intermediate training checkpoints are unnecessary.

```text
aspect_extraction/best_model/
aspect_sentiment/best_model/
```

Run the built-in examples without retraining or processing the review directory.

```powershell
.\.venv\Scripts\python.exe ATE_ABSA_Pipeline.py
```

## 4. Offline data-processing directories

Use the original matched `reviews/*.csv` and `specifications/*.csv` files for all 30 laptops. See [input schemas](SCHEMA_HEADERS.md). Keep source filenames and review identifiers intact. Do not mix snapshots. Collecting new data is optional and cannot guarantee the same results.

Start at the earliest missing output. If you have prepared graph and review evidence files, skip directly to [local setup](../README.md#local-application-setup).

| Step | Script | Required inputs | Output |
|---|---|---|---|
| 1 | `ATE_ABSA_Pipeline.py` | Both models and reviews | `pipeline_output/raw_aspect_predictions.csv` |
| 2 | `reaggregate_canonical_aspects_v3.py` | Saved raw predictions | Canonical review records and experience summaries in `pipeline_output_v3/` |
| 3 | `recommendation_scoring.py` | `pipeline_output_v3/laptop_experience_aspect_summary_v3.csv` | `recommendation_scores/laptop_aspect_scores.csv` and priors |
| 4 | `prepare_kg_data.py` | Scores and specifications | Graph CSVs in `knowledge_graph/data/` |
| 5 | `prepare_review_evidence.py` | Original reviews, `canonical_review_level_aspects_v3.csv` and prepared `laptops.csv` | CSVs in `knowledge_graph/review_evidence/` |

```powershell
.\.venv\Scripts\python.exe ATE_ABSA_Pipeline.py --reviews-dir reviews --output-dir pipeline_output
.\.venv\Scripts\python.exe reaggregate_canonical_aspects_v3.py --raw pipeline_output/raw_aspect_predictions.csv --output-dir pipeline_output_v3
.\.venv\Scripts\python.exe recommendation_scoring.py
.\.venv\Scripts\python.exe prepare_kg_data.py
.\.venv\Scripts\python.exe knowledge_graph/scripts/prepare_review_evidence.py
```

The first command performs full inference. If you already have the saved raw predictions, start at the second command. Preparing CSVs does not populate Neo4j. Use [steps 1–5 of the local guide](../README.md#local-application-setup) for a new database. Use matching summaries or omit that feature while reviewing new output.

### Laptop summaries

For supplied approved drafts, **start with the dry run**. It recomputes the evidence from `recommendation_scores/laptop_aspect_scores.csv` and checks all 30 drafts against the current hashes, allowed aspects, wording and approvals.

```powershell
.\.venv\Scripts\python.exe knowledge_graph/scripts/import_laptop_summaries.py
```

A stale summary means the evidence used to approve the text differs from the current input. Restore the matching score file and drafts from the same validated snapshot or generate and review new drafts. Never edit hashes to bypass the check. Changes to the shared aspect priors can affect every laptop.

**Optional new generation only.** The generator expects 30 laptops and 24 stored aspects per laptop, with 23 selectable aspects. Use an isolated copy. The prepare step refreshes evidence packets. Run the archive step only when replacing outdated drafts. It moves old drafts into the local archive. Existing approved, current drafts can be reused.

```powershell
.\.venv\Scripts\python.exe knowledge_graph/scripts/generate_laptop_summaries.py --mode prepare
.\.venv\Scripts\python.exe knowledge_graph/scripts/generate_laptop_summaries.py --mode archive
```

Generation sends aggregate evidence to Gemini. Use it only if permitted. Set `GEMINI_API_KEY` privately in the current PowerShell environment. Only generation requires this key. Confirm access to the configured model before making requests. If using `--model`, pass the same identifier for archive, generation, recovery and review.

```powershell
.\.venv\Scripts\python.exe knowledge_graph/scripts/generate_laptop_summaries.py --mode generate --limit 1
.\.venv\Scripts\python.exe knowledge_graph/scripts/generate_laptop_summaries.py --mode generate
.\.venv\Scripts\python.exe knowledge_graph/scripts/generate_laptop_summaries.py --mode review
.\.venv\Scripts\python.exe knowledge_graph/scripts/import_laptop_summaries.py
```

If generation rejects an output, check the reason and proposal in `knowledge_graph/generated_summaries/rejected/`. After correcting the proposal against the evidence, run the generator with `--mode recover`, then resume generation and review. Confirm each draft only after checking its claims. Once all 30 pass the dry run, use [step 3 of local setup](../README.md#local-application-setup) to import into the intended graph.

## 5. Test the source-only package

After installing both Python requirement files and PyTorch, run from the root.

```powershell
.\.venv\Scripts\python.exe -m pytest -q tests/test_two_stage_refinement.py tests/test_laptop_summaries.py tests/test_review_provenance.py
```

The summary suite skips when the scoring CSV is missing. The backend refinement tests simulate graph responses. For a full private snapshot with saved predictions, graph files and approved drafts, run the following check. It includes the summary importer in read-only mode.

```powershell
.\.venv\Scripts\python.exe tools/validate_final_data.py
```

For the four frontend checks and production build, see the [frontend README](../frontend/README.md#build-and-regression-tests). Use the local application guide to test a real database connection.

## 6. Redistribution and reproducibility notes

The public repository omits private datasets, generated outputs, environments and credentials. Include only permitted research files in a private submission. Never include live passwords, API keys or the contents of a personal database configuration.
