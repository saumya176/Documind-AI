# Evaluation and Benchmarking Guide

This directory contains a small, reproducible evaluation harness for the PDF RAG chatbot, AI Research Mode, and Evidence Verification Engine.

## Run the evaluation suite

From the backend folder:

```bash
npm run eval
```

This script writes a JSON report under `backend/evaluation/results/` and prints a developer-focused summary to the terminal.

## What the metrics mean

- Recall@k: how many of the known relevant chunks were retrieved in the top k results.
  - Higher is better.
  - Useful for judging whether the retrieval stage is finding the evidence the answer depends on.
- Citation correctness: how often the selected citations match the set of relevant evidence chunks.
  - This catches hallucinated or unsupported citations.
- Answer correctness: a deterministic overlap score between the generated answer and the expected answer.
  - It is not a substitute for human judgment, but it is useful for baseline regression checks.
- Claim verification metrics: precision and recall for SUPPORTED, CONTRADICTED, and INSUFFICIENT_EVIDENCE labels.
  - Precision answers: “Of the claims I marked as supported, how many were actually supported?”
  - Recall answers: “Of the claims that were actually supported, how many did I catch?”
- Latency: average milliseconds for retrieval, verification, and total research time.

## Important separation of concerns

- Automated metrics are deterministic and reproducible.
- LLM-based judgment is intentionally omitted from the default baseline so the run remains cost-conscious and repeatable.
- This keeps model-driven quality assessment separate from controlled evaluation signals.

## Interpreting the baseline

The baseline is a measurement of the current implementation, not an improvement claim. If the score is weak on a particular question type, that is a sign to inspect retrieval tuning, evidence filtering, or claim verification logic.
