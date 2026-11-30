// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import { RegtestUtils } from 'regtest-client';
import { generateMnemonic } from 'bip39';
import { networks, Psbt, Transaction } from 'bitcoinjs-lib';
import { toHex } from 'uint8array-tools';
import * as secp256k1 from '@bitcoinerlab/secp256k1';
import {
  DescriptorsFactory,
  scriptExpressions,
  signers as descriptorSigners
} from '@bitcoinerlab/descriptors';
import { EsploraExplorer } from '@bitcoinerlab/explorer';
import { DiscoveryFactory } from '@bitcoinerlab/discovery';

import {
  countUnrecoveredOnChainBackups,
  createOnChainBackupTx,
  discoverHardwareStandardAccounts,
  fetchOnChainVaults,
  resolveHardwareAccountSelection
} from '../dist/src/app/lib/backup/onchain';
import {
  deriveRecoverySecretFromXpub,
  wipeBytes
} from '../dist/src/app/lib/backup/recoverySecret';
import { getReserveKeyRootFromMnemonic } from '../dist/src/app/lib/backup/reserveAccount';
import { getVaultIdentity } from '../dist/src/app/lib/backup/vaultIdentity';
import {
  getRecoverySecretOriginPath,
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
import { getOpReturnBackupTxVbytes } from '../dist/src/app/lib/vaultSizes';
import {
  createCpfpChildTxHex,
  createVault,
  getRandomSigner,
  type Vault
} from '../dist/src/app/lib/vaults';
import {
  getTriggerReserveDescriptorForVaultIndex,
  getTriggerReserveOutput
} from '../dist/src/app/lib/p2aReserve';
import { LEDGER, type HardwareSigner } from '../dist/src/app/lib/wallets';

const { Output } = DescriptorsFactory(secp256k1);
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const regtestServerPort = process.env['REGTEST_SERVER_PORT'] || '8080';
const regtestUtils = new RegtestUtils({
  APIURL: `http://127.0.0.1:${regtestServerPort}/1`
});

describe('E2E Regtest: Hardware Wallet Vault Lifecycle', () => {
  const network = networks.regtest;
  const networkId = 'REGTEST' as const;
  const esploraPort = process.env['ESPLORA_PORT'] || '3002';
  const esploraUrl = `http://127.0.0.1:${esploraPort}`;
  const LOCK_BLOCKS = 2;
  const VAULTED_AMOUNT = 100_000;
  const FAUCET_AMOUNT = 500_000;

  // Fresh mnemonic per run keeps the regtest suite idempotent across persistent containers
  const HWW_MNEMONIC = generateMnemonic();
  const COLD_MNEMONIC =
    'legal winner thank year wave sausage worth useful legal winner thank yellow';

  const masterNode = getMasterNode(HWW_MNEMONIC, network);
  const masterFingerprint = toHex(masterNode.fingerprint);
  const vaultPolicyOriginPath = getVaultPolicyOriginPath(network);
  const vaultPolicyXpub = masterNode
    .derivePath(`m${vaultPolicyOriginPath}`)
    .neutered()
    .toBase58();
  const vaultPolicyKeyRoot = `[${masterFingerprint}${vaultPolicyOriginPath}]${vaultPolicyXpub}`;

  const recoveryOriginPath = getRecoverySecretOriginPath(network);
  const recoveryXpub = masterNode
    .derivePath(`m${recoveryOriginPath}`)
    .neutered()
    .toBase58();

  const explorer = new EsploraExplorer({ url: esploraUrl });
  const { Discovery } = DiscoveryFactory(explorer, network);
  const discovery = new Discovery();

  const waitForTxOnEsplora = async (txId: string, timeoutMs = 15000) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`${esploraUrl}/tx/${txId}/status`);
        if (res.ok) {
          const status = (await res.json()) as { confirmed?: boolean };
          if (status.confirmed) return;
        }
      } catch {
        // Retry until Esplora indexes the mined block
      }
      await sleep(300);
    }
    throw new Error(`Timed out waiting for confirmed tx ${txId} on Esplora`);
  };

  const waitForAddressUtxo = async (address: string, timeoutMs = 15000) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`${esploraUrl}/address/${address}/utxo`);
        if (res.ok) {
          const utxos = (await res.json()) as Array<{
            status?: { confirmed?: boolean };
          }>;
          if (utxos.some(u => u.status?.confirmed)) return;
        }
      } catch {
        // Retry until Esplora indexes the address UTXO
      }
      await sleep(300);
    }
    throw new Error(`Timed out waiting for confirmed UTXO on ${address}`);
  };

  let hardwareSigner: HardwareSigner;
  let vault: Vault;
  let backupTxHex: string;

  test('onboards HWW account, creates & broadcasts vault + 4-chunk OP_RETURN backup, recovers fresh, triggers + CPFP, enforces CSV, and completes delayed spend', async () => {
    const recoverySecret = deriveRecoverySecretFromXpub({
      xpub: recoveryXpub,
      network,
      networkId
    });
    try {
      // 1. Discover standard BIP84 accounts silently & pick primary + reserve
      const discoveryResult = await discoverHardwareStandardAccounts({
        discovery,
        getAccountKeyRoot: account =>
          getReserveKeyRootFromMnemonic({
            mnemonic: HWW_MNEMONIC,
            network,
            account
          }),
        network,
        gapLimit: 5
      });
      const selection = resolveHardwareAccountSelection({
        discoveryResult,
        selectedAccount: 0
      });
      hardwareSigner = {
        type: LEDGER,
        masterFingerprint,
        account: selection.account,
        reserveKeyRoot: selection.reserveKeyRoot,
        vaultPolicyKeyRoot,
        ledgerPolicies: []
      };

      // 2. Fund account 0' external address via regtest faucet
      const receiveOutput = new Output({
        descriptor: hardwareSigner.account,
        index: 0,
        network
      });
      const faucetResult = await regtestUtils.faucet(
        receiveOutput.getAddress(),
        FAUCET_AMOUNT
      );
      await regtestUtils.mine(1);
      await waitForTxOnEsplora(faucetResult.txId);
      await waitForAddressUtxo(receiveOutput.getAddress());

      const internalDescriptor = hardwareSigner.account.replace(
        /\/0\/\*/g,
        '/1/*'
      );
      await discovery.fetch({
        descriptors: [hardwareSigner.account, internalDescriptor],
        gapLimit: 5
      });
      const { utxos, txoMap } = discovery.getUtxosAndBalance({
        descriptors: [hardwareSigner.account, internalDescriptor]
      });
      expect(utxos.length).toBeGreaterThanOrEqual(1);

      const utxosData = utxos.map(txo => {
        const [txId, strVout] = txo.split(':');
        const vout = Number(strVout);
        const indexed = txoMap[txo]!;
        const sep = indexed.lastIndexOf('~');
        const descriptor = indexed.slice(0, sep);
        const index = Number(indexed.slice(sep + 1));
        return {
          tx: discovery.getTransaction({ txId: txId! }),
          txHex: discovery.getTxHex({ txId: txId! }),
          vout,
          output: new Output({ descriptor, index, network })
        };
      });

      // 3. Create & hardware-sign vault (P2A_NON_TRUC v2 works on all regtest nodes)
      const vaultMode = 'P2A_NON_TRUC' as const;
      const nextVaultIndex = 0;
      const vaultIdentity = getVaultIdentity({
        signer: hardwareSigner,
        networkId,
        index: nextVaultIndex
      });
      const unvaultKeyExpression = await createUnvaultKeyExpression({
        signer: hardwareSigner,
        network
      });
      const coldAddress = await createColdAddress(COLD_MNEMONIC, network);
      const randomSigner = await getRandomSigner(networkId);
      const changeDescriptorWithIndex = {
        descriptor: internalDescriptor,
        index: 0
      };
      const changeScriptHex = toHex(
        new Output({ ...changeDescriptorWithIndex, network }).getScriptPubKey()
      );
      const backupTxVsize = Math.max(
        ...getOpReturnBackupTxVbytes([80, 80, 80, 17])
      );

      let sawSilentChangeDerivation = false;
      const created = await createVault({
        vaultedAmount: BigInt(VAULTED_AMOUNT),
        unvaultKeyExpression,
        packageFeeRate: 2,
        backupTxVsize,
        presignedTriggerFeeRate: getPresignedTriggerFeeRate(vaultMode),
        presignedRescueFeeRate: PRESIGNED_RESCUE_FEERATE,
        maxTriggerFeeRate: MAX_TRIGGER_FEERATE,
        utxosData,
        coinControl: false,
        signer: hardwareSigner,
        randomSigner,
        coldAddress,
        lockBlocks: LOCK_BLOCKS,
        changeDescriptorWithIndex,
        vaultIndex: nextVaultIndex,
        vaultMode,
        shiftFeesToBackupTx: true,
        networkId,
        signVaultPsbt: async psbt => {
          // Confirm change output carries BIP32 derivation for Ledger silent change
          const changeIdx = psbt.txOutputs.findIndex(
            out => toHex(out.script) === changeScriptHex
          );
          expect(changeIdx).toBeGreaterThanOrEqual(0);
          expect(psbt.data.outputs[changeIdx]?.bip32Derivation).toHaveLength(1);
          sawSilentChangeDerivation = true;
          descriptorSigners.signBIP32({ psbt, masterNode });
        }
      });
      expect(typeof created).toBe('object');
      if (typeof created === 'string') throw new Error(created);
      expect(sawSilentChangeDerivation).toBe(true);

      vault = {
        vaultId: vaultIdentity.vaultId,
        vaultPath: vaultIdentity.vaultPath,
        vaultedAmount: created.selectedVaultedAmount,
        vaultAddress: created.vaultAddress,
        triggerAddress: created.triggerAddress,
        coldAddress,
        lockBlocks: LOCK_BLOCKS,
        vaultTxHex: created.vaultTxHex,
        txMap: created.txMap,
        triggerMap: created.triggerMap,
        networkId,
        unvaultKey: unvaultKeyExpression,
        triggerDescriptor: created.triggerDescriptor,
        creationTime: created.creationTime
      };

      // 4. Create 4-chunk Ledger-compatible <=80B OP_RETURN backup tx
      backupTxHex = await createOnChainBackupTx({
        vault,
        signer: hardwareSigner,
        recoverySecret,
        maxOpReturnDataBytes: 80,
        signPsbt: async psbt => {
          descriptorSigners.signBIP32({ psbt, masterNode });
        }
      });
      const backupTx = Transaction.fromHex(backupTxHex);
      expect(backupTx.outs).toHaveLength(4);

      // Broadcast funding + backup txs and confirm them on regtest
      await explorer.push(vault.vaultTxHex);
      await explorer.push(backupTxHex);
      await regtestUtils.mine(1);
      await waitForTxOnEsplora(Transaction.fromHex(vault.vaultTxHex).getId());
      await waitForTxOnEsplora(backupTx.getId());

      // 5. Fresh-app watch-only detection + encrypted on-chain recovery
      const freshDiscovery = new Discovery();
      const unrecoveredCount = await countUnrecoveredOnChainBackups({
        discovery: freshDiscovery,
        signer: hardwareSigner,
        networkId,
        knownVaults: {}
      });
      expect(unrecoveredCount).toBe(1);

      const restoredVaults = await fetchOnChainVaults({
        discovery: freshDiscovery,
        signer: hardwareSigner,
        networkId,
        recoverySecret
      });
      const restored = restoredVaults[vault.vaultId];
      expect(restored).toBeDefined();
      expect(restored!.vaultTxHex).toBe(vault.vaultTxHex);
      expect(restored!.backupTxHex).toBe(backupTxHex);
      expect(restored!.triggerMap).toEqual(vault.triggerMap);
      expect(restored!.triggerDescriptor).toBe(vault.triggerDescriptor);

      // 6. Trigger unfreeze + CPFP child spending the P2A anchor & reserve UTXO
      const [triggerTxHex] = Object.keys(restored!.triggerMap);
      expect(triggerTxHex).toBeTruthy();
      const triggerFee = restored!.txMap[triggerTxHex!]!.fee;
      const triggerReserveDescriptor = getTriggerReserveDescriptorForVaultIndex(
        {
          signer: hardwareSigner,
          network,
          vaultIndex: nextVaultIndex
        }
      );
      const triggerReserveOutput = getTriggerReserveOutput({
        descriptor: triggerReserveDescriptor,
        network
      });
      const vaultTx = Transaction.fromHex(vault.vaultTxHex);
      const reserveVout = vaultTx.outs.findIndex(
        out =>
          toHex(out.script) === toHex(triggerReserveOutput.getScriptPubKey())
      );
      expect(reserveVout).toBeGreaterThanOrEqual(0);

      const reserveChangeOutput = new Output({
        descriptor: hardwareSigner.account,
        index: 1,
        network
      });
      const cpfpChildHex = await createCpfpChildTxHex({
        parentTxHex: triggerTxHex!,
        parentFee: triggerFee,
        targetPackageFeeRate: 10,
        utxosData: [
          {
            tx: vaultTx,
            txHex: vault.vaultTxHex,
            vout: reserveVout,
            output: triggerReserveOutput
          }
        ],
        changeOutput: reserveChangeOutput,
        signer: hardwareSigner,
        network,
        signPsbt: async psbt => {
          expect(psbt.data.outputs[0]?.bip32Derivation).toHaveLength(1);
          descriptorSigners.signBIP32({ psbt, masterNode });
        }
      });
      expect(cpfpChildHex).toBeTruthy();

      await explorer.push(triggerTxHex!);
      await explorer.push(cpfpChildHex!);
      await regtestUtils.mine(1);
      const triggerTxId = Transaction.fromHex(triggerTxHex!).getId();
      await waitForTxOnEsplora(triggerTxId);

      // 7. Spending trigger output before LOCK_BLOCKS must fail BIP68 check
      const unvaultPubKey = masterNode.derivePath(
        `m${vaultPolicyOriginPath}/0/0`
      ).publicKey;
      const triggerOutput = new Output({
        descriptor: restored!.triggerDescriptor,
        signersPubKeys: [unvaultPubKey],
        network
      });
      const triggerTx = Transaction.fromHex(triggerTxHex!);
      const destinationAddress = new Output({
        descriptor: scriptExpressions.wpkhBIP32({
          masterNode: getMasterNode(COLD_MNEMONIC, network),
          network,
          account: 0,
          change: 0,
          index: 1
        }),
        network
      }).getAddress();

      const delayedSend = await calculateTx({
        utxosData: [
          {
            tx: triggerTx,
            txHex: triggerTxHex!,
            vout: 0,
            output: triggerOutput
          }
        ],
        coinControl: true,
        address: destinationAddress,
        feeRate: 2,
        amount: 50_000,
        network,
        changeOutput: new Output({
          descriptor: internalDescriptor,
          index: 1,
          network
        }),
        signer: hardwareSigner,
        signPsbt: async (psbt: Psbt) => {
          expect(psbt.data.outputs[1]?.bip32Derivation).toHaveLength(1);
          descriptorSigners.signBIP32({ psbt, masterNode });
        }
      });
      expect(delayedSend).not.toBeNull();
      await expect(explorer.push(delayedSend!.txHex)).rejects.toThrow(
        /non-BIP68-final/
      );

      // 8. Mine remaining lockBlocks -> delayed Miniscript spend confirms!
      await regtestUtils.mine(LOCK_BLOCKS);
      await sleep(500);
      await expect(explorer.push(delayedSend!.txHex)).resolves.not.toThrow();
      await regtestUtils.mine(1);
      await waitForTxOnEsplora(Transaction.fromHex(delayedSend!.txHex).getId());
    } finally {
      wipeBytes(recoverySecret);
    }
  }, 60000);
});
