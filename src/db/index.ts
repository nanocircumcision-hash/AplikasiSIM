import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.ts';

const { Pool } = pg;

// Add global connection pool caching to persist across hot-reloads
declare global {
  var _postgresPool: pg.Pool | undefined;
}

function isTransientError(err: any): boolean {
  if (!err) return false;
  const code = err.code || err?.cause?.code || '';
  const msg = (String(err.message || '') + ' ' + String(err?.cause?.message || '')).toLowerCase();
  return (
    code === 'EPIPE' ||
    code === 'ECONNRESET' ||
    code === '57P01' ||
    code === 'ECONNREFUSED' ||
    code === 'ETIMEDOUT' ||
    code === 'ENOENT' ||
    msg.includes('enoent') ||
    msg.includes('.s.pgsql.') ||
    msg.includes('connect enoent') ||
    msg.includes('epipe') ||
    msg.includes('econnreset') ||
    msg.includes('connection terminated') ||
    msg.includes('socket has been ended') ||
    msg.includes('closed the connection unexpectedly') ||
    msg.includes('resource exhausted') ||
    msg.includes('resourceexhausted') ||
    msg.includes('cooldown active') ||
    msg.includes('stream_sql_data_connection_rate') ||
    msg.includes('quota exceeded')
  );
}

function maskDbUrl(urlStr: string): string {
  try {
    const u = new URL(urlStr);
    return `${u.protocol}//${u.username || 'user'}:****@${u.host}${u.pathname}`;
  } catch {
    return 'URL_TERPASANG';
  }
}

