import json
import math
from pathlib import Path

import numpy as np
import xgboost as xgb

MODELS = Path(__file__).parent / "models"

# Load the model, its settings and the demo customer base once at start-up
with open(MODELS / "app_meta.json") as f:
    META = json.load(f)

with open(MODELS / "demo_customers.json") as f:
    DEMO = json.load(f)

BOOSTER = xgb.Booster()
BOOSTER.load_model(str(MODELS / "churn_xgb.json"))

FEATURES = META["model"]["features"]
INPUTS = META["inputs"]
INPUT_COLS = INPUTS["columns"]
CAT_COLS = INPUTS["categorical"]
BIG_MARKETS = set(INPUTS["big_markets"])
DEFAULTS = INPUTS["defaults"]
REVENUE_MEDIAN = INPUTS["revenue_median"]
SAMPLE_RATE = META["rescale"]["sample_rate"]
REAL_RATE = META["rescale"]["real_rate"]
PLANNER_DEFAULTS = META["planner_defaults"]

# Columns where 0 means unknown, and columns where negative values are errors
ZERO_MEANS_UNKNOWN = {"AgeHH1", "AgeHH2", "IncomeGroup"}
NO_NEGATIVES = {"MonthlyRevenue", "TotalRecurringCharge", "CurrentEquipmentDays"}

# Which model columns belong to each text column (e.g. Market_NYC belongs to Market)
DUMMIES = {col: [f for f in FEATURES if f.startswith(col + "_")] for col in CAT_COLS}
DUMMY_SET = {f for cols in DUMMIES.values() for f in cols}
NUMERIC_FEATURES = [f for f in FEATURES if f not in DUMMY_SET]
FEATURE_INDEX = {f: i for i, f in enumerate(FEATURES)}

# Baseline monthly churn by tenure month, from the survival analysis
_h0 = sorted((int(k), float(v)) for k, v in META["baseline_hazard"].items())
H0_MIN, H0_MAX = _h0[0][0], _h0[-1][0]
H0 = np.zeros(H0_MAX + 1)
for _month, _rate in _h0:
    H0[_month] = _rate

# Plain-English names for the model's inputs
FEATURE_LABELS = {
    "MonthlyRevenue": "Monthly bill ($)",
    "MonthlyMinutes": "Minutes used per month",
    "TotalRecurringCharge": "Plan charge per month ($)",
    "DirectorAssistedCalls": "Operator-assisted calls",
    "OverageMinutes": "Minutes over plan",
    "RoamingCalls": "Roaming calls",
    "PercChangeMinutes": "Change in minutes used (%)",
    "PercChangeRevenues": "Change in monthly bill (%)",
    "DroppedCalls": "Dropped calls",
    "BlockedCalls": "Blocked calls",
    "UnansweredCalls": "Unanswered calls",
    "CustomerCareCalls": "Customer care calls",
    "ThreewayCalls": "Three-way calls",
    "ReceivedCalls": "Calls received",
    "OutboundCalls": "Outgoing calls",
    "InboundCalls": "Incoming calls",
    "PeakCallsInOut": "Peak-time calls",
    "OffPeakCallsInOut": "Off-peak calls",
    "DroppedBlockedCalls": "Dropped or blocked calls",
    "CallForwardingCalls": "Call forwarding calls",
    "CallWaitingCalls": "Call waiting calls",
    "MonthsInService": "Months as a customer",
    "UniqueSubs": "Lines on the account",
    "ActiveSubs": "Active lines",
    "Handsets": "Handsets owned",
    "HandsetModels": "Handset models owned",
    "CurrentEquipmentDays": "Handset age (days)",
    "AgeHH1": "Account holder age",
    "AgeHH2": "Second household member age",
    "ChildrenInHH": "Children in household",
    "HandsetRefurbished": "Refurbished handset",
    "HandsetWebCapable": "Web-capable handset",
    "TruckOwner": "Owns a truck",
    "RVOwner": "Owns a recreational vehicle",
    "BuysViaMailOrder": "Buys by mail order",
    "RespondsToMailOffers": "Responds to mail offers",
    "OptOutMailings": "Opted out of mailings",
    "NonUSTravel": "Travels abroad",
    "OwnsComputer": "Owns a computer",
    "HasCreditCard": "Has a credit card",
    "RetentionCalls": "Calls to the retention team",
    "RetentionOffersAccepted": "Retention offers accepted",
    "NewCellphoneUser": "New mobile user",
    "NotNewCellphoneUser": "Experienced mobile user",
    "ReferralsMadeBySubscriber": "Referrals made",
    "IncomeGroup": "Income group (1 to 9)",
    "OwnsMotorcycle": "Owns a motorcycle",
    "AdjustmentsToCreditRating": "Credit rating adjustments",
    "HandsetPrice": "Handset price ($)",
    "MadeCallToRetentionTeam": "Called the retention team",
    "CreditRating": "Credit rating (1 best, 7 lowest)",
    "HomeownershipKnown": "Home ownership known",
    "OverageShare": "Share of minutes over plan",
    "RevenuePerMinute": "Cost per minute ($)",
    "SamePhoneSinceJoining": "Same phone since joining",
    "PrizmCode": "Area type",
    "Occupation": "Occupation",
    "MaritalStatus": "Marital status",
    "Market": "Market",
}

