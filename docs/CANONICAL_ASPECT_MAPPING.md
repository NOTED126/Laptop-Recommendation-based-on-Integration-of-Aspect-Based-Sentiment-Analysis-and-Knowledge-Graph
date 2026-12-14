# Canonical aspect categorization and normalization

The offline ATE model extracts aspect phrases from customer reviews.
`canonical_aspect_mapping.py` categorizes and normalizes those phrases using
predefined canonical aspect categories, exact aliases, regular expressions,
and context-dependent rules. Unknown phrases remain unmapped; irrelevant
phrases are rejected. Experience aspects and specification mentions remain
separate throughout aggregation and scoring.

## Public Python interface

```python
from canonical_aspect_mapping import classify_aspect, canonical_aspect_table

decision = classify_aspect("battery life", "The battery life is excellent.")
assert decision.mapping_status == "mapped"
assert decision.canonical_aspect == "BATTERY_LIFE"
categories = canonical_aspect_table()
```

`AspectDecision.mapping_status` and the raw-prediction CSV column
`mapping_status` use the same three values: `mapped`, `unmapped`, and `rejected`.
`mapping_method` records the matched rule type, while `mapping_reason` provides
an explanation. The updated code and CSVs must be used together; external
notebooks or scripts that read the previous schema need their column references
updated to `mapping_status`.

## Commands (from the repository root)

Use the [research environment](ENVIRONMENT_SETUP.md). If you already have the raw predictions, skip the first command.

```powershell
python ATE_ABSA_Pipeline.py --reviews-dir reviews --output-dir pipeline_output
python reaggregate_canonical_aspects_v3.py --raw pipeline_output/raw_aspect_predictions.csv --output-dir pipeline_output_v3
python recommendation_scoring.py
```

The reaggregation command uses saved predictions without rerunning either
trained model. The first command requires the trained models and source review
files described in the environment and data setup guides.

The main pipeline writes `pipeline_output/canonical_aspect_categories.csv`;
v3 reaggregation writes `pipeline_output_v3/canonical_aspect_categories_v3.csv`.
These category tables contain `canonical_aspect`, `canonical_label`,
`aspect_type`, and `description`.

## Validation

See [Testing and research scope](../README.md#testing-and-research-scope) for
the source-only regression commands. Those tests check review identifiers,
recommendation refinement, summary handling, and frontend behavior.

To verify the fixed thesis dataset, first restore the complete validated private
artifacts under `pipeline_output/`, `pipeline_output_v3/`,
`recommendation_scores/`, and `knowledge_graph/`, including the approved summary
drafts. Then run this command from the repository root:

```powershell
python tools/validate_final_data.py
```

The validator checks the expected counts, graph relationships and summary approvals for that dataset. It also runs the summary importer in read-only mode to catch stale scores.
