# ChurnPred: Telecom Churn and Retention Planner

ChurnPred predicts which mobile subscribers are likely to leave, works out what each customer is worth, and plans who to contact with a retention offer so a fixed budget earns the most.

- **Live app:** https://churnpred.vercel.app
- **API:** https://churnpred-api.vercel.app (interactive docs at https://churnpred-api.vercel.app/docs)
- **Built by:** Alton Obinna Okwuonu, https://altonobinna.com

## Why this project

Most churn projects stop at "who is likely to leave". A retention team needs to know who is **worth** keeping and how much to spend. ChurnPred combines three things:

1. **Churn risk:** an XGBoost model scores each customer's chance of leaving.
2. **Timing:** survival analysis shows when customers leave; churn peaks at month 12, when contracts end.
3. **Value:** customer lifetime value (CLV) and value at risk turn risk into money.

A budget-constrained planner then picks who to contact, and compares this with simpler targeting strategies.

## Key results (untouched test set, 7,658 customers)

| Measure | Logistic regression | XGBoost |
|---|---|---|
| ROC-AUC | 0.623 | **0.687** |
| Churn rate in riskiest 10% (lift) | 44.2% (1.53) | **55.6% (1.93)** |
| Churners reached by contacting top 20% | 28.3% | **34.4%** |
| Brier score (lower is better) | 0.198 | **0.186** |

Predicted and actual churn match within about 2 percentage points in each of 10 risk groups, so the probabilities can be used for money calculations.

**Same $20,000 budget ($50 offers, 25% save rate), four strategies:**

| Strategy | Net gain | Per $1 spent |
|---|---|---|
| Random customers | −$4,976 | −$0.25 |
| Highest churn risk | +$1,390 | +$0.07 |
| Highest monthly bill | +$31,701 | +$1.59 |
| **Planner: value at risk** | **+$35,896** | **+$1.79** |

The main finding: the customers most likely to leave are often the least valuable. Targeting by **value at risk** (chance of leaving × lifetime value) turned a break-even campaign into one returning $1.79 net for every dollar spent.

## How it works

