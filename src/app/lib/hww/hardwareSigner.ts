// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import { networks, type Network, type Psbt } from 'bitcoinjs-lib';
import {
  LEDGER,
  type HardwareSigner,
  type LedgerPolicyReceipt
} from '../wallets';
import { networkMapping, type NetworkId } from '../network';
import {
  createVault,
  getRandomSigner,
  type TxHex,
  type UtxosData,
  type Vault
} from '../vaults';
import { createUnvaultKeyExpression } from '../vaultDescriptors';
import { getVaultIdentity } from '../backup/vaultIdentity';
import {
  createOnChainBackupTx,
  ONCHAIN_BACKUP_PRE_BROADCAST_ERROR_PREFIX
} from '../backup/onchain';
import { wipeBytes } from '../backup/recoverySecret';

export {
  findDuplicateHardwareAccount,
  readHardwareOnboardingProfile,
  resolveHardwareOnboardingSelection,
  type ExistingHardwareWalletAccount,
  type HardwareOnboardingProfile,
  type HardwareOnboardingReader,
  type HardwareOnboardingStep
} from './onboarding';

export type HardwareVaultCreationStep =
  | 'connect'
  | 'recoverySecret'
  | 'signFunding'
  | 'presign'
  | 'signBackup'
  | 'verifyBackup';

export type HardwareSignStep = 'connect' | 'registerPolicy' | 'sign';

export const isHardwareUserRejection = (error: unknown): boolean =>
  error !== null &&
  typeof error === 'object' &&
  'statusCode' in error &&
  error.statusCode === 0x6985;

// Keep the Speculos transport and dev-only Ledger adapter out of production
// bundles until real Ledger USB/BLE transports are wired in.
const loadLedgerRuntime = async (network: Network) => {
  if (__DEV__ && network === networks.regtest) {
    const [ledgerAdapter, transport] = await Promise.all([
      import('./ledger'),
      import('./SpeculosTransport')
    ]);
    return { ledgerAdapter, transport };
  }
  throw new Error('Hardware wallet transport is unavailable for this network');
};

export async function displayHardwareAddress({
  signer,
  network,
  change,
  index
}: {
  signer: HardwareSigner;
  network: Network;
  change: 0 | 1;
  index: number;
}): Promise<{ deviceAddress: string; appAddress: string }> {
  switch (signer.type) {
    case LEDGER: {
      const { ledgerAdapter, transport } = await loadLedgerRuntime(network);
      return ledgerAdapter.displayLedgerAddress({
        transport,
        network,
        signer,
        change,
        index
      });
    }
  }
}

export async function exportHardwareRecoverySecret({
  signer,
  network,
  networkId,
  onStep
}: {
  signer: HardwareSigner;
  network: Network;
  networkId: NetworkId;
  onStep?: (step: 'connect' | 'recoverySecret') => void;
}): Promise<Uint8Array> {
  switch (signer.type) {
    case LEDGER: {
      const { ledgerAdapter, transport } = await loadLedgerRuntime(network);
      return ledgerAdapter.exportLedgerRecoverySecret({
        transport,
        network,
        networkId,
        signer,
        ...(onStep ? { onStep } : {})
      });
    }
  }
}

export async function signHardwarePsbt({
  signer,
  network,
  psbt,
  descriptorsToRegister,
  onStep,
  onPoliciesUpdated
}: {
  signer: HardwareSigner;
  network: Network;
  psbt: Psbt;
  descriptorsToRegister?: string[];
  onStep?: (step: HardwareSignStep) => void;
  onPoliciesUpdated?: (policies: LedgerPolicyReceipt[]) => Promise<void> | void;
}): Promise<void> {
  switch (signer.type) {
    case LEDGER: {
      const { ledgerAdapter, transport } = await loadLedgerRuntime(network);
      return ledgerAdapter.signLedgerPsbt({
        transport,
        network,
        signer,
        psbt,
        ...(descriptorsToRegister ? { descriptorsToRegister } : {}),
        ...(onStep ? { onStep } : {}),
        ...(onPoliciesUpdated ? { onPoliciesUpdated } : {})
      });
    }
  }
}

/**
 * Executes the complete hardware vault creation & backup signing workflow
 * inside a single device session without broadcasting:
 * 1. Export uncached recovery secret in memory (`m/1073'/coin_type'/2'`).
 * 2. Sign the setup/funding transaction (v3) on the hardware device.
 * 3. Pre-sign trigger and rescue transactions locally with a fresh ephemeral key.
 * 4. Encrypt the backup record and sign the backup publication tx on device.
 * 5. Verify that the signed backup tx decrypts and reproduces both pre-signed
 *    transactions and the trigger descriptor before returning anything to broadcast.
 */
