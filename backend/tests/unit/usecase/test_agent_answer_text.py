from agent_replies import answering, reply


def test_invented_numbers_are_flagged() -> None:
    result, _ = reply(
        [
            {"action": "search_manual", "query": "коренные подшипники"},
            answering([1], checks="Затянуть моментом 500 Н*м"),
        ]
    )

    assert result.answer.unsupported_numbers == ("500",)


def test_numbers_in_hypotheses_are_flagged_even_if_the_manual_has_them() -> None:
    result, _ = reply(
        [
            {"action": "search_manual", "query": "коренные подшипники"},
            answering(
                [1],
                hypotheses="Возможно, момент затяжки ниже 421 Н*м",
                checks="Затянуть моментом 421-461 Н*м",
            ),
        ]
    )

    assert result.answer.unsupported_numbers == ("421",)


def test_fragment_numbers_become_document_pages() -> None:
    result, _ = reply(
        [
            {"action": "search_manual", "query": "коренные подшипники"},
            answering(
                [1],
                checks="Затянуть моментом 421-461 Н*м (п. 2.8, фрагмент [1]). Повторить [1].",
            ),
        ]
    )

    assert result.answer.checks == (
        "Затянуть моментом 421-461 Н*м (п. 2.8, yamz-236m2-rk РК, с. 41). "
        "Повторить (yamz-236m2-rk РК, с. 41)."
    )
    assert result.answer.unsupported_numbers == ()


def test_unsourced_sentence_is_removed_and_explained() -> None:
    result, _ = reply(
        [
            {"action": "search_manual", "query": "коренные подшипники"},
            answering([1], checks="Затянуть моментом 421-461 Н*м. Зазор держать 999 мм."),
        ]
    )

    assert "999" not in result.answer.checks
    assert result.answer.unsupported_numbers == ("999",)
    assert "убраны утверждения с числами" in result.answer.limitations


def test_number_from_another_found_page_cites_that_page() -> None:
    result, _ = reply(
        [
            {"action": "search_manual", "query": "коренные подшипники зазор клапанов"},
            answering([1], checks="Момент 421-461 Н*м. Зазор 0,25-0,3 мм."),
        ]
    )

    assert result.answer.unsupported_numbers == ()
    assert {c.pdf_page for c in result.citations} >= {41, 43}


def test_hypothesis_sentences_with_numbers_are_removed() -> None:
    result, _ = reply(
        [
            {"action": "search_manual", "query": "коренные подшипники"},
            answering(
                [1],
                hypotheses="Возможно, ослаб болт. Момент мог упасть ниже 421 Н*м.",
                checks="Затянуть моментом 421-461 Н*м",
            ),
        ]
    )

    assert result.answer.hypotheses == "Возможно, ослаб болт."


def test_contradicting_pages_are_kept_in_their_own_section() -> None:
    result, _ = reply(
        [
            {"action": "search_manual", "query": "коренные подшипники зазор клапанов"},
            answering(
                [1, 2],
                checks="Затянуть моментом 421-461 Н*м",
                conflicts="Страницы расходятся: одна даёт 421-461 Н*м, другая 0,25-0,3 мм.",
            ),
        ]
    )

    assert "421-461" in result.answer.conflicts
    assert result.answer.unsupported_numbers == ()


def test_plain_fragment_mentions_become_document_pages() -> None:
    result, _ = reply(
        [
            {"action": "search_manual", "query": "коренные подшипники зазор клапанов"},
            answering(
                [1, 2], checks="Момент 421-461 Н*м (фрагменты 1, 2). Повторить по фрагменту 1."
            ),
        ]
    )

    assert "фрагмент" not in result.answer.checks
    assert "с. 41" in result.answer.checks
    assert result.answer.unsupported_numbers == ()


def test_no_conflict_statement_leaves_the_conflicts_block_empty() -> None:
    result, _ = reply(
        [
            {"action": "search_manual", "query": "коренные подшипники"},
            answering(
                [1],
                checks="Затянуть моментом 421-461 Н*м",
                conflicts="Противоречий между фрагментами нет. Отдельно: страница про другой двигатель.",
            ),
        ]
    )

    assert result.answer.conflicts == ""
    assert "Отдельно: страница про другой двигатель." in result.answer.limitations


def test_limitations_mentioning_a_ban_do_not_flag_one() -> None:
    result, _ = reply(
        [
            {"action": "search_manual", "query": "коренные подшипники"},
            answering(
                [1],
                checks="Затянуть моментом 421-461 Н*м",
                limitations="Нет указания, запрещена ли эксплуатация при этой неисправности.",
            ),
        ]
    )

    assert result.answer.unsupported_ban is False


def test_adjacent_page_references_share_one_bracket() -> None:
    result, _ = reply(
        [
            {"action": "search_manual", "query": "коренные подшипники зазор клапанов"},
            answering([1, 2], checks="Момент 421-461 Н*м [1][2]."),
        ]
    )

    assert ")(" not in result.answer.checks
    assert "; yamz-236m2-rk РК, с. " in result.answer.checks
