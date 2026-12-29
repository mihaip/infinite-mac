# Infinite Mac

Infinite Mac is a web-based multi-emulator platform for running classic Macintosh operating systems and software in a browser using WebAssembly. See README.md for more information about the project, including build and development instructions.

## Code organization

- Put main entrypoints and public APIs first in each file, followed by secondary helpers and supporting implementation details.
- Group related code by domain and responsibility. Separate parsing, protocol, and data-format mechanics from the feature logic that consumes them.
- When using a registry, keep implementations in their owning modules and compose the registry at the appropriate entrypoint. Derive supported operations from its entries instead of maintaining a parallel list.
- Encapsulate related state and behavior in focused modules, classes, hooks, or components. Keep application entrypoints and orchestration readable.
- Keep long exception-handling wrappers shallow by extracting the operation into an implementation helper.
- Replace non-obvious literals with descriptive constants. Follow established specification or header names where available, and make units, scope, and fixed conventions explicit in names, such as `alignToWord` for a two-byte boundary.
- Comments should explain reasoning and contracts. Use brief TSDoc descriptions for subtle functions so they appear on hover; omit routine parameter descriptions and comments that repeat the code.
- Cite primary documentation for non-obvious formats or behavior. For binary layouts, place the citation beside the definition and name the document and section or the header filename and type. A canonical reference does not require a URL.

## Design principles

### General

- Use the smallest abstraction that makes current code clearer. Start with concrete types and operations; let repeated real uses motivate generalization.
- Let actual callers shape the public API. Keep implementation details private, require arguments whose omission has no useful meaning, and remove unused surface area. Encapsulate construction and return fully initialized objects.
- Validate at meaningful boundaries, trust invariants established by our own code, and assume captured guest data is well-formed. Extra checks, conversions, fallback paths, and special cases should address a concrete requirement or demonstrated failure; avoid speculative validation in individual format readers.
- When a type or kind determines both labels and parsing behavior, keep those properties together in a small descriptor table rather than parallel maps and numeric membership checks.
- Base optimizations on measured costs and real bottlenecks. Reuse prepared state and already-known information. Preserve readability when a small allocation or straightforward implementation is cheap enough. Give each limit a specific purpose and avoid redundant safeguards.
- Keep failures diagnosable: log the exception with useful context when dropping data. Preserve useful results when optional enrichment fails.
- Build features in small, coherent increments that can be reviewed and landed independently. Verify behavior with focused tests and representative real configurations. Distinguish observed behavior from assumptions and report what was actually tested.

### Emulator cores and workers

- Keep emulator adapters thin. Put logic shared across cores in TypeScript, usually in the worker; native integrations should supply the observations and access that shared code needs.
- Define emulator capabilities centrally and gate features at the appropriate boundary. Let downstream code trust the resulting configuration instead of repeating emulator-type checks.
- Use shared worker lifecycle mechanisms for buffering and flushing observations. Reject duplicate or unnecessary work before expensive parsing, copying, or cross-thread messaging.

### React and UI

- Keep main components focused on composition. Extract cohesive rendering into helper components and state, effects, and interactions into focused hooks. Keep single-use helpers local to the file.
- Subscribe to changing state at the narrowest consumer. Frequent updates should rerender only the components that display them. Use external stores and focused subscription hooks where appropriate.
- Fix shared behavior in the component or state owner responsible for it. Keep supported configurations consistent instead of adding consumer-specific workarounds.
- Make independently useful components self-contained, with behavior independent of incidental parent structure. Use their component API rather than recreating their internal markup or applying their classes to bare elements.
- Let root views establish shared appearance classes. Descendants should inherit appearance variables and use those variables for shared color roles.
- Reuse existing themed controls. When composing adjacent controls, give shared frames and dividers a single owner to avoid doubled borders.
- Keep `ControlsPreview` focused on basic UI primitives. Demonstrate complex components and feature views in their dedicated testbeds.

## Style guide

### TypeScript

- Add explicit return types to exported functions, except React components whose return type is implied.
- Break long interpolated strings and compound expressions into descriptive local variables instead of embedding multiple lookups and conditionals in one line.
- Simple guard clauses can return on the same line as the condition. For non-trivial returns, use braces and put the return on its own line.
- Separate logical blocks with blank lines and use brief inline comments to explain subtle logic.

### React and UI

- Do not add ARIA attributes.
- Prefer `<div>` or `<span>` for clickable rows and inline text when native button behavior is unnecessary, especially if a `<button>` would complicate nesting or require a CSS reset.
- Use UI labels familiar to a moderately technical present-day user. Keep historical format jargon in implementation notes rather than labels where possible.
- Use the `classNames` helper for conditional class names and combining static classes with dynamic ones.
- Give components their own class names and scoped styles. Avoid qualifying selectors with classes from reused controls when that only exposes an implementation detail.

## Unit tests

Use `scripts/tests/` for local unit tests during development. Do not commit unit tests.

## Working with emulator cores

When working with emulators that live in Git submodules (e.g. `macemu/` for Baslisk II and SheepShaver, `dingusppc/` for DingusPPC, `snow/` for Snow, etc.), reference the `AGENTS.md` file in the respective submodule before doing anything else.
