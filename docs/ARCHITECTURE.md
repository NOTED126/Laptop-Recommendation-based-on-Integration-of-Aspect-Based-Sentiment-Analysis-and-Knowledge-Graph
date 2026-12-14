# Architecture and data flow

[Return to the README](../README.md#architecture-and-data-flow)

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
