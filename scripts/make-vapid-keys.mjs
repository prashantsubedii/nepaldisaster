#!/usr/bin/env node
/* Make the key pair browsers use to check that alert notifications really
   come from nepaldisaster.com (VAPID, RFC 8292). Run once:

     node scripts/make-vapid-keys.mjs

   Paste the two printed lines into Vercel → Project → Settings → Environment
   Variables (Production). Never commit them. If the private key ever leaks,
   make a new pair: every browser then has to turn notifications on again. */
import { createECDH } from 'node:crypto';

const b64u = b => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const ecdh = createECDH('prime256v1');
ecdh.generateKeys();
console.log('VAPID_PUBLIC_KEY=' + b64u(ecdh.getPublicKey()));
console.log('VAPID_PRIVATE_KEY=' + b64u(ecdh.getPrivateKey()));
