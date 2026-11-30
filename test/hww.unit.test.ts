// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import {
  DescriptorsFactory,
  signers as descriptorSigners
} from '@bitcoinerlab/descriptors';
import type { Account, DiscoveryInstance } from '@bitcoinerlab/discovery';
import type { Explorer } from '@bitcoinerlab/explorer';
import * as secp256k1 from '@bitcoinerlab/secp256k1';
import {
  initEccLib,
  networks,
  payments,
  Psbt,
  Transaction
} from 'bitcoinjs-lib';
import { toHex } from 'uint8array-tools';

import { fixtures } from './fixtutres';
import {
  countUnrecoveredOnChainBackups,
  createOnChainBackupTx,
  discoverHardwareStandardAccounts,
  discoverOnChainReserveAccount,
  extractOpReturnPayload,
  fetchOnChainVaults,
  getOnChainBackupDescriptor,
  resolveHardwareAccountSelection
} from '../dist/src/app/lib/backup/onchain';
import {
  getReserveAccountExternalDescriptor,
  getReserveKeyRootFromMnemonic
} from '../dist/src/app/lib/backup/reserveAccount';
import {
  findDuplicateHardwareAccount,
  readHardwareOnboardingProfile,
  resolveHardwareOnboardingSelection
} from '../dist/src/app/lib/hww/onboarding';
import {
  classifyHardwareError,
  formatHardwareErrorMessage,
  isHardwareUserRejection
} from '../dist/src/app/lib/hww/hardwareSigner';
import {
  broadcastOrResumeVaultPackage,
  getPendingHardwareVaultStorageKey
} from '../dist/src/app/lib/hww/pendingVaultPackage';
import {
  getBackupPayloadChunkSizes,
  getOnChainBackupPayloadBytes,
  ONCHAIN_BACKUP_MAGIC,
  ONCHAIN_BACKUP_VERSION,
  splitBackupPayload
} from '../dist/src/app/lib/backup/onchainFormat';
import {
  deriveOnChainBackupKey,
  deriveRecoverySecretFromXpub,
  deriveSoftwareRecoverySecret,
  wipeBytes
} from '../dist/src/app/lib/backup/recoverySecret';
import { getVaultIdentity } from '../dist/src/app/lib/backup/vaultIdentity';
import { getTriggerReserveDescriptorForVaultIndex } from '../dist/src/app/lib/p2aReserve';
import {
  AUXILIARY_SOFTWARE_RESERVE_ACCOUNT,
  DEFAULT_PRIMARY_RESERVE_ACCOUNT,
  getRecoverySecretOriginPath,
  getReserveAccountPath,
  getVaultPolicyOriginPath
} from '../dist/src/app/lib/rewindPaths';
import { calculateTx } from '../dist/src/app/lib/sendTransaction';
import {
  createColdAddress,
  createUnvaultKeyExpression,
  getMasterNode
} from '../dist/src/app/lib/vaultDescriptors';
import {
  getPresignedTriggerFeeRate,
  MAX_TRIGGER_FEERATE,
  PRESIGNED_RESCUE_FEERATE
} from '../dist/src/app/lib/vaultFees';
import {
  getMaxOnChainBackupTxVsize,
  MAX_SINGLE_OP_RETURN_BACKUP_TX_VSIZE
} from '../dist/src/app/lib/vaultSizes';
import {
  createCpfpChildTxHex,
  createVault,
  getRandomSigner,
  type UtxosData,
  type Vault
} from '../dist/src/app/lib/vaults';
import {
  getSignerMaxOpReturnDataBytes,
  LEDGER,
  SOFTWARE,
  type HardwareSigner,
  type Signer
} from '../dist/src/app/lib/wallets';

const { Output } = DescriptorsFactory(secp256k1);
initEccLib(secp256k1);

const network = networks.regtest;
const networkId = 'REGTEST' as const;

const buildSameSeedSigners = () => {
  const masterNode = getMasterNode(fixtures.edge2edge.MNEMONIC, network);
  const fp = toHex(masterNode.fingerprint);
  const mainOriginPath = "/84'/1'/0'";
  const reserveOriginPath = getReserveAccountPath(
    network,
    DEFAULT_PRIMARY_RESERVE_ACCOUNT
  );
  const policyOriginPath = getVaultPolicyOriginPath(network);
  const recoveryOriginPath = getRecoverySecretOriginPath(network);

  const mainXpub = masterNode
    .derivePath(`m${mainOriginPath}`)
    .neutered()
    .toBase58();
  const reserveXpub = masterNode
    .derivePath(`m${reserveOriginPath}`)
    .neutered()
    .toBase58();
  const policyXpub = masterNode
    .derivePath(`m${policyOriginPath}`)
    .neutered()
    .toBase58();
  const recoveryXpub = masterNode
    .derivePath(`m${recoveryOriginPath}`)
    .neutered()
    .toBase58();

  const hardwareSigner: HardwareSigner = {
    type: LEDGER,
    masterFingerprint: fp,
    account: `wpkh([${fp}${mainOriginPath}]${mainXpub}/0/*)` as Account,
    reserveKeyRoot: `[${fp}${reserveOriginPath}]${reserveXpub}`,
    vaultPolicyKeyRoot: `[${fp}${policyOriginPath}]${policyXpub}`,
    ledgerPolicies: []
  };

  const softwareSigner: Signer = {
    type: SOFTWARE,
    masterFingerprint: fp,
    mnemonic: fixtures.edge2edge.MNEMONIC
  };

  const signPsbt = async (psbt: Psbt) => {
    descriptorSigners.signBIP32({ psbt, masterNode });
  };

  return {
    masterNode,
    fp,
    hardwareSigner,
    softwareSigner,
    recoveryXpub,
    signPsbt
  };
};