// Function to create or retrieve the connection pool
export const createPool = () => {
  if (!global._postgresPool) {
    let poolConfig: pg.PoolConfig;

    const rawDbUrl = (
      process.env.DATABASE_URL || 
      process.env.DATABASE_PRIVATE_URL || 
      process.env.DATABASE_PUBLIC_URL || 
      process.env.POSTGRES_URL || 
      ''
    ).trim();

    if (rawDbUrl) {
      const isLocal = rawDbUrl.includes('localhost') || rawDbUrl.includes('127.0.0.1');
      const isSocket = rawDbUrl.startsWith('/') || rawDbUrl.includes('cloudsql');
      const isRailwayInternal = rawDbUrl.includes('.railway.internal');
      const isSslDisabled = rawDbUrl.includes('sslmode=disable') || process.env.DB_SSL === 'false' || isRailwayInternal;
      const requiresSsl = !isSslDisabled && !isSocket && (process.env.DB_SSL === 'true' || rawDbUrl.includes('sslmode=require') || (!isLocal && !isRailwayInternal));

      console.log(`[Database Init] Menggunakan URL database: ${maskDbUrl(rawDbUrl)} (SSL: ${requiresSsl ? 'aktif' : 'non-aktif'})`);

      poolConfig = {
        connectionString: rawDbUrl,
        ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
        max: 10,
        connectionTimeoutMillis: 15000,
        idleTimeoutMillis: 10000,
        keepAlive: !isSocket,
        keepAliveInitialDelayMillis: 10000,
      };
    } else {
      const host = (
        process.env.PGHOST || 
        process.env.SQL_HOST || 
        process.env.DB_HOST || 
        'localhost'
      ).trim();
      const isSocket = typeof host === 'string' && (host.startsWith('/') || host.includes('cloudsql'));
      const isLocal = host === 'localhost' || host === '127.0.0.1';
      const isRailwayInternal = host.includes('.railway.internal');
      const isSslDisabled = process.env.DB_SSL === 'false' || isRailwayInternal;
      const requiresSsl = !isSocket && !isSslDisabled && (process.env.DB_SSL === 'true' || (!isLocal && !isRailwayInternal));

      const port = Number(process.env.PGPORT || process.env.SQL_PORT || process.env.DB_PORT) || 5432;
      const user = process.env.PGUSER || process.env.SQL_ADMIN_USER || process.env.SQL_USER || process.env.DB_USER || 'postgres';
      const password = process.env.PGPASSWORD || process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD || process.env.DB_PASSWORD || 'postgres';
      const database = process.env.PGDATABASE || process.env.SQL_DB_NAME || process.env.DB_NAME || 'nano_clinic';

      if (isLocal) {
        console.warn(`[Database Warning] DATABASE_URL tidak terdeteksi. Mencoba koneksi lokal ke ${host}:${port}/${database}. Jika di Railway, pastikan variabel DATABASE_URL sudah dimasukkan di tab Variables!`);
      } else {
        console.log(`[Database Init] Menggunakan host: ${host}:${port}/${database} (User: ${user}, SSL: ${requiresSsl ? 'aktif' : 'non-aktif'})`);
      }

      poolConfig = {
        host,
        port,
        user,
        password,
        database,
        ssl: isSocket ? false : (requiresSsl ? { rejectUnauthorized: false } : undefined),
        max: 10,
        connectionTimeoutMillis: 15000,
        idleTimeoutMillis: 10000,
        keepAlive: !isSocket,
        keepAliveInitialDelayMillis: 10000,
      };
    }

    const createdPool = new Pool(poolConfig);

    // Prevent unhandled pool-level errors on idle clients from crashing Node
    createdPool.on('error', (err: any) => {
      console.warn('[Database Pool] Idle client socket closed or reset by server:', err?.message || err);
    });

    // Wrap pool.query so transient socket drops (ECONNRESET, EPIPE, etc.) immediately destroy
    // the dead socket and retry on a brand-new connection instead of looping on a dead client.
    const originalConnect = createdPool.connect.bind(createdPool);

    const runWithClient = async (queryArgs: any[]) => {
      const client = await (originalConnect as any)();
      let broken = false;
      try {
        // Use unwrapped query if present so we never stack nested retries on the same socket
        const execQuery = client._rawQuery ? client._rawQuery.bind(client) : client.query.bind(client);
        return await execQuery(...queryArgs);
      } catch (err: any) {
        if (isTransientError(err)) {
          broken = true;
        }
        throw err;
      } finally {
        if (typeof client.release === 'function') {
          client.release(broken ? true : undefined);
        }
      }
    };

    (createdPool as any).query = async function resilientQuery(...args: any[]) {
      // Support legacy callback form if ever used by middleware
      if (typeof args[args.length - 1] === 'function') {
        const cb = args.pop();
        (createdPool as any).query(...args).then((res: any) => cb(null, res)).catch((err: any) => cb(err));
        return;
      }
      let attempts = 0;
      const maxAttempts = 6;
      while (attempts < maxAttempts) {
        try {
          return await runWithClient(args);
        } catch (err: any) {
          attempts++;
          if (isTransientError(err) && attempts < maxAttempts) {
            const delay = Math.min(2500, 250 * attempts + Math.floor(Math.random() * 180));
            console.warn(`[Database Pool] Transient socket state detected (${err.code || err?.cause?.code || err.message}). Retrying on fresh client in ${delay}ms (attempt ${attempts}/${maxAttempts})...`);
            await new Promise((resolve) => setTimeout(resolve, delay));
            continue;
          }
          throw err;
        }
      }
    };

    // Wrap connect for transactions and direct clients: retry obtaining a healthy connection,
    // and ensure any client that hits a socket error is destroyed on release instead of recycled.
    (createdPool as any).connect = async function resilientConnect(...args: any[]) {
      if (typeof args[0] === 'function') {
        const cb = args[0];
        (createdPool as any).connect().then((client: any) => {
          cb(null, client, (destroyErr?: any) => client.release(destroyErr));
        }).catch((err: any) => cb(err));
        return;
      }
      let attempts = 0;
      const maxAttempts = 6;
      while (attempts < maxAttempts) {
        try {
          const client = await (originalConnect as any)(...args);
          if (client && !client._resilientWrapped) {
            client._resilientWrapped = true;
            client._brokenSocket = false;
            client._rawQuery = client.query.bind(client);
            const rawRelease = client.release.bind(client);
            client.release = (destroy?: Error | boolean) => {
              return rawRelease(destroy || client._brokenSocket ? true : undefined);
            };
            client.query = async function (...qArgs: any[]) {
              try {
                return await client._rawQuery(...qArgs);
              } catch (qErr: any) {
                if (isTransientError(qErr)) {
                  client._brokenSocket = true;
                }
                throw qErr;
              }
            };
          }
          return client;
        } catch (err: any) {
          attempts++;
          if (isTransientError(err) && attempts < maxAttempts) {
            const delay = Math.min(2500, 250 * attempts + Math.floor(Math.random() * 180));
            console.warn(`[Database Pool] Transient connect state (${err.code || err?.cause?.code || err.message}). Retrying connect in ${delay}ms (attempt ${attempts}/${maxAttempts})...`);
            await new Promise((resolve) => setTimeout(resolve, delay));
            continue;
          }
          throw err;
        }
      }
    };

    global._postgresPool = createdPool;
  }
  return global._postgresPool;
};

// Create or retrieve the pool instance lazily
export const pool = createPool();

// Initialize Drizzle with the pool and schema.
export const db = drizzle(pool, { schema });

