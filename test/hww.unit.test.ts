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
  extractOpReturnPayload,
  fetchOnChainVaults,
  getOnChainBackupDescriptor
} from '../dist/src/app/lib/backup/onchain';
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
  getRecoverySecretOriginPath,
  getTriggerReserveAccountPath,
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
  const reserveOriginPath = getTriggerReserveAccountPath(network);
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
    expect(hwIdentity.vaultPath).toBe("m/84'/1'/1073'/1/2");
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
      expect(hwRestored[vault.vaultId]).toEqual(vault);
    } finally {
      wipeBytes(recoverySecret);
    }
  });
});
