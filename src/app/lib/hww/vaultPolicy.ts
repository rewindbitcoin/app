// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import { networks, type Network } from 'bitcoinjs-lib';
import { LEDGER, type HardwareSigner } from '../wallets';

export async function approveVaultPolicy({
  signer,
  network,
  lockBlocks,
  onStep
}: {
  signer: HardwareSigner;
  network: Network;
  lockBlocks: number;
  onStep: (step: 'readPolicyKey' | 'register') => void;
}): Promise<boolean> {
  switch (signer.type) {
    case LEDGER:
      // Keep the Speculos transport and dev-only preview adapter out of
      // production bundles until real Ledger USB/BLE transports are wired in.
      if (__DEV__ && network === networks.regtest) {
        const [{ registerLedgerPreviewPolicy }, transport] = await Promise.all([
          import('./ledger'),
          import('./SpeculosTransport')
        ]);
        return registerLedgerPreviewPolicy({
          transport,
          network,
          signer,
          lockBlocks,
          onStep
        });
      }
      throw new Error('Ledger transport is unavailable for this network');
  }
}
