import type { Builder } from "../kit";
import { cd } from "./cd";
import { book } from "./book";
import { pen } from "./pen";
import { cards, hero, keys, library, ticket } from "./small";

/**
 * data-3d="…" → procedural object. Each builder returns { root, update, dispose } around a unit-sized object, so
 * one can later be swapped for a loaded model (glTF + meshopt, < 300 KB) under the same tracked anchor.
 */
export const BUILDERS: Record<string, Builder> = { cd, book, pen, cards, keys, library, ticket, hero };
