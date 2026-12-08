# Decisions

Architecture and process decisions for this fork, newest first

## ADR-001: Token-first dashboard redesign (2026-12-05)

Status: accepted (#147)

Context: the dashboard mixes antd (about 370 files), Tremor (about 180) and shadcn primitives, with around 1,900 hardcoded `gray-*` classes. Restyling page by page would take weeks of churn before anything looked consistent

Decision: the Neural Grid palette lives in exactly two places, CSS variables in `ui/litellm-dashboard/src/styles/tokens.css` (with the Tremor theme and effect utilities beside it) and the antd token module `src/lib/theme/antdTokens.ts`. The `--color-gray-*` scale is retuned in both themes, so existing hardcoded gray classes land on the palette without code edits. Dark is the default theme. The shell, the four main pages and the remaining pages are then restyled in later pull requests on top of these tokens, replacing raw colors with semantic ones as they go

Consequences: one change restyles every page; later work is consistency rather than enablement. Raw palette colors (`blue-50`, `indigo-*` and so on) still render in their old hues until the sweep reaches them. Gradients cannot be expressed as antd tokens, so antd primary buttons use solid violet while the dashboard's own buttons use the gradient
