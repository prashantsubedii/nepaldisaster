'use strict';
/* =========================================================================
   Web Push sender — zero dependencies (node:crypto + global fetch).

   Implements the two standards every browser push service (Google FCM,
   Mozilla autopush, Apple, Microsoft WNS) accepts:
   - RFC 8291 message encryption, "aes128gcm" content coding (RFC 8188)
   - RFC 8292 VAPID: a short ES256-signed JWT that proves the message comes
     from this site's key pair

   Keys come from environment variables and are never committed:
       VAPID_PUBLIC_KEY   — base64url, 65-byte uncompressed P-256 point
       VAPID_PRIVATE_KEY  — base64url, 32-byte P-256 private scalar
       VAPID_SUBJECT      — "mailto:..." or "https://..." contact for push services
   Generate them once with:  node scripts/make-vapid-keys.mjs
   ========================================================================= */

const crypto = require('crypto');

const b64u = buf => Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const unb64u = s => Buffer.from(String(s || '').replace(/-/g, '+').replace(/_/g, '/'), 'base64');

const RS = 4096;               // record size; one record is plenty for a notification
const MAX_PLAINTEXT = 3000;    // push services accept ~4 KB bodies; stay well under

function hmac(key, data) { return crypto.createHmac('sha256', key).update(data).digest(); }

/* Push services only accept subscriptions on these hosts. Checking them stops
   anyone using the sign-up form to make this server POST to arbitrary URLs. */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/,
  /(^|\.)push\.apple\.com$/,
  /(^|\.)notify\.windows\.com$/
];
function validEndpoint(u) {
  try {
    const x = new URL(String(u));
    return x.protocol === 'https:' && !x.port && !x.username && String(u).length <= 1024 &&
      PUSH_HOSTS.some(re => re.test(x.hostname));
  } catch (_) { return false; }
}
/* A browser's p256dh key is a 65-byte uncompressed P-256 point; auth is 16 bytes. */
function validKeys(keys) {
  if (!keys || typeof keys !== 'object') return false;
  const p = unb64u(keys.p256dh), a = unb64u(keys.auth);
  if (p.length !== 65 || p[0] !== 4 || a.length !== 16) return false;
  try { const e = crypto.createECDH('prime256v1'); e.generateKeys(); e.computeSecret(p); return true; } catch (_) { return false; }
}

/* RFC 8291 §3.4 + RFC 8188 §2. `opts.asPrivate` and `opts.salt` exist only so
   tests can reproduce a fixed message; production always uses fresh randoms. */
function encrypt(plaintext, keys, opts) {
  opts = opts || {};
  const uaPublic = unb64u(keys.p256dh);
  const authSecret = unb64u(keys.auth);
  const ecdh = crypto.createECDH('prime256v1');
  if (opts.asPrivate) ecdh.setPrivateKey(opts.asPrivate); else ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const salt = opts.salt || crypto.randomBytes(16);

  const ecdhSecret = ecdh.computeSecret(uaPublic);
  const prkKey = hmac(authSecret, ecdhSecret);
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic]);
  const ikm = hmac(prkKey, Buffer.concat([keyInfo, Buffer.from([1])]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01', 'binary')).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01', 'binary')).subarray(0, 12);

  const body = Buffer.concat([Buffer.from(plaintext), Buffer.from([2])]);   // 0x02 = last record
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const sealed = Buffer.concat([c.update(body), c.final(), c.getAuthTag()]);

  const header = Buffer.alloc(16 + 4 + 1);
  salt.copy(header, 0);
  header.writeUInt32BE(RS, 16);
  header.writeUInt8(asPublic.length, 20);
  return Buffer.concat([header, asPublic, sealed]);
}

/* Raw 32-byte private scalar + 65-byte public point → a KeyObject node can sign with. */
function privateKeyObject(pubB64, privB64) {
  const pub = unb64u(pubB64), d = unb64u(privB64);
  if (pub.length !== 65 || d.length !== 32) throw new Error('bad VAPID key length');
  return crypto.createPrivateKey({
    key: { kty: 'EC', crv: 'P-256', d: b64u(d), x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) },
    format: 'jwk'
  });
}

/* RFC 8292 §2: JWT with aud = push service origin, exp ≤ 24 h, sub = contact. */
function vapidHeader(endpoint, cfg, now) {
  const aud = new URL(endpoint).origin;
  const exp = Math.floor((now || Date.now()) / 1000) + 12 * 3600;
  const head = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = b64u(JSON.stringify({ aud, exp, sub: cfg.subject }));
  const input = head + '.' + claims;
  const sig = crypto.sign('sha256', Buffer.from(input), { key: privateKeyObject(cfg.publicKey, cfg.privateKey), dsaEncoding: 'ieee-p1363' });
  return 'vapid t=' + input + '.' + b64u(sig) + ', k=' + cfg.publicKey;
}

function config() {
  const publicKey = process.env.VAPID_PUBLIC_KEY || '';
  const privateKey = process.env.VAPID_PRIVATE_KEY || '';
  const subject = process.env.VAPID_SUBJECT || '';
  if (!publicKey || !privateKey || !/^(mailto:|https:\/\/)/.test(subject)) return null;
  return { publicKey, privateKey, subject };
}

/* Send one notification. Returns { ok, gone, status }. `gone` means the browser
   dropped the subscription (404/410) and the caller should delete it. */
async function send(sub, payload, opts) {
  opts = opts || {};
  const cfg = opts.config || config();
  if (!cfg) throw new Error('push not configured');
  if (!validEndpoint(sub.endpoint)) return { ok: false, gone: true, status: 0 };
  const text = JSON.stringify(payload);
  if (Buffer.byteLength(text) > MAX_PLAINTEXT) throw new Error('payload too large');
  const body = encrypt(text, sub.keys);
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: vapidHeader(sub.endpoint, cfg),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(opts.ttl || 6 * 3600),        // a warning older than 6 h is not worth delivering
      Urgency: opts.urgency || 'high'
    },
    body,
    signal: AbortSignal.timeout(10000)
  });
  return { ok: r.status >= 200 && r.status < 300, gone: r.status === 404 || r.status === 410, status: r.status };
}

module.exports = { encrypt, vapidHeader, privateKeyObject, send, config, validEndpoint, validKeys, b64u, unb64u };
