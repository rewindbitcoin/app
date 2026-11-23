// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import { LEDGER, type HardwareSigner } from '../wallets';
import { registerSpeculosPreviewPolicy } from './speculosLedger';

export function approveVaultPolicy({
  signer,
  lockBlocks,
  onStep
}: {
  signer: HardwareSigner;
  lockBlocks: number;
  onStep: (step: 'readPolicyKey' | 'register') => void;
}): Promise<boolean> {
  switch (signer.type) {
    case LEDGER:
      return registerSpeculosPreviewPolicy({ signer, lockBlocks, onStep });
  }
}
