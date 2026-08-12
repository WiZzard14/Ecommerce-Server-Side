import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';

const __dirname = dirname(fileURLToPath(import.meta.url));
const serverDir = resolve(__dirname, '..');
const envPath = resolve(serverDir, '.env');
const prismaCli = resolve(serverDir, 'node_modules', 'prisma', 'build', 'index.js');
const tsxCli = resolve(serverDir, 'node_modules', 'tsx', 'dist', 'cli.mjs');

let apiChild = null;
let shuttingDown = false;

function log(message) {
  console.log(`\n[dev] ${message}`);
}

function ensureInstalledCli(path, packageName) {
  if (!existsSync(path)) {
    throw new Error(
      `Missing ${packageName} CLI. Run \`npm install\` inside the server folder, then run \`npm run dev\` again.`,
    );
  }
}

function stripOuterQuotes(value = '') {
  const trimmed = String(value).trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function loadSimpleEnv() {
  if (!existsSync(envPath)) return {};

  const values = {};
  const raw = readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index === -1) continue;
    values[trimmed.slice(0, index).trim()] = stripOuterQuotes(trimmed.slice(index + 1));
  }
  return values;
}

function quoteEnvValue(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function writeEnv(values) {
  const orderedKeys = [
    'NODE_ENV',
    'PORT',
    'DATABASE_URL',
    'DIRECT_URL',
    'JWT_SECRET',
    'JWT_EXPIRES_IN',
    'BCRYPT_SALT_ROUNDS',
    'CORS_ORIGIN',
    'RATE_LIMIT_WINDOW_MS',
    'RATE_LIMIT_MAX',
    'SERVE_CLIENT',
    'CLIENT_DIST_PATH',
    'BLOB_READ_WRITE_TOKEN',
  ];

  const lines = [];
  for (const key of orderedKeys) {
    const value = values[key];
    if (value === undefined || value === null || value === '') continue;
    lines.push(`${key}=${quoteEnvValue(value)}`);
  }

  for (const [key, value] of Object.entries(values)) {
    if (orderedKeys.includes(key) || value === undefined || value === null || value === '') continue;
    lines.push(`${key}=${quoteEnvValue(value)}`);
  }

  writeFileSync(envPath, `${lines.join('\n')}\n`, 'utf8');
}

function isPostgresUrl(value) {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'postgres:' || parsed.protocol === 'postgresql:';
  } catch {
    return false;
  }
}

function isPlaceholderUrl(value) {
  if (!value) return true;
  const lowered = value.toLowerCase();
  return (
    lowered.includes('your-password') ||
    lowered.includes('username:password') ||
    lowered.includes('replace-me') ||
    lowered.includes('<password>') ||
    lowered.includes('[password]')
  );
}

function deriveDirectUrl(databaseUrl) {
  try {
    const parsed = new URL(databaseUrl);
    if (parsed.hostname.includes('-pooler.')) {
      parsed.hostname = parsed.hostname.replace('-pooler.', '.');
    }
    return parsed.toString();
  } catch {
    return databaseUrl;
  }
}

async function promptForDatabaseUrl() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error(
      'DATABASE_URL is not configured. Set DATABASE_URL (and optionally DIRECT_URL) in server/.env or in your hosting environment.',
    );
  }

  console.log('\n────────────────────────────────────────────────────────────');
  console.log(' SCIC/EJP-13 — one-time PostgreSQL setup');
  console.log('────────────────────────────────────────────────────────────');
  console.log('1. Open Neon Console: https://console.neon.tech');
  console.log('2. Create a free PostgreSQL project/database.');
  console.log('3. Click Connect and copy the PostgreSQL connection string.');
  console.log('   The pooled connection string is recommended.');
  console.log('4. Paste the complete connection string below.');
  console.log('   This is saved only to server/.env (which is gitignored).\n');

  const readline = createInterface({ input: process.stdin, output: process.stdout });
  const answer = stripOuterQuotes(await readline.question('Neon DATABASE_URL: '));
  readline.close();

  if (!isPostgresUrl(answer)) {
    throw new Error('That does not look like a valid postgres:// or postgresql:// connection string.');
  }

  return answer;
}

