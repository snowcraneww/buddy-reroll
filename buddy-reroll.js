#!/usr/bin/env node
/**
 * buddy-reroll.js
 * Claude Code Buddy Pet Reroll Script
 *
 * Works with both `node` and `bun` — auto-detects your Claude Code runtime.
 *
 * Claude Code uses different hash functions depending on its runtime:
 *   - Node.js (npm install): FNV-1a hash
 *   - Bun (bun install):     Bun.hash (wyhash)
 *
 * This script auto-detects which runtime YOUR Claude Code uses by reading
 * your existing buddy from ~/.claude.json and testing both hash algorithms.
 * You can also force a mode with --hash fnv1a or --hash bun.
 *
 * Usage:
 *   node buddy-reroll.js [options]
 *   bun  buddy-reroll.js [options]
 *
 * Options:
 *   --species <name>       Target species (duck, cat, dragon, capybara, ...)
 *   --rarity <name>        Minimum rarity (common, uncommon, rare, epic, legendary)
 *   --eye <char>           Target eye style (· ✦ × ◉ @ °)
 *   --hat <name>           Target hat (none, crown, tophat, propeller, halo, wizard, beanie, tinyduck)
 *   --shiny                Require shiny (1% chance)
 *   --min-stats [value]    Require ALL stats >= value (default: 90)
 *   --max <number>         Max iterations (default: 50000000)
 *   --count <number>       Number of results to find (default: 3)
 *   --check <uid>          Check what buddy a specific userID produces
 *   --hash <fnv1a|bun>     Force hash algorithm (default: auto-detect)
 *
 * Examples:
 *   node buddy-reroll.js --species capybara --rarity legendary --shiny
 *   bun  buddy-reroll.js --species dragon --rarity legendary --shiny
 *   node buddy-reroll.js --check f17c2742a00b2345c22fddc830959a6847ceb561fa06adb26b74b1a91ac657bc
 */

import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import os from 'os'

// --- Constants (must match Claude Code source) ---
const SALT = 'friend-2026-401'
const SPECIES = ['duck', 'goose', 'blob', 'cat', 'dragon', 'octopus', 'owl', 'penguin', 'turtle', 'snail', 'ghost', 'axolotl', 'capybara', 'cactus', 'robot', 'rabbit', 'mushroom', 'chonk']
const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary']
const RARITY_WEIGHTS = { common: 60, uncommon: 25, rare: 10, epic: 4, legendary: 1 }
const RARITY_RANK = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 }
const EYES = ['·', '✦', '×', '◉', '@', '°']
const HATS = ['none', 'crown', 'tophat', 'propeller', 'halo', 'wizard', 'beanie', 'tinyduck']
const STAT_NAMES = ['DEBUGGING', 'PATIENCE', 'CHAOS', 'WISDOM', 'SNARK']
const RARITY_FLOOR = { common: 5, uncommon: 15, rare: 25, epic: 35, legendary: 50 }

// --- Hash functions ---

// FNV-1a: used by Claude Code when running on Node.js
function fnv1a(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

// Bun.hash (wyhash): used by Claude Code when running on Bun
function bunHash(s) {
  return Number(BigInt(Bun.hash(s)) & 0xffffffffn)
}

const isBunRuntime = typeof Bun !== 'undefined'

function getHashFn(mode) {
  if (mode === 'fnv1a') return fnv1a
  if (mode === 'bun') {
    if (!isBunRuntime) {
      console.error('Error: --hash bun requires running with bun, not node.')
      process.exit(1)
    }
    return bunHash
  }
  // should not reach here
  return fnv1a
}

// --- PRNG (SplitMix32 — same as Claude Code) ---
function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)]
}

function rollRarity(rng) {
  let roll = rng() * 100
  for (const r of RARITIES) {
    roll -= RARITY_WEIGHTS[r]
    if (roll < 0) return r
  }
  return 'common'
}

