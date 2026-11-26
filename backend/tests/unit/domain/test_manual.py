import itertools

import pytest

from app.domain.fleet import EngineFamily
from app.domain.manual import ManualPage, chunk_page, normalize, passages_for

WORDS = " ".join(f"слово{n}" for n in range(600))


def test_normalize_joins_lines_and_keeps_paragraphs() -> None:
    text = "Момент\nзатяжки\n\n\n  гаек   крышек\nподшипников  \n"

    assert normalize(text) == "Момент затяжки\n\nгаек крышек подшипников"


def test_short_page_is_one_chunk() -> None:
    assert chunk_page("Зазор в клапанах 0,25–0,30 мм") == ["Зазор в клапанах 0,25–0,30 мм"]


def test_empty_page_has_no_chunks() -> None:
    assert chunk_page(" \n\n ") == []


def test_long_page_is_cut_into_bounded_overlapping_chunks() -> None:
    chunks = chunk_page(WORDS)

    assert len(chunks) > 1
    assert all(len(chunk) <= 900 for chunk in chunks)
    for left, right in itertools.pairwise(chunks):
        assert left.split()[-1] in right.split()[:30]
    covered = set(" ".join(chunks).split())
    assert covered == set(WORDS.split())


def test_cut_prefers_a_paragraph_boundary() -> None:
    first = "а" * 600
    text = f"{first}\n\n{'б ' * 300}"

    assert chunk_page(text)[0] == first


def test_overlap_must_leave_progress() -> None:
    with pytest.raises(ValueError):
        chunk_page(WORDS, size=100, overlap=60)


def test_passages_keep_page_family_order_and_ocr_flag() -> None:
    page = ManualPage("yamz-236m2-rk", 112, WORDS, ocr=True)

    passages = passages_for(page, EngineFamily.YAMZ_236M2)

    assert [p.ord for p in passages] == list(range(len(passages)))
    assert {(p.slug, p.pdf_page, p.family, p.ocr) for p in passages} == {
        ("yamz-236m2-rk", 112, EngineFamily.YAMZ_236M2, True)
    }
