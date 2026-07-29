/**
 * The early warning: `masteryFallsAt` (when does one item cross the bar?) and
 * `nodesAtRisk` (which nodes will stop being mastered within a horizon?).
 *
 * One test per design decision, since the signature was given but the spec was
 * not. Deterministic like the rest of the engine: `now` is always a parameter.
 */

import { describe, expect, it } from 'vitest'
import {
  buildGraph,
  isNodeMastered,
  isNodeWeakened,
  nodesAtRisk,
  MAINTENANCE_INTERVAL_DAYS,
} from './graph'
import {
  currentMastery,
  DAY_MS,
  ITEM_MASTERY_TARGET,
  initialItemState,
  masteryFallsAt,
} from './srs'
import { loadMetalContent } from '../data/loader'
import type { SkillNode, UserItemState } from './types'

const T0 = 1_750_000_000_000

function mkNode(id: string, items: string[], prerequisites: string[] = []): SkillNode {
  return { id, name: id, description: '', tier: 0, prerequisites, tags: [], items }
}

/** Mastered at 100, reviewed at T0, due six days on — nothing decayed yet. */
function mkState(
  itemId: string,
  overrides: Partial<UserItemState> = {},
): UserItemState {
  return {
    itemId,
    easiness: 2.5,
    interval: 6,
    repetitions: 3,
    mastery: 100,
    bestBpm: 120,
    dueDate: T0 + 6 * DAY_MS,
    lastReviewed: T0,
    ...overrides,
  }
}

function statesOf(...states: UserItemState[]): Map<string, UserItemState> {
  return new Map(states.map((s) => [s.itemId, s]))
}

describe('masteryFallsAt — inverting the decay curve', () => {
  it('answers when the item crosses the target, anchored at the due date', () => {
    // 100 × 0.97^k = 80  ->  k = ln(0.8)/ln(0.97) ≈ 7.33 days
    const s = mkState('i1')
    const fallsAt = masteryFallsAt(s, T0)!
    expect((fallsAt - s.dueDate!) / DAY_MS).toBeCloseTo(7.33, 2)

    // 90 × 0.97^k = 80  ->  ≈ 3.87 days
    const weaker = mkState('i2', { mastery: 90 })
    expect((masteryFallsAt(weaker, T0)! - weaker.dueDate!) / DAY_MS).toBeCloseTo(
      3.87,
      2,
    )
  })

  it('round-trips: mastery at the returned instant is exactly the target', () => {
    for (const mastery of [80, 85, 90, 95, 100]) {
      const s = mkState('i1', { mastery })
      expect(currentMastery(s, masteryFallsAt(s, T0)!)).toBeCloseTo(
        ITEM_MASTERY_TARGET,
        6,
      )
    }
  })

  it('never predicts a fall before the due date — nothing decays until then', () => {
    const s = mkState('i1')
    expect(masteryFallsAt(s, T0)!).toBeGreaterThanOrEqual(s.dueDate!)
  })

  it('an item sitting exactly on the target falls the moment it comes due', () => {
    const s = mkState('i1', { mastery: ITEM_MASTERY_TARGET })
    expect(masteryFallsAt(s, T0)).toBe(s.dueDate)
  })

  it('returns null for a never-reviewed item — it has no decay clock', () => {
    expect(masteryFallsAt(initialItemState('i1'), T0)).toBeNull()
    expect(masteryFallsAt(mkState('i1', { dueDate: null }), T0)).toBeNull()
  })

  it('returns null once the item is already below target', () => {
    const fallen = mkState('i1', { dueDate: T0 - 60 * DAY_MS })
    expect(currentMastery(fallen, T0)).toBeLessThan(ITEM_MASTERY_TARGET)
    expect(masteryFallsAt(fallen, T0)).toBeNull()
  })

  it('rejects a non-positive target', () => {
    expect(() => masteryFallsAt(mkState('i1'), T0, 0)).toThrow(RangeError)
  })
})

