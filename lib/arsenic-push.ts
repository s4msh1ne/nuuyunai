import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import {
  type PushSubscription,
  sendNotification,
  type WebPushError,
} from "web-push";
import { arsenicAlerts } from "@/lib/arsenic-alert-feed";
import {
  type ArsenicAlert,
  alertNotification,
} from "@/lib/arsenic-alert-types";

export function pushConfig() {
  const publicKey = process.env.ARSENIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.ARSENIC_VAPID_PRIVATE_KEY;
  const subject = process.env.ARSENIC_VAPID_SUBJECT;
  const path = process.env.ARSENIC_PUSH_DB;
  const secret = process.env.ARSENIC_PUSH_SECRET;
  if (publicKey && privateKey && subject && path && secret) {
    return { publicKey, privateKey, subject, path, secret };
  }
}

export function readSubscription(value: unknown): PushSubscription | null {
  const { endpoint, keys } = (value ?? {}) as Partial<PushSubscription>;
  if (
    typeof endpoint !== "string" ||
    endpoint.length > 2048 ||
    typeof keys?.auth !== "string" ||
    !/^[\w-]{22}$/.test(keys.auth) ||
    typeof keys.p256dh !== "string" ||
    !/^B[\w-]{86}$/.test(keys.p256dh)
  )
    return null;
  const url = URL.parse(endpoint);
  if (
    !url ||
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    url.hash
  ) {
    return null;
  }
  // Only known browser push services can receive outbound requests.
  if (
    ![
      /^fcm\.googleapis\.com$/,
      /^(?:updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com)$/,
      /^(?:[a-z0-9-]+\.)*push\.apple\.com$/,
      /^[\w-]+\.notify\.windows\.com$/,
    ].some((host) => host.test(url.hostname))
  )
    return null;
  return { endpoint: url.href, keys: { auth: keys.auth, p256dh: keys.p256dh } };
}

async function database(path: string) {
  const { DatabaseSync } = await import("node:sqlite");
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS subscriptions (
      endpoint TEXT PRIMARY KEY, auth TEXT NOT NULL, subscription TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS alerts (
      sequence INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL,
      province TEXT NOT NULL, payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS follows (
      endpoint TEXT REFERENCES subscriptions ON DELETE CASCADE,
      province TEXT NOT NULL, after_sequence INTEGER NOT NULL,
      PRIMARY KEY (endpoint, province)
    );
    CREATE TABLE IF NOT EXISTS deliveries (
      endpoint TEXT REFERENCES subscriptions ON DELETE CASCADE,
      alert TEXT REFERENCES alerts(id), next_attempt INTEGER,
      PRIMARY KEY (endpoint, alert)
    );
    CREATE INDEX IF NOT EXISTS alerts_by_province ON alerts(province, sequence);
  `);
  return db;
}

function publishFeed(db: DatabaseSync) {
  const publish = db.prepare(`
    INSERT INTO alerts (id, province, payload) VALUES (?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET payload = excluded.payload
    WHERE payload <> excluded.payload
  `);
  for (const alert of arsenicAlerts) {
    publish.run(alert.id, alert.provinceCode, JSON.stringify(alert));
  }
}

export async function saveSubscription(
  path: string,
  subscription: PushSubscription,
  provinces: string[],
) {
  const db = await database(path);
  const {
    endpoint,
    keys: { auth },
  } = subscription;
  try {
    db.exec("BEGIN IMMEDIATE");
    const old = db
      .prepare("SELECT auth FROM subscriptions WHERE endpoint = ?")
      .get(endpoint);
    if (old && old.auth !== auth) return false;
    if (!provinces.length) {
      db.prepare("DELETE FROM subscriptions WHERE endpoint = ?").run(endpoint);
    } else {
      publishFeed(db);
      db.prepare(`
        INSERT INTO subscriptions VALUES (?, ?, ?)
        ON CONFLICT(endpoint) DO UPDATE SET subscription = excluded.subscription
      `).run(endpoint, auth, JSON.stringify(subscription));
      const remove = db.prepare(
        "DELETE FROM follows WHERE endpoint = ? AND province = ?",
      );
      for (const { province } of db
        .prepare("SELECT province FROM follows WHERE endpoint = ?")
        .all(endpoint)) {
        if (typeof province === "string" && !provinces.includes(province))
          remove.run(endpoint, province);
      }
      const follow = db.prepare(`
        INSERT OR IGNORE INTO follows VALUES (?, ?, (SELECT COALESCE(MAX(sequence), 0) FROM alerts))
      `);
      for (const province of provinces) follow.run(endpoint, province);
    }
    db.exec("COMMIT");
    return true;
  } finally {
    db.close();
  }
}

export async function dispatchAlerts(
  config: NonNullable<ReturnType<typeof pushConfig>>,
) {
  const db = await database(config.path);
  const now = Date.now();
  let delivered = 0;
  let failed = 0;
  try {
    db.exec("BEGIN IMMEDIATE");
    publishFeed(db);
    const deliveries = db
      .prepare(`
      SELECT s.endpoint, s.subscription, a.id, a.payload
      FROM follows f
      JOIN subscriptions s ON s.endpoint = f.endpoint
      JOIN alerts a ON a.province = f.province AND a.sequence > f.after_sequence
      LEFT JOIN deliveries d ON d.endpoint = f.endpoint AND d.alert = a.id
      WHERE d.alert IS NULL OR d.next_attempt <= ?
      ORDER BY a.sequence LIMIT 25
    `)
      .all(now) as {
      endpoint: string;
      subscription: string;
      id: string;
      payload: string;
    }[];
    const claim = db.prepare(`
      INSERT INTO deliveries VALUES (?, ?, ?)
      ON CONFLICT(endpoint, alert) DO UPDATE SET next_attempt = excluded.next_attempt
    `);
    for (const { endpoint, id } of deliveries)
      claim.run(endpoint, id, now + 5 * 60_000);
    db.exec("COMMIT");

    await Promise.all(
      deliveries.map(async ({ endpoint, subscription, id, payload }) => {
        try {
          const alert: ArsenicAlert = JSON.parse(payload);
          await sendNotification(
            JSON.parse(subscription),
            JSON.stringify(alertNotification(alert)),
            {
              vapidDetails: config,
              timeout: 8_000,
              topic: id,
              TTL: 86_400,
            },
          );
          db.prepare(
            "UPDATE deliveries SET next_attempt = NULL WHERE endpoint = ? AND alert = ?",
          ).run(endpoint, id);
          delivered++;
        } catch (error) {
          const status = (error as Partial<WebPushError> | undefined)
            ?.statusCode;
          if (status === 404 || status === 410) {
            db.prepare("DELETE FROM subscriptions WHERE endpoint = ?").run(
              endpoint,
            );
          }
          failed++;
        }
      }),
    );
    return { delivered, failed };
  } finally {
    db.close();
  }
}
