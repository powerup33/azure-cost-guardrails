# Azure Cost Guardrails 💸

**A system that shows a business exactly where its cloud money goes, and warns them before spending gets out of hand.**

Most businesses only find out they overspent on the cloud when the bill arrives, and the bill is full of technical service names nobody understands. This project sorts every dollar into plain business categories like **Website**, **Backups** and **Monitoring**, sends alerts before a budget is blown, and produces a weekly summary a business owner can read.

> ✅ **Status: complete.** The guardrails, three real workloads, the weekly summary and the live web dashboard are all running.

### 👉 [See the live dashboard](https://kind-rock-09295f00f.8.azurestaticapps.net)

[![Live cost dashboard](docs/screenshots/53-dashboard-live.png)](https://kind-rock-09295f00f.8.azurestaticapps.net)

---

## ⭐ At a glance

| What it does | Why it matters to a business |
|---|---|
| 🏷️ Labels every cloud resource with a business category | Every dollar can be traced to a purpose, so nothing hides in the bill |
| 🚨 Sends alerts at 50%, 80% and 100% of a monthly budget | Problems are caught early, not when the invoice arrives |
| 📈 Flags unusual spending spikes automatically | A mistake or misuse shows up within days |
| 📬 Builds a weekly cost summary by category | The owner sees "Website $1.57, Monitoring $0.00" instead of technical jargon |
| 🔐 Follows "least privilege": every automated tool gets only the access it needs | If one piece is ever compromised, the damage stays small |

**Real result:** the whole project, including a live website, runs for **about $6–7 a month**, protected by its own **$10/month budget**.

![Cost by business category](docs/screenshots/08-cost-by-category.png)

---

## 🔍 Real problems I found and fixed

These are the parts I'm proudest of, because they're the kind of issues real teams run into.

### 1. Spending was slipping past my own rules
**What happened:** my first weekly summary showed a small amount of **"untagged"** spending, money with no business category. I traced it to the resource group for my security monitoring lab. A tag edit during setup had quietly removed its category, and my "every resource group must have a category" rule didn't stop that kind of edit.

**How I fixed it:** I put the category back and ran an automatic fix that re-labeled all **6 resources** inside that group (6 of 6 succeeded), then documented the gap.

**What I learned:** a rule that *blocks* bad changes isn't enough on its own. You also need a regular *check* that catches what slips through. My weekly summary caught this on its very first run.

![Untagged spending traced to one resource group](docs/screenshots/48-untagged-rg-siem-lab.png)

### 2. An automated tool had far more access than it needed
**What happened:** during an access review I found that the tool that applies category labels had **full edit rights to my entire Azure account**. Azure gave it that much access automatically when I set it up.

**How I fixed it:** I reduced it to a role that can **only change labels**, then tested that it still worked.

**Why it matters:** if that tool were ever misused, it could now only change labels, instead of creating or deleting anything in the account.

![Access reduced to labels only](docs/screenshots/43-policy-identity-tag-contributor.png)

### 3. Bots found my website within minutes
**What happened:** within about 2 minutes of the website going live, automated scanners started probing it. Over 17 days it received **about 7,000 requests**, and roughly **3 in 10 were attempts** to find passwords, settings files or admin pages.

**The result:** **none succeeded**. The site only exposes what it needs, and server access is closed to the internet. The full investigation is in my [Microsoft Sentinel security lab](https://github.com/powerup33/azure-sentinel-siem-lab).

### 4. Azure wouldn't let me create a server
**What happened:** my first two attempts to create the website's server failed with two different errors.

**How I fixed it:** I worked out that one was a **capacity** issue (Azure didn't offer that server size anymore) and the other was a **quota** issue (my account wasn't allowed to use that type yet). I switched sizes and requested a quota increase, which was approved in two days. While waiting, I built the backup workload so the project kept moving.

---

## 🧱 What I built

### 🏷️ Cost guardrails
Rules and alerts that keep spending organized and under control.
- Every group of resources **must** have a business category, or Azure blocks it from being created
- Every resource **automatically inherits** its group's category
- **Budget alerts** at 50%, 80% and 100%, plus a **forecast alert** and **unusual-spending alerts**
- A **daily cost export** saved to secure storage, with old files cleaned up automatically after 90 days

![Policy blocks a resource group with no category](docs/screenshots/05-policy-deny-missing-tag.png)

### 📬 Weekly cost summary
An automated workflow that runs **every Monday at 8 AM** and saves a plain summary of last week's spending by category. It signs in with its own Azure identity, so there are **no passwords to store or leak**, and it can only *read* cost data and *write* to one storage folder.

```json
{ "weekStart": "2026-12-17", "weekEnd": "2026-12-23",
  "categories": [ { "category": "website", "cost": 1.57 }, { "category": "monitoring", "cost": 0.00 } ] }
```

![Weekly summary workflow running successfully](docs/screenshots/46-logic-app-run-success.png)

### 📊 Web dashboard
A simple web page ([see it live](https://kind-rock-09295f00f.8.azurestaticapps.net)) that shows last week's spending by category, the total, and an estimated monthly cost. If any spending has no category, it shows a red **"Heads up"** warning, so problems are easy to spot.
- **Deployed automatically:** every time I push changes to GitHub, a GitHub Actions pipeline publishes the new version
- **Private data stays private:** the page never reads the storage directly. A small serverless API fetches the summary using a **read-only, time-limited** access link that's kept on the server, never in the page or on GitHub
- **Free to run:** Azure Static Web Apps free tier

### 🌐 Three real workloads
A cost dashboard needs real spending to show, so I built three small workloads in separate categories:
- **🌐 Website:** a small Linux server running the site in a container, with only the web port open and no remote login from the internet
- **🗄️ Backups:** storage that keeps old versions of files and moves them to cheaper storage as they age (cool after 30 days, archive after 90, deleted after a year)
- **📊 Monitoring:** cost exports, budgets and alerts

![Website running](docs/screenshots/09-website-running.png)

### 🐳 The website as a container
I packaged the website into a **container**, a standard bundle that runs the same way anywhere, and stored it in a **private registry** in Azure. When Azure runs it, it signs in with its own identity that can **only download** images, so no passwords are involved.

![Image stored in the private registry](docs/screenshots/24-acr-repository.png)

### ☸️ The same container on Kubernetes
Kubernetes is the system most companies use to run containers at scale. I ran my website on it and tested what it's known for:

| Test | What I did | What happened |
|---|---|---|
| 🩹 Self-healing | Deleted every copy of the site to simulate a crash | Kubernetes replaced them in about 2 seconds, on its own |
| 📈 Scaling | Asked for 3 copies instead of 2 | A third copy was running within seconds |
| 🔄 Updating with no downtime | Released a new version | Copies were swapped one at a time, so the site never went down |
| ↩️ Undo | Rolled back to the old version | Back to the original in seconds |

![Self-healing in action](docs/screenshots/32-k8s-self-healing.png)

---

## 💰 Cost

| Part | Monthly cost |
|---|---|
| Guardrails, alerts and policies | **$0** (free Azure features) |
| Website, backups and monitoring workloads | **About $6–7** (mostly the website's disk and public address) |
| Container registry | **$0** for 12 months on the Azure free tier |
| Weekly summary workflow | **Pennies** (it runs once a week) |
| Web dashboard | **$0** (Static Web Apps free tier) |

The whole project is protected by its own **$10/month budget** with alerts.

---

## 🗺️ What's done
- ✅ Guardrails: required categories, automatic labels, budgets, alerts, daily export
- ✅ Three real workloads: website, backups and monitoring
- ✅ Spending grouped by business category
- ✅ Website packaged as a container in a private registry
- ✅ Website running on Kubernetes (self-healing, scaling, no-downtime updates)
- ✅ Weekly cost summary by category, with least-privilege access
- ✅ Access review: reduced an over-privileged automated identity to labels only
- ✅ Web dashboard that shows the weekly summary, deployed automatically from GitHub

### 💡 Future ideas
- Rebuild everything as code (Bicep), so the whole project deploys with one command
- Add an automatic retry to the weekly summary for when Azure's cost service is busy

---

## 🧰 Skills demonstrated
**Cloud & cost:** Microsoft Azure · Cost Management · Budgets & alerts · FinOps · Azure Policy · Governance & tagging
**Security:** Least privilege · Managed identities · Role-based access (RBAC) · Access reviews · Defense in depth
**Infrastructure:** Virtual machines · Storage · Docker · Kubernetes · Azure Container Registry · Container Instances · Logic Apps · Azure Static Web Apps · Azure Functions
**Tools:** Azure CLI · REST APIs · GitHub Actions (CI/CD) · JavaScript · cloud-init · Git & GitHub · Technical documentation

---

## 🛠️ Technical details (for engineers)

<details>
<summary><b>Architecture and resource groups</b></summary>

![Architecture diagram](docs/architecture.png)

All resources are in **East US**, one resource group per business category:

| Resource group | `category` tag | What runs there |
|---|---|---|
| `rg-costguard-core` | Monitoring | Cost export storage (`stcostguardmh01`), budget, alerts, weekly summary Logic App, dashboard Static Web App |
| `rg-costguard-backup` | Backups | Versioned blob storage with lifecycle tiering |
| `rg-costguard-web` | Website | Ubuntu VM running nginx in Docker, Azure Container Registry |
| `rg-siem-lab` | Monitoring | Microsoft Sentinel lab (separate project) |

</details>

<details>
<summary><b>Guardrails: services used</b></summary>

| Feature | Azure service |
|---|---|
| Required cost-category tag on resource groups | Azure Policy (deny): "Require a tag on resource groups" |
| Tag passed down to resources | Azure Policy (modify) with a system-assigned managed identity (Tag Contributor) |
| Tag inheritance on cost records | Cost Management tag inheritance |
| Budget, forecast and anomaly alerts | Cost Management Budgets and anomaly alerts |
| Daily cost export with 90-day cleanup | Cost Management Exports + Blob Storage lifecycle management |
| Weekly cost summary by category | Logic Apps (Consumption) + Cost Management Query API |

</details>

<details>
<summary><b>Weekly summary workflow</b></summary>

- **Trigger:** Recurrence, Mondays 8:00 AM Central
- **Query:** HTTP POST to the Cost Management Query API (`ActualCost`, last 7 days, grouped by `TagKey: category`)
- **Transform:** Select + Compose into a JSON summary (week start/end, cost per category, untagged spend shown as `untagged`)
- **Output:** HTTP PUT to Blob Storage: a dated file (`summary-YYYY-MM-DD.json`) plus `latest.json` for the dashboard
- **Identity:** system-assigned managed identity with **Cost Management Reader** (subscription) and **Storage Blob Data Contributor** scoped to the `weekly-summaries` container only
- **Note:** the Cost Management API rate-limits (HTTP 429). A retry policy on the HTTP step is a future idea.

</details>

<details>
<summary><b>Web dashboard: Azure Static Web Apps + API</b></summary>

- **Hosting:** Azure Static Web Apps (Free), resource `swa-costguard-dashboard` in `rg-costguard-core`, deployed from [`dashboard/`](dashboard) by a GitHub Actions workflow on every push to `main`
- **Page:** [dashboard/index.html](dashboard/index.html), plain HTML, CSS and JavaScript; calls `/api/summary`
- **API:** [dashboard/api/summary](dashboard/api/summary), a Node.js Azure Function (managed by Static Web Apps) that reads `latest.json` and returns it to the page
- **Secret handling:** the API reads the blob through a SAS URL stored in the app setting `SUMMARY_URL`, never in the repo or the browser. The SAS is **read-only**, **HTTPS-only**, scoped to **one blob**, and **expires after 6 months**
- **Security headers:** [staticwebapp.config.json](dashboard/staticwebapp.config.json) sets a Content Security Policy, `X-Frame-Options: DENY`, `nosniff` and a referrer policy

</details>

<details>
<summary><b>Containers: Docker, Azure Container Registry, Container Instances, Kubernetes</b></summary>

- **Dockerfile** ([docker/Dockerfile](docker/Dockerfile)): `nginx:alpine` with the site page copied in
- **Azure Container Registry** (`acrcostguardmh01`, Standard): admin account disabled; image built with **ACR Tasks** (`az acr build`) as `costguard-web:v1`
- **Azure Container Instances:** pulled the image with a user-assigned managed identity (`id-aci-acrpull`) holding only **AcrPull**; deleted after testing
- **Kubernetes** (Docker Desktop, kubeadm, v1.36): [Deployment](k8s/deployment.yaml) with 2 replicas and CPU/memory requests and limits; [LoadBalancer Service](k8s/service.yaml) on port 8080
- **Tested:** self-healing (`kubectl delete pod`), scaling (`kubectl scale`), rolling update (`kubectl set image` to v2) and rollback (`kubectl rollout undo`)
- **Lesson:** `kubectl scale` causes drift from the YAML; in a team, the YAML in Git should be the source of truth

![ACR build success](docs/screenshots/23-acr-build-success.png)
![Rolling update](docs/screenshots/34-k8s-rolling-update.png)

</details>

<details>
<summary><b>Security decisions</b></summary>

- **Storage:** anonymous access disabled, TLS 1.2 minimum, secure transfer required, soft delete on
- **Lifecycle rules** scoped by prefix to only the files they manage
- **Tag policy identity:** reduced from Contributor (granted by default) to **Tag Contributor**, verified with a test resource
- **Website VM:** SSH key authentication only, port 22 closed, managed through Azure Run Command; container mounts site files read-only
- **Container Registry:** admin account disabled; access is identity-based only
- **Logic App:** read-only cost access; write access limited to one container
- **Dashboard:** the browser never touches storage; the API uses a read-only, single-file, expiring SAS kept in a server-side setting

</details>

<details>
<summary><b>Trade-offs (and what I'd change in production)</b></summary>

| Decision | Why | In production |
|---|---|---|
| Storage account key access left on | Some portal features break without it | Disable shared keys; use Entra ID authentication only |
| Public network access on the export storage account | Keeps Cost Management exports simple | Selected networks or a private endpoint |
| HTTP only on the demo site | Static public page, no domain for a certificate yet | HTTPS with a TLS certificate, HTTP redirected |
| Run Command instead of Azure Bastion | Bastion Developer (free) isn't offered in East US for this VM; Basic and above cost ~$100+/month | Azure Bastion (Standard) for audited admin access |
| Standard VM instead of Spot | Must stay up; free-tier hours apply to standard VMs | Spot only for interruptible work |
| LRS redundancy | Demo data can be regenerated | ZRS or GRS for business-critical data |
| Container instance deleted after testing | ACI bills per second; a public IP attracts scanners | Azure Container Apps or AKS behind HTTPS |
| Summary saved to storage, not emailed | The Gmail connector can't be combined with the HTTP action | Outlook/Office 365 connector or Azure Communication Services email |
| Dashboard API reads storage with a SAS instead of a managed identity | Managed identities aren't available for the API on the Static Web Apps Free tier | Standard tier (about $9/month) with a linked Function App and managed identity, or a SAS tied to a stored access policy so it can be revoked instantly |
| Built in the portal and CLI first | Learn each service before automating it | Deploy everything as code with Bicep (a future idea) |

</details>

<details>
<summary><b>Problems I hit (full technical notes)</b></summary>

- **Untagged spend from `rg-siem-lab`:** the weekly summary showed spend with no `category`. A `Microsoft.Resources/tags/write` operation on Dec 5 had removed all tags from the resource group; the deny policy (which evaluates resource group create/update) didn't block it. Fixed by re-tagging the resource group and running a policy remediation task (6 of 6 deployments succeeded, which also confirmed the Tag Contributor role is enough for remediation). Lesson: pair preventive controls with detective ones.

![Remediation succeeded](docs/screenshots/49-remediation-succeeded.png)
- **Over-privileged policy identity:** the "Inherit category tag from RG" assignment's identity held Contributor at subscription scope. Added Tag Contributor via CLI, removed Contributor, and verified a new storage account still inherited `category: Website`. (The portal's identity picker doesn't list policy assignment identities, so this was done with `az role assignment`.)
- **Activity log results cut off:** `az monitor activity-log list` returns 50 events by default, so older events were missing until I added `--max-events`.
- **Cost Management API 429 (Too Many Requests):** the query API is rate-limited; waiting a minute and retrying worked.
- **`MissingSubscriptionRegistration`:** registered the `Microsoft.ContainerRegistry` and `Microsoft.ContainerInstance` resource providers.
- **`az container create` doesn't accept `--tags`:** removed the flag and let Azure Policy apply the tag.
- **VM capacity vs. quota:** Standard_B1s was unavailable (capacity), then Standard_B2ats_v2 failed with `QuotaExceeded` (Basv2 limit 0). Requested 2 Basv2 vCPUs; approved in two days.
- **Billing vs. governance scopes, tag inheritance location, cost views before data exists, and an export that never saved:** documented and resolved during Phase 1.

![Basv2 quota at 0 vCPUs](docs/screenshots/11-quota-basv2-zero.png)

</details>
