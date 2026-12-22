# Azure Cost Guardrails 💸

> 🚧 **In progress:** Phase 1 guardrails and all three workloads are live, and the Website now runs from my own Docker image in Azure Container Registry and on Kubernetes. Phase 2 (Logic App summary + Static Web App dashboard) and a full Bicep deployment are next.

## 💼 The business problem
Most businesses don't find out they overspent on the cloud until the bill arrives. Charges are hard to trace back to a project, and cost reports list technical service names instead of anything a business owner can act on.

**Azure Cost Guardrails** shows a business where its cloud money goes, in plain categories like *Website*, *Backups* and *Monitoring*, and warns them before spending gets out of hand.

## 🏗️ Architecture
![Architecture diagram](docs/architecture.png)

All resources are deployed in **East US** and organized into one resource group per business category:

| Resource group | `category` tag | What runs there |
|---|---|---|
| `rg-costguard-core` | Monitoring | Cost export storage, budget, alerts |
| `rg-costguard-backup` | Backups | Versioned blob storage with lifecycle tiering |
| `rg-costguard-web` | Website | Ubuntu VM serving the site from an nginx Docker container, plus a private Azure Container Registry for my custom image |

## ✅ Phase 1: Guardrails
| Feature | What it does for the business | Azure service |
|---|---|---|
| Budget alerts | Warns at 50%, 80% and 100% of a $10/month budget, plus a forecast alert, before the bill arrives | Cost Management Budgets |
| Required cost-category tag | Every resource group must say what it's for, so no spending goes untracked | Azure Policy (deny) |
| Tag passed down to resources | Every resource inherits its group's category automatically | Azure Policy (modify) + managed identity |
| Tag inheritance on cost data | Every charge is tied to a business category in reports | Cost Management tag inheritance |
| Daily cost export | A daily, auditable record of spending kept in the business's own storage | Cost Management Exports + Blob Storage |
| Automated cleanup | Old export files are deleted after 90 days, so storage costs stay near zero | Storage lifecycle management |
| Anomaly alerts | Flags unusual spending spikes automatically | Cost Management anomaly alerts |
| Weekly spending report | A cost summary in the owner's inbox every week | Cost analysis scheduled email |

### Proof it works
**Policy blocks a resource group without a cost category:**
![Policy deny](docs/screenshots/05-policy-deny-missing-tag.png)

**And allows it once the tag is added:**
![Policy allow](docs/screenshots/05-policy-allow-with-tag.png)

**Spending grouped by business category, not technical service names:**
![Cost by business category](docs/screenshots/08-cost-by-category.png)

More screenshots are in [`docs/screenshots`](docs/screenshots).

## ✅ Workloads that generate real cost data
A cost dashboard needs real spending to show, so I deployed small workloads in separate categories, kept under the $10/month budget.

### 🗄️ Backups
- Blob storage with **versioning** and **soft delete** (7 days) for blobs and containers
- Lifecycle rule scoped to `backups/`: **Cool after 30 days → Archive after 90 days → delete after 365 days**, so backup storage gets cheaper as data ages

![Backup lifecycle rule](docs/screenshots/10-backup-lifecycle.png)

### 🌐 Website
- Ubuntu Server 24.04 VM (**Standard_B2ats_v2**, free-tier eligible)
- Bootstrapped with **cloud-init**: installs Docker and runs the official `nginx:alpine` container with the site files mounted **read-only**, and restarts it automatically after a reboot
- Only **port 80** open; **SSH (22) closed**; SSH key authentication only, no passwords
- Managed through **Azure Run Command** instead of SSH

![Website running](docs/screenshots/09-website-running.png)

**Real-world observation:** within about 2 minutes of going live, the nginx access logs showed a request from an automated internet scanner (`zgrab`). This confirmed the value of exposing only port 80, closing SSH, and using key-based authentication.

![Docker container running with nginx access logs](docs/screenshots/09-docker-ps.png)

