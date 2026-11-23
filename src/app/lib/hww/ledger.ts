// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import { networks, type Network } from 'bitcoinjs-lib';
import type { Account } from '@bitcoinerlab/discovery';
import type Transport from '@ledgerhq/hw-transport';
import { toHex } from 'uint8array-tools';
// @ts-expect-error The legacy tsc resolver does not read package exports. Metro does.
import * as ledger from '@bitcoinerlab/descriptors/ledger';
import { LEDGER, type Signer } from '../wallets';
import { ensureDescriptorsFactoryInstance } from '../descriptorsFactory';
import { createTriggerDescriptor } from '../vaultDescriptors';

type LedgerSigner = Extract<Signer, { type: typeof LEDGER }>;

export type LedgerTransportModule = {
  default: {
    create: (...args: never[]) => Promise<Transport>;
  };
};

type LedgerConnectionOptions = {
  transport: LedgerTransportModule | Promise<LedgerTransportModule>;
  network: Network;
  device?: unknown;
};

const connectLedger = ({
  transport,
  network,
  device
}: LedgerConnectionOptions) =>
  ledger.connect({
    driver: {
      transport,
      bitcoinApi: import('@ledgerhq/ledger-bitcoin'),
      ...(device !== undefined ? { device } : {}),
      app: {
        name: network === networks.bitcoin ? 'Bitcoin' : 'Bitcoin Test',
        minVersion: '2.6.0'
      }
    },
    network,
    store: {}
  });

const readAccount = async (
  session: Awaited<ReturnType<typeof connectLedger>>
): Promise<LedgerSigner> => ({
  type: LEDGER,
  masterFingerprint: session.store.masterFingerprint,
  account: (await ledger.scriptExpressions.wpkh({
    session,
    account: 0,
    change: 0,
    index: '*'
  })) as Account
});

export async function readLedgerAccount(
  options: LedgerConnectionOptions
): Promise<LedgerSigner> {
  const session = await connectLedger(options);
  try {
    return await readAccount(session);
  } finally {
    await session.close();
  }
}

// Exercises the real policy registration without holding or signing any funds.
// The trial key and registration receipt are not persisted.
export async function registerLedgerPreviewPolicy({
  transport,
  network,
  device,
  signer,
  lockBlocks,
  onStep
}: LedgerConnectionOptions & {
  signer: LedgerSigner;
  lockBlocks: number;
  onStep: (step: 'readPolicyKey' | 'register') => void;
}) {
  const session = await connectLedger({ transport, network, device });
  try {
    const connected = await readAccount(session);
    if (connected.account !== signer.account)
      throw new Error('The connected Ledger does not match this account');

    // The ranged origins match the policy already verified in Speculos.
    const coinType = network === networks.bitcoin ? "0'" : "1'";
    const originPath = `/48'/${coinType}/0'/2'`;
    onStep('readPolicyKey');
    const primaryXpub: string = await ledger.getXpub({ session, originPath });
    const unvaultKeyExpression = `[${connected.masterFingerprint}${originPath}]${primaryXpub}/0/*`;
    const { BIP32 } = ensureDescriptorsFactoryInstance();
    const seed = crypto.getRandomValues(new Uint8Array(32));
    const ephemeral = BIP32.fromSeed(seed, network);
    seed.fill(0);
    const fingerprint = toHex(ephemeral.fingerprint);
    const ephemeralXpub = ephemeral
      .derivePath(`m${originPath}`)
      .neutered()
      .toBase58();
    const descriptor = createTriggerDescriptor({
      unvaultKeyExpression,
      rescueKeyExpression: `[${fingerprint}${originPath}]${ephemeralXpub}/0/*`,
      lockBlocks
    });
    onStep('register');
    await ledger.registerPolicy({ session, descriptor, name: 'Rewind Vault' });
    return true;
  } catch (error) {
    if (
      error !== null &&
      typeof error === 'object' &&
      'statusCode' in error &&
      error.statusCode === 0x6985
    )
      return false; // The user declined the review on the Ledger.
    throw error;
  } finally {
    await session.close();
  }
}