# Retention action suggested when a driver pushes risk up
ACTIONS = {
    "CurrentEquipmentDays": "Offer a handset upgrade",
    "HandsetRefurbished": "Offer a handset upgrade",
    "HandsetWebCapable": "Offer a handset upgrade",
    "HandsetPrice": "Offer a handset upgrade",
    "SamePhoneSinceJoining": "Offer a handset upgrade",
    "MonthsInService": "Contact before the contract renewal window (months 9 to 12)",
    "PercChangeMinutes": "Check in: their usage is falling",
    "MonthlyMinutes": "Check in: their usage is falling",
    "PercChangeRevenues": "Check in: their spending is changing",
    "RevenuePerMinute": "Review their plan so they pay less per minute",
    "OverageShare": "Move them to a plan that covers their usage",
    "OverageMinutes": "Move them to a plan that covers their usage",
    "TotalRecurringCharge": "Review their plan price",
    "MonthlyRevenue": "Review their plan price",
    "DroppedCalls": "Investigate network quality in their area",
    "BlockedCalls": "Investigate network quality in their area",
    "DroppedBlockedCalls": "Investigate network quality in their area",
    "UnansweredCalls": "Investigate network quality in their area",
    "CustomerCareCalls": "Priority follow-up from customer care",
    "RetentionCalls": "Priority follow-up from customer care",
    "MadeCallToRetentionTeam": "Priority follow-up from customer care",
    "UniqueSubs": "Offer a multi-line or family plan discount",
    "ActiveSubs": "Offer a multi-line or family plan discount",
}


def base_name(feature):
    # Market_NYC -> Market; other features keep their own name
    for col in CAT_COLS:
        if feature.startswith(col + "_"):
            return col
    return feature


def _num(value):
    if value is None:
        return math.nan
    try:
        return float(value)
    except (TypeError, ValueError):
        return math.nan


def prepare(record):
    # Clean one customer record and add the engineered features.
    # A missing field uses the training default; an explicit null stays unknown.
    r = {}
    for col in INPUT_COLS:
        value = record[col] if col in record else DEFAULTS.get(col)
        if col in CAT_COLS:
            r[col] = None if value is None else str(value)
        else:
            v = _num(value)
            if col in ZERO_MEANS_UNKNOWN and v == 0:
                v = math.nan
            if col in NO_NEGATIVES and not math.isnan(v):
                v = max(v, 0.0)
            r[col] = v

    # Small markets are grouped as Other, as in training
    market = (r.get("Market") or "").upper()
    r["Market"] = market if market in BIG_MARKETS else "Other"

    minutes = r["MonthlyMinutes"]
    usable = not math.isnan(minutes) and minutes != 0
    r["OverageShare"] = r["OverageMinutes"] / minutes if usable else math.nan
    r["RevenuePerMinute"] = r["MonthlyRevenue"] / minutes if usable else math.nan

    days, months = r["CurrentEquipmentDays"], r["MonthsInService"]
    r["SamePhoneSinceJoining"] = 1.0 if (not math.isnan(days) and not math.isnan(months) and days / 30.4 >= months) else 0.0
    return r


