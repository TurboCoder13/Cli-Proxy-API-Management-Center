# Optional saved-usage capture extension

The management center remains frontend-only. The Antigravity capture runtime and
native plugin are maintained and deployed separately; they are not part of the
frontend build or release artifact.

Ordinary saved-snapshot reads download inert JSON files. Only explicit account or
bulk refresh actions can call the authenticated capture extension. Discovery uses
`GET /v0/management/plugins/antigravity-usage/accounts`, and capture uses
`POST /v0/management/plugins/antigravity-usage/capture` with a configured snapshot
filename. These custom extension paths follow the backend plugin contract;
ordinary management requests remain under `/v8/management`.

The extension reports public account identity and must reject mismatches before
querying usage. Failed captures preserve the previous saved snapshot. It must not
register an inference provider, copy T3 credentials, poll, or retry automatically.
Keep deployment-specific account names, addresses, filenames and hosts outside
this public frontend repository.
