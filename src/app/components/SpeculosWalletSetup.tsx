// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import React, { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { networkMapping } from '../lib/network';
import {
  buildLedgerSignerFromSelection,
  isLedgerUserRejection,
  readLedgerOnboardingProfile
} from '../lib/hww/ledger';
import SpeculosTransport from '../lib/hww/SpeculosTransport';
import HardwareWalletSetup, {
  type HardwareWalletSetupProps
} from './HardwareWalletSetup';

/**
 * Dev-only Speculos Ledger wrapper over the shared `HardwareWalletSetup` flow.
 * Kept isolated so `SpeculosTransport` never enters production bundles.
 */
export default function SpeculosWalletSetup() {
  const { t } = useTranslation();

  const readProfile = useCallback<HardwareWalletSetupProps['readProfile']>(
    ({ networkId, discoverAccounts, onStep }) =>
      readLedgerOnboardingProfile({
        transport: { default: SpeculosTransport },
        network: networkMapping[networkId],
        discoverAccounts,
        onStep
      }),
    []
  );

  const buildWalletSigners = useCallback<
    HardwareWalletSetupProps['buildWalletSigners']
  >(({ profile, selectedAccount }) => {
    const { signer, reserveAccountIndex } = buildLedgerSignerFromSelection({
      profile,
      selectedAccount
    });
    return { signers: { 0: signer }, reserveAccountIndex };
  }, []);

  const formatError = useCallback(
    (err: unknown) =>
      isLedgerUserRejection(err)
        ? t('hardwareWallet.policyDeclined')
        : err instanceof Error
          ? err.message
          : String(err),
    [t]
  );

  return (
    <HardwareWalletSetup
      deviceLabel={t('hardwareWallet.ledger')}
      networkId="REGTEST"
      readProfile={readProfile}
      buildWalletSigners={buildWalletSigners}
      formatError={formatError}
    />
  );
}
