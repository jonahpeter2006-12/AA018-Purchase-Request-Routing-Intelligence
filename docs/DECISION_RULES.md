# Decision Rules

Budget threshold: ₹50,000.

| Priority | Condition | Recommendation |
|---|---|---|
| 1 | Required information missing | REQUEST_INFO |
| 2 | Budget unavailable or amount exceeds threshold | BUDGET_REVIEW |
| 3 | Preferred supplier and no exception | PREFERRED_SUPPLIER |
| 4 | Exception reason provided | EXCEPTION_REVIEW |
| 5 | No earlier condition applies | STANDARD_PROCUREMENT |

The first applicable rule determines the recommendation.

Example: ₹15,000, budget available, no preferred supplier, no exception → STANDARD_PROCUREMENT.

The system recommends routes; it does not automatically authorize purchases.