1. **Data:** Cell2Cell, real data from a US wireless carrier (Teradata Center for CRM, Duke University). 51,047 labelled customers with billing, usage, call quality, customer care, handset and household details. Churn means leaving 31 to 60 days after the data was taken.
2. **Cleaning and features:** zeros that mean "unknown" become blanks, small markets are grouped, and three business features are added (share of minutes over plan, cost per minute, same phone since joining). 56 inputs become 106 model features.
3. **Model:** XGBoost with early stopping (365 trees), compared with a logistic regression baseline on a stratified 70/15/15 split. No class reweighting, so probabilities stay realistic.
4. **Explanations:** exact SHAP values from XGBoost give each customer's top five risk factors, each linked to a retention action (for example, an old handset suggests a handset upgrade offer).
5. **Real-world scale:** the dataset is oversampled (28.8% churners against the carrier's reported 1.8% a month), so churn chances are rescaled with a prior correction. The ranking of customers does not change.
6. **Survival analysis:** a weighted life table gives the churn rate for each month of tenure, showing the month-12 contract-end peak. Half of customers who reach month 6 have left by month 43.
7. **Lifetime value:** each customer's future months combine their personal risk with the tenure pattern; CLV is monthly bill × margin × chance still active, discounted over 36 months.
8. **Retention planner:** expected gain = save rate × value at risk − offer cost. The planner contacts customers in order of value at risk, skips unprofitable offers and stops at the budget. All assumptions are sliders in the app.

## The app

- **Retention planner:** set the budget, offer cost, save rate and margin; see the expected net gain, a comparison of four targeting strategies, how net gain changes with budget, and who to contact.
- **Customers:** 2,000 unseen customers (from the unlabelled holdout file), ranked by value at risk, chance of leaving, lifetime value or monthly bill.
- **Check a customer:** load or type in a customer to see their chance of leaving, lifetime value, value at risk, whether an offer pays for itself, their top risk factors, suggested actions and survival curve.
- **About the model:** data, results, calibration, the tenure churn curve, top churn drivers and limitations.

## Project structure

```
telecom-churn-retention/
├── notebooks/
│   └── 01_cell2cell_churn_training.ipynb   Colab training notebook (Steps 1 to 14)
├── api/                                    FastAPI back end (Vercel)
│   ├── main.py                             Routes
│   ├── engine.py                           Features, scoring, SHAP, CLV and planner
│   ├── schemas.py                          Input and output rules
│   ├── requirements.txt
│   ├── .python-version
│   └── models/
│       ├── churn_xgb.json                  Trained XGBoost model
│       ├── app_meta.json                   Feature list, defaults, curves and results
│       └── demo_customers.json             2,000 unlabelled holdout customers
└── web/                                    Next.js front end (Vercel)
    ├── app/                                Pages: planner, customers, check, about
    ├── components/                         Planner, charts, tables, form, results
    └── lib/                                API client, formatting, shared settings
```

## API

| Method | Route | What it does |
|---|---|---|
| GET | `/` | Health check |
| GET | `/api/model-info` | Test results, calibration, tenure curve, top drivers, form choices and defaults |
| POST | `/api/assess` | Churn chance, CLV, value at risk, reasons and actions for one customer |
| GET | `/api/plan` | Strategy comparison, budget curve and who to contact |
| GET | `/api/customers` | Ranked, paged list of demo customers |
| GET | `/api/customers/{id}` | One demo customer's record and assessment |

Planner settings (`budget`, `offer_cost`, `save_rate`, `margin`, `annual_discount`, `horizon`) can be passed as query parameters, for example:

```
https://churnpred-api.vercel.app/api/plan?budget=10000&save_rate=0.3
```

The API uses only FastAPI, NumPy and XGBoost at run time (no pandas or scikit-learn), which keeps the Vercel deployment small.

## Run locally

**API** (Python 3.12):

```bash
cd api
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

The API runs at http://127.0.0.1:8000, with docs at http://127.0.0.1:8000/docs.

**Web app** (in a second terminal):

```bash
cd web
npm install
echo "NEXT_PUBLIC_API_URL=http://127.0.0.1:8000" > .env.local
npm run dev
```

The app runs at http://localhost:3000.

**Environment variables on Vercel:**

| Project | Variable | Value |
|---|---|---|
| API | `ALLOWED_ORIGINS` | `https://churnpred.vercel.app,http://localhost:3000` |
| Web | `NEXT_PUBLIC_API_URL` | `https://churnpred-api.vercel.app` |

## Limitations

- **The save rate is an assumption.** The data cannot show whether an offer makes a customer stay; the retention contacts in Cell2Cell were not randomised. A real carrier would measure the save rate with a randomised test (offer against no offer) and enter it into the planner.
- **Older US data.** The carrier operated around 2000. The method (risk × value × timing) transfers to today's networks, but the numbers do not.
- **Rescaled probabilities.** Money figures depend on the reported 1.8% monthly churn rate; the customer ranking does not.
- **Approximate survival analysis.** The data is a snapshot rather than full customer histories, so the tenure curve starts at month 6.
- **Moderate accuracy is normal for churn.** An AUC near 0.69 is typical; the value comes from ranking customers by risk and value.

## Tech stack

- **Training:** Google Colab, pandas, NumPy, scikit-learn, XGBoost, SHAP values, Matplotlib
- **API:** FastAPI, Pydantic, NumPy, XGBoost, deployed on Vercel
- **Web:** Next.js, TypeScript, Tailwind CSS, shadcn/ui (Base UI), Recharts, next-themes, deployed on Vercel

## Data source

Telecom churn (cell2cell), Kaggle: https://www.kaggle.com/datasets/jpacse/datasets-for-churn-telecom. Originally released by the Teradata Center for Customer Relationship Management at Duke University for a churn modelling tournament.

## Licence

See [LICENSE](LICENSE).