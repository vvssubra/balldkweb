# Malaysian family calculators

The seven tools show their answers without a sign-up. Each result includes an action to try, a local text download, a print or PDF option and a way to discuss the topic with Balla. Figures stay on the visitor’s device by default. Analytics excludes financial figures. A visitor can request a topic checklist, ask for one personal email reply or start a WhatsApp conversation. On a personal email request, the visitor can separately choose to share their inputs and result with Balla. Only the owner can see the shared report in Studio. The scheduled Worker removes detailed snapshots after 90 days. Checklist emails and contact links omit the visitor’s figures. See [report handling](ANALYTICS.md).

## Plan my next payday

The [PIDM emergency savings calculator](https://www.pidm.gov.my/finlit/pidm-emergency-savings-calculator) lets visitors compare commitments, the number of months to cover, current savings and monthly deposits. [MoneyHelper’s guide to uneven pay](https://www.moneyhelper.org.uk/en/everyday-money/budgeting/how-to-budget-for-an-irregular-income) also highlights quiet months and irregular bills.

The cash flow tool asks about three decisions.

1. What remains after regular commitments and debt payments?
2. How much do everyday essentials, flexible spending and yearly bills use?
3. What emergency savings target fits the household, and how long could it take?

For the example household, RM6,800 comes in. Essentials total RM4,900 including RM300 a month for RM3,600 of annual bills. Flexible spending adds RM700, leaving RM1,200. A six-month emergency fund would be RM29,400. Starting at RM6,000 and saving RM800 per month takes 30 deposits. The sixth month of coverage is a user-adjustable example.

The calculation rounds the monthly provision up to the next sen and limits emergency deposits to the smaller of the chosen transfer and available surplus. There is no finite savings date if the household still needs money and has no transfer capacity. Amounts are monthly averages. A bill around the corner needs a separate check using the actual due date.

## Check my income target

The [SBA break-even calculator](https://www.sba.gov/counseling/plan-your-business/break-even-point-calculator/) separates fixed costs from variable costs. We use a paid hour as the unit, add the household’s income gap to the fixed costs and ask how many paid hours would cover that amount. We use only the underlying arithmetic from this US resource. Malaysian tax rates, employment conditions and commissions are not inferred.

In the example, reliable monthly pay is RM4,500, spending is RM4,600 and the savings goal is RM500. The quiet-month target is another RM600 in take-home pay. The usual RM650 in overtime would cover that, but the extra work example deliberately excludes overtime. With RM40 per hour, RM6 in costs per hour and RM60 in monthly costs, 24 paid hours would add RM756. At that rate, 20 whole paid hours are required. If only 24 paid hours are available, the minimum hourly pay is RM33.50 before work costs, using take-home figures after deductions.

The rate is rounded up to a sen. The model handles zero available hours, a loss on each hour, and months where steady income already covers the goal. Real hours, costs and bookings can change. Nothing in this result forecasts an agent’s earnings.

## Review of the original five tools

| Tool | What a visitor can now check | Reference |
| --- | --- | --- |
| Life insurance | Enter spending and continuing income separately. The calculator computes the missing monthly amount with a floor of zero. It adds uncovered loans and one-off costs, then deducts accessible savings and life benefits. Avoid counting a monthly instalment and settling its loan in full. | [MyCoverage protection calculator](https://www.mycoverage.my/en/calculator/term_coverage/) |
| Investment | Compare three assumptions, deposits and year-end balances, then check purchasing power in today’s ringgit. Test a negative return too. | [Investor.gov compound interest](https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator) and [EPF on inflation](https://www.kwsp.gov.my/en/w/article/savings-and-inflation) |
| Education | Enter the whole course budget including accommodation. Compare one extra lump sum today with month-end deposits. Separate money already saved. | [Investor.gov savings goal](https://www.investor.gov/financial-tools-calculators/calculators/savings-goal-calculator) |
| Retirement | Enter the household budget and other reliable income separately. Test the gap after current savings and contributions, including EPF once. The other income is assumed to rise with prices. | [EPF retirement calculator guide](https://www.kwsp.gov.my/en/w/article/retirement-calculator) |
| Estate | Distinguish total assets after debts and expenses from the money that could be used straight away. This inventory cannot determine ownership, access rights, inheritance or distribution. | [AmanahRaya estate administration](https://www.amanahraya.my/services/estate-administration/) |

## Changes and verification

Edit field text, starting examples, grouping and citations in `src/resources.mjs`. The formulas and browser interactions are in `src/calculators.js`, with layout and print styles in `src/calculators.css`. If editing a grouped questionnaire, keep the total number of fields across groups equal to the number of inputs. Any additional tool needs matching changes in contact processing, the inbox, email templates and the icon set.

Run `node --test scripts/test-calculators.cjs`. The suite checks all seven tools, arithmetic boundaries, year-by-year and monthly calculations, guided navigation and downloads, plus the absence of storage and network calls in the calculator script. Delivery through an external email or WhatsApp provider needs separate testing.
