import type { Component } from './types.ts'
import { validateComponents } from './validate.ts'
// The `with` attribute is Node's requirement for JSON modules; Vite accepts
// it too. Keeping it means the engine runs directly under Node for tests.
import raw from '../data/components.json' with { type: 'json' }

/**
 * The one place component data crosses from JSON into the typed engine.
 *
 * The crossing is validated, not asserted: validateComponents checks every
 * field, every enum, and the cross-field invariants (fx exactly when the
 * currency changes, capacity denominated in the accepted currency), and
 * throws at module load with a list of everything wrong. Bad data breaks the
 * page loudly at startup — never an evaluation quietly at runtime.
 */
export const components: Component[] = validateComponents(raw)

export function componentById(id: string): Component {
  const found = components.find((c) => c.id === id)
  if (!found) throw new Error(`No component with id "${id}"`)
  return found
}