export async function createAndSignHardwareVault({
  signer,
  networkId,
  vaultIndex,
  vaultMode,
  vaultedAmount,
  coldAddress,
  lockBlocks,
  packageFeeRate,
  backupTxVsize,
  presignedTriggerFeeRate,
  presignedRescueFeeRate,
  maxTriggerFeeRate,
  utxosData,
  coinControl,
  changeDescriptorWithIndex,
  onStep,
  onPoliciesUpdated
}: {
  signer: HardwareSigner;
  networkId: NetworkId;
  vaultIndex: number;
  vaultMode: 'P2A_TRUC' | 'P2A_NON_TRUC';
  vaultedAmount: bigint | 'MAX_FUNDS';
  coldAddress: string;
  lockBlocks: number;
  packageFeeRate: number;
  backupTxVsize: number;
  presignedTriggerFeeRate: number;
  presignedRescueFeeRate: number;
  maxTriggerFeeRate: number;
  utxosData: UtxosData;
  coinControl: boolean;
  changeDescriptorWithIndex: { descriptor: string; index: number };
  onStep?: (step: HardwareVaultCreationStep) => void;
  onPoliciesUpdated?: (policies: LedgerPolicyReceipt[]) => Promise<void> | void;
}): Promise<{ vault: Vault; backupTxHex: TxHex }> {
  const network = networkMapping[networkId];
  switch (signer.type) {
    case LEDGER: {
      const { ledgerAdapter, transport } = await loadLedgerRuntime(network);
      onStep?.('connect');
      return ledgerAdapter.withLedgerSession(
        {
          transport,
          network,
          signer,
          ...(onPoliciesUpdated ? { onPoliciesUpdated } : {})
        },
        async session => {
          let recoverySecret: Uint8Array | undefined;
          try {
            recoverySecret =
              await ledgerAdapter.exportLedgerRecoverySecretInSession({
                session,
                network,
                networkId,
                onStep: () => onStep?.('recoverySecret')
              });

            const unvaultKeyExpression = await createUnvaultKeyExpression({
              signer,
              network
            });
            const vaultIdentity = getVaultIdentity({
              signer,
              networkId,
              index: vaultIndex
            });
            const randomSigner = await getRandomSigner(networkId);

            const vaultData = await createVault({
              vaultedAmount,
              unvaultKeyExpression,
              packageFeeRate,
              backupTxVsize,
              presignedTriggerFeeRate,
              presignedRescueFeeRate,
              maxTriggerFeeRate,
              utxosData,
              coinControl,
              signer,
              randomSigner,
              coldAddress,
              lockBlocks,
              changeDescriptorWithIndex,
              vaultIndex,
              vaultMode,
              shiftFeesToBackupTx: true,
              networkId,
              signVaultPsbt: async psbt => {
                onStep?.('signFunding');
                await ledgerAdapter.signLedgerPsbtInSession({
                  session,
                  psbt
                });
              },
              onVaultSigned: () => onStep?.('presign')
            });
            if (typeof vaultData === 'string') throw new Error(vaultData);

            const vault: Vault = {
              vaultId: vaultIdentity.vaultId,
              vaultPath: vaultIdentity.vaultPath,
              vaultedAmount: vaultData.selectedVaultedAmount,
              vaultAddress: vaultData.vaultAddress,
              triggerAddress: vaultData.triggerAddress,
              coldAddress,
              lockBlocks,
              vaultTxHex: vaultData.vaultTxHex,
              txMap: vaultData.txMap,
              triggerMap: vaultData.triggerMap,
              networkId,
              unvaultKey: unvaultKeyExpression,
              triggerDescriptor: vaultData.triggerDescriptor,
              creationTime: vaultData.creationTime
            };

            let backupTxHex: TxHex;
            try {
              backupTxHex = await createOnChainBackupTx({
                vault,
                signer,
                recoverySecret,
                signPsbt: async psbt => {
                  onStep?.('signBackup');
                  await ledgerAdapter.signLedgerPsbtInSession({
                    session,
                    psbt
                  });
                  onStep?.('verifyBackup');
                }
              });
            } catch (error) {
              if (isHardwareUserRejection(error)) throw error;
              const message =
                error instanceof Error ? error.message : String(error);
              throw new Error(
                `${ONCHAIN_BACKUP_PRE_BROADCAST_ERROR_PREFIX} ${message}`
              );
            }

            return { vault, backupTxHex };
          } finally {
            wipeBytes(recoverySecret);
          }
        }
      );
    }
  }
}
