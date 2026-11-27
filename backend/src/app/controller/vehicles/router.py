from dataclasses import dataclass
from typing import Annotated

from fastapi import APIRouter, Depends, Request

from app.controller.errors import ErrorResponse
from app.controller.vehicles.mappers import (
    draft_out,
    fleet_week,
    message_out,
    ticket_out,
    vehicle_detail,
    vehicle_summary,
)
from app.controller.vehicles.schemas import (
    DraftRequest,
    DraftResult,
    FleetWeek,
    Message,
    MessageInput,
    SubmitRequest,
    Ticket,
    VehicleDetail,
    VehicleSummary,
)
from app.usecase.conversation import AnswerMessage
from app.usecase.diagnosis import RunDiagnosis
from app.usecase.explanations import ExplanationJobs
from app.usecase.fleet import GetVehicle, ListVehicles
from app.usecase.fleet_timeline import FleetTimeline
from app.usecase.tickets import DraftTicket, SubmitTicket

router = APIRouter(tags=["vehicles"])


@dataclass(frozen=True, slots=True)
class VehicleUseCases:
    list_vehicles: ListVehicles
    get_vehicle: GetVehicle
    run_diagnosis: RunDiagnosis
    explain_check: ExplanationJobs
    answer_message: AnswerMessage
    draft_ticket: DraftTicket
    submit_ticket: SubmitTicket
    fleet_timeline: FleetTimeline


def vehicle_use_cases(request: Request) -> VehicleUseCases:
    use_cases = request.app.state.vehicles
    if not isinstance(use_cases, VehicleUseCases):
        raise TypeError("Vehicle use cases are not configured")
    return use_cases


UseCases = Annotated[VehicleUseCases, Depends(vehicle_use_cases)]


@router.get("/vehicles", response_model=list[VehicleSummary])
async def list_vehicles(use_cases: UseCases) -> list[VehicleSummary]:
    return [vehicle_summary(item) for item in await use_cases.list_vehicles()]


@router.get("/fleet/timeline", response_model=list[FleetWeek])
async def fleet_timeline(use_cases: UseCases) -> list[FleetWeek]:
    return [fleet_week(week) for week in await use_cases.fleet_timeline()]


@router.get(
    "/vehicles/{vehicle_id}",
    response_model=VehicleDetail,
    responses={404: {"model": ErrorResponse}},
)
async def get_vehicle(vehicle_id: str, use_cases: UseCases) -> VehicleDetail:
    return vehicle_detail(await use_cases.get_vehicle(vehicle_id))


@router.post(
    "/vehicles/{vehicle_id}/checks/{session_id}/diagnosis",
    response_model=Message,
    responses={404: {"model": ErrorResponse}, 503: {"model": ErrorResponse}},
)
async def run_diagnosis(vehicle_id: str, session_id: str, use_cases: UseCases) -> Message:
    return message_out(await use_cases.run_diagnosis(vehicle_id, session_id))


@router.post(
    "/vehicles/{vehicle_id}/checks/{session_id}/explanation",
    response_model=Message,
    responses={
        404: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        503: {"model": ErrorResponse},
    },
)
async def explain_check(vehicle_id: str, session_id: str, use_cases: UseCases) -> Message:
    return message_out(await use_cases.explain_check(vehicle_id, session_id))


@router.post(
    "/vehicles/{vehicle_id}/messages",
    response_model=Message,
    responses={404: {"model": ErrorResponse}, 503: {"model": ErrorResponse}},
)
async def answer_message(vehicle_id: str, body: MessageInput, use_cases: UseCases) -> Message:
    reply = await use_cases.answer_message(vehicle_id, body.text, body.session_id)
    return message_out(reply)


@router.post(
    "/vehicles/{vehicle_id}/ticket-draft",
    response_model=DraftResult,
    responses={404: {"model": ErrorResponse}, 503: {"model": ErrorResponse}},
)
async def draft_ticket(vehicle_id: str, body: DraftRequest, use_cases: UseCases) -> DraftResult:
    outcome = await use_cases.draft_ticket(vehicle_id, body.session_id)
    if outcome.draft is None:
        reason = None if outcome.refusal is None else outcome.refusal.value
        return DraftResult(
            kind="refusal", draft=None, reason=reason, recommendation=outcome.recommendation
        )
    return DraftResult(kind="draft", draft=draft_out(outcome.draft), reason=None)


@router.post(
    "/vehicles/{vehicle_id}/tickets",
    response_model=Ticket,
    responses={
        404: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        502: {"model": ErrorResponse},
        503: {"model": ErrorResponse},
    },
)
async def submit_ticket(vehicle_id: str, body: SubmitRequest, use_cases: UseCases) -> Ticket:
    ticket = await use_cases.submit_ticket(
        vehicle_id, body.draft_id, body.acknowledged_warning, body.urgency
    )
    return ticket_out(ticket)