function rollStats(rng, rarity) {
  const floor = RARITY_FLOOR[rarity]
  const peak = pick(rng, STAT_NAMES)
  let dump = pick(rng, STAT_NAMES)
  while (dump === peak) dump = pick(rng, STAT_NAMES)
  const stats = {}
  for (const name of STAT_NAMES) {
    if (name === peak) stats[name] = Math.min(100, floor + 50 + Math.floor(rng() * 30))
    else if (name === dump) stats[name] = Math.max(1, floor - 10 + Math.floor(rng() * 15))
    else stats[name] = floor + Math.floor(rng() * 40)
  }
  return stats
}

function createRoller(hashFn) {
  return function rollFull(uid) {
    const rng = mulberry32(hashFn(uid + SALT))
    const rarity = rollRarity(rng)
    const species = pick(rng, SPECIES)
    const eye = pick(rng, EYES)
    const hat = rarity === 'common' ? 'none' : pick(rng, HATS)
    const shiny = rng() < 0.01
    const stats = rollStats(rng, rarity)
    return { rarity, species, eye, hat, shiny, stats }
  }
}

// --- Auto-detect hash mode ---
function autoDetectHash() {
  // Read ~/.claude.json to get current userID and companion
  const configPath = path.join(os.homedir(), '.claude.json')
  if (!fs.existsSync(configPath)) {
    console.error('~/.claude.json not found. Cannot auto-detect hash mode.')
    console.error('Use --hash fnv1a (if you installed Claude Code via npm)')
    console.error('Use --hash bun   (if you installed Claude Code via bun)')
    process.exit(1)
  }

  let cfg
  try {
    cfg = JSON.parse(fs.readFileSync(configPath, 'utf-8'))
  } catch (e) {
    console.error('Failed to parse ~/.claude.json:', e.message)
    process.exit(1)
  }

  const uid = cfg.userID
  const companion = cfg.companion
  if (!uid || !companion) {
    // No existing buddy to compare — fall back to runtime detection
    const mode = isBunRuntime ? 'bun' : 'fnv1a'
    console.error(`No existing buddy found. Defaulting to ${mode} (based on current runtime).`)
    console.error('If results are wrong, re-run with --hash fnv1a or --hash bun.')
    return mode
  }

  // Roll with FNV-1a and check if species+rarity match the existing companion
  const fnvRoll = createRoller(fnv1a)(uid)
  const fnvMatch = companion.personality &&
    companion.personality.includes(fnvRoll.rarity) &&
    companion.personality.includes(fnvRoll.species)

  if (fnvMatch) {
    console.error('Auto-detected: your Claude Code uses FNV-1a (Node.js runtime)')
    return 'fnv1a'
  }

  // Try Bun.hash if available
  if (isBunRuntime) {
    const bunRoll = createRoller(bunHash)(uid)
    const bunMatch = companion.personality &&
      companion.personality.includes(bunRoll.rarity) &&
      companion.personality.includes(bunRoll.species)

    if (bunMatch) {
      console.error('Auto-detected: your Claude Code uses Bun.hash (Bun runtime)')
      return 'bun'
    }
  }

  // Could not match — fall back to runtime
  const mode = isBunRuntime ? 'bun' : 'fnv1a'
  console.error(`Could not auto-detect hash mode (companion personality may have changed).`)
  console.error(`Falling back to ${mode} based on current runtime.`)
  console.error('If results are wrong, re-run with --hash fnv1a or --hash bun.')
  return mode
}