def to_vector(r):
    # Turn a prepared record into the model's 106 inputs, in training order
    x = np.full(len(FEATURES), np.nan)
    for f in NUMERIC_FEATURES:
        x[FEATURE_INDEX[f]] = r.get(f, math.nan)
    for col, dummy_cols in DUMMIES.items():
        for f in dummy_cols:
            x[FEATURE_INDEX[f]] = 1.0 if r.get(col) is not None and f == f"{col}_{r[col]}" else 0.0
    return x


def _dmatrix(X):
    return xgb.DMatrix(np.atleast_2d(X), feature_names=FEATURES)


def to_real_world(p):
    # Rescale chances from the oversampled data (about 28.8% churners) to the real 1.8% monthly rate
    p = np.asarray(p, dtype=float)
    churn_part = p * (REAL_RATE / SAMPLE_RATE)
    stay_part = (1 - p) * ((1 - REAL_RATE) / (1 - SAMPLE_RATE))
    return churn_part / (churn_part + stay_part)


def customer_value(p_month, tenure, revenue, margin, annual_discount, horizon):
    # Lifetime value, 12-month churn chance and value at risk (same method as Step 11)
    p_month = np.asarray(p_month, dtype=float)
    tenure = np.asarray(tenure, dtype=float)
    revenue = np.asarray(revenue, dtype=float)
    revenue = np.where(np.isnan(revenue), REVENUE_MEDIAN, revenue)
    tenure = np.where(np.isnan(tenure), DEFAULTS["MonthsInService"], tenure).round().astype(int)

    months = max(int(horizon), 12)
    ahead = np.arange(1, months + 1)
    base_now = np.maximum(H0[np.clip(tenure, H0_MIN, H0_MAX)], 1e-9)
    base_future = H0[np.clip(tenure[:, None] + ahead[None, :], H0_MIN, H0_MAX)]
    hazard = np.clip(p_month[:, None] * base_future / base_now[:, None], 0, 0.95)
    survival = np.cumprod(1 - hazard, axis=1)

    monthly_discount = (1 + annual_discount) ** (1 / 12) - 1
    discount = 1 / (1 + monthly_discount) ** ahead[:horizon]
    clv = (revenue[:, None] * margin * survival[:, :horizon] * discount).sum(axis=1)
    churn_12m = 1 - survival[:, 11]
    return {
        "clv": clv,
        "churn_12m": churn_12m,
        "value_at_risk": churn_12m * clv,
        "expected_months": survival[:, :horizon].sum(axis=1),
        "survival": survival[:, :horizon],
    }


def _reasons(contribs, r, top=5):
    # Add up each feature's push on risk (text columns combined) and keep the biggest
    totals = {}
    for f, value in zip(FEATURES, contribs[: len(FEATURES)]):
        name = base_name(f)
        totals[name] = totals.get(name, 0.0) + float(value)
    ranked = sorted(totals.items(), key=lambda kv: abs(kv[1]), reverse=True)[:top]
    out = []
    for name, impact in ranked:
        value = r.get(name)
        if isinstance(value, float) and math.isnan(value):
            value = None
        out.append({
            "feature": name,
            "label": FEATURE_LABELS.get(name, name),
            "value": value,
            "impact": impact,
            "direction": "raises risk" if impact > 0 else "lowers risk",
            "action": ACTIONS.get(name) if impact > 0 else None,
        })
    return out


def _actions(reasons):
    seen = []
    for reason in reasons:
        if reason["action"] and reason["action"] not in seen:
            seen.append(reason["action"])
    return seen


