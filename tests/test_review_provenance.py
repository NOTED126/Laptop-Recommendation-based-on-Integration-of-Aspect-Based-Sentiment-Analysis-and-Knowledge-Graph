from pathlib import Path

import pytest

import ATE_ABSA_Pipeline as pipeline
from test_pipeline_subset import sample_reviews_from_file


@pytest.fixture
def review_csv(tmp_path: Path) -> Path:
    path = tmp_path / "laptop_reviews.csv"
    path.write_text(
        "Review Count,Review\n"
        "10,The battery life is excellent.\n"
        "20,The battery life is excellent.\n"
        "30,\n"
        "40,The keyboard is comfortable.\n",
        encoding="utf-8",
    )
    return path


@pytest.mark.parametrize("has_source_ids,expected_ids", [(True, [10, 40]), (False, [1, 4])])
def test_review_predictions_keep_original_identity(
    review_csv, monkeypatch, has_source_ids, expected_ids
):
    if not has_source_ids:
        rows = review_csv.read_text(encoding="utf-8").splitlines()
        review_csv.write_text(
            "\n".join(row.split(",", 1)[1] or '""' for row in rows) + "\n",
            encoding="utf-8",
        )

    class ShortReviewTokenizer:
        def __call__(self, text, **kwargs):
            return {"offset_mapping": [(0, len(text))]}

        def num_special_tokens_to_add(self, pair=False):
            return 2

    def predict_aspects(text, *models, **kwargs):
        aspect = "battery life" if "battery" in text else "keyboard"
        return [(aspect, "positive")]

    monkeypatch.setattr(pipeline, "ate_absa_pipeline", predict_aspects)
    raw, review_level = pipeline.process_review_file(
        review_csv, None, ShortReviewTokenizer(), None, None
    )

    assert raw["review_id"].tolist() == expected_ids
    assert raw["source_file"].tolist() == [review_csv.name, review_csv.name]
    assert review_level["review_id"].tolist() == expected_ids


def test_subset_reports_original_csv_data_rows(review_csv):
    _, sampled = sample_reviews_from_file(review_csv, review_count=4)

    assert sampled["source_row"].tolist() == [1, 4]
