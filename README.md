# rolldown preserveModules + default-imported JSON → undeclared named exports

Minimal reproduction of a **rolldown 1.1.3** regression: under `preserveModules`,
a default-imported JSON module is emitted with **named exports for each top-level
key that are never declared as bindings**. Loading the built output then fails at
ESM link time:

```
SyntaxError: Export 'aBeeZee' is not defined in module
```

## Reproduce

```sh
npm install      # installs rolldown@1.1.3
npm run repro    # builds with rolldown, then loads dist/index.js
```

Expected: `LINK OK -> [ 0, 920, -262, 0, 1000, 481 ]`
Actual (rolldown 1.1.3):

```
LINK ERROR -> SyntaxError: Export 'Abel' is not defined in module
```

## What happens

`src/index.js` default-imports a JSON file and reads keys dynamically:

```js
import metrics from "./data.json" with { type: "json" };
export function get(name) { return metrics[name]; }
```

With `preserveModules: true`, the emitted `dist/data.js` differs only in the final
`export` line between the two rolldown versions.

`dist/data.js` with **rolldown 1.1.2** (works):

```js
//#region src/data.json
var data_default = {
	aBeeZee: [ 0, 920, -262, 0, 1e3, 481 ],
	Abel: [ 0, 750, -250, 0, 1e3, 500 ]
};
//#endregion
export { data_default as default };
```

`dist/data.js` with **rolldown 1.1.3** (broken):

```js
//#region src/data.json
var data_default = {
	aBeeZee: [ 0, 920, -262, 0, 1e3, 481 ],
	Abel: [ 0, 750, -250, 0, 1e3, 500 ]
};
//#endregion
export { Abel, aBeeZee, data_default as default };
```

The body (`data_default`) is identical; only the export list changes:

```diff
-export { data_default as default };
+export { Abel, aBeeZee, data_default as default };
```

The added named exports `Abel` / `aBeeZee` reference bindings that don't exist (they
are only properties of `data_default`), so Node's ESM linker throws
`Export '<key>' is not defined in module`. They are not even used by the importer
(it only reads the default export dynamically), yet they are emitted and break
linking.

## Versions

- rolldown: **1.1.3** (broken). **1.1.2** emits only `export { data_default as default }` and works.
- node: v24.18.0

To confirm the good version:

```sh
npm install rolldown@1.1.2 && npm run repro   # LINK OK
npm install rolldown@1.1.3 && npm run repro   # LINK ERROR
```

## Likely cause

Introduced in 1.1.3 by https://github.com/rolldown/rolldown/pull/9934
("preserve used re-exports under preserveModules"), which emits each preserved
module's full declared interface. For a JSON module the "declared interface"
includes a named export per key, but the JSON→ESM codegen only creates the
`data_default` object, not the per-key bindings.

## Real-world impact

Breaks building [cloudflare/vinext](https://github.com/cloudflare/vinext), whose
`packages/vinext/src/build/google-fonts/fallback-metrics.ts` default-imports
`fallback-metrics-data.json` (keys like `aBeeZee`). The built output fails to load,
so every consumer's `vite.config.ts` that imports the vinext plugin crashes with
`SyntaxError: Export 'aBeeZee' is not defined in module`.
