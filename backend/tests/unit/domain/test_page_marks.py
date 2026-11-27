import pytest

from app.domain.page_marks import Glyph, Mark, PageLayout, locate_marks, quote_probes

WIDTH = 600.0
HEIGHT = 800.0


def line(text: str, left: float, top: float, size: float = 10.0) -> list[Glyph]:
    return [
        Glyph(char, left + i * size * 0.6, top, left + (i + 1) * size * 0.6, top + size)
        for i, char in enumerate(text)
    ]


def column(text: str, left: float, bottom: float, size: float = 10.0) -> list[Glyph]:
    return [
        Glyph(char, left, bottom - (i + 1) * size * 0.6, left + size, bottom - i * size * 0.6)
        for i, char in enumerate(text)
    ]


def rounded(mark: Mark) -> tuple[float, ...]:
    return tuple(round(value, 6) for value in (mark.x, mark.y, mark.width, mark.height))


def page(*lines: list[Glyph]) -> PageLayout:
    return PageLayout(WIDTH, HEIGHT, tuple(g for glyphs in lines for g in glyphs))


def test_quote_over_two_lines_gives_one_rect_per_line_in_page_fractions() -> None:
    layout = page(
        line("Затяжку болтов крышек", 60, 100),
        line("производить моментом 421-461 Н*м", 60, 114),
    )

    marks = locate_marks(layout, "Затяжку болтов крышек производить моментом 421-461 Н*м")

    assert [rounded(mark) for mark in marks] == [
        rounded(Mark(x=0.1, y=0.125, width=21 * 6 / WIDTH, height=10 / HEIGHT)),
        rounded(Mark(x=0.1, y=0.1425, width=32 * 6 / WIDTH, height=10 / HEIGHT)),
    ]


def test_hyphenated_break_page_number_and_spacing_do_not_matter() -> None:
    layout = page(
        line("12", 290, 760),
        line("Проверить зазор между коро-", 60, 100),
        line("мыслом и клапаном 0,25-0,30 мм", 60, 114),
    )

    marks = locate_marks(layout, "12\n\nПроверить  зазор между коромыслом\nи клапаном 0,25-0,30 мм")

    assert [round(mark.y * HEIGHT) for mark in marks] == [100, 114]


def test_first_sixty_characters_are_tried_when_the_whole_quote_differs() -> None:
    text = "Пониженное давление масла: неисправен манометр, заменить исправным прибором"
    layout = page(line(text, 60, 100))

    marks = locate_marks(layout, f"{text} и дальше текст, которого на странице нет")

    probe = quote_probes(f"{text} и дальше")[1]
    assert len(probe) == 60
    assert len(marks) == 1
    assert marks[0].width == pytest.approx(len(probe) * 6 / WIDTH)


def test_text_that_is_not_on_the_page_gives_no_rects() -> None:
    layout = page(line("Проверить и отрегулировать зазоры", 60, 100))

    assert locate_marks(layout, "Заменить вкладыши коленчатого вала") == []


def test_page_without_text_layer_gives_no_rects() -> None:
    assert locate_marks(PageLayout(WIDTH, HEIGHT, ()), "Затяжку болтов крышек") == []


@pytest.mark.parametrize("quote", ["", "   ", "41", "Рис. 5"])
def test_too_short_quotes_are_never_located(quote: str) -> None:
    layout = page(line("Рис. 5 Рис. 5 41", 60, 100))

    assert locate_marks(layout, quote) == []


def test_vertical_table_text_gives_one_rect_per_column() -> None:
    layout = page(column("Вал распределительный", 100, 700), column("Сталь 45", 140, 700))

    marks = locate_marks(layout, "Вал распределительный Сталь 45")

    assert len(marks) == 2
    assert marks[0].width == pytest.approx(10 / WIDTH)
    assert marks[0].height == pytest.approx(21 * 6 / HEIGHT)


def test_far_apart_runs_on_one_line_stay_separate() -> None:
    layout = page(line("Крышка", 60, 100), line("подшипника", 400, 100))

    marks = locate_marks(layout, "Крышка подшипника")

    assert len(marks) == 2


def test_rects_stay_inside_the_page() -> None:
    layout = page(line("Поверхности опорных шеек", 560, 795))

    marks = locate_marks(layout, "Поверхности опорных шеек")

    assert all(0 <= m.x and m.x + m.width <= 1 and 0 <= m.y and m.y + m.height <= 1 for m in marks)
