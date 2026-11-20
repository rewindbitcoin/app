// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import { networks } from 'bitcoinjs-lib';
import type { Account } from '@bitcoinerlab/discovery';
// @ts-expect-error The legacy tsc resolver does not read package exports. Metro does.
import * as ledger from '@bitcoinerlab/descriptors/ledger';
import { LEDGER, type Signer } from '../wallets';
import SpeculosTransport from './SpeculosTransport';

export async function readSpeculosAccount(): Promise<
  Extract<Signer, { type: typeof LEDGER }>
> {
  const session = await ledger.connect({
    driver: {
      transport: { default: SpeculosTransport },
      bitcoinApi: import('@ledgerhq/ledger-bitcoin'),
      app: { name: 'Bitcoin Test', minVersion: '2.6.0' }
    },
    network: networks.regtest,
    store: {}
  });
  try {
    const account = (await ledger.scriptExpressions.wpkh({
      session,
      account: 0,
      change: 0,
      index: '*'
    })) as Account;
    return {
      type: LEDGER,
      masterFingerprint: session.store.masterFingerprint,
      account
    };
  } finally {
    await session.close();
  }
}
