# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project layout

The actual project lives in the nested `ferreteria-pos/` subdirectory, which has its
own git repository, `package.json`, and `.gitignore`. Run all commands from inside
`ferreteria-pos/`, not from the repo root.

This is a course exercise ("CursoClaude"). The codebase is a single-function sales-total
calculator for a hardware store ("Ferretería El Tornillo Feliz"). It is plain Node.js
with no dependencies, no build step, and no test framework.

## Commands

Run from `ferreteria-pos/`:

```bash
npm test        # runs test/test-carrito.js directly with node; no framework
```

There is no build, lint, or install step (no dependencies). To run a single scenario,
edit or comment out blocks in `test/test-carrito.js` — each numbered case is a
self-contained block guarded by `assert`; the script stops at the first failing assert.

## Architecture

- `src/carrito.js` — exports `calcularTotal(carrito)`. `carrito` is an array of items
  `{ nombre, precio, cantidad }`; it returns `{ subtotal, descuento, total }`.
- `test/test-carrito.js` — the executable spec. It is the source of truth for expected
  behavior and is deliberately expected to fail on a fresh checkout.

## Intent of the exercise

The tests encode two open problems (see `ferreteria-pos/README.md`); the code does not
yet satisfy them, and failing tests are the intended starting point:

1. **Mayoreo (wholesale) discount bug.** The 10% discount should trigger on buying more
   than 10 units of a product, but `carrito.js` checks `carrito.length > 10` (number of
   line items) instead of an item's `cantidad`. Case 2 (one item, `cantidad: 15`) fails
   because `length` is 1.
2. **IVA not implemented.** A 13% IVA must be computed on the discounted subtotal and
   included in `total`, and the return object must expose an `iva` field. Case 3 expects
   `iva` and an IVA-inclusive `total`.
