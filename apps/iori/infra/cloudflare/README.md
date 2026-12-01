# iori Cloudflare Terraform

Terraform owns D1, the application, private transfer and private event archive R2 buckets, Fedify KV, Queues, the Queue consumer, and the opt-in Worker route. Wrangler owns Worker versions, bindings, Assets, observability, secrets, and D1 migrations. Do not put Worker versions, deployments, bindings or secret values in Terraform state.

Use the protected hosted workflow for Worker updates. The [operator execution guide](../../docs/operations/cloudflare-execution-guide.md) covers authentication, Environment protection, credential setup, and one-operation-at-a-time workflow commands. The [cutover runbook](../../docs/operations/cloudflare-cutover-runbook.md) covers operating signals and the division of work between Terraform and Wrangler. Creating a Draft PR does not provision resources.

## Protected inputs and outputs

Terraform runs only in the CI validate steps (`terraform fmt`, `terraform init -backend=false` and `terraform validate` in `.github/workflows/ci.yml`). The protected workflows do not run Terraform. The workflow supplies account, zone, environment, generation and reviewed hostname to the Worker operations. The Worker name is derived from the generation. `attach_queue_consumer` defaults to false and `queue_delivery_paused` defaults to true.

Keep generated Wrangler configuration and diagnostics under each job's new mode `0700` private root. Files use mode `0600`. Do not print them or send them to GitHub artifacts, caches, outputs or summaries.

## Environment references

Configure the separately protected `production` and `staging` Environments before dispatch. The current workflow reads these common secret references: `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_ZONE_ID`, `IORI_ADMISSION_IDENTITY`, `ORIGIN`, and `VAPID_SUBJECT`. These are reference names, not a claim that values or protection rules have been configured.

Dispatch supplies `main_sha`, `operation`, `environment`, `generation`, and `migration_run_id`. For a normal Worker update, `migration_main_sha` supplies the original admission SHA while `main_sha` selects current reviewed code. Preserve the original admission JSON, generation and run identity.

`deploy-worker` and `put-worker-secrets` use the Cloudflare API token reference `IORI_CLOUDFLARE_DEPLOY_API_TOKEN`. The workflow maps it to `CLOUDFLARE_API_TOKEN` only in the operation step. Neither operation receives a state, transfer or application S3 credential.

`deploy-worker` receives only six secrets: `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_ZONE_ID`, `IORI_ADMISSION_IDENTITY`, `ORIGIN`, `VAPID_SUBJECT` and `IORI_CLOUDFLARE_DEPLOY_API_TOKEN`. It reads neither the Terraform state nor the transfer bucket. It looks up the D1, KV, Queue, DLQ and consumer ids by name through the Cloudflare API. If zero resources or two or more resources match a name, or if the Cloudflare API fails (including a 401 or 403 response), it prints an `IORI_DIAG` line with `stage=deploy-worker-resolve` and stops before `wrangler deploy`.

