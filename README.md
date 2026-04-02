# Buddy Reroll

<div align="center">

**English** | [中文](./README-zh.md)

*A Claude Code `/buddy` pet reroll tool — get the legendary golden shiny capybara of your dreams.*

</div>

## Overview

Claude Code's `/buddy` feature assigns each user a unique pet based on their `userID` stored in `~/.claude.json`. This tool uses brute-force search to find a `userID` that produces your target pet (specific species, rarity, shiny, stats, etc.) and writes it to the config — effectively letting you reroll to any pet you want.

## Features

- Search for pets by **species**, **rarity**, **shiny**, **eye style**, **hat**, and **stat minimums**
- Returns the exact `uid` (userID) to paste into your Claude Code config
- **Dual runtime support**: works with both `node` and `bun`
- **Auto-detect**: reads your existing buddy to determine the correct hash algorithm
- No API keys, no cloud services — fully local

## How Hash Detection Works

Claude Code uses **different hash functions** depending on how it was installed:

| Installation method | Runtime | Hash algorithm |
|---------------------|---------|----------------|
| `npm install -g @anthropic-ai/claude-code` | Node.js | FNV-1a |
| `bun install -g @anthropic-ai/claude-code` | Bun | Bun.hash (wyhash) |

The same `userID` produces **completely different pets** under different hash algorithms. This script auto-detects which algorithm your Claude Code uses by reading your existing buddy from `~/.claude.json`. You can also force a mode with `--hash fnv1a` or `--hash bun`.

## Installation

```bash
# Clone the repo
git clone https://github.com/snowcraneww/buddy-reroll.git
cd buddy-reroll
```

No dependencies required — just Node.js (>=18) or Bun (>=1.0).

## Usage

### Basic Examples

```bash
# Legendary shiny capybara (the community favorite!)
node buddy-reroll.js --species capybara --rarity legendary --shiny

# Legendary shiny dragon
node buddy-reroll.js --species dragon --rarity legendary --shiny

# Epic duck with minimum stats 80
node buddy-reroll.js --species duck --rarity epic --min-stats 80

# Check what pet a specific uid produces
node buddy-reroll.js --check <uid>

# Force a specific hash algorithm
node buddy-reroll.js --hash fnv1a --species dragon --rarity legendary --shiny
bun  buddy-reroll.js --hash bun   --species dragon --rarity legendary --shiny
```

> **Note**: You can use `node` or `bun` interchangeably to run the script. The hash algorithm is determined by `--hash` or auto-detection, not by which runtime you use to run this script.

### Apply to Claude Code

1. Run the search command above
2. Copy the `uid` from the output
3. Run the apply script (or manually edit `~/.claude.json`):

```bash
# Interactive (will prompt for uid)
node apply.js

# Or provide uid directly
node apply.js <uid>
```

4. **Restart Claude Code** and type `/buddy` — enjoy your new pet!

### Manual Config Edit

If you prefer to do it manually:

```bash
# 1. Backup your config
cp ~/.claude.json ~/.claude.json.backup

# 2. Edit with jq (or any editor)
# - Replace the value of `userID` with the new uid
# - Delete the `companion` field (forces reroll)

# 3. Restart Claude Code and run /buddy
```

## Command Options

| Option | Description | Example |
|--------|-------------|---------|
| `--species` | Target species | `capybara`, `dragon`, `duck`, `cat` |
| `--rarity` | Minimum rarity | `common`, `uncommon`, `rare`, `epic`, `legendary` |
| `--shiny` | Require shiny (1% base chance) | Flag (no value) |
| `--eye` | Specific eye style | `· ✦ × ◉ @ °` |
| `--hat` | Specific hat | `none`, `crown`, `tophat`, `halo` |
| `--min-stats` | All stats must be >= value | Default: 90 |
| `--max` | Maximum search iterations | Default: 50,000,000 |
| `--count` | Number of results to find | Default: 3 |
| `--check` | Check pet for a specific uid | `node buddy-reroll.js --check <uid>` |
| `--hash` | Force hash mode | `fnv1a` (Node.js) or `bun` (Bun) |

## Species List

```
duck, goose, blob, cat, dragon, octopus, owl, penguin,
turtle, snail, ghost, axolotl, capybara, cactus,
robot, rabbit, mushroom, chonk
```

## Rarity Probabilities

| Rarity | Probability |
|--------|-------------|
| Common | 60% |
| Uncommon | 25% |
| Rare | 10% |
| Epic | 4% |
| Legendary | 1% |

## Stat Ranges by Rarity

| Rarity | Min | Peak Max |
|--------|-----|----------|
| Common | 5 | 95 |
| Uncommon | 15 | 95 |
| Rare | 25 | 100 |
| Epic | 35 | 100 |
| Legendary | 50 | 100 |

## How It Works

1. Claude Code generates pets using `userID` + a fixed salt string
2. The hash result (FNV-1a on Node.js, Bun.hash on Bun) seeds a SplitMix32 PRNG which determines species, rarity, shiny, eyes, hat, and stats
3. This script brute-forces random 32-byte hex userIDs until it finds one that produces your target pet
4. The winning `uid` is written to `~/.claude.json` as the new `userID`
5. On restart, Claude Code reads the new `userID` and generates the matching pet

## Troubleshooting

**Problem**: The pet I got doesn't match what the script predicted.

This usually means the hash algorithm doesn't match your Claude Code runtime:
- If you installed Claude Code via `npm`, use `--hash fnv1a`
- If you installed Claude Code via `bun`, use `--hash bun`
- Or let auto-detection handle it (requires an existing buddy in `~/.claude.json`)

## Credits

- Original discovery by the Linux.Do community: [Claude Oauth登录刷 /buddy 宠物的方法找到了](https://linux.do/t/topic/1873901)
- Script based on community research into Claude Code's buddy pet system

## License

MIT
