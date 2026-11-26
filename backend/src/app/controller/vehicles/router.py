from dataclasses import dataclass
from typing import Annotated

from fastapi import APIRouter, Depends, Request

from app.controller.errors import ErrorResponse
from app.controller.vehicles.schemas import (
    VehicleDetail,
    VehicleSummary,
    vehicle_detail,
    vehicle_summary,
)
from app.usecase.fleet import GetVehicle, ListVehicles

router = APIRouter(tags=["vehicles"])


@dataclass(frozen=True, slots=True)
class VehicleUseCases:
    list_vehicles: ListVehicles
    get_vehicle: GetVehicle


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
