# UnLiteLM

UnLiteLM is an unofficial fork of [LiteLLM](https://github.com/BerriAI/litellm), the open source AI gateway, maintained by 519lab. It is not affiliated with or endorsed by BerriAI, the authors of LiteLLM. The fork carries its own fixes and features on top of upstream and publishes its own releases on a separate version line; see [CHANGELOG.md](CHANGELOG.md). Report problems with this fork in this repository's issues, not upstream. The code keeps its original licenses and copyright notices; see [LICENSE](LICENSE)

## What it is

UnLiteLM is LiteLLM with this fork's changes applied: an OpenAI-compatible gateway in front of 100+ LLM providers (OpenAI, Anthropic, Gemini, Bedrock, Azure, local servers such as llama.cpp and many more), with virtual keys, spend tracking and budgets, routing and fallbacks, guardrails, logging integrations and an admin dashboard. It also still works as the `litellm` Python library. The Python package, the CLI and the configuration format keep their upstream names (`litellm`, `litellm --config ...`, `model_list` and so on), so upstream's [documentation](https://docs.litellm.ai/docs/) applies to everything this README and the changelog do not say otherwise about, including the [proxy configuration](https://docs.litellm.ai/docs/proxy/configs) and the [list of supported providers](https://docs.litellm.ai/docs/providers)

The fork tracks upstream and stays close to it; what it adds is focused on running the gateway in front of local models and on operating it as a small self-hosted service

## What the fork adds

For local models served by llama.cpp, the fork ships a callback that repairs the grammar failure modes llama.cpp produces (`litellm.proxy.hooks.llamacpp.proxy_handler_instance`), an OTLP tracing hook that records decode and prompt-cache metrics per request (`litellm/proxy/hooks/otlp_tracer.py`), and a local embedding server so the Valkey semantic cache works without a hosted embedding API (`config_examples/semantic-cache.yaml`, `deployment/valkey-compose-with-search.yaml`). Context-window overflows reach agent clients in the shape they recover from, so Claude Code and Codex compact and continue instead of failing, and `/v1/messages` traffic bridged to OpenAI-compatible deployments keeps tool turns in token counts and reports prompt-cache hits

The dashboard gains persistent playground history, replay of logged requests in the playground, headline figures with sparklines on the Usage page, and a live telemetry rail for admins (request rate, error rate, month-to-date spend and model health) backed by `GET /global/activity/live`. `GET /v2/model/info` takes provider, access group and direct access filters

Budget alert emails (soft budget and max budget alerts for virtual keys, and soft budget alerts for teams that list alert emails) are sent over SMTP by MIT code in `litellm/integrations/budget_alert_emails.py` rather than by upstream's enterprise package, once `SMTP_HOST` is set and `email` is in `general_settings.alerting` (a team's soft budget alert emails need only `SMTP_HOST`). Key alerts read the same spend counter that budget enforcement uses, so they fire on the next request after the key's spend crosses the threshold

The fork also carries a long list of security and correctness fixes, among them closing a privilege escalation through UI session tokens, refusing caller-supplied `api_base` redirects that could exfiltrate stored provider credentials, ownership checks on Responses API ids and spend logs, redaction of internal error details returned to clients, and session revocation on logout. [CHANGELOG.md](CHANGELOG.md) lists every change with its issue, and [DEMO.md](DEMO.md) shows how to try the larger features, including the environment variables only this fork reads

## Licensing and enterprise code

Everything outside `enterprise/` is under the MIT license, the same as upstream. The `enterprise/` directory (the `litellm-enterprise` package) is under BerriAI's separate [Enterprise License](enterprise/LICENSE.md), which does not allow production use without a commercial agreement with BerriAI. This fork does not have one, so it is removing that code (#186). The one enterprise feature the fork relied on, budget alert emails, is MIT code since v3.1.1; removing `enterprise/` and the `litellm-enterprise` dependency comes next and will be a major release. Until then, a checkout or release of this fork still installs `litellm-enterprise`; do not use the features it provides in production unless you hold your own BerriAI license

The fork removes upstream's premium-license checks from the MIT code, so features that live in MIT files run without a license key

## Install

Releases are git tags (`vX.Y.Z`) on this repository. The fork does not publish Docker images or PyPI packages; `pip install litellm` and the `ghcr.io/berriai` and `docker.litellm.ai` images are upstream LiteLLM, not UnLiteLM

`scripts/install.sh` installs a release the way the production image does: a git checkout of the tag plus a virtualenv synced exactly to its `uv.lock`, on a uv-managed Python 3.12. It needs `git` and a Rust toolchain (`cargo`, from [rustup](https://rustup.rs)) to build the native extension, and it downloads a pinned, checksum-verified uv if one is not installed. Run it from a clone:

```bash
git clone https://github.com/519lab/unlitelm.git
cd unlitelm
scripts/install.sh --dir ~/unlitelm-release --venv ~/.local/share/unlitelm-venv
```

Without `--ref` it installs the latest release; pass `--ref vX.Y.Z` to pin one (the [releases page](https://github.com/519lab/unlitelm/releases) lists them). To upgrade, run it again with the same `--dir` and `--venv`, first with `--dry-run` to see which packages would change; `--dry-run` only previews an upgrade, so it refuses a directory that has no install yet. The installer never restarts anything, so restart the services that use the venv afterwards. `scripts/install.sh --help` lists every option

## Quick start

Write a config with the models you want to expose:

```yaml
model_list:
  - model_name: claude-sonnet
    litellm_params:
      model: anthropic/claude-sonnet-4-5
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: local-qwen
    litellm_params:
      model: openai/qwen
      api_base: http://127.0.0.1:8080/v1
      api_key: none

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the gateway from the installed venv and call it like the OpenAI API:

```bash
export ANTHROPIC_API_KEY=... LITELLM_MASTER_KEY=sk-change-me
~/.local/share/unlitelm-venv/bin/litellm --config config.yaml --port 4000

curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "claude-sonnet", "messages": [{"role": "user", "content": "Hello"}]}'
```

Virtual keys, spend tracking, budgets and the admin dashboard at `http://localhost:4000/ui` need a Postgres database; set `DATABASE_URL` before starting and the proxy applies its migrations on startup. Upstream's [proxy docs](https://docs.litellm.ai/docs/simple_proxy) cover keys, teams, routing, caching, guardrails and logging

## Docker

The root `docker-compose.yml` builds the proxy image from your checkout and runs it with Postgres and Prometheus:

```bash
cp .env.example .env    # then set LITELLM_MASTER_KEY and your provider keys
docker compose up --build
```

The Helm chart (`helm/`), the Terraform modules (`terraform/litellm/`) and `render.yaml` come from upstream and still default to upstream's published images, so as shipped they deploy LiteLLM rather than this fork. To deploy the fork with them, build the images from this repository (`Dockerfile`, or `docker/` for the variants) and point the image settings at your own registry

## Python library

The installed venv contains the fork's `litellm` package, so the library works as upstream documents it:

```python
import litellm

response = litellm.completion(
    model="anthropic/claude-sonnet-4-5",
    messages=[{"role": "user", "content": "Hello"}],
)
print(response.choices[0].message.content)
```

## Development

Work happens on `develop`. On a fresh clone run `make bootstrap`, which installs the Python and dashboard dependencies, generates the Prisma client and installs the git hooks, and copy `.env.example` to `.env` for your secrets. Then:

```bash
docker compose up -d db                                     # Postgres for the proxy
uv run python litellm/proxy/proxy_cli.py --config litellm/proxy/dev_config.yaml --detailed_debug --reload
cd ui/litellm-dashboard && npm run dev                      # dashboard on http://localhost:3000
```

Run only the test files that map to what you changed (`uv run pytest tests/test_litellm/<path>/test_<file>.py`); the full suite runs in CI and can exhaust memory locally. `make lint` runs the same checks as CI and `make pre-commit` runs the ones that match what is staged. [CONTRIBUTING.md](CONTRIBUTING.md) has the full setup, and [CLAUDE.md](CLAUDE.md) records the repository's conventions for branches, commits, tests and changelog entries

## Releases

The fork's releases have their own semantic version line, starting at v2.0.0; the upstream release a version is based on is the `version` in `pyproject.toml`. Changes accumulate under Unreleased in [CHANGELOG.md](CHANGELOG.md) on `develop`. Once CI passes there, a release pull request rolls them into the next version and a promotion pull request carries `develop` to `main`; merging it tags the release and publishes the GitHub release with that changelog section as its notes

## Issues and security

Report bugs and feature requests for this fork in [this repository's issues](https://github.com/519lab/unlitelm/issues). Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md): problems in this fork's own changes come here through the Security tab, and problems in upstream LiteLLM code go to BerriAI

## Credits

LiteLLM is created and maintained by BerriAI and its [contributors](https://github.com/BerriAI/litellm/graphs/contributors). UnLiteLM would not exist without their work
