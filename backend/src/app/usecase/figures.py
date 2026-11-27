import asyncio
from collections.abc import Callable, Sequence
from dataclasses import dataclass

from app.domain.errors import ModelFailure, ModelTimeout
from app.domain.manual import normalize, shows_figure
from app.usecase.dto import FigureRecord, ManualSource, ManualSourcePage
from app.usecase.interface import FigureCache, FigureVision, ManualLibrary, ManualPdf

NO_FIGURE = "НЕТ РИСУНКА"
CONTEXT_CHARS = 1200
NEIGHBOUR_CHARS = 500
SAVE_EVERY = 48

INSTRUCTION = """Это страница PDF {page} документа «{title}» ({designation}).
Опиши по-русски рисунки, чертежи и схемы на этой странице так, чтобы механик нашёл их поиском:
что за узел или деталь, что показано (общий вид, разрез, схема, порядок затяжки, регулировка),
обозначения позиций и подписи, размеры и значения, если они видны на изображении.
Пиши только то, что видно на изображении или прямо следует из подписи к рисунку. Не выдумывай
названия деталей, которых нет в подписях. 3–8 предложений, без вступления и без markdown.
Если на странице нет рисунка, чертежа или схемы, ответь ровно: {no_figure}

Текст этой страницы:
{text}
{neighbours}"""


@dataclass(frozen=True, slots=True, kw_only=True)
class FigureReport:
    candidates: int
    described: int
    without_figure: int
    reused: int
    failed: int


@dataclass(frozen=True, slots=True, kw_only=True)
class FigureTask:
    source: ManualSource
    page: ManualSourcePage
    before: str
    after: str


class DescribeFigures:
    def __init__(
        self,
        library: ManualLibrary,
        pdf: ManualPdf,
        vision: FigureVision,
        cache: FigureCache,
        model: str,
        concurrency: int = 4,
        progress: Callable[[int, int], None] | None = None,
    ) -> None:
        self._library = library
        self._pdf = pdf
        self._vision = vision
        self._cache = cache
        self._model = model
        self._limit = asyncio.Semaphore(concurrency)
        self._progress = progress

    async def __call__(self) -> FigureReport:
        stored = {(f.slug, f.pdf_page): f for f in await self._cache.load()}
        tasks = await self._tasks()
        todo = [t for t in tasks if _key(t) not in stored or stored[_key(t)].model != self._model]
        failed = 0
        done = 0
        for start in range(0, len(todo), SAVE_EVERY):
            batch = todo[start : start + SAVE_EVERY]
            results = await asyncio.gather(*(self._describe(task) for task in batch))
            for record in results:
                if record is None:
                    failed += 1
                else:
                    stored[(record.slug, record.pdf_page)] = record
            done += len(batch)
            await self._cache.save(sorted(stored.values(), key=lambda f: (f.slug, f.pdf_page)))
            if self._progress is not None:
                self._progress(done, len(todo))
        wanted = {_key(t) for t in tasks}
        current = [f for key, f in stored.items() if key in wanted and f.model == self._model]
        return FigureReport(
            candidates=len(tasks),
            described=sum(1 for f in current if f.description),
            without_figure=sum(1 for f in current if not f.description),
            reused=len(tasks) - len(todo),
            failed=failed,
        )

    async def _tasks(self) -> list[FigureTask]:
        tasks = []
        for source in await self._library.manuals():
            pages = await self._library.pages(source.slug)
            for index, page in enumerate(pages):
                if not (page.figure or shows_figure(page.text)):
                    continue
                before = pages[index - 1].text[-NEIGHBOUR_CHARS:] if index > 0 else ""
                after = pages[index + 1].text[:NEIGHBOUR_CHARS] if index + 1 < len(pages) else ""
                tasks.append(FigureTask(source=source, page=page, before=before, after=after))
        return tasks

    async def _describe(self, task: FigureTask) -> FigureRecord | None:
        async with self._limit:
            try:
                image = await self._pdf.image(task.source, task.page.pdf_page)
                answer = await self._ask(image, task)
            except ModelFailure:
                return None
        text = normalize(answer)
        return FigureRecord(
            slug=task.source.slug,
            pdf_page=task.page.pdf_page,
            model=self._model,
            description="" if NO_FIGURE in text.upper() or not text else text,
        )

    async def _ask(self, image: bytes, task: FigureTask) -> str:
        try:
            return await self._vision.describe(image, instruction_for(task))
        except ModelTimeout:
            raise
        except ModelFailure:
            if not (task.before or task.after):
                raise
        bare = FigureTask(source=task.source, page=task.page, before="", after="")
        return await self._vision.describe(image, instruction_for(bare))


def instruction_for(task: FigureTask) -> str:
    neighbours = []
    if task.page.figure and task.before:
        neighbours.append(f"\nКонец предыдущей страницы:\n{normalize(task.before)}")
    if task.page.figure and task.after:
        neighbours.append(f"\nНачало следующей страницы:\n{normalize(task.after)}")
    return INSTRUCTION.format(
        page=task.page.pdf_page,
        title=task.source.title,
        designation=task.source.designation,
        no_figure=NO_FIGURE,
        text=normalize(task.page.text)[:CONTEXT_CHARS] or "(текстового слоя нет)",
        neighbours="".join(neighbours),
    )


def figures_by_page(figures: Sequence[FigureRecord], model: str) -> dict[tuple[str, int], str]:
    return {
        (f.slug, f.pdf_page): f.description for f in figures if f.model == model and f.description
    }


def _key(task: FigureTask) -> tuple[str, int]:
    return (task.source.slug, task.page.pdf_page)
