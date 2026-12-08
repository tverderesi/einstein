# Einstein agent guide

- This is a compiler/runtime and browser playground, not a React web app. On Node 24 or later, run `npm run check` for build, tests, and executable examples; no installation step is needed. Run `npm run playground` for a browser smoke test.
- Preserve compiler boundaries (lexer/parser, typed AST/inference, lowering, code generation, runtime). When changing language behavior, update the specification and examples and add parser/diagnostic/runtime tests as applicable. Do not hand-edit generated compiler output.
- Keep untrusted playground evaluations isolated. Preserve worker cancellation and computation/resource bounds; use small benign programs to verify UI, diagnostics and restart behavior. Keep new UI strings separate from examples and syntax.
- Do not weaken branch protection to land a change.
