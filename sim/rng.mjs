// Deterministic counter-based & stream-isolated RNG for 《困困夜行电台 zzZ》
// Guarantees:
// 1. Root streams (`setup`, `quiz`, `draft`, `battle`) are strictly isolated.
// 2. Within `battle`, every roll is derived from (seed, week, day, slotIdx, triggerIdx, eventType),
//    so an extra repeat on slot 0 NEVER desyncs subsequent slots or crits.

export function fnv1a32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function mix32(x) {
  let z = (x + 0x9e3779b9) >>> 0;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
  return (z ^ (z >>> 16)) >>> 0;
}

export function mulberry32(seedInt) {
  let a = seedInt >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createStreamRng(runSeed, streamName, subKey = '') {
  const seedInt = fnv1a32(`${runSeed}|${streamName}|${subKey}`);
  const next = mulberry32(seedInt);
  return {
    next,
    int(min, maxInclusive) {
      return min + Math.floor(next() * (maxInclusive - min + 1));
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
    weightedPick(items, weightFn) {
      let total = 0;
      for (let i = 0; i < items.length; i++) total += Math.max(0, weightFn(items[i]));
      if (total <= 0) return items[0];
      let r = next() * total;
      for (let i = 0; i < items.length; i++) {
        r -= Math.max(0, weightFn(items[i]));
        if (r <= 0) return items[i];
      }
      return items[items.length - 1];
    },
  };
}

// Fast integer event-derived hash (zero string allocation in hot simulation loop)
const EVENT_TYPE_CODE = {
  main_roll: 1,
  overflow_rem: 2,
  crit: 3,
  repeat_self: 4,
  reroll_left: 5,
  boss_check: 6,
};

export function seedToInt(runSeed) {
  return typeof runSeed === 'number' ? runSeed >>> 0 : fnv1a32(String(runSeed));
}

export function battleRollUnit(seedInt, week, day, slotIdx, triggerIdx, eventType) {
  const evCode = typeof eventType === 'number' ? eventType : (EVENT_TYPE_CODE[eventType] || 99);
  let h = seedInt ^ 0x517cc1b7;
  h = mix32(h ^ Math.imul(week + 1, 0x9e3779b1));
  h = mix32(h ^ Math.imul(day + 1, 0x85ebca77));
  h = mix32(h ^ Math.imul(slotIdx + 1, 0xc2b2ae3d));
  h = mix32(h ^ Math.imul(triggerIdx + 1, 0x27d4eb2f));
  h = mix32(h ^ Math.imul(evCode, 0x165667b1));
  return h / 4294967296;
}

export function battleRoll100(seedInt, week, day, slotIdx, triggerIdx, eventType) {
  return Math.floor(battleRollUnit(seedInt, week, day, slotIdx, triggerIdx, eventType) * 100) + 1;
}

export { EVENT_TYPE_CODE };
