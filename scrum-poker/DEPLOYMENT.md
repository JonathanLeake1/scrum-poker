# Scrum Poker — Azure Deployment Guide

## Architecture Overview

```
Browser ──► Azure Static Web Apps (FREE)
                ├── /src/index.html   (frontend SPA)
                └── /api/*            (Azure Functions — Node.js)
                        │
                        ├── Azure Table Storage (FREE tier via Storage Account)
                        │     Stores rooms & participant votes
                        │
                        └── Azure SignalR Service (FREE tier)
                              Real-time push: votes, reveals, resets
```

**All services used have a free tier — $0/month for small teams.**

---

## Prerequisites

Install these tools before starting:

| Tool | Download |
|------|----------|
| Azure CLI | https://learn.microsoft.com/cli/azure/install-azure-cli |
| Node.js 18+ | https://nodejs.org |
| Git | https://git-scm.com |
| GitHub account | https://github.com |

---

## Step 1 — Push Code to GitHub

```bash
cd scrum-poker

git init
git add .
git commit -m "Initial commit: Scrum Poker app"

# Create a new repo on GitHub (via github.com or CLI), then:
git remote add origin https://github.com/YOUR_USERNAME/scrum-poker.git
git branch -M main
git push -u origin main
```

---

## Step 2 — Log in to Azure

```bash
az login
```

A browser window will open. Sign in with your Microsoft account (personal accounts work fine — no paid subscription needed for free-tier services).

Set your subscription if you have multiple:

```bash
az account list --output table
az account set --subscription "YOUR_SUBSCRIPTION_NAME"
```

---

## Step 3 — Create a Resource Group

A resource group is a logical container for all your Azure resources.

```bash
az group create \
  --name scrum-poker-rg \
  --location uksouth
```

> **Tip:** Choose `uksouth` (UK South) or the region closest to your team.

---

## Step 4 — Create Azure Storage Account

This is used for Azure Table Storage (stores room data and votes) **and** is required by Azure Functions.

```bash
az storage account create \
  --name scrumpokerstore \
  --resource-group scrum-poker-rg \
  --location uksouth \
  --sku Standard_LRS \
  --kind StorageV2
```

> **Note:** Storage account names must be globally unique, 3–24 chars, lowercase letters and numbers only. Change `scrumpokerstore` if it's taken.

Get the connection string and **save it** — you'll use it in Steps 6 and 7:

```bash
az storage account show-connection-string \
  --name scrumpokerstore \
  --resource-group scrum-poker-rg \
  --query connectionString \
  --output tsv
```

---

## Step 5 — Create Azure SignalR Service

```bash
az signalr create \
  --name scrum-poker-signalr \
  --resource-group scrum-poker-rg \
  --location uksouth \
  --sku Free_F1 \
  --service-mode Serverless
```

> The **Free_F1** tier supports 20 concurrent connections — perfect for small teams. Upgrade to Standard if you need more.

Get the connection string and **save it**:

```bash
az signalr key list \
  --name scrum-poker-signalr \
  --resource-group scrum-poker-rg \
  --query primaryConnectionString \
  --output tsv
```

---

## Step 6 — Create Azure Static Web App

This hosts both the frontend and your Azure Functions API.

```bash
az staticwebapp create \
  --name scrum-poker-app \
  --resource-group scrum-poker-rg \
  --location "westeurope" \
  --source https://github.com/YOUR_USERNAME/scrum-poker \
  --branch main \
  --app-location "src" \
  --api-location "api" \
  --output-location "" \
  --login-with-github
```

> **Note:** Static Web Apps are only available in certain regions for the CLI command. Use `westeurope` here — your content is still served globally via CDN.

This command will:
1. Open a browser to authorise GitHub access
2. Automatically create the GitHub Actions workflow
3. Trigger the first deployment

Get your app's default URL:

```bash
az staticwebapp show \
  --name scrum-poker-app \
  --resource-group scrum-poker-rg \
  --query defaultHostname \
  --output tsv
```

---

## Step 7 — Configure App Settings (Environment Variables)

The Functions API needs the connection strings from Steps 4 and 5.

```bash
az staticwebapp appsettings set \
  --name scrum-poker-app \
  --resource-group scrum-poker-rg \
  --setting-names \
    "AZURE_STORAGE_CONNECTION_STRING=YOUR_STORAGE_CONNECTION_STRING_FROM_STEP4" \
    "AzureSignalRConnectionString=YOUR_SIGNALR_CONNECTION_STRING_FROM_STEP5"
```

Replace the placeholders with the actual values you saved earlier.

---

## Step 8 — Verify Deployment

1. Go to **https://github.com/YOUR_USERNAME/scrum-poker/actions** and confirm the workflow completed (green tick).
2. Visit your app URL from Step 6 (e.g. `https://scrum-poker-app.azurestaticapps.net`).
3. Create a room, open a second browser tab, join with the invite link, and cast votes.

---

## How to Use the App

### Facilitator (Room Creator)

1. Go to the app URL and enter your name on the **Create Room** tab.
2. Share the **Copy Invite Link** from the top-right with your team.
3. Optionally enter a **story/ticket name** and press **Set**.
4. Start a **countdown timer** if you want time-boxed voting.
5. Click **👁 Reveal Votes** when everyone has voted to show all cards.
6. Click **🔄 New Round** to reset and move to the next ticket.

### Team Members

1. Use the invite link (or manually enter the room code on the **Join Room** tab).
2. Enter your name and click **Join Room**.
3. Choose a Fibonacci card to cast your vote — your card is hidden until the facilitator reveals.

### Spectators (Stakeholders / Observers)

1. Join the room and tick **Join as spectator**.
2. You'll see who has voted and watch results reveal in real-time — but cannot vote.

---

## Updating the App

Any push to `main` triggers an automatic redeployment via GitHub Actions. To update:

```bash
git add .
git commit -m "Your change description"
git push
```

Deployment takes approximately 1–3 minutes.

---

## Free Tier Limits

| Service | Free Allowance | Notes |
|---------|---------------|-------|
| Azure Static Web Apps | Free forever (Free plan) | 100 GB bandwidth/month |
| Azure Functions | 1 million executions/month | Included in Static Web Apps |
| Azure Table Storage | 5 GB storage | LRS replication |
| Azure SignalR | 20 concurrent connections, 20,000 messages/day | Sufficient for typical sprint planning |

For most teams running sprint planning sessions, you will comfortably stay within free limits.

---

## Scaling Up (Optional)

If your team grows beyond the free SignalR limit:

```bash
az signalr update \
  --name scrum-poker-signalr \
  --resource-group scrum-poker-rg \
  --sku Standard_S1
```

Standard_S1 costs approximately £35/month and supports 1,000 concurrent connections.

---

## Troubleshooting

**Votes not updating in real-time?**
- Check the SignalR connection string is correctly set in Step 7.
- Confirm `--service-mode Serverless` was set when creating SignalR.

**API calls returning 500?**
- Check the Storage connection string in app settings.
- View logs: Azure Portal → Static Web Apps → Functions → Monitor.

**Room not found after refresh?**
- Table Storage persists data, so rooms survive restarts.
- If testing locally, ensure `local.settings.json` has valid connection strings and Azurite is running.

**GitHub Actions failing?**
- Confirm the `AZURE_STATIC_WEB_APPS_API_TOKEN` secret exists in your GitHub repo (Settings → Secrets).
- Azure automatically adds this secret during `az staticwebapp create`.