describe('unified Rewind2 HWW + software protocol, AEAD backup, CPFP and delayed spend', () => {
  test('derives bit-for-bit identical recovery secret on software and hardware signers and wipes cleanly', () => {
    const { softwareSigner, recoveryXpub } = buildSameSeedSigners();
    const hardwareSecret = deriveRecoverySecretFromXpub({
      xpub: recoveryXpub,
      network,
      networkId: 'REGTEST'
    });
    const softwareSecret = deriveSoftwareRecoverySecret({
      signer: softwareSigner,
      network,
      networkId: 'REGTEST'
    });
    const mainnetSecret = deriveRecoverySecretFromXpub({
      xpub: recoveryXpub,
      network,
      networkId: 'BITCOIN'
    });
    expect(hardwareSecret).toHaveLength(32);
    expect(toHex(softwareSecret)).toBe(toHex(hardwareSecret));
    expect(toHex(hardwareSecret)).not.toBe(toHex(mainnetSecret));

    const key0 = deriveOnChainBackupKey({
      recoverySecret: hardwareSecret,
      networkId: 'REGTEST',
      vaultIndex: 0
    });
    const key1 = deriveOnChainBackupKey({
      recoverySecret: hardwareSecret,
      networkId: 'REGTEST',
      vaultIndex: 1
    });
    expect(key0).toHaveLength(32);
    expect(toHex(key0)).not.toBe(toHex(key1));

    wipeBytes(hardwareSecret);
    wipeBytes(softwareSecret);
    expect(hardwareSecret.every(byte => byte === 0)).toBe(true);
    expect(softwareSecret.every(byte => byte === 0)).toBe(true);
  });

  test('derives bit-for-bit identical descriptors and vault identities across software and watch-only HWW', async () => {
    const { hardwareSigner, softwareSigner } = buildSameSeedSigners();
    expect(getSignerMaxOpReturnDataBytes(hardwareSigner)).toBe(80);
    expect(getSignerMaxOpReturnDataBytes(softwareSigner)).toBeUndefined();

    expect(
      getTriggerReserveDescriptorForVaultIndex({
        signer: hardwareSigner,
        network,
        vaultIndex: 2
      })
    ).toBe(
      getTriggerReserveDescriptorForVaultIndex({
        signer: softwareSigner,
        network,
        vaultIndex: 2
      })
    );

    expect(
      getOnChainBackupDescriptor({ signer: hardwareSigner, network, index: 2 })
    ).toBe(
      getOnChainBackupDescriptor({ signer: softwareSigner, network, index: 2 })
    );
    expect(
      getOnChainBackupDescriptor({
        signer: hardwareSigner,
        network,
        index: '*'
      })
    ).toBe(
      getOnChainBackupDescriptor({
        signer: softwareSigner,
        network,
        index: '*'
      })
    );

    const hwUnvaultKey = await createUnvaultKeyExpression({
      signer: hardwareSigner,
      network
    });
    const swUnvaultKey = await createUnvaultKeyExpression({
      signer: softwareSigner,
      network
    });
    expect(hwUnvaultKey).toBe(`${hardwareSigner.vaultPolicyKeyRoot}/0/0`);
    expect(swUnvaultKey).toBe(hwUnvaultKey);

    const hwIdentity = getVaultIdentity({
      signer: hardwareSigner,
      networkId,
      index: 2
    });
    const swIdentity = getVaultIdentity({
      signer: softwareSigner,
      networkId,
      index: 2
    });
    expect(hwIdentity).toEqual(swIdentity);
    expect(hwIdentity.vaultPath).toBe("m/84'/1'/1'/1/2");
    expect(hwIdentity.vaultId).toMatch(/^[0-9a-f]{66}$/);
  });

  test('splits payloads cleanly and calculates exact unified backup vsize', () => {
    expect(getOnChainBackupPayloadBytes('P2WPKH')).toBe(245);
    expect(getOnChainBackupPayloadBytes('P2TR')).toBe(257);
    expect(getBackupPayloadChunkSizes(257, undefined)).toEqual([257]);
    expect(getBackupPayloadChunkSizes(257, 80)).toEqual([80, 80, 80, 17]);
    expect(
      splitBackupPayload(new Uint8Array(257), undefined).map(c => c.length)
    ).toEqual([257]);
    expect(
      splitBackupPayload(new Uint8Array(257), 80).map(c => c.length)
    ).toEqual([80, 80, 80, 17]);
    // Both single-output (software) and multi-output (Ledger) worst cases stay well below TRUC 1,000 vB limit
    expect(MAX_SINGLE_OP_RETURN_BACKUP_TX_VSIZE).toBe(351);
    const ledgerMaxVsize = getMaxOnChainBackupTxVsize(80);
    expect(ledgerMaxVsize).toBe(383);
    expect(ledgerMaxVsize).toBeLessThan(1000);
  });

  test.each([
    {
      label: 'Ledger multi-OP_RETURN (<=80B)',
      maxOpReturnDataBytes: 80,
      expectedOutputs: 4
    },
    {
      label: 'Single OP_RETURN (uncapped)',
      maxOpReturnDataBytes: undefined,
      expectedOutputs: 1
    }
  ])(
    'creates, verifies, backs up, restores (same signer + cross-signer), triggers (CPFP) and spends vault ($label)',
    async ({ maxOpReturnDataBytes, expectedOutputs }) => {
      const {
        hardwareSigner: signer,
        softwareSigner,
        recoveryXpub,
        signPsbt
      } = buildSameSeedSigners();
      const recoverySecret = deriveRecoverySecretFromXpub({
        xpub: recoveryXpub,
        network,
        networkId
      });

      const fundingOutput = new Output({
        descriptor: signer.account,
        index: 0,
        network
      });
      const fundingTx = new Transaction();
      fundingTx.version = 2;
      fundingTx.addInput(new Uint8Array(32), 0);
      fundingTx.addOutput(
        fundingOutput.getScriptPubKey(),
        BigInt(fixtures.edge2edge.FAUCET_AMOUNT)
      );
      const utxosData: UtxosData = [
        {
          tx: fundingTx,
          txHex: fundingTx.toHex(),
          vout: 0,
          output: fundingOutput
        }
      ];

      const vaultIndex = 0;
      const vaultMode = 'P2A_TRUC' as const;
      const coldAddress =
        expectedOutputs === 4
          ? (payments.p2tr({
              internalPubkey: secp256k1.xOnlyPointFromScalar(
                new Uint8Array(32).fill(3)
              ),
              network
            }).address as string)
          : await createColdAddress(fixtures.edge2edge.COLD_MNEMONIC, network);
      const unvaultKeyExpression = await createUnvaultKeyExpression({
        signer,
        network
      });
      const vaultIdentity = getVaultIdentity({
        signer,
        networkId,
        index: vaultIndex
      });
      const backupTxVsize = getMaxOnChainBackupTxVsize(maxOpReturnDataBytes);

      const created = await createVault({
        vaultedAmount: BigInt(fixtures.edge2edge.VAULTED_AMOUNT),
        unvaultKeyExpression,
        packageFeeRate: 2,
        backupTxVsize,
        presignedTriggerFeeRate: getPresignedTriggerFeeRate(vaultMode),
        presignedRescueFeeRate: PRESIGNED_RESCUE_FEERATE,
        maxTriggerFeeRate: MAX_TRIGGER_FEERATE,
        utxosData,
        coinControl: false,
        signer,
        randomSigner: await getRandomSigner(networkId),
        coldAddress,
        lockBlocks: fixtures.edge2edge.LOCK_BLOCKS,
        changeDescriptorWithIndex: {
          descriptor: signer.account.replace(/\/0\/\*/g, '/1/*'),
          index: 0
        },
        vaultIndex,
        vaultMode,
        shiftFeesToBackupTx: true,
        networkId,
        signVaultPsbt: signPsbt
      });
      if (typeof created === 'string') throw new Error(created);

      const vault: Vault = {
        vaultId: vaultIdentity.vaultId,
        vaultPath: vaultIdentity.vaultPath,
        vaultedAmount: created.selectedVaultedAmount,
        vaultAddress: created.vaultAddress,
        triggerAddress: created.triggerAddress,
        coldAddress,
        lockBlocks: fixtures.edge2edge.LOCK_BLOCKS,
        vaultTxHex: created.vaultTxHex,
        txMap: created.txMap,
        triggerMap: created.triggerMap,
        networkId,
        unvaultKey: unvaultKeyExpression,
        triggerDescriptor: created.triggerDescriptor,
        creationTime: created.creationTime
      };

      const backupTxHex = await createOnChainBackupTx({
        vault,
        signer,
        recoverySecret,
        ...(maxOpReturnDataBytes !== undefined
          ? { maxOpReturnDataBytes }
          : { maxOpReturnDataBytes: 1024 }),
        signPsbt
      });

      const backupTx = Transaction.fromHex(backupTxHex);
      expect(backupTx.version).toBe(3);
      expect(backupTx.outs).toHaveLength(expectedOutputs);
      const reassembled = extractOpReturnPayload(backupTxHex);
      expect(reassembled).toBeDefined();
      expect(toHex(reassembled!.subarray(0, 3))).toBe(
        toHex(ONCHAIN_BACKUP_MAGIC)
      );
      expect(reassembled![3]).toBe(ONCHAIN_BACKUP_VERSION);

      const explorer = {
        fetchTx: async (txId: string) => {
          if (txId !== fundingTx.getId()) throw new Error('Unexpected txid');
          return fundingTx.toHex();
        },
        fetchBlockStatus: async () => ({
          blockHash: '0'.repeat(64),
          blockHeight: 1,
          blockTime: created.creationTime,
          irreversible: true
        })
      } as unknown as Explorer;
      const makeDiscovery = (candidateBackupHex: string) =>
        ({
          fetch: jest.fn(async () => undefined),
          getHistory: jest.fn(({ index }: { index?: number }) =>
            index === vaultIndex
              ? [
                  {
                    txHex: vault.vaultTxHex,
                    blockHeight: 1,
                    irreversible: true
                  },
                  {
                    txHex: candidateBackupHex,
                    blockHeight: 1,
                    irreversible: true
                  }
                ]
              : []
          ),
          getExplorer: () => explorer
        }) as unknown as DiscoveryInstance;

      // 1. Fresh-app recovery on hardware signer
      const restoredVaults = await fetchOnChainVaults({
        discovery: makeDiscovery(backupTxHex),
        signer,
        networkId,
        recoverySecret
      });
      const restored = restoredVaults[vault.vaultId];
      expect(restored).toBeDefined();
      expect(restored!.triggerDescriptor).toBe(vault.triggerDescriptor);
      expect(restored!.triggerMap).toEqual(vault.triggerMap);
      expect(restored!.txMap).toEqual(vault.txMap);
      expect(restored!.vaultedAmount).toBe(vault.vaultedAmount);
      expect(restored!.coldAddress).toBe(vault.coldAddress);

      // 2. Cross-signer seed portability: software signer restores hardware-created vault!
      const swRestoredVaults = await fetchOnChainVaults({
        discovery: makeDiscovery(backupTxHex),
        signer: softwareSigner,
        networkId
      });
      expect(swRestoredVaults[vault.vaultId]).toEqual(restored);

      // Poly1305 AEAD tamper & reorder rejection checks
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const wrongSecret = new Uint8Array(32).fill(9);
        const wrongKeyRestored = await fetchOnChainVaults({
          discovery: makeDiscovery(backupTxHex),
          signer,
          networkId,
          recoverySecret: wrongSecret
        });
        expect(wrongKeyRestored[vault.vaultId]).toBeUndefined();

        if (expectedOutputs > 1) {
          const reorderedTx = Transaction.fromHex(backupTxHex);
          const tmp = reorderedTx.outs[1]!;
          reorderedTx.outs[1] = reorderedTx.outs[2]!;
          reorderedTx.outs[2] = tmp;
          const reorderedRestored = await fetchOnChainVaults({
            discovery: makeDiscovery(reorderedTx.toHex()),
            signer,
            networkId,
            recoverySecret
          });
          expect(reorderedRestored[vault.vaultId]).toBeUndefined();
        }
      } finally {
        warn.mockRestore();
      }

      // Verify CPFP child includes nonWitnessUtxo on P2A anchor & signs via custom signer
      const triggerTxHex = Object.keys(vault.triggerMap)[0]!;
      const triggerFee = vault.txMap[triggerTxHex]!.fee;
      const reserveDescriptor = getTriggerReserveDescriptorForVaultIndex({
        signer,
        network,
        vaultIndex
      });
      const reserveOutput = new Output({
        descriptor: reserveDescriptor,
        network
      });
      const vaultTx = Transaction.fromHex(vault.vaultTxHex);
      const reserveVout = vaultTx.outs.findIndex(
        out => toHex(out.script) === toHex(reserveOutput.getScriptPubKey())
      );
      expect(reserveVout).toBeGreaterThanOrEqual(0);

      let capturedAnchorHasNonWitnessUtxo = false;
      const cpfpChildHex = await createCpfpChildTxHex({
        parentTxHex: triggerTxHex,
        parentFee: triggerFee,
        targetPackageFeeRate: 5,
        utxosData: [
          {
            tx: vaultTx,
            txHex: vault.vaultTxHex,
            vout: reserveVout,
            output: reserveOutput
          }
        ],
        changeOutput: new Output({
          descriptor: signer.account.replace(/\/0\/\*/g, '/1/*'),
          index: 1,
          network
        }),
        signer,
        network,
        signPsbt: async psbt => {
          capturedAnchorHasNonWitnessUtxo = Boolean(
            psbt.data.inputs[0]?.nonWitnessUtxo
          );
          await signPsbt(psbt);
        }
      });
      expect(capturedAnchorHasNonWitnessUtxo).toBe(true);
      expect(cpfpChildHex).toBeDefined();
      expect(Transaction.fromHex(cpfpChildHex!).version).toBe(3);

      // Verify delayed spend of unfrozen vault via calculateTx + custom signPsbt
      const triggerTx = Transaction.fromHex(triggerTxHex);
      const unvaultPubkey = DescriptorsFactory(secp256k1).parseKeyExpression({
        keyExpression: vault.unvaultKey,
        network
      }).pubkey!;
      const triggerOutput = new Output({
        descriptor: vault.triggerDescriptor,
        network,
        signersPubKeys: [unvaultPubkey]
      });
      const delayedSpend = await calculateTx({
        utxosData: [
          {
            tx: triggerTx,
            txHex: triggerTxHex,
            vout: 0,
            output: triggerOutput
          }
        ],
        coinControl: false,
        address: coldAddress,
        feeRate: 2,
        amount: 50_000,
        network,
        changeOutput: new Output({
          descriptor: signer.account.replace(/\/0\/\*/g, '/1/*'),
          index: 2,
          network
        }),
        signer,
        signPsbt: async psbt => {
          await signPsbt(psbt);
        }
      });
      expect(delayedSpend).not.toBeNull();
      const delayedTx = Transaction.fromHex(delayedSpend!.txHex);
      expect(delayedTx.ins[0]!.sequence).toBe(fixtures.edge2edge.LOCK_BLOCKS);

      wipeBytes(recoverySecret);
    }
  );

  test('software-created vault restores cleanly on a watch-only hardware signer with the same seed', async () => {
    const { softwareSigner, hardwareSigner, recoveryXpub } =
      buildSameSeedSigners();
    const recoverySecret = deriveRecoverySecretFromXpub({
      xpub: recoveryXpub,
      network,
      networkId
    });
    const fundingOutput = new Output({
      descriptor: hardwareSigner.account,
      index: 0,
      network
    });
    const fundingTx = new Transaction();
    fundingTx.version = 2;
    fundingTx.addInput(new Uint8Array(32), 0);
    fundingTx.addOutput(
      fundingOutput.getScriptPubKey(),
      BigInt(fixtures.edge2edge.FAUCET_AMOUNT)
    );
    const coldAddress = await createColdAddress(
      fixtures.edge2edge.COLD_MNEMONIC,
      network
    );
    const unvaultKeyExpression = await createUnvaultKeyExpression({
      signer: softwareSigner,
      network
    });
    const vaultIndex = 1;
    const vaultIdentity = getVaultIdentity({
      signer: softwareSigner,
      networkId,
      index: vaultIndex
    });
    const created = await createVault({
      vaultedAmount: BigInt(fixtures.edge2edge.VAULTED_AMOUNT),
      unvaultKeyExpression,
      packageFeeRate: 2,
      backupTxVsize: MAX_SINGLE_OP_RETURN_BACKUP_TX_VSIZE,
      presignedTriggerFeeRate: getPresignedTriggerFeeRate('P2A_TRUC'),
      presignedRescueFeeRate: PRESIGNED_RESCUE_FEERATE,
      maxTriggerFeeRate: MAX_TRIGGER_FEERATE,
      utxosData: [
        {
          tx: fundingTx,
          txHex: fundingTx.toHex(),
          vout: 0,
          output: fundingOutput
        }
      ],
      coinControl: false,
      signer: softwareSigner,
      randomSigner: await getRandomSigner(networkId),
      coldAddress,
      lockBlocks: fixtures.edge2edge.LOCK_BLOCKS,
      changeDescriptorWithIndex: {
        descriptor: hardwareSigner.account.replace(/\/0\/\*/g, '/1/*'),
        index: 0
      },
      vaultIndex,
      vaultMode: 'P2A_TRUC',
      shiftFeesToBackupTx: true,
      networkId
    });
    if (typeof created === 'string') throw new Error(created);

    const vault: Vault = {
      vaultId: vaultIdentity.vaultId,
      vaultPath: vaultIdentity.vaultPath,
      vaultedAmount: created.selectedVaultedAmount,
      vaultAddress: created.vaultAddress,
      triggerAddress: created.triggerAddress,
      coldAddress,
      lockBlocks: fixtures.edge2edge.LOCK_BLOCKS,
      vaultTxHex: created.vaultTxHex,
      txMap: created.txMap,
      triggerMap: created.triggerMap,
      networkId,
      unvaultKey: unvaultKeyExpression,
      triggerDescriptor: created.triggerDescriptor,
      creationTime: created.creationTime
    };

    const backupTxHex = await createOnChainBackupTx({
      vault,
      signer: softwareSigner
    });
    expect(Transaction.fromHex(backupTxHex).outs).toHaveLength(1);

    const explorer = {
      fetchTx: async (txId: string) => {
        if (txId !== fundingTx.getId()) throw new Error('Unexpected txid');
        return fundingTx.toHex();
      },
      fetchBlockStatus: async () => ({
        blockHash: '0'.repeat(64),
        blockHeight: 1,
        blockTime: created.creationTime,
        irreversible: true
      })
    } as unknown as Explorer;
    const discovery = {
      fetch: jest.fn(async () => undefined),
      getHistory: jest.fn(({ index }: { index?: number }) =>
        index === vaultIndex
          ? [
              { txHex: vault.vaultTxHex, blockHeight: 1, irreversible: true },
              { txHex: backupTxHex, blockHeight: 1, irreversible: true }
            ]
          : []
      ),
      getExplorer: () => explorer
    } as unknown as DiscoveryInstance;

    try {
      // Watch-only detection sees the unrecovered encrypted backup without any secret!
      const watchOnlyDiscovery = {
        fetch: jest.fn(async () => undefined),
        getNextIndex: jest.fn(() => vaultIndex + 1),
        getHistory: discovery.getHistory,
        getExplorer: () => explorer
      } as unknown as DiscoveryInstance;
      await expect(
        countUnrecoveredOnChainBackups({
          discovery: watchOnlyDiscovery,
          signer: hardwareSigner,
          networkId,
          knownVaults: {}
        })
      ).resolves.toBe(1);

      // Once present locally in knownVaults, watch-only detection reports 0
      await expect(
        countUnrecoveredOnChainBackups({
          discovery: watchOnlyDiscovery,
          signer: hardwareSigner,
          networkId,
          knownVaults: { [vault.vaultId]: vault }
        })
      ).resolves.toBe(0);

      // Empty chain reports 0 without false positives
      const emptyDiscovery = {
        fetch: jest.fn(async () => undefined),
        getNextIndex: jest.fn(() => 0),
        getHistory: jest.fn(() => []),
        getExplorer: () => explorer
      } as unknown as DiscoveryInstance;
      await expect(
        countUnrecoveredOnChainBackups({
          discovery: emptyDiscovery,
          signer: hardwareSigner,
          networkId,
          knownVaults: {}
        })
      ).resolves.toBe(0);

      // Stray non-REW tx at a backup address does not trigger a false positive
      const strayDiscovery = {
        fetch: jest.fn(async () => undefined),
        getNextIndex: jest.fn(() => vaultIndex + 1),
        getHistory: jest.fn(({ index }: { index?: number }) =>
          index === vaultIndex
            ? [{ txHex: vault.vaultTxHex, blockHeight: 1, irreversible: true }]
            : []
        ),
        getExplorer: () => explorer
      } as unknown as DiscoveryInstance;
      await expect(
        countUnrecoveredOnChainBackups({
          discovery: strayDiscovery,
          signer: hardwareSigner,
          networkId,
          knownVaults: {}
        })
      ).resolves.toBe(0);

      const hwRestored = await fetchOnChainVaults({
        discovery,
        signer: hardwareSigner,
        networkId,
        firstIndexToCheck: vaultIndex,
        recoverySecret
      });
      expect(hwRestored[vault.vaultId]).toEqual({ ...vault, backupTxHex });
    } finally {
      wipeBytes(recoverySecret);
    }
  });

  test('discovers standard BIP84 reserve accounts (skips occupied user accounts, detects REW v1, and supports auxiliary account 0)', async () => {
    const mnemonic = fixtures.edge2edge.MNEMONIC;
    const keyRoot1 = getReserveKeyRootFromMnemonic({
      mnemonic,
      network,
      account: 1
    });
    const keyRoot2 = getReserveKeyRootFromMnemonic({
      mnemonic,
      network,
      account: 2
    });
    const getAccountKeyRoot = (account: number) =>
      getReserveKeyRootFromMnemonic({ mnemonic, network, account });

    // 1. Fresh seed: account 1 is empty -> selects account 1
    const freshDiscovery = {
      fetch: jest.fn(async () => undefined),
      getHistory: jest.fn(() => []),
      getNextIndex: jest.fn(() => 0)
    } as unknown as DiscoveryInstance;
    await expect(
      discoverOnChainReserveAccount({
        discovery: freshDiscovery,
        getAccountKeyRoot,
        network
      })
    ).resolves.toEqual({
      account: 1,
      reserveKeyRoot: keyRoot1,
      hasExistingVaults: false
    });

    // 2. Account 1 occupied by a normal user account (e.g. Ledger Live "Bitcoin 2"),
    // account 2 empty -> skips 1 and selects 2
    const userTx = new Transaction();
    userTx.version = 2;
    userTx.addInput(new Uint8Array(32), 0);
    userTx.addOutput(
      new Output({
        descriptor: `wpkh(${keyRoot1}/0/0)`,
        network
      }).getScriptPubKey(),
      BigInt(50_000)
    );
    const occupied1Discovery = {
      fetch: jest.fn(async () => undefined),
      getHistory: jest.fn(() => []),
      getNextIndex: jest.fn(({ descriptor }: { descriptor: string }) =>
        descriptor === getReserveAccountExternalDescriptor(keyRoot1) ? 1 : 0
      )
    } as unknown as DiscoveryInstance;
    await expect(
      discoverOnChainReserveAccount({
        discovery: occupied1Discovery,
        getAccountKeyRoot,
        network
      })
    ).resolves.toEqual({
      account: 2,
      reserveKeyRoot: keyRoot2,
      hasExistingVaults: false
    });

    // 3. Account 1 occupied by normal user txs, account 2 carries a real REW v1 backup at /1/0
    // -> detects account 2 deterministically without metadata!
    const acct2BackupOut = new Output({
      descriptor: `wpkh(${keyRoot2}/1/0)`,
      network
    });
    const fakeVaultTx = new Transaction();
    fakeVaultTx.version = 3;
    fakeVaultTx.addInput(new Uint8Array(32).fill(4), 0);
    fakeVaultTx.addOutput(acct2BackupOut.getScriptPubKey(), BigInt(1_000));
    const fakeBackupTx = new Transaction();
    fakeBackupTx.version = 3;
    fakeBackupTx.addInput(fakeVaultTx.getHash(), 0);
    fakeBackupTx.addOutput(
      payments.embed({
        data: [Uint8Array.from([0x52, 0x45, 0x57, 0x01, 0xaa, 0xbb])]
      }).output!,
      BigInt(0)
    );
    const existingAcct2Discovery = {
      fetch: jest.fn(async () => undefined),
      getHistory: jest.fn(
        ({ descriptor, index }: { descriptor: string; index?: number }) => {
          if (descriptor === `wpkh(${keyRoot2}/1/*)` && index === 0) {
            return [
              { txHex: fakeVaultTx.toHex(), blockHeight: 1 },
              { txHex: fakeBackupTx.toHex(), blockHeight: 1 }
            ];
          }
          return [];
        }
      ),
      getNextIndex: jest.fn(({ descriptor }: { descriptor: string }) =>
        descriptor === getReserveAccountExternalDescriptor(keyRoot1) ? 1 : 0
      )
    } as unknown as DiscoveryInstance;
    await expect(
      discoverOnChainReserveAccount({
        discovery: existingAcct2Discovery,
        getAccountKeyRoot,
        network
      })
    ).resolves.toEqual({
      account: 2,
      reserveKeyRoot: keyRoot2,
      hasExistingVaults: true
    });

    // 4. Dedicated auxiliary software wallet (e.g. future BitBox02 reserve helper)
    // reuses the exact same primitives at standard BIP84 account 0'
    const auxMnemonic = fixtures.edge2edge.COLD_MNEMONIC;
    const auxMaster = getMasterNode(auxMnemonic, network);
    const auxKeyRoot0 = getReserveKeyRootFromMnemonic({
      mnemonic: auxMnemonic,
      network,
      account: AUXILIARY_SOFTWARE_RESERVE_ACCOUNT
    });
    const auxSigner: Signer = {
      type: SOFTWARE,
      masterFingerprint: toHex(auxMaster.fingerprint),
      mnemonic: auxMnemonic,
      reserveKeyRoot: auxKeyRoot0
    };
    expect(
      getTriggerReserveDescriptorForVaultIndex({
        signer: auxSigner,
        network,
        vaultIndex: 0
      })
    ).toBe(`wpkh(${auxKeyRoot0}/0/0)`);
    expect(
      getOnChainBackupDescriptor({ signer: auxSigner, network, index: 0 })
    ).toBe(`wpkh(${auxKeyRoot0}/1/0)`);
    expect(
      getVaultIdentity({ signer: auxSigner, networkId, index: 0 }).vaultPath
    ).toBe("m/84'/1'/0'/1/0");
    await expect(
      discoverOnChainReserveAccount({
        discovery: freshDiscovery,
        getAccountKeyRoot: account =>
          getReserveKeyRootFromMnemonic({
            mnemonic: auxMnemonic,
            network,
            account
          }),
        network,
        startAccount: AUXILIARY_SOFTWARE_RESERVE_ACCOUNT
      })
    ).resolves.toEqual({
      account: 0,
      reserveKeyRoot: auxKeyRoot0,
      hasExistingVaults: false
    });
  });

  test('discovers multi-account Ledger profiles, flags reserve accounts non-selectable, and supports choosing account 1 or + New account', async () => {
    const mnemonic = fixtures.edge2edge.MNEMONIC;
    const getAccountKeyRoot = (account: number) =>
      getReserveKeyRootFromMnemonic({ mnemonic, network, account });
    const keyRoot0 = getAccountKeyRoot(0);
    const keyRoot1 = getAccountKeyRoot(1);
    const keyRoot2 = getAccountKeyRoot(2);
    const keyRoot3 = getAccountKeyRoot(3);

    // Case A: Single active account 0' (0.01234 BTC), 1' empty -> pre-reads 2' for "+ New account"
    const singleAcctDiscovery = {
      fetch: jest.fn(async () => undefined),
      getHistory: jest.fn(() => []),
      getNextIndex: jest.fn(({ descriptor }: { descriptor: string }) =>
        descriptor === getReserveAccountExternalDescriptor(keyRoot0) ? 1 : 0
      ),
      getUtxosAndBalance: jest.fn(() => ({
        utxos: [],
        balance: BigInt(1_234_000)
      }))
    } as unknown as DiscoveryInstance;
    const singleResult = await discoverHardwareStandardAccounts({
      discovery: singleAcctDiscovery,
      getAccountKeyRoot,
      network
    });
    expect(
      singleResult.accounts.map(a => [a.account, a.role, a.balance])
    ).toEqual([
      [0, 'user', 1_234_000],
      [1, 'empty', 0]
    ]);
    expect(singleResult.fallbackReserveForNewAccount?.account).toBe(2);
    expect(
      resolveHardwareAccountSelection({
        discoveryResult: singleResult,
        selectedAccount: 0
      })
    ).toEqual({
      account: getReserveAccountExternalDescriptor(keyRoot0),
      reserveKeyRoot: keyRoot1,
      reserveAccountIndex: 1
    });
    expect(
      resolveHardwareAccountSelection({
        discoveryResult: singleResult,
        selectedAccount: 1
      })
    ).toEqual({
      account: getReserveAccountExternalDescriptor(keyRoot1),
      reserveKeyRoot: keyRoot2,
      reserveAccountIndex: 2
    });

    // Case B: 0' user (0.5 BTC), 1' user (0.12 BTC), 2' Rewind Reserve (REW v1 at /1/0), 3' empty
    const acct2BackupOut = new Output({
      descriptor: `wpkh(${keyRoot2}/1/0)`,
      network
    });
    const fakeVaultTx = new Transaction();
    fakeVaultTx.version = 3;
    fakeVaultTx.addInput(new Uint8Array(32).fill(7), 0);
    fakeVaultTx.addOutput(acct2BackupOut.getScriptPubKey(), BigInt(1_000));
    const fakeBackupTx = new Transaction();
    fakeBackupTx.version = 3;
    fakeBackupTx.addInput(fakeVaultTx.getHash(), 0);
    fakeBackupTx.addOutput(
      payments.embed({
        data: [Uint8Array.from([0x52, 0x45, 0x57, 0x01, 0x11, 0x22])]
      }).output!,
      BigInt(0)
    );
    const multiDiscovery = {
      fetch: jest.fn(async () => undefined),
      getHistory: jest.fn(
        ({ descriptor, index }: { descriptor: string; index?: number }) =>
          descriptor === `wpkh(${keyRoot2}/1/*)` && index === 0
            ? [
                { txHex: fakeVaultTx.toHex(), blockHeight: 1 },
                { txHex: fakeBackupTx.toHex(), blockHeight: 1 }
              ]
            : []
      ),
      getNextIndex: jest.fn(({ descriptor }: { descriptor: string }) =>
        descriptor === getReserveAccountExternalDescriptor(keyRoot0) ||
        descriptor === getReserveAccountExternalDescriptor(keyRoot1)
          ? 1
          : 0
      ),
      getUtxosAndBalance: jest.fn(
        ({ descriptors }: { descriptors: string[] }) => ({
          utxos: [],
          balance:
            descriptors[0] === getReserveAccountExternalDescriptor(keyRoot0)
              ? BigInt(50_000_000)
              : BigInt(12_000_000)
        })
      )
    } as unknown as DiscoveryInstance;

    const multiResult = await discoverHardwareStandardAccounts({
      discovery: multiDiscovery,
      getAccountKeyRoot,
      network
    });
    expect(
      multiResult.accounts.map(a => [a.account, a.role, a.balance])
    ).toEqual([
      [0, 'user', 50_000_000],
      [1, 'user', 12_000_000],
      [2, 'reserve', 0],
      [3, 'empty', 0]
    ]);
    expect(multiResult.existingReserveAccount?.account).toBe(2);
    expect(multiResult.multipleReserveAccountsDetected).toBe(false);

    // User picks account 1 (keeping 0' for something else) -> reserve is automatically 2'
    expect(
      resolveHardwareAccountSelection({
        discoveryResult: multiResult,
        selectedAccount: 1
      })
    ).toEqual({
      account: getReserveAccountExternalDescriptor(keyRoot1),
      reserveKeyRoot: keyRoot2,
      reserveAccountIndex: 2
    });
    // User picks + New account (3') -> reserve is still existing 2'
    expect(
      resolveHardwareAccountSelection({
        discoveryResult: multiResult,
        selectedAccount: 3
      })
    ).toEqual({
      account: getReserveAccountExternalDescriptor(keyRoot3),
      reserveKeyRoot: keyRoot2,
      reserveAccountIndex: 2
    });
    // Selecting reserve account 2' as primary hot account is rejected
    expect(() =>
      resolveHardwareAccountSelection({
        discoveryResult: multiResult,
        selectedAccount: 2
      })
    ).toThrow(/reserved/i);
  });

  test('generalized hardware onboarding works across vendors and external-aux reserve mode (e.g. BitBox02 + aux software wallet)', async () => {
    const hwMnemonic = fixtures.edge2edge.MNEMONIC;
    const hwMaster = getMasterNode(hwMnemonic, network);
    const hwFp = toHex(hwMaster.fingerprint);
    const auxMnemonic = fixtures.edge2edge.COLD_MNEMONIC;
    const auxKeyRoot0 = getReserveKeyRootFromMnemonic({
      mnemonic: auxMnemonic,
      network,
      account: AUXILIARY_SOFTWARE_RESERVE_ACCOUNT
    });
    const hwKeyRoot0 = getReserveKeyRootFromMnemonic({
      mnemonic: hwMnemonic,
      network,
      account: 0
    });
    const hwKeyRoot1 = getReserveKeyRootFromMnemonic({
      mnemonic: hwMnemonic,
      network,
      account: 1
    });

    const requestedPaths: string[] = [];
    const mockReader = {
      getMasterFingerprint: async () => hwFp.toUpperCase(),
      getXpub: async (originPath: string) => {
        requestedPaths.push(originPath);
        return hwMaster.derivePath(`m${originPath}`).neutered().toBase58();
      }
    };

    // 1. Offline fallback in same-device mode (Ledger / Thunder Den / Jade): reads policy, 0' and reserve 1'
    const offlineSameDevice = await readHardwareOnboardingProfile({
      network,
      reader: mockReader
    });
    expect(offlineSameDevice.offlineFallback).toBe(true);
    expect(offlineSameDevice.reserveMode).toBe('same-device');
    expect(offlineSameDevice.masterFingerprint).toBe(hwFp);
    expect(
      offlineSameDevice.discoveryResult.accounts.map(a => a.account)
    ).toEqual([0]);
    expect(
      offlineSameDevice.discoveryResult.fallbackReserveForNewAccount?.account
    ).toBe(1);
    expect(
      resolveHardwareOnboardingSelection({
        profile: offlineSameDevice,
        selectedAccount: 0
      })
    ).toEqual({
      masterFingerprint: hwFp,
      vaultPolicyKeyRoot: offlineSameDevice.vaultPolicyKeyRoot,
      account: getReserveAccountExternalDescriptor(hwKeyRoot0),
      reserveKeyRoot: hwKeyRoot1,
      reserveAccountIndex: 1
    });

    // 2. Offline fallback in external-aux mode (BitBox02 + auxiliary software reserve):
    // reads policy + 0' only (never probes an extra reserve account 1' on the HWW)
    requestedPaths.length = 0;
    const offlineExternalAux = await readHardwareOnboardingProfile({
      network,
      reader: mockReader,
      reserveMode: 'external-aux'
    });
    expect(offlineExternalAux.offlineFallback).toBe(true);
    expect(offlineExternalAux.reserveMode).toBe('external-aux');
    expect(requestedPaths).toEqual([
      getVaultPolicyOriginPath(network),
      getReserveAccountPath(network, 0)
    ]);
    expect(
      offlineExternalAux.discoveryResult.fallbackReserveForNewAccount
    ).toBeUndefined();
    expect(
      resolveHardwareOnboardingSelection({
        profile: offlineExternalAux,
        selectedAccount: 0,
        externalReserve: {
          keyRoot: auxKeyRoot0,
          account: AUXILIARY_SOFTWARE_RESERVE_ACCOUNT
        }
      })
    ).toEqual({
      masterFingerprint: hwFp,
      vaultPolicyKeyRoot: offlineExternalAux.vaultPolicyKeyRoot,
      account: getReserveAccountExternalDescriptor(hwKeyRoot0),
      reserveKeyRoot: auxKeyRoot0,
      reserveAccountIndex: 0
    });

    // 3. Online multi-account discovery in external-aux mode: account 0' active, 1' empty ->
    // stops at 1' without probing 2', and allows pairing either 0' or + New account (1') with aux 0'
    requestedPaths.length = 0;
    const auxDiscovery = {
      fetch: jest.fn(async () => undefined),
      getHistory: jest.fn(() => []),
      getNextIndex: jest.fn(({ descriptor }: { descriptor: string }) =>
        descriptor === getReserveAccountExternalDescriptor(hwKeyRoot0) ? 1 : 0
      ),
      getUtxosAndBalance: jest.fn(() => ({
        utxos: [],
        balance: BigInt(2_500_000)
      }))
    } as unknown as DiscoveryInstance;
    const onlineExternalAux = await readHardwareOnboardingProfile({
      network,
      reader: mockReader,
      reserveMode: 'external-aux',
      discoverAccounts: getAccountKeyRoot =>
        discoverHardwareStandardAccounts({
          discovery: auxDiscovery,
          getAccountKeyRoot,
          network,
          reserveMode: 'external-aux'
        })
    });
    expect(onlineExternalAux.offlineFallback).toBe(false);
    expect(requestedPaths).toEqual([
      getVaultPolicyOriginPath(network),
      getReserveAccountPath(network, 0),
      getReserveAccountPath(network, 1)
    ]);
    expect(
      onlineExternalAux.discoveryResult.accounts.map(a => [
        a.account,
        a.role,
        a.balance
      ])
    ).toEqual([
      [0, 'user', 2_500_000],
      [1, 'empty', 0]
    ]);
    expect(
      onlineExternalAux.discoveryResult.fallbackReserveForNewAccount
    ).toBeUndefined();
    expect(
      resolveHardwareOnboardingSelection({
        profile: onlineExternalAux,
        selectedAccount: 1,
        externalReserve: {
          keyRoot: auxKeyRoot0,
          account: AUXILIARY_SOFTWARE_RESERVE_ACCOUNT
        }
      })
    ).toEqual({
      masterFingerprint: hwFp,
      vaultPolicyKeyRoot: onlineExternalAux.vaultPolicyKeyRoot,
      account: getReserveAccountExternalDescriptor(hwKeyRoot1),
      reserveKeyRoot: auxKeyRoot0,
      reserveAccountIndex: 0
    });
    // Guard against accidentally pairing the exact same keyRoot as both hot account and external reserve
    expect(() =>
      resolveHardwareOnboardingSelection({
        profile: onlineExternalAux,
        selectedAccount: 0,
        externalReserve: { keyRoot: hwKeyRoot0, account: 0 }
      })
    ).toThrow(/cannot be the same/i);
  });

  test('detects duplicate hardware accounts per network/fingerprint/descriptor', () => {
    const hwMnemonic = fixtures.edge2edge.MNEMONIC;
    const hwFp = toHex(getMasterNode(hwMnemonic, network).fingerprint);
    const keyRoot0 = getReserveKeyRootFromMnemonic({
      mnemonic: hwMnemonic,
      network,
      account: 0
    });
    const keyRoot1 = getReserveKeyRootFromMnemonic({
      mnemonic: hwMnemonic,
      network,
      account: 1
    });
    const desc0 = getReserveAccountExternalDescriptor(keyRoot0);
    const desc1 = getReserveAccountExternalDescriptor(keyRoot1);

    const existing = [
      {
        walletId: 3,
        walletName: 'Ledger',
        networkId: 'REGTEST' as const,
        masterFingerprint: hwFp,
        account: desc0
      }
    ];

    expect(
      findDuplicateHardwareAccount({
        existingAccounts: existing,
        networkId: 'REGTEST',
        masterFingerprint: hwFp.toUpperCase(),
        accountDescriptor: desc0
      })
    ).toEqual(existing[0]);

    // Different account index, different network, or different fingerprint is not a duplicate
    expect(
      findDuplicateHardwareAccount({
        existingAccounts: existing,
        networkId: 'REGTEST',
        masterFingerprint: hwFp,
        accountDescriptor: desc1
      })
    ).toBeUndefined();
    expect(
      findDuplicateHardwareAccount({
        existingAccounts: existing,
        networkId: 'BITCOIN',
        masterFingerprint: hwFp,
        accountDescriptor: desc0
      })
    ).toBeUndefined();
    expect(
      findDuplicateHardwareAccount({
        existingAccounts: existing,
        networkId: 'REGTEST',
        masterFingerprint: 'deadbeef',
        accountDescriptor: desc0
      })
    ).toBeUndefined();
  });

  test('resumes partial hardware vault broadcasts without re-signing', async () => {
    expect(getPendingHardwareVaultStorageKey(12)).toBe(
      'PENDING_HARDWARE_VAULT_12'
    );

    const fundingTx = new Transaction();
    fundingTx.version = 3;
    fundingTx.addInput(new Uint8Array(32).fill(1), 0);
    fundingTx.addOutput(new Uint8Array([0x51, 0x02, 0x4e, 0x73]), BigInt(1000));
    const backupTx = new Transaction();
    backupTx.version = 3;
    backupTx.addInput(fundingTx.getHash(), 0);
    backupTx.addOutput(
      payments.embed({ data: [Uint8Array.from([0x52, 0x45, 0x57, 0x01])] })
        .output!,
      BigInt(0)
    );
    const vault = { vaultTxHex: fundingTx.toHex() };
    const backupTxHex = backupTx.toHex();
    const fundingTxId = fundingTx.getId();
    const backupTxId = backupTx.getId();

    // 1. Clean package broadcast
    const pushTxPackageOk = jest.fn(async () => undefined);
    const pushTxUnused = jest.fn(async () => undefined);
    await expect(
      broadcastOrResumeVaultPackage({
        vault,
        backupTxHex,
        pushTxPackage: pushTxPackageOk,
        pushTx: pushTxUnused,
        fetchTx: async () => undefined
      })
    ).resolves.toBe('package');
    expect(pushTxPackageOk).toHaveBeenCalledTimes(1);
    expect(pushTxUnused).not.toHaveBeenCalled();

    // 2. Partial failure: funding already visible on-chain/mempool, backup missing -> broadcasts backup only
    const pushTxBackup = jest.fn(async () => undefined);
    await expect(
      broadcastOrResumeVaultPackage({
        vault,
        backupTxHex,
        pushTxPackage: async () => {
          throw new Error('txn-already-in-mempool');
        },
        pushTx: pushTxBackup,
        fetchTx: async txId =>
          txId === fundingTxId ? vault.vaultTxHex : undefined
      })
    ).resolves.toBe('backup-only');
    expect(pushTxBackup).toHaveBeenCalledWith(backupTxHex);

    // 3. Both already confirmed/in-mempool -> succeeds without re-pushing
    const pushTxNone = jest.fn(async () => undefined);
    await expect(
      broadcastOrResumeVaultPackage({
        vault,
        backupTxHex,
        pushTxPackage: async () => {
          throw new Error('missing-inputs');
        },
        pushTx: pushTxNone,
        fetchTx: async txId =>
          txId === fundingTxId
            ? vault.vaultTxHex
            : txId === backupTxId
              ? backupTxHex
              : undefined
      })
    ).resolves.toBe('already-broadcast');
    expect(pushTxNone).not.toHaveBeenCalled();

    // 4. Neither visible -> rethrows original package broadcast error
    await expect(
      broadcastOrResumeVaultPackage({
        vault,
        backupTxHex,
        pushTxPackage: async () => {
          throw new Error('network timeout');
        },
        pushTx: pushTxNone,
        fetchTx: async () => undefined
      })
    ).rejects.toThrow('network timeout');
  });

  test('signs rescue P2A CPFP acceleration child via hardware signPsbt callback', async () => {
    const { masterNode, hardwareSigner } = buildSameSeedSigners();
    const fundingTx = new Transaction();
    fundingTx.version = 3;
    fundingTx.addInput(new Uint8Array(32).fill(9), 0);
    const feeInputOutput = new Output({
      descriptor: hardwareSigner.account,
      index: 0,
      network
    });
    fundingTx.addOutput(feeInputOutput.getScriptPubKey(), BigInt(100_000));

    // Build a v3 rescue parent carrying a 241-sat P2A anchor at vout 1
    const rescueParent = new Transaction();
    rescueParent.version = 3;
    rescueParent.addInput(new Uint8Array(32).fill(8), 0);
    rescueParent.addOutput(feeInputOutput.getScriptPubKey(), BigInt(45_000));
    rescueParent.addOutput(
      Uint8Array.from([0x51, 0x02, 0x4e, 0x73]),
      BigInt(241)
    );

    const changeOutput = new Output({
      descriptor: hardwareSigner.account.replace(/\/0\/\*/g, '/1/*'),
      index: 0,
      network
    });

    const hardwareSignSpy = jest.fn(async (psbt: Psbt) => {
      descriptorSigners.signBIP32({ psbt, masterNode });
    });

    const childTxHex = await createCpfpChildTxHex({
      parentTxHex: rescueParent.toHex(),
      parentFee: 15_200,
      targetPackageFeeRate: 150,
      utxosData: [
        {
          tx: fundingTx,
          txHex: fundingTx.toHex(),
          vout: 0,
          output: feeInputOutput
        }
      ],
      changeOutput,
      signer: hardwareSigner,
      network,
      signPsbt: hardwareSignSpy
    });
    expect(hardwareSignSpy).toHaveBeenCalledTimes(1);
    expect(childTxHex).toBeTruthy();
    const childTx = Transaction.fromHex(childTxHex!);
    expect(childTx.version).toBe(3);
    expect(childTx.ins).toHaveLength(2);
  });

  test('attaches BIP32 derivation only to internal change outputs in vault funding, CPFP, and regular sends', async () => {
    const { masterNode, hardwareSigner } = buildSameSeedSigners();
    const fundingInputOutput = new Output({
      descriptor: hardwareSigner.account,
      index: 0,
      network
    });
    const fundingTx = new Transaction();
    fundingTx.version = 2;
    fundingTx.addInput(new Uint8Array(32).fill(4), 0);
    fundingTx.addOutput(fundingInputOutput.getScriptPubKey(), BigInt(500_000));

    const utxosData = [
      {
        tx: fundingTx,
        txHex: fundingTx.toHex(),
        vout: 0,
        output: fundingInputOutput
      }
    ];
    const changeDescriptor = hardwareSigner.account.replace(/\/0\/\*/g, '/1/*');
    const changeDescriptorWithIndex = {
      descriptor: changeDescriptor,
      index: 3
    };
    const changeOutput = new Output({
      ...changeDescriptorWithIndex,
      network
    });
    const changeScriptHex = toHex(changeOutput.getScriptPubKey());

    // 1. Vault creation funding PSBT: only change output gets bip32Derivation
    let capturedVaultPsbt: Psbt | undefined;
    const unvaultKeyExpression = await createUnvaultKeyExpression({
      signer: hardwareSigner,
      network
    });
    const randomSigner = await getRandomSigner(networkId);
    const coldAddress = await createColdAddress(
      fixtures.edge2edge.COLD_MNEMONIC,
      network
    );
    const vaultRes = await createVault({
      vaultedAmount: BigInt(100_000),
      unvaultKeyExpression,
      packageFeeRate: 2,
      backupTxVsize: 350,
      presignedTriggerFeeRate: 0,
      presignedRescueFeeRate: PRESIGNED_RESCUE_FEERATE,
      maxTriggerFeeRate: MAX_TRIGGER_FEERATE,
      utxosData,
      coinControl: false,
      signer: hardwareSigner,
      randomSigner,
      coldAddress,
      lockBlocks: 144,
      changeDescriptorWithIndex,
      vaultIndex: 0,
      vaultMode: 'P2A_TRUC',
      shiftFeesToBackupTx: true,
      networkId,
      signVaultPsbt: async psbt => {
        capturedVaultPsbt = psbt;
        descriptorSigners.signBIP32({ psbt, masterNode });
      }
    });
    expect(typeof vaultRes).toBe('object');
    expect(capturedVaultPsbt).toBeDefined();
    const vaultOutCount = capturedVaultPsbt!.txOutputs.length;
    expect(vaultOutCount).toBe(4);
    for (let i = 0; i < vaultOutCount; i++) {
      const outScriptHex = toHex(capturedVaultPsbt!.txOutputs[i]!.script);
      const deriv = capturedVaultPsbt!.data.outputs[i]?.bip32Derivation;
      if (outScriptHex === changeScriptHex) {
        expect(deriv).toHaveLength(1);
        expect(toHex(deriv![0]!.masterFingerprint)).toBe(
          hardwareSigner.masterFingerprint
        );
        expect(deriv![0]!.path).toBe("m/84'/1'/0'/1/3");
      } else {
        expect(deriv).toBeUndefined();
      }
    }

    // 2. CPFP child PSBT: change output gets bip32Derivation
    let capturedCpfpPsbt: Psbt | undefined;
    const rescueParent = new Transaction();
    rescueParent.version = 3;
    rescueParent.addInput(new Uint8Array(32).fill(5), 0);
    rescueParent.addOutput(
      fundingInputOutput.getScriptPubKey(),
      BigInt(50_000)
    );
    rescueParent.addOutput(
      Uint8Array.from([0x51, 0x02, 0x4e, 0x73]),
      BigInt(241)
    );
    const childHex = await createCpfpChildTxHex({
      parentTxHex: rescueParent.toHex(),
      parentFee: 15_200,
      targetPackageFeeRate: 150,
      utxosData,
      changeOutput,
      signer: hardwareSigner,
      network,
      signPsbt: async psbt => {
        capturedCpfpPsbt = psbt;
        descriptorSigners.signBIP32({ psbt, masterNode });
      }
    });
    expect(childHex).toBeTruthy();
    expect(capturedCpfpPsbt!.data.outputs[0]?.bip32Derivation).toHaveLength(1);
    expect(capturedCpfpPsbt!.data.outputs[0]!.bip32Derivation![0]!.path).toBe(
      "m/84'/1'/0'/1/3"
    );

    // 3. Regular send PSBT: recipient has no derivation, change has bip32Derivation
    let capturedSendPsbt: Psbt | undefined;
    const sendRes = await calculateTx({
      utxosData,
      coinControl: false,
      address: coldAddress,
      feeRate: 2,
      amount: 50_000,
      network,
      changeOutput,
      signer: hardwareSigner,
      signPsbt: async psbt => {
        capturedSendPsbt = psbt;
        descriptorSigners.signBIP32({ psbt, masterNode });
      }
    });
    expect(sendRes).not.toBeNull();
    expect(capturedSendPsbt!.txOutputs).toHaveLength(2);
    for (let i = 0; i < capturedSendPsbt!.txOutputs.length; i++) {
      const outScriptHex = toHex(capturedSendPsbt!.txOutputs[i]!.script);
      const deriv = capturedSendPsbt!.data.outputs[i]?.bip32Derivation;
      if (outScriptHex === changeScriptHex) {
        expect(deriv).toHaveLength(1);
        expect(deriv![0]!.path).toBe("m/84'/1'/0'/1/3");
      } else {
        expect(deriv).toBeUndefined();
      }
    }
  });

  test('classifies and formats Ledger APDU, app version, wrong device, and transport errors', () => {
    const t = (key: string, params?: Record<string, string>) =>
      params ? `${key}:${JSON.stringify(params)}` : key;

    expect(classifyHardwareError({ statusCode: 0x6985 })).toEqual({
      kind: 'userRejected'
    });
    expect(isHardwareUserRejection({ statusCode: 0x6985 })).toBe(true);
    expect(
      formatHardwareErrorMessage({
        error: { statusCode: 0x6985 },
        t,
        rejectionKey: 'hardwareWallet.addressVerificationDeclined'
      })
    ).toBe('hardwareWallet.addressVerificationDeclined');

    for (const lockedErr of [
      { statusCode: 0x5515 },
      { statusCode: 0x6982 },
      Object.assign(new Error('Locked'), { name: 'LockedDeviceError' })
    ]) {
      expect(classifyHardwareError(lockedErr)).toEqual({
        kind: 'deviceLocked'
      });
      expect(formatHardwareErrorMessage({ error: lockedErr, t })).toBe(
        'hardwareWallet.deviceLocked'
      );
    }

    expect(classifyHardwareError({ statusCode: 0x6e00 })).toEqual({
      kind: 'appNotOpen'
    });
    expect(classifyHardwareError({ statusCode: 0x6d00 })).toEqual({
      kind: 'appNotOpen'
    });
    expect(
      formatHardwareErrorMessage({
        error: { statusCode: 0x6e00 },
        t,
        networkId: 'BITCOIN'
      })
    ).toBe('hardwareWallet.appNotOpen:{"appName":"Bitcoin"}');
    expect(
      formatHardwareErrorMessage({
        error: new Error('Open the Bitcoin Test app and try again'),
        t,
        networkId: 'REGTEST'
      })
    ).toBe('hardwareWallet.appNotOpen:{"appName":"Bitcoin Test"}');

    const outdatedErr = new Error(
      'Error: please upgrade Bitcoin to version 2.6.0'
    );
    expect(classifyHardwareError(outdatedErr)).toEqual({
      kind: 'appOutdated',
      appName: 'Bitcoin',
      minVersion: '2.6.0'
    });
    expect(formatHardwareErrorMessage({ error: outdatedErr, t })).toBe(
      'hardwareWallet.appOutdated:{"appName":"Bitcoin","minVersion":"2.6.0"}'
    );

    const wrongDeviceErr = new Error(
      'The connected Ledger does not match this wallet'
    );
    expect(classifyHardwareError(wrongDeviceErr)).toEqual({
      kind: 'wrongDevice'
    });
    expect(formatHardwareErrorMessage({ error: wrongDeviceErr, t })).toBe(
      'hardwareWallet.wrongDevice'
    );

    for (const disconnectedErr of [
      Object.assign(new Error('Device unplugged'), {
        name: 'DisconnectedDeviceDuringOperation'
      }),
      Object.assign(new Error('Cancelled'), {
        id: 'TransportOpenUserCancelled'
      }),
      new Error('Network request failed')
    ]) {
      expect(classifyHardwareError(disconnectedErr)).toEqual({
        kind: 'disconnected'
      });
      expect(formatHardwareErrorMessage({ error: disconnectedErr, t })).toBe(
        'hardwareWallet.deviceDisconnected'
      );
    }

    const unknownErr = new Error('Something completely different');
    expect(classifyHardwareError(unknownErr)).toEqual({ kind: 'unknown' });
    expect(formatHardwareErrorMessage({ error: unknownErr, t })).toBe(
      'Something completely different'
    );
  });
});