# Score the demo customer base once at start-up
DEMO_PREPARED = [prepare(c) for c in DEMO]
DEMO_IDS = [int(c["CustomerID"]) for c in DEMO]
DEMO_INDEX = {cid: i for i, cid in enumerate(DEMO_IDS)}
_X_DEMO = np.vstack([to_vector(r) for r in DEMO_PREPARED])
_dm_demo = _dmatrix(_X_DEMO)
DEMO_P_SAMPLE = BOOSTER.predict(_dm_demo)
DEMO_P_MONTH = to_real_world(DEMO_P_SAMPLE)
DEMO_CONTRIBS = BOOSTER.predict(_dm_demo, pred_contribs=True)
DEMO_TENURE = np.array([r["MonthsInService"] for r in DEMO_PREPARED])
DEMO_REVENUE = np.array([r["MonthlyRevenue"] for r in DEMO_PREPARED])
DEMO_SORTED_P = np.sort(DEMO_P_MONTH)
DEMO_TOP_REASON = []
for _i, _r in enumerate(DEMO_PREPARED):
    _rs = _reasons(DEMO_CONTRIBS[_i], _r, top=5)
    _up = [x for x in _rs if x["impact"] > 0]
    DEMO_TOP_REASON.append({
        "driver": _up[0]["label"] if _up else None,
        "action": _actions(_rs)[0] if _actions(_rs) else None,
    })


def settings_with_defaults(settings=None):
    s = dict(PLANNER_DEFAULTS)
    if settings:
        s.update({k: v for k, v in settings.items() if v is not None})
    s["horizon"] = int(s["horizon"])
    return s


def risk_percentile(p_month):
    # Share of the demo customer base with a lower monthly churn chance
    return float(np.searchsorted(DEMO_SORTED_P, p_month, side="left") / len(DEMO_SORTED_P) * 100)


