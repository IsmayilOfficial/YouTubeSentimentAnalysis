# Always-on-hosted deployment (Google Cloud Run)

This repository can run as one Cloud Run service. The production image contains both
the Express web server and the FastAPI analysis service. Express serves the built
React app and proxies analysis requests to FastAPI over loopback. The browser never
receives the YouTube API key.

Cloud Run is managed hosting: Google runs the container, restarts failed instances,
provides HTTPS, and scales instances without requiring a developer computer to stay on.
With minimum instances set to zero, an idle service may scale to zero and cold-start on
the next request. Set a minimum instance to one later if you prefer a warm instance and
accept the additional cost.

## One-time Google Cloud setup

Use the Google account that owns the `youtube-insight-ai` project.

1. Confirm the project has an active billing account. Cloud Run/Cloud Build may require
   billing to be attached even when usage fits within free allowances.
2. Enable Cloud Run, Artifact Registry, Cloud Build, Secret Manager, Security Token Service, and IAM
   Credentials APIs. The deploy workflow enables Cloud Run, Artifact Registry, Cloud Build,
   and Secret Manager automatically; enable STS and IAM Credentials for WIF before the first run.
3. In **Security → Secret Manager**, create a secret named `youtube-api-key`.
   Add a new version containing the newly rotated, YouTube-Data-API-v3-restricted key.
   Do not put the key in Git, a Vite variable, or a workflow file.
4. Create a dedicated deploy service account, for example
   `github-cloud-run-deployer`.
5. Grant that deploy service account these project roles:
   - Cloud Run Admin
   - Artifact Registry Administrator
   - Cloud Build Editor
   - Service Account User
   - Service Usage Admin (only if the workflow must enable APIs)
6. Set the Cloud Run runtime service identity to a dedicated service account that has
   **Secret Manager Secret Accessor** on the `youtube-api-key` secret. The deploy service
   account also needs **Service Account User** on that runtime identity. The workflow
   currently uses the project's default Compute service identity; grant that identity
   secret-level access before deployment. Do not grant project-wide Owner.
7. Configure GitHub Actions Workload Identity Federation (WIF) for this repository,
   allowing only `IsmayilOfficial/YouTubeSentimentAnalysis` and the `master` ref
   (or the repository's GitHub Actions environment) to impersonate the deploy service
   account. Prefer WIF over a long-lived service-account JSON key.

## GitHub configuration

In repository **Settings → Secrets and variables → Actions**, add:

| Name | Type | Value |
| --- | --- | --- |
| `GCP_PROJECT_ID` | Secret | `youtube-insight-ai` |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | Secret | Full WIF provider resource name |
| `GCP_DEPLOY_SERVICE_ACCOUNT` | Secret | Deploy service-account email |

Optional repository variable:

| Name | Type | Default |
| --- | --- | --- |
| `GCP_REGION` | Variable | `europe-west1` |

The deploy workflow is `.github/workflows/deploy-cloud-run.yml`. After the one-time
identity, IAM, billing, and Secret Manager setup, every push to `master` deploys the
new revision. You can also start it manually from **Actions → Deploy YouTube Insight
AI to Cloud Run → Run workflow**.

## Runtime configuration

- `YOUTUBE_API_KEY` is mounted from Secret Manager as a Cloud Run secret.
- `FASTAPI_BACKEND_URL` points to the colocated FastAPI process at
  `http://127.0.0.1:8000`.
- `GEMINI_API_KEY` is optional and is not required for the VADER or YouTube workflow.
- The public service URL is printed in the deployment workflow summary.
- `/api/health` checks that the web service can reach FastAPI.

## Operations and cost

The service is configured with 1 GiB memory, 1 vCPU, zero minimum instances, and a
maximum of three instances. Cloud Run may scale to zero when idle; the hosted URL
remains available, but the first request after idle can take longer. Google Cloud
billing, Cloud Build, Artifact Registry storage, network egress, and YouTube API quota
are separate limits. Review budgets and quotas in Google Cloud before production use.

The workflow does not create a billing account, grant IAM permissions, create the
YouTube API secret, or configure WIF on your behalf. Those are one-time owner-level
Google Cloud actions and must be completed before the first deployment can succeed.
