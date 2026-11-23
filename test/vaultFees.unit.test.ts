// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import {
  getVaultConfirmationEstimates,
  getVaultPackageFeeRateLimit
} from '../dist/src/app/lib/vaultFees';

test('regtest relay-floor responses do not predict confirmation', () => {
  // Electrum returns BTC/kvB; the explorer converts to sat/vB.
  const relayFloor = 1e-6 * 100_000;
  const estimates = { 1: relayFloor, 6: relayFloor, 144: relayFloor };
  expect(getVaultConfirmationEstimates(estimates, 'REGTEST')).toEqual({});
  expect(getVaultConfirmationEstimates(estimates, 'TAPE')).toBe(estimates);
  expect(getVaultConfirmationEstimates(estimates, 'BITCOIN')).toBe(estimates);
  const regtestEstimates = { 1: 1, 6: relayFloor };
  expect(getVaultConfirmationEstimates(regtestEstimates, 'REGTEST')).toBe(
    regtestEstimates
  );
});

test('vault fee slider has room above the package minimum even without estimates', () => {
  const packageMinimum = 0.5;
  expect(getVaultPackageFeeRateLimit({}, packageMinimum)).toEqual({
    max: 1,
    usesEstimatedLimit: false
  });
  expect(getVaultPackageFeeRateLimit({ 1: 0.1 }, packageMinimum)).toEqual({
    max: 1,
    usesEstimatedLimit: false
  });
  expect(getVaultPackageFeeRateLimit({ 1: 0.25 }, packageMinimum)).toEqual({
    max: 1,
    usesEstimatedLimit: false
  });
});

test('vault setup keeps the usual fee cap when it leaves an adjustable range', () => {
  expect(getVaultPackageFeeRateLimit({ 1: 2, 6: 1 }, 2.5)).toEqual({
    max: 4,
    usesEstimatedLimit: true
  });
});
