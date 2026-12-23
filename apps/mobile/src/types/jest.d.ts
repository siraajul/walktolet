/**
 * Makes Jest's globals (describe/it/expect/jest) visible to TypeScript.
 *
 * A triple-slash reference is used rather than `compilerOptions.types: ["jest"]`
 * because setting that field switches off automatic @types discovery for
 * everything else — so a later dependency's global types would silently stop
 * resolving.
 */
/// <reference types="jest" />