describe('nodesAtRisk — the six decisions', () => {
  it('1. the node falls when its FIRST item does, not when the average crosses', () => {
    // i1 falls ~7.33d after its due date, i2 much sooner (lower mastery).
    const node = mkNode('N', ['i1', 'i2'])
    const g = buildGraph([node])
    const states = statesOf(
      mkState('i1'),
      mkState('i2', { mastery: 82, dueDate: T0 + DAY_MS }),
    )

    const [risk] = nodesAtRisk(g, states, T0, 30)
    expect(risk!.itemId).toBe('i2')
    expect(risk!.fallsAt).toBe(masteryFallsAt(states.get('i2')!, T0))

    // The average of 100 and 82 stays above 80 far longer than the node lasts.
    expect(risk!.fallsAt).toBeLessThan(masteryFallsAt(states.get('i1')!, T0)!)
  })

  it('2. a never-practiced node is not at risk — it never rose', () => {
    const g = buildGraph([mkNode('N', ['i1', 'i2'])])
    expect(nodesAtRisk(g, new Map(), T0, 365)).toEqual([])
    // Half-practiced counts as never mastered too.
    expect(nodesAtRisk(g, statesOf(mkState('i1')), T0, 365)).toEqual([])
  })

  it('3. an already-fallen node is not at risk — it has fallen, not falling', () => {
    const node = mkNode('N', ['i1'])
    const g = buildGraph([node])
    const states = statesOf(mkState('i1', { dueDate: T0 - 60 * DAY_MS }))
    expect(isNodeWeakened(node, states, T0)).toBe(true) // the map already says so
    expect(nodesAtRisk(g, states, T0, 365)).toEqual([])
  })

  it('3b. INVARIANT: at-risk and weakened are always disjoint sets', () => {
    const nodes = [mkNode('A', ['a1']), mkNode('B', ['b1']), mkNode('C', ['c1'])]
    const g = buildGraph(nodes)
    const states = statesOf(
      mkState('a1'), // healthy
      mkState('b1', { dueDate: T0 - 60 * DAY_MS }), // long gone
      mkState('c1', { mastery: 81, dueDate: T0 + DAY_MS }), // teetering
    )
    for (const horizon of [0, 1, 7, 30, 365]) {
      const risky = new Set(nodesAtRisk(g, states, T0, horizon).map((r) => r.node.id))
      const rotted = nodes.filter((n) => isNodeWeakened(n, states, T0)).map((n) => n.id)
      for (const id of rotted) expect(risky.has(id)).toBe(false)
    }
  })

  it('4. a maintenance node is treated like any other mastered node', () => {
    const g = buildGraph([mkNode('N', ['i1'])])
    const states = statesOf(
      mkState('i1', {
        interval: MAINTENANCE_INTERVAL_DAYS,
        dueDate: T0 + MAINTENANCE_INTERVAL_DAYS * DAY_MS,
      }),
    )
    // Falls ~7.33d after a due date 21d out, so it needs a wide horizon.
    expect(nodesAtRisk(g, states, T0, 7)).toEqual([])
    expect(nodesAtRisk(g, states, T0, 30).map((r) => r.node.id)).toEqual(['N'])
  })

  it('5. a node with no items is never at risk', () => {
    const g = buildGraph([mkNode('EMPTY', [])])
    expect(nodesAtRisk(g, new Map(), T0, 365)).toEqual([])
  })

  it('6. the horizon is closed: exactly at the limit is inside, a ms later is out', () => {
    const g = buildGraph([mkNode('N', ['i1'])])
    const states = statesOf(mkState('i1'))
    const fallsAt = masteryFallsAt(states.get('i1')!, T0)!

    // Horizon that lands precisely on the crossing.
    const exact = (fallsAt - T0) / DAY_MS
    expect(nodesAtRisk(g, states, T0, exact).map((r) => r.node.id)).toEqual(['N'])
    // A hair short of it.
    expect(nodesAtRisk(g, states, T0, exact - 1 / DAY_MS)).toEqual([])
  })
})

describe('nodesAtRisk — contract', () => {
  const g = buildGraph([mkNode('A', ['a1']), mkNode('B', ['b1']), mkNode('C', ['c1'])])
  const states = statesOf(
    mkState('a1', { mastery: 100, dueDate: T0 + 3 * DAY_MS }), // falls latest
    mkState('b1', { mastery: 82, dueDate: T0 + DAY_MS }), // falls first
    mkState('c1', { mastery: 82, dueDate: T0 + DAY_MS }), // ties with B
  )

  it('orders soonest-first, breaking ties by node id', () => {
    const ids = nodesAtRisk(g, states, T0, 365).map((r) => r.node.id)
    expect(ids).toEqual(['B', 'C', 'A'])
  })

  it('a zero horizon is coherent — only what crosses right now', () => {
    const onTheEdge = statesOf(
      mkState('a1', { mastery: ITEM_MASTERY_TARGET, dueDate: T0 }),
    )
    const g1 = buildGraph([mkNode('A', ['a1'])])
    expect(nodesAtRisk(g1, onTheEdge, T0, 0).map((r) => r.node.id)).toEqual(['A'])
    expect(nodesAtRisk(g1, statesOf(mkState('a1')), T0, 0)).toEqual([])
  })

  it('rejects a negative horizon', () => {
    expect(() => nodesAtRisk(g, states, T0, -1)).toThrow(RangeError)
  })

  it('does not mutate the item states it is given', () => {
    const frozen = JSON.stringify([...states])
    nodesAtRisk(g, states, T0, 365)
    expect(JSON.stringify([...states])).toBe(frozen)
  })

  it('agrees with isNodeMastered on both sides of the predicted instant', () => {
    // The prediction has to match what the system actually does, not just
    // itself: mastered just before the crossing, not mastered a day after.
    for (const risk of nodesAtRisk(g, states, T0, 365)) {
      expect(isNodeMastered(risk.node, states, risk.fallsAt - 1)).toBe(true)
      expect(isNodeMastered(risk.node, states, risk.fallsAt + DAY_MS)).toBe(false)
    }
  })
})

describe('nodesAtRisk — against the real Metal content', () => {
  const { graph, items } = loadMetalContent()
  // Everything the user has ever touched: the four root nodes, mastered a while
  // back and drifting toward their review dates at different speeds.
  const rootItems = items.filter((i) => ['N01', 'N02', 'N03', 'N04'].includes(i.nodeId))
  const states = new Map(
    rootItems.map((item, n) => [
      item.id,
      mkState(item.id, { mastery: 100, dueDate: T0 + (n % 8) * DAY_MS }),
    ]),
  )

  it('returns a proper subset — neither everything nor nothing', () => {
    const risky = nodesAtRisk(graph, states, T0, 10)
    expect(risky.length).toBeGreaterThan(0)
    expect(risky.length).toBeLessThan(graph.nodes.length)
    // Only nodes the user actually mastered can be at risk.
    for (const r of risky) {
      expect(['N01', 'N02', 'N03', 'N04']).toContain(r.node.id)
    }
  })

  it('widening the horizon only ever adds nodes, never removes them', () => {
    let previous = new Set<string>()
    for (const horizon of [0, 3, 7, 14, 30, 90]) {
      const ids = new Set(nodesAtRisk(graph, states, T0, horizon).map((r) => r.node.id))
      for (const id of previous) expect(ids.has(id)).toBe(true)
      previous = ids
    }
    expect(previous.size).toBe(4) // eventually all four rot
  })
})
