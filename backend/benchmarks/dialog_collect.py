import time

from dialog_stand import Reply, Stand, arr, obj, text

Row = dict[str, object]


def card_state(body: object, session_id: str) -> Row:
    card = obj(body)
    messages = [obj(m) for m in arr(card.get("messages"))]
    checks = [obj(c) for c in arr(card.get("checks"))]
    draft = obj(card.get("ticket_draft"))
    return {
        "history": sum(m.get("session_id") == session_id for m in messages),
        "messages": len(messages),
        "tickets": sorted(text(obj(t).get("ticket_id")) for t in arr(card.get("tickets"))),
        "ticket_draft_id": draft.get("id"),
        "check": next((c for c in checks if c.get("session_id") == session_id), None),
    }


def card_facts(body: object) -> Row:
    return {key: value for key, value in obj(body).items() if key != "messages"}


def question(turn: Row) -> str:
    base = text(turn.get("text"))
    size = turn.get("pad_to")
    if isinstance(size, int) and base:
        return (base * (size // len(base) + 1))[:size]
    return base


def drafted(call: str, body: object) -> bool:
    if call == "ticket_draft":
        return obj(body).get("kind") == "draft"
    return obj(obj(body).get("ticket")).get("kind") == "draft"


async def send(stand: Stand, base: str, session_id: str, turn: Row) -> tuple[str | None, Reply]:
    call = text(turn.get("call"))
    if call == "diagnosis":
        return None, await stand.call("POST", f"{base}/checks/{session_id}/diagnosis")
    if call == "explanation":
        return None, await stand.call("POST", f"{base}/checks/{session_id}/explanation")
    if call == "ticket_draft":
        return None, await stand.call("POST", f"{base}/ticket-draft", {"session_id": session_id})
    asked = question(turn)
    body: dict[str, object] = {"text": asked, "session_id": session_id}
    return asked, await stand.call("POST", f"{base}/messages", body)


async def collect(stand: Stand, scenario: Row) -> Row:
    vehicle_id = text(scenario.get("vehicle_id"))
    session_id = text(scenario.get("session_id"))
    base = f"/vehicles/{vehicle_id}"
    started = time.perf_counter()
    before = await stand.call("GET", base)
    turns: list[Row] = []
    for turn in (obj(t) for t in arr(scenario.get("turns"))):
        asked, reply = await send(stand, base, session_id, turn)
        call = text(turn.get("call"))
        record: Row = {
            "call": call,
            "request": asked,
            "status": reply.status,
            "seconds": reply.seconds,
            "error": reply.error,
            "body": reply.body,
        }
        if reply.status == 200 and drafted(call, reply.body):
            card = await stand.call("GET", base)
            record["card_draft"] = obj(card.body).get("ticket_draft")
        turns.append(record)
    after = await stand.call("GET", base)
    return {
        "id": scenario.get("id"),
        "category": scenario.get("category"),
        "vehicle_id": vehicle_id,
        "session_id": session_id,
        "note": scenario.get("note"),
        "facts": card_facts(before.body),
        "before": card_state(before.body, session_id),
        "after": card_state(after.body, session_id),
        "seconds": round(time.perf_counter() - started, 2),
        "turns": turns,
    }
