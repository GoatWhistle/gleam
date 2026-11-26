from pathlib import Path

SOURCE = Path(__file__).resolve().parents[3] / "src"


def test_product_code_never_reads_the_evaluation_truth() -> None:
    offenders = [
        str(path.relative_to(SOURCE))
        for path in SOURCE.rglob("*.py")
        if "rag_questions" in path.read_text(encoding="utf-8")
        or "benchmarks" in path.read_text(encoding="utf-8")
    ]

    assert offenders == []
