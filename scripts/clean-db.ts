/**
 * Database cleanup script — deletes all sessions, messages, analyses, artifacts.
 * Also cleans up uploaded files and generated artifacts on disk.
 */
import { db } from '../src/lib/db'
import fs from 'fs'
import path from 'path'

async function cleanDatabase() {
  console.log('🧹 Cleaning database...')
  
  const deleted = {
    messages: await db.message.deleteMany({}),
    analyses: await db.analysis.deleteMany({}),
    artifacts: await db.artifact.deleteMany({}),
    documents: await db.document.deleteMany({}),
    sessions: await db.session.deleteMany({}),
  }
  
  console.log('✓ Database cleaned:')
  for (const [table, result] of Object.entries(deleted)) {
    console.log(`  - ${table}: ${result.count} deleted`)
  }
}

async function cleanDisk() {
  console.log('🧹 Cleaning uploaded files...')
  const uploadsDir = path.join(process.cwd(), 'uploads', 'sessions')
  if (fs.existsSync(uploadsDir)) {
    fs.rmSync(uploadsDir, { recursive: true, force: true })
    console.log('✓ Uploaded files removed')
  }
  
  console.log('🧹 Cleaning generated artifacts...')
  const genDir = path.join(process.cwd(), 'public', 'generated')
  if (fs.existsSync(genDir)) {
    const sessions = fs.readdirSync(genDir)
    for (const s of sessions) {
      const sDir = path.join(genDir, s)
      if (fs.statSync(sDir).isDirectory()) {
        fs.rmSync(sDir, { recursive: true, force: true })
      }
    }
    console.log(`✓ Generated artifacts removed (${sessions.length} session dirs)`)
  }
}

async function main() {
  try {
    await cleanDatabase()
    await cleanDisk()
    console.log('\n✨ All clean! Database and disk are now empty.')
    console.log('   Next page load will start fresh with no sessions.')
  } catch (e) {
    console.error('❌ Cleanup failed:', e)
    process.exit(1)
  } finally {
    await db.$disconnect()
  }
}

main()
