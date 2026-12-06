/**
 * Public-repo hygiene: fails on text that should never be committed here.
 * Runs in CI over every tracked file (npm run check:hygiene).
 *
 * - example-emails-only: real addresses do not belong in a public repo.
 * - placeholder-vercel-url: docs and code use your-project.vercel.app.
 * - placeholder-airtable-ids: Airtable ids are made up, such as appXXXXXXXXXXXXXX
 *   or appAbCdEfGhIjKlMn (alternating case), never copied from a real base.
 * - no-local-paths: home folder paths name a person and their machine.
 * - no-phone-numbers: international numbers (starting with +) are personal data.
 * - no-secret-files: env files (except .env.example), .vercel/ and key files.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export type Violation = { line: number; rule: string }

/** Files the rules do not apply to: generated or legal. */
const SKIP = new Set(['package-lock.json', 'LICENSE'])
const ALLOWED_EMAIL = /@(example\.(com|org)|users\.noreply\.github\.com)$/i
const EMAIL = /(?<![\w@/:])[\w.+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+/g
const VERCEL_URL = /\b([a-z0-9-]+)\.vercel\.app\b/gi
const AIRTABLE_ID = /\b(?:app|wsp|tbl|rec|fld|viw)([A-Za-z0-9]{14})\b/g
/** Placeholder id bodies: all X, or alternating upper and lower case. A random real id is neither. */
const PLACEHOLDER_ID = /^(?:X+|(?:[A-Z][a-z])+)$/
const LOCAL_PATH = /\/(?:Users|home)\/[A-Za-z]/
const PHONE = /(?<![\w+])\+\d{1,3}[\s-]?\(?\d{1,4}\)?(?:[\s-]?\d{2,4}){2,3}\b/
const SECRET_FILE = /(?:^|\/)(?:\.env(?!\.example$)(?:\..+)?|\.vercel\/.*|[^/]+\.(?:pem|key|p12|pfx)|id_(?:rsa|ed25519|ecdsa))$/

export function findViolations(path: string, text: string): Violation[] {
  if (SKIP.has(path)) return []
  const isTest = /\.test\.ts$/.test(path)
  const found: Violation[] = []
  if (SECRET_FILE.test(path)) found.push({ line: 1, rule: 'no-secret-files' })
  text.split('\n').forEach((content, i) => {
    const line = i + 1
    if ([...content.matchAll(EMAIL)].some(([email]) => !ALLOWED_EMAIL.test(email) && !email.startsWith('git@'))) {
      found.push({ line, rule: 'example-emails-only' })
    }
    if ([...content.matchAll(VERCEL_URL)].some(([, sub]) => sub !== 'your-project' && !(isTest && sub === 'x'))) {
      found.push({ line, rule: 'placeholder-vercel-url' })
    }
    if ([...content.matchAll(AIRTABLE_ID)].some(([, body]) => !PLACEHOLDER_ID.test(body!))) {
      found.push({ line, rule: 'placeholder-airtable-ids' })
    }
    if (LOCAL_PATH.test(content)) found.push({ line, rule: 'no-local-paths' })
    if (PHONE.test(content)) found.push({ line, rule: 'no-phone-numbers' })
  })
  return found
}

function main() {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean)
  let count = 0
  for (const path of files) {
    for (const { line, rule } of findViolations(path, readFileSync(path, 'utf8'))) {
      console.error(`${path}:${line}  ${rule}`)
      count++
    }
  }
  if (count) {
    console.error(`\n${count} hygiene violation(s).`)
    process.exit(1)
  }
  console.log(`Hygiene check passed (${files.length} files).`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