**17 days later (Dec 6–22, 2026):** the site received about **7,000 requests**, roughly **3 in 10 of them probes** hunting for `.env` files, admin pages and config files. **None succeeded**: 99% returned 404, and the only 200 responses were the static homepage. The full analysis (KQL hunting, detection rules and incidents) is in my [Microsoft Sentinel SIEM lab](https://github.com/powerup33/azure-sentinel-siem-lab).

## 🐳 Containerized Website: Docker, Azure Container Registry, and Container Instances
I wrote my own Dockerfile for the Website workload, built the image in Azure, stored it in a private registry, and ran it on Azure Container Instances, with no passwords involved.

### ⚙️ How it works
1. **Dockerfile** ([docker/Dockerfile](docker/Dockerfile)): starts from `nginx:alpine` and copies in my page.
2. **Azure Container Registry** (`acrcostguardmh01`, Standard, East US): private image storage, **admin account disabled**, so access goes through Entra ID and RBAC only.
3. **ACR Tasks** (`az acr build`): builds the image in Azure and pushes it as `costguard-web:v1`, with no Docker install needed locally.
4. **Azure Container Instances**: runs the image using a **user-assigned managed identity** (`id-aci-acrpull`) that has only the **AcrPull** role on the registry.

### ✅ Guardrail check
I didn't tag the container instance, but my Azure Policy modify rule added `category: Website` automatically, which confirms the tag inheritance works on new resources.

### 📸 Proof it works
![ACR build success](docs/screenshots/23-acr-build-success.png)
![Image in the registry](docs/screenshots/24-acr-repository.png)
![AcrPull role assignment](docs/screenshots/25-acr-pull-role.png)
![Site running on ACI](docs/screenshots/26-aci-running.png)

## ☸️ Kubernetes: the same image on a local cluster
I ran the same container image on a single-node Kubernetes cluster (Docker Desktop, kubeadm, v1.36) to practice the basics of running containers at scale.

### ⚙️ How it works
- **Deployment** ([k8s/deployment.yaml](k8s/deployment.yaml)): keeps 2 replicas of the site running, each with CPU and memory requests and limits so one pod can't starve the node.
- **Service** ([k8s/service.yaml](k8s/service.yaml)): a LoadBalancer on port 8080 that sends traffic to whichever pod is healthy.

### 🧪 What I tested
| Test | Command | Result |
| --- | --- | --- |
| Self-healing | `kubectl delete pod -l app=costguard-web` | Both pods deleted; the Deployment replaced them in about 2 seconds |
| Scaling | `kubectl scale deployment costguard-web --replicas=3` | A third pod was running within seconds |
| Rolling update | `kubectl set image deployment/costguard-web web=costguard-web:v2` | Pods replaced one at a time, so the site never went down |
| Rollback | `kubectl rollout undo deployment/costguard-web` | Back to v1 in seconds, using the ReplicaSet Kubernetes kept |

**What I learned:** `kubectl scale` changes the cluster but not the YAML, so the two drift apart (the file says 2 replicas, the cluster ran 3). In a team, the YAML in Git should be the source of truth: change the file, then `kubectl apply`, the same idea as Terraform.

### 📸 Proof it works
![Pods running](docs/screenshots/30-kubectl-get-pods.png)
![Self-healing](docs/screenshots/32-k8s-self-healing.png)
![Rolling update](docs/screenshots/34-k8s-rolling-update.png)
![Site v2 on Kubernetes](docs/screenshots/35-k8s-site-v2.png)

## 🔐 Security decisions
- Storage accounts: anonymous access disabled, TLS 1.2 minimum, secure transfer required, soft delete on
- Lifecycle rules scoped by prefix to only the files they manage (least privilege applies to automation too)
- Inherit-tag policy uses a system-assigned managed identity with only the Tag Contributor role
- Website VM: SSH key authentication only, port 22 closed, managed through Run Command; container mounts site files read-only
- Container Registry: admin account disabled, so there is no shared username/password; all access is identity-based and auditable
- Container Instances: pulls images with a user-assigned managed identity that has only the **AcrPull** role, scoped to the one registry

## ⚖️ Trade-offs (and what I'd change in production)
| Decision | Why | In production |
|---|---|---|
| Storage account key access left on | Some portal features break without it | Disable shared keys and use Entra ID authentication only |
| Public network access on the export storage account | Keeps Cost Management exports simple | Restrict to selected networks and trusted Azure services, or use a private endpoint |
| HTTP (80) only on the demo site and the container instance | Static public page, no sensitive data, no domain for a certificate yet | HTTPS only: a domain, a TLS certificate, and HTTP redirected to HTTPS (for example, Azure Container Apps with a managed certificate) |
| Standard VM instead of Spot | The site must stay up for uptime monitoring, and free-tier hours apply to standard VMs | Spot only for interruptible work such as batch jobs |
| LRS redundancy | Demo data can be regenerated | ZRS or GRS for business-critical data |
| Container instance deleted after testing | ACI bills per second, and a public IP attracts scanners | Run long-lived containers on Azure Container Apps or AKS behind HTTPS |
| Built in the portal and Cloud Shell first | Learn each service before automating it | Deploy everything with Bicep (next phase) |

## 🛠️ Problems I hit and how I solved them
- **Billing scopes vs. governance scopes:** Azure has a billing hierarchy (billing account → billing profile) separate from the resource hierarchy (management group → subscription → resource group). I kept the project at the subscription scope for consistency with policies and future RBAC.
- **Finding the tag inheritance setting:** it was in a different place than expected, so I also added an Azure Policy that copies the tag onto each resource. Using both covers cost reports *and* the resources themselves.
- **Cost views can't group by tag before data exists:** I grouped by service at first and switched to the tag once workloads generated costs.
- **An export that never saved:** the first export didn't save, and I only found out when I went to delete it. Now I always check for the success message.
- **`MissingSubscriptionRegistration` when creating the registry:** the subscription had never used Container Registry. I fixed it by registering the `Microsoft.ContainerRegistry` resource provider (and `Microsoft.ContainerInstance` for the next step).
- **`az container create` doesn't accept `--tags`:** I removed the flag and let Azure Policy apply the `category` tag instead, which also proved the guardrail works.

### VM deployment blocked: capacity vs. quota
Deploying the Website VM failed twice, for two different reasons:

| Attempt | What happened | Root cause | Type | Fix |
|---|---|---|---|---|
| 1. Standard_B1s | Size shown as retiring / not available, even though BS-family quota was 0 of 10 | Microsoft is retiring B-series v1 for new deployments | **Capacity / availability** | Switched to a current free-tier size (B2ats v2) |
| 2. Standard_B2ats_v2 | Preflight validation failed with `QuotaExceeded` (Basv2 limit: 0) | New subscription had 0 vCPU quota for the Basv2 and Bpsv2 families; the automatic increase was denied | **Quota** | Opened a support request for 2 Basv2 vCPUs in East US |

![Basv2 family quota at 0 vCPUs in East US](docs/screenshots/11-quota-basv2-zero.png)

**What I learned:** quota is *permission* to use vCPUs in a region; capacity is whether Azure *has* that size available. They produce different errors (`QuotaExceeded` vs. "not available" / `SkuNotAvailable`) and need different fixes. While waiting on approval, I built the Backups workload first so cost data kept accumulating.

**Resolution:** support approved the Basv2 quota increase (2 vCPUs) within two days, and the Website VM deployed successfully.

## 💰 Cost
- **Phase 1 guardrails: $0.** Cost Management, Policy, budgets and alerts are free, and export files are tiny.
- **Workloads: about $6/month expected.** The VM's compute hours are covered by the free tier; the disk and public IP are the main costs. Backup storage costs cents.
- **Container Registry: $0** under the free account's 12-month Standard tier offer. The Container Instances test cost a few cents because it was deleted right after.
- The whole project is protected by its own **$10/month budget** with alerts.

## 🗺️ Roadmap
- ✅ Phase 1: budgets, tagging policy, tag inheritance, daily export, anomaly alerts, weekly report
- ✅ Backups workload: versioned blob storage with lifecycle tiering (Cool at 30 days, Archive at 90, delete at 365)
- ✅ Website workload: Ubuntu VM (B2ats v2) serving the site from an nginx Docker container via cloud-init; HTTP only, no SSH port, managed with Run Command
- ✅ Custom Docker image built with ACR Tasks, stored in Azure Container Registry, and run on Azure Container Instances with a managed identity (AcrPull)
- ✅ Cost analysis grouped by business category (Website, Backups, Monitoring)
- ⬜ Phase 2: weekly Logic App (managed identity) that summarizes costs by category
- ⬜ Phase 2: Static Web App dashboard in plain business categories
- ✅ Run the same image on a local Kubernetes cluster (Docker Desktop) with a Deployment and a Service; tested self-healing, scaling, a rolling update and a rollback
- ⬜ Rebuild everything as Bicep for repeatable deployment

## 🧰 Skills demonstrated
Azure Cost Management · Azure Policy · Managed identities · RBAC · Blob Storage security · Lifecycle management · Virtual machines · Quotas and capacity troubleshooting · Docker · Dockerfiles · Kubernetes · kubectl · Azure Container Registry · ACR Tasks · Azure Container Instances · Resource providers · cloud-init · Network security groups · FinOps · Governance and tagging strategy · Technical documentation
