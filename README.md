# Azure Cost Guardrails 💸

> 🚧 **In progress:** Phase 1 complete (built in the Azure portal). Phase 2 dashboard and full Bicep deployment coming next.

## The business problem
Most businesses don't find out they overspent on the cloud until the bill arrives. Charges are hard to trace back to a project, and cost reports list technical service names instead of anything a business owner can act on.

**Azure Cost Guardrails** shows a business where its cloud money goes, in plain categories like *Website*, *Backups* and *Monitoring*, and warns them before spending gets out of hand.

## Architecture
![Architecture diagram](docs/architecture.png)

## Phase 1: Guardrails ✅
| Feature | What it does for the business | Azure service |
|---|---|---|
| Budget alerts | Warns at 50%, 80% and 100% of a $10/month budget, plus a forecast alert, before the bill arrives | Cost Management Budgets |
| Required cost-category tag | Every resource group must say what it's for, so no spending goes untracked | Azure Policy (deny) |
| Tag passed down to resources | Every resource inherits its group's category automatically | Azure Policy (modify) + managed identity |
| Tag inheritance on cost data | Every charge is tied to a business category in reports | Cost Management tag inheritance |
| Daily cost export | A daily, auditable record of spending kept in the business's own storage | Cost Management Exports + Blob Storage |
| Automated cleanup | Old export files are deleted after 90 days, so storage costs stay at zero | Storage lifecycle management |
| Anomaly alerts | Flags unusual spending spikes automatically | Cost Management anomaly alerts |
| Weekly spending report | A cost summary in the owner's inbox every Monday | Cost analysis scheduled email |

### Proof it works
**Policy blocks a resource group without a cost category:**
![Policy deny](docs/screenshots/05-policy-deny-missing-tag.png)

**And allows it once the tag is added:**
![Policy allow](docs/screenshots/05-policy-allow-with-tag.png)

More screenshots are in [`docs/screenshots`](docs/screenshots).

## Security decisions
- Storage account: anonymous access disabled, TLS 1.2 minimum, secure transfer required, soft delete on for blobs and containers
- Lifecycle rule scoped by prefix to export files only (least privilege applies to automation too)
- Inherit-tag policy uses a system-assigned managed identity with only the Tag Contributor role

## Trade-offs (and what I'd change in production)
| Decision | Why | In production |
|---|---|---|
| Storage account key access left on | Some portal features break without it | Disable shared keys and use Entra ID authentication only |
| Public network access on the storage account | Keeps Cost Management exports simple | Restrict to selected networks and trusted Azure services, or use a private endpoint |
| Built in the portal first | Learn each service before automating it | Deploy everything with Bicep (next phase) |
| LRS redundancy | Export data can be regenerated | ZRS or GRS for business-critical data |

## Problems I hit and how I solved them
- **Billing scopes vs. governance scopes:** Azure has a billing hierarchy (billing account → billing profile) separate from the resource hierarchy (management group → subscription → resource group). I kept the project at the subscription scope for consistency with policies and future RBAC.
- **Finding the tag inheritance setting:** it was in a different place than expected, so I also added an Azure Policy that copies the tag onto each resource. Using both covers cost reports *and* the resources themselves.
- **Cost views can't group by tag before data exists:** I grouped by service for now and planned to switch once workloads generate costs.
- **An export that never saved:** the first export didn't save, and I only found out when I went to delete it. Now I always check for the success message.

## Cost
Phase 1 costs **$0**. Cost Management, Policy, budgets and alerts are free, and the export files are tiny. The full project targets **under $10/month**, protected by its own budget alert.

## Roadmap
- [x] Phase 1: budgets, tagging policy, tag inheritance, daily export, anomaly alerts, weekly report
- [ ] Small workloads in *Website* and *Backups* resource groups to generate real cost data
- [ ] Phase 2: weekly Logic App (managed identity) that summarizes costs by category
- [ ] Phase 2: Static Web App dashboard in plain business categories
- [ ] Rebuild everything as Bicep for repeatable deployment

## Skills demonstrated
Azure Cost Management · Azure Policy · Managed identities · RBAC · Blob Storage security · Lifecycle management · FinOps · Governance and tagging strategy · Technical documentation
