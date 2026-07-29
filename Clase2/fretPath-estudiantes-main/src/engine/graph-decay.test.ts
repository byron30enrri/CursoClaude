/**
 * Regressions for the two defects on the SRS → graph boundary.
 *
 * Both engines were individually well covered; what nobody exercised was the
 * graph *asking* the scheduler about a node whose items had gone overdue. Kept
 * in their own file so the original graph suite stays untouched.
 *
 * Deterministic like the rest of the engine: `now` is always a parameter, never
 * the system clock.
 */

import { describe, expect, it } from 'vitest'
import {
  buildGraph,
  computeAllNodeStates,
  computeNodeStatus,
  isNodeMastered,
  isNodeWeakened,
  weakenedPrereqs,
} from './graph'
import { DAY_MS } from './srs'
import type { SkillNode, UserItemState } from './types'

const T0 = 1_750_000_000_000
/** Long enough that a mastered item is deep past its review date. */
const AWAY = T0 + 30 * DAY_MS

function mkNode(id: string, prerequisites: string[], items: string[]): SkillNode {
  return { id, name: id, description: '', tier: 0, prerequisites, tags: [], items }
}

/** Mastered at 90, reviewed at T0, next due six days later. */
function mkState(
  itemId: string,
  overrides: Partial<UserItemState> = {},
): UserItemState {
  return {
    itemId,
    easiness: 2.5,
    interval: 6,
    repetitions: 3,
    mastery: 90,
    bestBpm: null,
    dueDate: T0 + 6 * DAY_MS,
    lastReviewed: T0,
    ...overrides,
  }
}

function statesOf(...states: UserItemState[]): Map<string, UserItemState> {
  return new Map(states.map((s) => [s.itemId, s]))
}

// A ── B ── C   (C also depends directly on A)
const A = mkNode('A', [], ['a1'])
const B = mkNode('B', ['A'], ['b1'])
const C = mkNode('C', ['A', 'B'], ['c1'])
const fixture = () => buildGraph([A, B, C])

describe('decay reaches the graph', () => {
  it('mastery rots while you are away: the node drops back and dependents re-lock', () => {
    // The maintenance-pressure guarantee: node status is a function of `now`,
    // so a mastered node whose items go overdue reads below target again.
    // Regression for "I came back after a month and the map showed everything
    // still mastered" — isNodeMastered evaluated decay at each item's own
    // dueDate, which is never overdue by construction, so it always read the
    // stored mastery and the passage of time could not reach the graph.
    const g = fixture()
    const states = statesOf(mkState('a1'), mkState('b1'))

    // Fresh off the review, A is mastered and C is open.
    const fresh = computeAllNodeStates(g, states, T0)
    expect(fresh.get('A')!.status).toBe('mastered')
    expect(fresh.get('C')!.status).toBe('available')

    // A month on, everything is long overdue: 90 × 0.97^24 ≈ 43 < target.
    expect(isNodeMastered(A, states, AWAY)).toBe(false)
    const rotted = computeAllNodeStates(g, states, AWAY)
    expect(rotted.get('A')!.status).toBe('in_progress') // back in rotation
    expect(rotted.get('C')!.status).toBe('locked') // dependents re-lock
  })

  it('tells "you had this and it rotted" apart from "you never had it"', () => {
    const g = fixture()
    const states = statesOf(mkState('a1'), mkState('b1'))

    expect(isNodeWeakened(A, states, AWAY)).toBe(true)
    // Never attempted is not weakened — it was never earned in the first place.
    expect(isNodeWeakened(C, states, AWAY)).toBe(false)
    expect(weakenedPrereqs(g, 'B', states, AWAY).map((n) => n.id)).toEqual(['A'])
  })
})

describe('weakenedPrereqs names all of them', () => {
  it('lists every rotted prerequisite, not just the first', () => {
    // C requires both A and B. If both rotted while the user was away, the map
    // has to say so: naming one leaves C locked after the user refreshes it,
    // forcing them to rediscover the rest one at a time.
    const g = fixture()
    const states = statesOf(mkState('a1'), mkState('b1'))

    expect(weakenedPrereqs(g, 'C', states, AWAY).map((n) => n.id)).toEqual([
      'A',
      'B',
    ])
  })

  it('drops a prerequisite from the list once it is refreshed', () => {
    const g = fixture()
    const partial = statesOf(
      mkState('a1', { dueDate: AWAY + 6 * DAY_MS, lastReviewed: AWAY }),
      mkState('b1'),
    )
    expect(computeNodeStatus(g, C, partial, AWAY)).toBe('locked')
    expect(weakenedPrereqs(g, 'C', partial, AWAY).map((n) => n.id)).toEqual(['B'])
  })
})
