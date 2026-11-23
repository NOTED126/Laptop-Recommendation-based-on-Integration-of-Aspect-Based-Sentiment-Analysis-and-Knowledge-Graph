# Dependency selection audit — Stage 3

Source: user-supplied `Program_python_packages(2).txt` (2026-10-16) and Python 3.11.0, cross-checked against imports in the actual Stage 2 project. The original `pip freeze` is **not** included in the GitHub source-only package; it is retained by the author in their private research records.

## Direct offline dependencies

| Installed package | Version | Why included |
|---|---|---|
| torch | 2.11.0+cu130 | Model training/inference; install separately by platform |
| transformers | 5.19.0 | Hugging Face DistilBERT models and Trainer |
| accelerate | >=1.1.0 | Required by Hugging Face Trainer for model training |
| pandas | 3.0.6 | Dataset and CSV processing |
| numpy | 2.4.6 | Numerical processing/evaluation |
| scikit-learn | 1.9.1 | Training splits and metrics |
| matplotlib | 3.11.2 | `Data_preprocessing.py` sentiment charts |
| selenium | 4.51.0 | Original web-scraping scripts |
| neo4j | 6.3.1 | Graph preparation/import/query scripts |
| python-dotenv | 1.2.3 | Local graph-connection environment loading |
| tabulate | 0.10.0 | Training/evaluation tables |
| pytest | 9.1.1 | Regression tests |

`requirements-ml.txt` lists the non-PyTorch research dependencies. Most versions reflect the author's environment. Accelerate is listed separately because Transformers checks for it when starting training. Install the PyTorch build that matches your platform using the official selector.

## Other dependency files

- `backend/requirements.txt`: existing FastAPI app requirements; preserved **unchanged**, uses supported version ranges.
- `frontend/package.json` and `frontend/package-lock.json`: npm dependencies; preserved **unchanged**.
- `backend/.python-version`: `3.11` for the backend host, whereas the author's local interpreter was Python `3.11.0`.

These files intentionally do not impose the author's local GPU-specific PyTorch build on the Render backend, which does **not** perform live DistilBERT inference.

## Verification status

- Direct import/version audit: completed against source code and freeze.
- Frontend and Python regression commands: see [Testing and research scope](../README.md#testing-and-research-scope).
- The dependency list is a Windows Python 3.11 reference. A fresh installation on another platform may require a different PyTorch build.