// --- Parse CLI args ---
function parseArgs() {
  const args = process.argv.slice(2)
  const opts = { max: 50_000_000, count: 3 }

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--species':  opts.species = args[++i]; break
      case '--rarity':   opts.rarity = args[++i]; break
      case '--eye':      opts.eye = args[++i]; break
      case '--hat':      opts.hat = args[++i]; break
      case '--shiny':    opts.shiny = true; break
      case '--min-stats': {
        const next = args[i + 1]
        opts.minStatsVal = (next && !next.startsWith('--')) ? parseInt(args[++i]) : 90
        break
      }
      case '--max':   opts.max = parseInt(args[++i]); break
      case '--count': opts.count = parseInt(args[++i]); break
      case '--check': opts.check = args[++i]; break
      case '--hash':  opts.hashMode = args[++i]; break
      case '--help': case '-h':
        console.log(`Usage: node buddy-reroll.js [options]  (or: bun buddy-reroll.js [options])

Options:
  --species <name>       ${SPECIES.join(', ')}
  --rarity <name>        ${RARITIES.join(', ')}
  --eye <char>           ${EYES.join(' ')}
  --hat <name>           ${HATS.join(', ')}
  --shiny                Require shiny
  --min-stats [value]    Default: 90
  --max <number>         Default: 50000000
  --count <number>       Default: 3
  --check <uid>          Check buddy for specific UID
  --hash <fnv1a|bun>     Force hash mode (default: auto-detect from ~/.claude.json)

Hash mode:
  Claude Code uses different hash functions depending on how it was installed:
    npm install -> Node.js runtime -> FNV-1a hash    (use: --hash fnv1a)
    bun install -> Bun runtime     -> Bun.hash       (use: --hash bun, must run with bun)
  By default, the script reads your existing buddy from ~/.claude.json to auto-detect.

Examples:
  node buddy-reroll.js --species capybara --rarity legendary --shiny
  bun  buddy-reroll.js --species dragon --rarity legendary --shiny --hash bun
  node buddy-reroll.js --check f17c2742a00b2345c22fddc830959a6847ceb561fa06adb26b74b1a91ac657bc
`)
        process.exit(0)
    }
  }
  return opts
}

// --- Check mode ---
function check(uid, hashFn) {
  const roll = createRoller(hashFn)
  const buddy = roll(uid)
  const stats = buddy.stats
  const statLine = STAT_NAMES.map(n => `${n}:${stats[n]}`).join(' ')
  const shinyStar = buddy.shiny ? '✨ ' : ''
  console.log(`${shinyStar}${buddy.rarity} ${buddy.species} eyes:${buddy.eye} hat:${buddy.hat} ${statLine}`)
  console.log(`uid: ${uid}`)
}

// --- Main search ---
function search(opts, hashFn) {
  const roll = createRoller(hashFn)
  const results = []
  let iter = 0

  console.error(`Searching for species=${opts.species || '*'} rarity=${opts.rarity || '*'} shiny=${opts.shiny || false} ...`)

  while (iter < opts.max) {
    iter++
    const uid = crypto.randomBytes(32).toString('hex')
    const buddy = roll(uid)

    // Apply filters
    if (opts.species && buddy.species !== opts.species) continue
    if (opts.rarity && RARITY_RANK[buddy.rarity] < RARITY_RANK[opts.rarity]) continue
    if (opts.shiny && !buddy.shiny) continue
    if (opts.eye && buddy.eye !== opts.eye) continue
    if (opts.hat && buddy.hat !== opts.hat) continue
    if (opts.minStatsVal) {
      const ok = Object.values(buddy.stats).every(v => v >= opts.minStatsVal)
      if (!ok) continue
    }

    results.push({ uid, buddy })
    if (results.length >= opts.count) break

    if (iter % 500000 === 0) {
      console.error(`  ... ${iter.toLocaleString()} iterations, found ${results.length}`)
    }
  }

  return results
}

// --- Entry ---
function main() {
  const opts = parseArgs()

  // Determine hash mode
  const hashMode = opts.hashMode || autoDetectHash()
  if (hashMode !== 'fnv1a' && hashMode !== 'bun') {
    console.error(`Unknown hash mode: ${hashMode}. Use "fnv1a" or "bun".`)
    process.exit(1)
  }
  const hashFn = getHashFn(hashMode)

  if (opts.check) {
    check(opts.check, hashFn)
  } else {
    const results = search(opts, hashFn)
    if (results.length === 0) {
      console.log(`No buddy found in ${opts.max.toLocaleString()} iterations.`)
    } else {
      for (const { uid, buddy } of results) {
        const stats = buddy.stats
        const statLine = STAT_NAMES.map(n => `${n}:${stats[n]}`).join(' ')
        const shinyStar = buddy.shiny ? '✨ ' : ''
        console.log(`${shinyStar}${buddy.rarity} ${buddy.species} eyes:${buddy.eye} hat:${buddy.hat} ${statLine}`)
        console.log(`uid: ${uid}`)
        console.log()
      }
    }
  }
}

main()
