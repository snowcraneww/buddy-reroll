#!/usr/bin/env bun
/**
 * apply.js — Apply a found uid to ~/.claude.json
 *
 * Usage:
 *   bun apply.js <uid>
 *   bun apply.js            # Interactive mode
 */

import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'fs'

const CONFIG_PATH = `${process.env.HOME}/.claude.json`

function loadConfig() {
  if (!existsSync(CONFIG_PATH)) {
    console.error(`Error: ${CONFIG_PATH} not found`)
    process.exit(1)
  }
  return JSON.parse(readFileSync(CONFIG_PATH, 'utf-8'))
}

function saveConfig(cfg) {
  writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2))
  console.log(`Config saved to ${CONFIG_PATH}`)
}

function apply(uid) {
  // Backup
  const backupPath = `${CONFIG_PATH}.backup-${Date.now()}`
  copyFileSync(CONFIG_PATH, backupPath)
  console.log(`Backup created: ${backupPath}`)

  const cfg = loadConfig()
  const oldUid = cfg.userID || 'none'

  // Update userID
  cfg.userID = uid

  // Remove companion to force reroll
  if (cfg.companion) {
    console.log(`Removing companion: ${cfg.companion.name || 'unknown'}`)
    delete cfg.companion
  }

  saveConfig(cfg)
  console.log(`\n✅ Done!`)
  console.log(`   Old uid: ${oldUid}`)
  console.log(`   New uid: ${uid}`)
  console.log(`\nRestart Claude Code and type /buddy to see your new pet!`)
}

function interactive() {
  // Simple readline prompt
  const readline = require('readline')
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  rl.question('Paste the uid from buddy-reroll.js: ', (uid) => {
    rl.close()
    if (!uid || uid.trim().length === 0) {
      console.error('No uid provided')
      process.exit(1)
    }
    apply(uid.trim())
  })
}

function main() {
  const uid = process.argv[2]
  if (uid) {
    apply(uid)
  } else {
    interactive()
  }
}

main()
