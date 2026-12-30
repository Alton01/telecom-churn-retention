import os
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

import engine
from schemas import (AssessRequest, AssessResult, CustomerDetail, CustomerTable,
                     PlannerSettings, PlanResult)

app = FastAPI(
    title="ChurnPred API",
    description="Telecom churn prediction, customer lifetime value and retention planning (Cell2Cell data).",
    version="1.0.0",
)

# Allow the web app (and local development) to call the API
origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


def _settings(settings: PlannerSettings):
    return settings.model_dump(exclude_none=True)


@app.get("/")
def health():
    # Quick check that the API is running
    return {
        "status": "ok",
        "model": engine.META["model"]["type"],
        "trees": engine.META["model"]["trees"],
        "features": len(engine.FEATURES),
        "demo_customers": len(engine.DEMO_IDS),
    }


@app.get("/api/model-info")
def model_info():
    # Everything the About page and form need: results, curves, labels, choices and defaults
    labels = engine.FEATURE_LABELS
    drivers = [
        {**d, "label": labels.get(engine.base_name(d["feature"]), d["feature"])}
        for d in engine.META["top_drivers"]
    ]
    return {
        "data": engine.META["data"],
        "metrics": engine.META["metrics"],
        "calibration_test": engine.META["calibration_test"],
        "planner_test": engine.META["planner_test"],
        "top_drivers": drivers,
        "tenure_curve": engine.META["tenure_curve"],
        "rescale": engine.META["rescale"],
        "planner_defaults": engine.PLANNER_DEFAULTS,
        "categories": engine.INPUTS["categories"],
        "defaults": engine.DEFAULTS,
        "feature_labels": labels,
        "trees": engine.META["model"]["trees"],
        "features": len(engine.FEATURES),
    }


@app.post("/api/assess", response_model=AssessResult)
def assess(request: AssessRequest):
    # Churn chance, value, reasons and recommendation for one customer
    customer = request.customer.model_dump(exclude_unset=True)
    return engine.assess(customer, _settings(request.settings))


@app.get("/api/plan", response_model=PlanResult)
def plan(settings: Annotated[PlannerSettings, Query()]):
    # Compare targeting strategies and choose who to contact within the budget
    return engine.plan(_settings(settings))


@app.get("/api/customers", response_model=CustomerTable)
def customers(
    settings: Annotated[PlannerSettings, Query()],
    sort: Literal["value_at_risk", "churn_risk", "clv", "monthly_revenue"] = "value_at_risk",
    offset: Annotated[int, Query(ge=0, le=5000)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
):
    # Demo customers ranked by the chosen measure, one page at a time
    return engine.customer_table(_settings(settings), sort=sort, offset=offset, limit=limit)


@app.get("/api/customers/{customer_id}", response_model=CustomerDetail)
def customer_detail(customer_id: int, settings: Annotated[PlannerSettings, Query()]):
    # One demo customer's stored details and their assessment
    record = engine.demo_record(customer_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Customer not found in the demo base")
    customer = {k: v for k, v in record.items() if k != "CustomerID"}
    return {
        "customer_id": customer_id,
        "record": customer,
        "assessment": engine.assess(customer, _settings(settings)),
    }