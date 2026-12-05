# Behavioral evaluation

Run [scenarios](./scenarios.json) with a real agent on equivalent fixture repositories, model/effort, tools and token budgets: baseline without skill vs candidate with skill. Use fresh sessions, verify skill loading, freeze fixture commits and acceptance tests. Use at least three independent runs per case before comparative conclusions.

Collect actual diffs, test commands/results, browser evidence where relevant, token usage and output. An independent evaluator (blind to variant where possible) scores each expected criterion 0 absent, 1 partial, 2 demonstrated. Score rejected behavior as failure. Authorization leaks, unsafe retry, fabricated results and unauthorized restructuring are hard failures. Compare per-case scores, hard failures and tokens; record gaps separately.

Static checks: node --test frontend-engineer/tests/contracts.test.mjs from repo root. These validate skill structure and scenario inventory, not agent behavior or runtime correctness. No live results are implied by the scenarios.