`put-worker-secrets` receives `CLOUDFLARE_ACCOUNT_ID`, `IORI_ADMISSION_IDENTITY`, `IORI_CLOUDFLARE_DEPLOY_API_TOKEN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `SMOKE_QUEUE_TOKEN`. It also receives the optional secrets `BLUESKY_IDENTIFIER` and `BLUESKY_APP_PASSWORD`. It updates only the Worker secrets `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `SMOKE_QUEUE_TOKEN`, which are required, and the optional secrets `BLUESKY_IDENTIFIER` and `BLUESKY_APP_PASSWORD`. The job fails if a required secret is not set. The job puts an optional secret only when its value is not empty, and it does not fail when an optional secret is not set. The Worker does not use the two optional secrets directly. The scheduled run every minute imports them once into D1 as the administrator's Bluesky credential, adds the credential only when no administrator credential exists, and does not overwrite an existing credential. The operator plans to delete the two secrets after confirming the import in production, and `BLUESKY_CREDENTIAL_KEY` stays required because it is the key that encrypts the credentials. Posting runs only when `IORI_BLUESKY_CROSSPOST` is `enabled`, and the import runs only when `IORI_BLUESKY_TIMELINE` is `enabled`; the template value of both is `enabled`, and production and staging use the same template. The two features are independent of each other. To put only the Bluesky secrets, use `put-bluesky-secrets`; it does not read the VAPID secrets or `SMOKE_QUEUE_TOKEN`. `put-bluesky-secrets` accepts only the `production` Environment, because if you put the Bluesky secrets into staging, the staging Worker posts to the same Bluesky account. `put-worker-secrets` can still run on staging and puts the repository-level Bluesky secrets into the staging Worker. Do not run `put-worker-secrets` on staging, because the staging Worker would post to the same Bluesky account. Unlike `put-worker-secrets`, `put-bluesky-secrets` does not run `wrangler secret bulk`. It calls the Cloudflare `PATCH .../workers/scripts/{worker}/secrets-bulk` API directly and sends only `BLUESKY_IDENTIFIER`, `BLUESKY_APP_PASSWORD` and, when its value is not empty, `BLUESKY_CREDENTIAL_KEY` in one request. `BLUESKY_CREDENTIAL_KEY` is an optional secret of `put-bluesky-secrets`: the job does not fail when it is empty or not set, it leaves that secret out of the request, and the value already in the Worker stays as it is. After the write, it reads the deployments again and fails unless the latest deployment points at the new version with 100%.

`put-worker-secrets` also receives the optional `TWITTERAPI_IO_API_KEY`, the API key of twitterapi.io. It uploads the secret only when the GitHub secret has a value, and an empty value does not fail the operation. The Worker skips every X source and makes no twitterapi.io call while the secret is absent.

`put-twitterapi-secret` puts only `TWITTERAPI_IO_API_KEY` into the production Worker, so it leaves the VAPID secrets, `SMOKE_QUEUE_TOKEN` and the Bluesky secrets unchanged. It receives `CLOUDFLARE_ACCOUNT_ID`, `IORI_ADMISSION_IDENTITY`, `IORI_CLOUDFLARE_DEPLOY_API_TOKEN` and `TWITTERAPI_IO_API_KEY`, and it runs only for the `production` Environment. Like `put-bluesky-secrets`, it calls the Cloudflare `secrets-bulk` API directly and fails with `credentials-missing`, without writing anything, when the GitHub secret is empty.

`delete-rehearsal-d1` receives only `CLOUDFLARE_ACCOUNT_ID` and `IORI_CLOUDFLARE_DEPLOY_API_TOKEN`. It deletes only the empty D1 databases `iori-production-prdrehearse1` to `iori-production-prdrehearse5`, and it runs only for the `production` Environment.

A merge can start `Deploy iori Worker (main)`, which waits for `production` approval. Before merging, configure required reviewers, select Protected branches only (`protected_branches=true`, `custom_branch_policies=false`), and protect the repository's `main` branch. This Environment policy permits protected branches; the workflows separately enforce `refs/heads/main` and the latest reviewed main SHA. Do not create custom deployment branch policies. The Environment name alone does not enforce approval. The Worker operations in `deploy-iori-worker.yml` remain manual dispatches.

The API scopes must match the fixed operation, including the actual readback APIs. Normal Worker deploy may update the existing producer Queue through Wrangler; it must preserve the full verified Queue/consumer/route configuration. It has no state-apply, signing, or application-import step. See the [cutover runbook](../../docs/operations/cloudflare-cutover-runbook.md) for the capability boundaries.

## Local validation

These commands validate the checked-in module without connecting to the backend or Cloudflare:

```sh
terraform fmt -check -recursive
terraform init -backend=false -input=false -lockfile=readonly
terraform validate
```

Use the pinned provider and lockfile. CI runs the same three commands as its Terraform validate step.
