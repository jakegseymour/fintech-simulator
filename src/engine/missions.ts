import type { Mission } from './types.ts'
import { validateMissions } from './validate.ts'
import { components } from './components.ts'
import raw from '../data/missions.json'

/**
 * Mission data crosses the JSON boundary the same way components do:
 * validated at module load, loudly. The validator also holds the cross-file
 * invariant — a mission palette can only name components that exist.
 */
export const missions: Mission[] = validateMissions(raw, new Set(components.map((c) => c.id)))

export function missionById(id: string): Mission {
  const found = missions.find((m) => m.id === id)
  if (!found) throw new Error(`No mission with id "${id}"`)
  return found
}
