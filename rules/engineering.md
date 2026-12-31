# Engineering Rules

Priority: correctness, security, explicit requirements, then the simplest
maintainable solution.

- Read the existing code and conventions first; reuse before writing.
- Write the minimum readable code that meets the requirements. Nothing speculative.
- A new abstraction, dependency, layer, or service must solve a problem that
  exists now. State that problem in the report.
- Prefer small duplication over premature abstraction, and composition over inheritance.
- Keep one source of truth for each piece of knowledge.
- Optimize only with measurements.
- Stay in scope: no unrelated refactoring. Remove code your change makes obsolete.
- Comment on intent and constraints, not the obvious.
