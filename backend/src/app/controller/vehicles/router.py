from dataclasses import dataclass
from typing import Annotated

from fastapi import APIRouter, Depends, Request

from app.controller.errors import ErrorResponse
from app.controller.vehicles.schemas import (
    Message,
    MessageInput,
    VehicleDetail,
    VehicleSummary,
    message_out,
    vehicle_detail,
    vehicle_summary,
)
from app.usecase.conversation import AnswerMessage
from app.usecase.diagnosis import RunDiagnosis
from app.usecase.fleet import GetVehicle, ListVehicles

router = APIRouter(tags=["vehicles"])


@dataclass(frozen=True, slots=True)
class VehicleUseCases:
    list_vehicles: ListVehicles
    get_vehicle: GetVehicle
    run_diagnosis: RunDiagnosis
    answer_message: AnswerMessage


def vehicle_use_cases(request: Request) -> VehicleUseCases:
    use_cases = request.app.state.vehicles
    if not isinstance(use_cases, VehicleUseCases):
        raise TypeError("Vehicle use cases are not configured")
    return use_cases


UseCases = Annotated[VehicleUseCases, Depends(vehicle_use_cases)]


@router.get("/vehicles", response_model=list[VehicleSummary])
async def list_vehicles(use_cases: UseCases) -> list[VehicleSummary]:
    return [vehicle_summary(item) for item in await use_cases.list_vehicles()]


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
    "/vehicles/{vehicle_id}/messages",
    response_model=Message,
    responses={404: {"model": ErrorResponse}, 503: {"model": ErrorResponse}},
)
async def answer_message(vehicle_id: str, body: MessageInput, use_cases: UseCases) -> Message:
    reply = await use_cases.answer_message(vehicle_id, body.text, body.session_id)
    return message_out(reply)
