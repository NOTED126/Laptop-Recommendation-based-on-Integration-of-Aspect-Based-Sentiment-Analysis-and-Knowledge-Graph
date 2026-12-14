# Architecture and data flow

[Return to the README](../README.md#architecture-and-data-flow) · [Open full-size diagram](architecture.svg) · [Editable draw.io source](architecture.drawio)

![DistilBERT processes Best Buy reviews offline. Neo4j stores laptop specifications, aspect scores, review evidence and approved summaries. FastAPI serves the React website.](architecture.svg)

**Offline processing.** The two fine-tuned DistilBERT models extract aspect terms and predict their sentiment. The v3 mapping rules group the predictions by canonical aspect before aggregation and evidence-aware scoring. The review evidence step uses the original review text, the canonical records and the laptop identifiers from graph preparation.

**Online recommendations.** FastAPI queries Neo4j to filter laptops and rank them using the user's preferences. The React interface displays the results and supporting evidence. Approved laptop summaries are optional.
