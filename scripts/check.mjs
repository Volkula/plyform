import { execFileSync } from 'node:child_process'
const run = (args) => execFileSync(process.execPath, args, { stdio: 'inherit' })
run(['--test', 'tests/*.test.js'])
run(['node_modules/vite/bin/vite.js', 'build', '--base=./'])
run(['scripts/smoke.mjs'])
run(['scripts/library.mjs'])
