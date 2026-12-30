from typing import Annotated, Literal, Optional, Union

from pydantic import BaseModel, Field, field_validator

from engine import INPUTS

CATEGORIES = INPUTS["categories"]

# Reusable field types with sensible limits
Amount = Annotated[Optional[float], Field(ge=0, le=100000)]
Count = Annotated[Optional[float], Field(ge=0, le=100000)]
Change = Annotated[Optional[float], Field(ge=-100000, le=100000)]
YesNo = Optional[bool]


class CustomerIn(BaseModel):
    # One customer's details. Leave a field out to use the typical value; send null for unknown.
    MonthlyRevenue: Amount = None
    MonthlyMinutes: Amount = None
    TotalRecurringCharge: Amount = None
    DirectorAssistedCalls: Count = None
    OverageMinutes: Amount = None
    RoamingCalls: Count = None
    PercChangeMinutes: Change = None
    PercChangeRevenues: Change = None
    DroppedCalls: Count = None
    BlockedCalls: Count = None
    UnansweredCalls: Count = None
    CustomerCareCalls: Count = None
    ThreewayCalls: Count = None
    ReceivedCalls: Count = None
    OutboundCalls: Count = None
    InboundCalls: Count = None
    PeakCallsInOut: Count = None
    OffPeakCallsInOut: Count = None
    DroppedBlockedCalls: Count = None
    CallForwardingCalls: Count = None
    CallWaitingCalls: Count = None
    MonthsInService: Annotated[Optional[int], Field(ge=0, le=120)] = None
    UniqueSubs: Count = None
    ActiveSubs: Count = None
    Handsets: Count = None
    HandsetModels: Count = None
    CurrentEquipmentDays: Annotated[Optional[float], Field(ge=0, le=5000)] = None
    AgeHH1: Annotated[Optional[float], Field(ge=0, le=99)] = None
    AgeHH2: Annotated[Optional[float], Field(ge=0, le=99)] = None
    ChildrenInHH: YesNo = None
    HandsetRefurbished: YesNo = None
    HandsetWebCapable: YesNo = None
    TruckOwner: YesNo = None
    RVOwner: YesNo = None
    BuysViaMailOrder: YesNo = None
    RespondsToMailOffers: YesNo = None
    OptOutMailings: YesNo = None
    NonUSTravel: YesNo = None
    OwnsComputer: YesNo = None
    HasCreditCard: YesNo = None
    RetentionCalls: Count = None
    RetentionOffersAccepted: Count = None
    NewCellphoneUser: YesNo = None
    NotNewCellphoneUser: YesNo = None
    ReferralsMadeBySubscriber: Count = None
    IncomeGroup: Annotated[Optional[int], Field(ge=0, le=9)] = None
    OwnsMotorcycle: YesNo = None
    AdjustmentsToCreditRating: Count = None
    HandsetPrice: Amount = None
    MadeCallToRetentionTeam: YesNo = None
    CreditRating: Annotated[Optional[int], Field(ge=1, le=7)] = None
    PrizmCode: Optional[str] = None
    Occupation: Optional[str] = None
    MaritalStatus: Optional[str] = None
    HomeownershipKnown: YesNo = None
    Market: Annotated[Optional[str], Field(max_length=10)] = None

    @field_validator("PrizmCode", "Occupation", "MaritalStatus")
    @classmethod
    def known_category(cls, value, info):
        # Text choices must be ones the model was trained on
        if value is not None and value not in CATEGORIES[info.field_name]:
            raise ValueError(f"must be one of {CATEGORIES[info.field_name]}")
        return value


class PlannerSettings(BaseModel):
    # Business assumptions; leave any out to use the defaults
    margin: Annotated[Optional[float], Field(ge=0.05, le=0.95, description="Share of revenue that is profit")] = None
    annual_discount: Annotated[Optional[float], Field(ge=0, le=0.5, description="Yearly discount rate")] = None
    horizon: Annotated[Optional[int], Field(ge=12, le=60, description="Months of future value counted")] = None
    offer_cost: Annotated[Optional[float], Field(ge=1, le=1000, description="Cost of one retention offer ($)")] = None
    save_rate: Annotated[Optional[float], Field(ge=0.01, le=0.9, description="Share of would-be leavers the offer keeps")] = None
    budget: Annotated[Optional[float], Field(ge=0, le=1000000, description="Campaign budget ($)")] = None


class AssessRequest(BaseModel):
    customer: CustomerIn = CustomerIn()
    settings: PlannerSettings = PlannerSettings()


class Settings(BaseModel):
    margin: float
    annual_discount: float
    horizon: int
    offer_cost: float
    save_rate: float
    budget: float


class Reason(BaseModel):
    feature: str
    label: str
    value: Union[float, str, None]
    impact: float
    direction: str
    action: Optional[str]


class AssessResult(BaseModel):
    churn_chance_sample: float
    churn_chance_month: float
    churn_chance_12m: float
    risk_percentile: float
    risk_group: int
    clv: float
    value_at_risk: float
    expected_months: float
    expected_gain: float
    worth_contacting: bool
    break_even_value: float
    survival: list[float]
    reasons: list[Reason]
    actions: list[str]
    settings: Settings


class Strategy(BaseModel):
    strategy: str
    contacted: int
    spend: float
    expected_customers_saved: float
    expected_value_saved: float
    net_gain: float
    return_per_dollar: float


class BudgetPoint(BaseModel):
    contacted: int
    spend: float
    net_gain: float


class CustomerRow(BaseModel):
    customer_id: int
    months_in_service: Optional[int]
    monthly_revenue: Optional[float]
    churn_chance_month: float
    churn_chance_12m: float
    risk_group: int
    clv: float
    value_at_risk: float
    expected_gain: float
    top_driver: Optional[str]
    suggested_action: Optional[str]

class PlanResult(BaseModel):
    settings: Settings
    customers_in_base: int
    break_even_value: float
    worth_contacting: int
    best_budget: float
    best_net_gain: float
    strategies: list[Strategy]
    budget_curve: list[BudgetPoint]
    chosen: list[CustomerRow]
    chosen_total: int


class CustomerTable(BaseModel):
    total: int
    offset: int
    limit: int
    sort: Literal["value_at_risk", "churn_risk", "clv", "monthly_revenue"]
    settings: Settings
    rows: list[CustomerRow]


class CustomerDetail(BaseModel):
    customer_id: int
    record: dict
    assessment: AssessResult