async function ensureEnv() {
  const fileEnv = loadSimpleEnv();
  const values = {
    NODE_ENV: fileEnv.NODE_ENV || 'development',
    PORT: fileEnv.PORT || '5000',
    DATABASE_URL: process.env.DATABASE_URL || fileEnv.DATABASE_URL || '',
    DIRECT_URL: process.env.DIRECT_URL || fileEnv.DIRECT_URL || '',
    JWT_SECRET: process.env.JWT_SECRET || fileEnv.JWT_SECRET || randomBytes(48).toString('hex'),
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || fileEnv.JWT_EXPIRES_IN || '7d',
    BCRYPT_SALT_ROUNDS: process.env.BCRYPT_SALT_ROUNDS || fileEnv.BCRYPT_SALT_ROUNDS || '12',
    CORS_ORIGIN:
      process.env.CORS_ORIGIN || fileEnv.CORS_ORIGIN || 'http://localhost:5173,http://localhost:3000',
    RATE_LIMIT_WINDOW_MS: process.env.RATE_LIMIT_WINDOW_MS || fileEnv.RATE_LIMIT_WINDOW_MS || '900000',
    RATE_LIMIT_MAX: process.env.RATE_LIMIT_MAX || fileEnv.RATE_LIMIT_MAX || '200',
    SERVE_CLIENT: process.env.SERVE_CLIENT || fileEnv.SERVE_CLIENT || 'false',
    CLIENT_DIST_PATH: process.env.CLIENT_DIST_PATH || fileEnv.CLIENT_DIST_PATH || '',
    BLOB_READ_WRITE_TOKEN: process.env.BLOB_READ_WRITE_TOKEN || fileEnv.BLOB_READ_WRITE_TOKEN || '',
  };

  if (!isPostgresUrl(values.DATABASE_URL) || isPlaceholderUrl(values.DATABASE_URL)) {
    values.DATABASE_URL = await promptForDatabaseUrl();
  }

  if (!isPostgresUrl(values.DIRECT_URL) || isPlaceholderUrl(values.DIRECT_URL)) {
    values.DIRECT_URL = deriveDirectUrl(values.DATABASE_URL);
  }

  // Only create/update a local .env when local development is using file configuration.
  // Hosting providers normally inject DATABASE_URL/JWT_SECRET directly at runtime.
  const configuredByHostingEnvironment = Boolean(process.env.DATABASE_URL);
  const shouldPersistLocalEnv = !configuredByHostingEnvironment || existsSync(envPath);
  if (shouldPersistLocalEnv) {
    const wasMissing = !existsSync(envPath);
    writeEnv(values);
    if (wasMissing) log('Created server/.env for local development.');
  }

  // Do not pass empty optional values to child processes. An empty environment
  // variable is still considered "defined" by dotenv/Zod and can cause optional
  // integrations (for example Vercel Blob) to fail validation during local startup.
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  );
}

function runNodeCli(cliPath, args, label, runtimeEnv) {
  if (label) log(label);
  const result = spawnSync(process.execPath, [cliPath, ...args], {
    stdio: 'inherit',
    cwd: serverDir,
    env: { ...process.env, ...runtimeEnv },
    windowsHide: true,
  });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${label || args[0] || 'Command'} failed with exit code ${result.status ?? 'unknown'}.`);
  }
}

function stopChild(child) {
  if (!child || child.killed || child.exitCode !== null) return;
  try {
    child.kill();
  } catch {
    // It may already have exited.
  }
}

function cleanup() {
  stopChild(apiChild);
}

function fail(message) {
  console.error(`\n[dev] ${message}`);
  cleanup();
  process.exit(1);
}

async function main() {
  process.chdir(serverDir);
  ensureInstalledCli(prismaCli, 'Prisma');
  ensureInstalledCli(tsxCli, 'tsx');

  const runtimeEnv = await ensureEnv();
  Object.assign(process.env, runtimeEnv);

  log('Using configured PostgreSQL database.');
  runNodeCli(prismaCli, ['generate'], 'Generating Prisma Client...', runtimeEnv);
  runNodeCli(prismaCli, ['migrate', 'deploy'], 'Applying Prisma migrations...', runtimeEnv);
  runNodeCli(tsxCli, ['prisma/seed-dev.ts'], 'Ensuring demo seed data exists...', runtimeEnv);

  const port = runtimeEnv.PORT || '5000';
  log(`Starting API in watch mode at http://localhost:${port} ...`);

  apiChild = spawn(process.execPath, [tsxCli, 'watch', 'src/server.ts'], {
    cwd: serverDir,
    stdio: 'inherit',
    env: { ...process.env, ...runtimeEnv },
    windowsHide: true,
  });

  apiChild.once('error', (error) => fail(`Could not start the API watcher: ${error.message}`));

  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    cleanup();
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  apiChild.on('exit', (code) => {
    shuttingDown = true;
    process.exit(code ?? 0);
  });
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
