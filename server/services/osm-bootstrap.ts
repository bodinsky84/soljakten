import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import db from '../db/index.ts';
import { logger } from '../logger.ts';

const __filename = fileURLToPath(import.meta.url);
const projectRoot = path.resolve(path.dirname(__filename), '..');

// Idempotent bootstrap: kör OSM-import + Wikimedia-enrichment om
//   1) BOOTSTRAP_OSM=1 är satt, och
//   2) places har 0 rader med osm_id.
// Spawnas fire-and-forget efter app.listen() så health-checks blir gröna direkt.
export function maybeBootstrapOsm(): void {
  if (process.env.BOOTSTRAP_OSM !== '1') return;

  const osmCount = (db
    .prepare('SELECT COUNT(*) AS c FROM places WHERE osm_id IS NOT NULL')
    .get() as { c: number }).c;

  if (osmCount > 0) {
    logger.info({ osmCount }, 'BOOTSTRAP_OSM=1 men OSM-data finns redan — hoppar över');
    return;
  }

  logger.info('BOOTSTRAP_OSM=1 + tom DB — startar OSM-import i bakgrunden');

  const scriptsDir = path.join(projectRoot, 'scripts');
  runScript(path.join(scriptsDir, 'import-osm.mjs'), 'osm-import')
    .then(() => runScript(path.join(scriptsDir, 'enrich-images.mjs'), 'enrich-images'))
    .catch((err) => logger.error({ err }, 'Bootstrap-pipeline misslyckades'));
}

function runScript(scriptPath: string, label: string): Promise<void> {
  return new Promise((resolve, reject) => {
    logger.info({ scriptPath }, `[${label}] startar`);
    const child = spawn(process.execPath, [scriptPath], {
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout?.on('data', (b) => logger.info(`[${label}] ${String(b).trimEnd()}`));
    child.stderr?.on('data', (b) => logger.warn(`[${label}] ${String(b).trimEnd()}`));
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) {
        logger.info(`[${label}] klart`);
        resolve();
      } else {
        reject(new Error(`[${label}] exit ${code}`));
      }
    });
  });
}
