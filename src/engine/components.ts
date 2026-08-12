import type { Component } from './types.ts'
import raw from '../data/components.json'

/**
 * The one place the component data crosses from untyped JSON into the typed
 * engine.
 *
 * TypeScript reads a JSON import structurally: it sees `"role": "fx"` as a
 * plain `string`, not as the `ComponentRole` union, so an assertion is needed
 * here or the literal types are lost everywhere downstream. Keeping that
 * assertion in exactly one module means there is exactly one place that can lie
 * about the data — and one obvious place to add a real runtime validator when
 * the world chat starts handing over components in volume.
 */
export const components = raw as Component[]

export function componentById(id: string): Component {
  const found = components.find((c) => c.id === id)
  if (!found) throw new Error(`No component with id "${id}"`)
  return found
}
