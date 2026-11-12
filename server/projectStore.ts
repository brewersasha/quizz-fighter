import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { PROJECT_PATH, type StoredProject } from '../src/live/protocol.ts'

/**
 * The game plan (scenarios, modules, questions, teams) kept on the server, so every computer
 * opens the same games. One file, written atomically; each save bumps `revision` so a browser
 * holding an older copy can't silently overwrite newer work from another device.
 * Snapshots go to backups/ (at most one per 10 minutes, the last 100 kept).
 */

const MAX_BODY = 40 * 1024 * 1024 // uploaded pictures are stored inline as JPEG data URLs
const BACKUP_EVERY_MS = 10 * 60 * 1000
const BACKUPS_KEPT = 100

export function createProjectStore(dataDir: string) {
  const file = join(dataDir, 'project.json')
  const backups = join(dataDir, 'backups')
  mkdirSync(backups, { recursive: true })

  let current: StoredProject | null = null
  try {
    current = JSON.parse(readFileSync(file, 'utf8')) as StoredProject
  } catch {
    current = null
  }
  let lastBackup = 0

  const backup = (stored: StoredProject) => {
    if (Date.now() - lastBackup < BACKUP_EVERY_MS) return
    lastBackup = Date.now()
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    writeFileSync(join(backups, `project-${stamp}-r${stored.revision}.json`), JSON.stringify(stored))
    const old = readdirSync(backups).filter((name) => name.startsWith('project-')).sort()
    for (const name of old.slice(0, Math.max(0, old.length - BACKUPS_KEPT))) rmSync(join(backups, name))
  }

  const save = (project: unknown) => {
    if (current) backup(current)
    const next: StoredProject = { revision: (current?.revision ?? 0) + 1, updatedAt: new Date().toISOString(), project }
    const temp = `${file}.tmp`
    writeFileSync(temp, JSON.stringify(next))
    renameSync(temp, file)
    current = next
    return next
  }

  const json = (response: ServerResponse, status: number, body: unknown) => {
    response.statusCode = status
    response.setHeader('Content-Type', 'application/json')
    response.setHeader('Cache-Control', 'no-store')
    response.end(JSON.stringify(body))
  }

  const readBody = (request: IncomingMessage) =>
    new Promise<string | null>((resolve) => {
      const chunks: Buffer[] = []
      let size = 0
      request.on('data', (chunk: Buffer) => {
        size += chunk.length
        if (size > MAX_BODY) {
          resolve(null)
          request.destroy()
        } else chunks.push(chunk)
      })
      request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
      request.on('error', () => resolve(null))
    })

  /** GET → the stored plan (or `{ revision: 0, project: null }`); PUT `{ baseRevision, project }` → saves it. */
  async function handle(request: IncomingMessage, response: ServerResponse) {
    if (request.method === 'GET') {
      json(response, 200, current ?? { revision: 0, updatedAt: null, project: null })
      return
    }
    if (request.method !== 'PUT') {
      json(response, 405, { error: 'method' })
      return
    }
    const body = await readBody(request)
    if (body === null) {
      json(response, 413, { error: 'too-large' })
      return
    }
    let payload: { baseRevision?: unknown; project?: unknown; force?: unknown }
    try {
      payload = JSON.parse(body) as typeof payload
    } catch {
      json(response, 400, { error: 'json' })
      return
    }
    const project = payload.project as { version?: unknown; scenarios?: unknown } | undefined
    if (!project || typeof project !== 'object' || !Array.isArray(project.scenarios)) {
      json(response, 400, { error: 'project' })
      return
    }
    // Someone saved from another device since this browser last synced: hand back their version.
    if (payload.force !== true && current && payload.baseRevision !== current.revision) {
      json(response, 409, current)
      return
    }
    json(response, 200, { ...save(project), project: undefined })
  }

  return { path: PROJECT_PATH, handle }
}

/** Where the plan lives: DATA_DIR from the environment, otherwise ./data next to the code. */
export const dataDirFrom = (root: string) => process.env.DATA_DIR || join(root, 'data')
