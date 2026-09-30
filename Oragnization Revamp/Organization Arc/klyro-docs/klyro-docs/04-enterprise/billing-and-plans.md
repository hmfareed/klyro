# Billing and Plans

## Plan structure (example, tune with pricing research)
| Feature | Free | Team | Business | Enterprise |
|---|---|---|---|---|
| Members | up to 10 | per seat | per seat | custom |
| Projects | 3 | unlimited | unlimited | unlimited |
| History retention | 30 days | 1 year | unlimited | custom |
| Roadmaps | basic | full | full + sharing | full |
| Automation runs | - | 1k/mo | 10k/mo | custom |
| AI assistant | limited | included quota | higher quota | custom + controls |
| SSO / SCIM | - | - | SSO | SSO + SCIM |
| Audit log | - | - | 90 days | custom + SIEM |
| Support | community | email | priority | dedicated + SLA |

## Mechanics
- **Seats** = active members (not pending invites, not guests beyond a fair-use ratio). Proration on add/remove.
- Payment provider (Stripe): subscriptions, invoices, tax/VAT, receipts, dunning emails, payment-method update.
- Annual discounts, purchase orders and invoicing for enterprise.
- Trials: 14 days of Business, no card needed; downgrade path preserves data read-only beyond limits.
- Plan entitlements are **data** (`plan_features` table), checked by a single `entitlements.has(org, feature)` function.

## UX
Settings > Billing: current plan, seats used/available, next invoice, usage meters, invoices list, change plan, cancel (with export offer).
Limit reached states: clear message, what's blocked, one-click upgrade, admins notified.

## Events
`subscription.created`, `subscription.changed`, `seat.limit_reached`, `payment.failed`, `trial.ending`.
