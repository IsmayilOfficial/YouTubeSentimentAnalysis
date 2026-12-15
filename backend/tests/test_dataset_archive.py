import json
from pathlib import Path


REPOSITORY_ROOT = Path(__file__).resolve().parents[2]
PROFILE_PATH = REPOSITORY_ROOT / "data" / "datasets-profiles.json"


def test_all_benchmark_sources_exist_inside_research_archive():
    profiles = json.loads(PROFILE_PATH.read_text(encoding="utf-8"))

    assert len(profiles) == 12
    assert len({profile["id"] for profile in profiles}) == len(profiles)

    for profile in profiles:
        relative_path = Path(profile["filename"])
        source_path = (REPOSITORY_ROOT / relative_path).resolve()

        assert relative_path.parts[:2] == ("research", "archive"), profile["id"]
        assert source_path.is_relative_to(REPOSITORY_ROOT), profile["id"]
        assert source_path.is_file(), f"Missing CSV for {profile['id']}: {relative_path}"


def test_notebooks_and_their_original_csv_siblings_are_archived_together():
    archive = REPOSITORY_ROOT / "research" / "archive"
    notebooks = list(archive.glob("*.ipynb"))

    assert len(notebooks) == 7
    for notebook in notebooks:
        assert notebook.is_file()
        assert notebook.stat().st_size > 0

    # The original root-level CSVs are kept beside the notebooks. This preserves
    # their historical pd.read_csv("filename.csv") references without rewriting
    # notebook cells or saved outputs.
    for filename in ("commentsUK.csv", "commentsUS.csv", "movies.csv", "commedy_comment.csv"):
        assert (archive / filename).is_file(), filename
