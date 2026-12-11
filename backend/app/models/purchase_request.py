from decimal import Decimal
from enum import Enum
from pydantic import BaseModel, Field, ConfigDict


class PurchaseCategory(str, Enum):
    OFFICE_SUPPLIES = "OFFICE_SUPPLIES"
    IT_EQUIPMENT = "IT_EQUIPMENT"
    SOFTWARE = "SOFTWARE"
    SERVICES = "SERVICES"
    OTHER = "OTHER"


class Urgency(str, Enum):
    LOW = "LOW"
    NORMAL = "NORMAL"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class PurchaseRequest(BaseModel):
    model_config = ConfigDict(use_enum_values=True)

    request_id: str = Field(min_length=1, max_length=50)
    requester_name: str = Field(min_length=1, max_length=100)
    category: PurchaseCategory | None = None
    amount: Decimal | None = Field(
        default=None, gt=0, max_digits=12, decimal_places=2
    )
    cost_center: str | None = Field(
        default=None, min_length=1, max_length=50
    )
    budget_available: bool
    preferred_supplier: bool
    urgency: Urgency = Urgency.NORMAL
    exception_reason: str | None = Field(default=None, max_length=500)
    justification: str | None = Field(default=None, max_length=1000)