def assess(record, settings=None):
    # Full result for one customer: churn chance, value, reasons and recommendation
    s = settings_with_defaults(settings)
    r = prepare(record)
    dm = _dmatrix(to_vector(r))
    p_sample = float(BOOSTER.predict(dm)[0])
    p_month = float(to_real_world(p_sample))
    contribs = BOOSTER.predict(dm, pred_contribs=True)[0]
    v = customer_value([p_month], [r["MonthsInService"]], [r["MonthlyRevenue"]],
                       s["margin"], s["annual_discount"], s["horizon"])
    var = float(v["value_at_risk"][0])
    gain = s["save_rate"] * var - s["offer_cost"]
    percentile = risk_percentile(p_month)
    reasons = _reasons(contribs, r)
    return {
        "churn_chance_sample": p_sample,
        "churn_chance_month": p_month,
        "churn_chance_12m": float(v["churn_12m"][0]),
        "risk_percentile": percentile,
        "risk_group": int(min(10, percentile // 10 + 1)),
        "clv": float(v["clv"][0]),
        "value_at_risk": var,
        "expected_months": float(v["expected_months"][0]),
        "expected_gain": gain,
        "worth_contacting": gain > 0,
        "break_even_value": s["offer_cost"] / s["save_rate"],
        "survival": [1.0] + [float(x) for x in v["survival"][0]],
        "reasons": reasons,
        "actions": _actions(reasons),
        "settings": s,
    }


def demo_values(settings=None):
    s = settings_with_defaults(settings)
    v = customer_value(DEMO_P_MONTH, DEMO_TENURE, DEMO_REVENUE, s["margin"], s["annual_discount"], s["horizon"])
    return s, v


def _row(i, v, s):
    var = float(v["value_at_risk"][i])
    revenue = DEMO_REVENUE[i]
    percentile = risk_percentile(float(DEMO_P_MONTH[i]))
    return {
        "customer_id": DEMO_IDS[i],
        "months_in_service": int(DEMO_TENURE[i]) if not math.isnan(DEMO_TENURE[i]) else None,
        "monthly_revenue": None if math.isnan(revenue) else float(revenue),
        "churn_chance_month": float(DEMO_P_MONTH[i]),
        "churn_chance_12m": float(v["churn_12m"][i]),
        "risk_group": int(min(10, percentile // 10 + 1)),
        "clv": float(v["clv"][i]),
        "value_at_risk": var,
        "expected_gain": s["save_rate"] * var - s["offer_cost"],
        "top_driver": DEMO_TOP_REASON[i]["driver"],
        "suggested_action": DEMO_TOP_REASON[i]["action"],
    }

def plan(settings=None, list_limit=500):
    # Compare targeting strategies on the demo base and pick who to contact
    s, v = demo_values(settings)
    var, churn12 = v["value_at_risk"], v["churn_12m"]
    cost, save_rate = s["offer_cost"], s["save_rate"]
    n = len(DEMO_IDS)
    max_n = min(int(s["budget"] // cost), n)

    def summary(name, order, skip_unprofitable=False):
        idx = order[:max_n]
        if skip_unprofitable:
            idx = idx[save_rate * var[idx] - cost > 0]
        spend = len(idx) * cost
        value_saved = save_rate * float(var[idx].sum())
        return {
            "strategy": name,
            "contacted": int(len(idx)),
            "spend": float(spend),
            "expected_customers_saved": save_rate * float(churn12[idx].sum()),
            "expected_value_saved": value_saved,
            "net_gain": value_saved - spend,
            "return_per_dollar": (value_saved - spend) / spend if spend else 0.0,
        }, idx

    planner_order = np.argsort(-var, kind="stable")
    strategies = [
        summary("Random customers", np.random.RandomState(0).permutation(n))[0],
        summary("Highest churn risk", np.argsort(-DEMO_P_MONTH, kind="stable"))[0],
        summary("Highest monthly bill", np.argsort(-np.nan_to_num(DEMO_REVENUE, nan=-1.0), kind="stable"))[0],
    ]
    planner_summary, chosen = summary("Planner: value at risk", planner_order, skip_unprofitable=True)
    strategies.append(planner_summary)

    # Net gain as the budget grows, contacting the most valuable customers first
    gains = save_rate * var[planner_order] - cost
    profitable = int((gains > 0).sum())
    cumulative = np.concatenate([[0.0], np.cumsum(gains[:profitable])])
    step = max(1, profitable // 60)
    points = list(range(0, profitable + 1, step))
    if points[-1] != profitable:
        points.append(profitable)
    budget_curve = [{"contacted": k, "spend": k * cost, "net_gain": float(cumulative[k])} for k in points]

    return {
        "settings": s,
        "customers_in_base": n,
        "break_even_value": cost / save_rate,
        "worth_contacting": profitable,
        "best_budget": profitable * cost,
        "best_net_gain": float(cumulative[profitable]),
        "strategies": strategies,
        "budget_curve": budget_curve,
        "chosen": [_row(int(i), v, s) for i in chosen[:list_limit]],
        "chosen_total": int(len(chosen)),
    }


SORT_KEYS = {
    "value_at_risk": lambda v: v["value_at_risk"],
    "churn_risk": lambda v: DEMO_P_MONTH,
    "clv": lambda v: v["clv"],
    "monthly_revenue": lambda v: np.nan_to_num(DEMO_REVENUE, nan=-1.0),
}


def customer_table(settings=None, sort="value_at_risk", offset=0, limit=50):
    # Demo customers ranked by the chosen measure, one page at a time
    s, v = demo_values(settings)
    order = np.argsort(-SORT_KEYS[sort](v), kind="stable")
    page = order[offset: offset + limit]
    return {
        "total": len(DEMO_IDS),
        "offset": offset,
        "limit": limit,
        "sort": sort,
        "settings": s,
        "rows": [_row(int(i), v, s) for i in page],
    }


def demo_record(customer_id):
    # The stored record for one demo customer, ready to load into the form
    i = DEMO_INDEX.get(int(customer_id))
    if i is None:
        return None
    record = dict(DEMO[i])
    record["CustomerID"] = int(record["CustomerID"])
    return record