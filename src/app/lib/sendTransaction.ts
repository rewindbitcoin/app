// Copyright (C) 2025 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import moize from 'moize';
import { getOutputsWithValue, UtxosData } from './vaults';

import { OutputInstance, signers } from '@bitcoinerlab/descriptors';
import { ensureDescriptorsFactoryInstance } from './descriptorsFactory';
import { Network, Psbt } from 'bitcoinjs-lib';
import { coinselect, dustThreshold, maxFunds } from './coinselect';
import { DUMMY_PKH_OUTPUT, getMasterNode } from './vaultDescriptors';
import type { Signer } from './wallets';
import { toBigInt, toNumber } from './sats';

type CoinselectUtxo = {
  output: OutputInstance;
  value: bigint;
};

type SendCoinselectResult = {
  fee: number;
  vsize: number;
  targets: Array<{ output: OutputInstance; value: number }>;
  selectedUtxos: Array<CoinselectUtxo>;
  allUtxos: Array<CoinselectUtxo>;
};

const computeOutput = moize((address: string, network: Network) => {
  const { Output } = ensureDescriptorsFactoryInstance();
  return new Output({
    descriptor: `addr(${address})`,
    network
  });
});

export const estimateSendRange = moize.shallow(
  ({
    utxosData,
    coinControl,
    address = null,
    network,
    feeRate = null
  }: {
    utxosData: UtxosData;
    /**
     * When true, `utxosData` is the exact manual UTXO selection from the user.
     * Coin selection must spend every provided UTXO and no others.
     */
    coinControl: boolean;
    network: Network;
    address: string | null;
    feeRate: number | null;
  }) => {
    const output = address
      ? computeOutput(address, network)
      : DUMMY_PKH_OUTPUT();
    let max: number | null = null;

    const utxos = getOutputsWithValue(utxosData);
    const utxosCoinselect = utxos.map(utxo => ({
      output: utxo.output,
      value: utxo.value
    }));

    if (feeRate !== null && feeRate > 0 && utxosCoinselect.length) {
      const coinselected = maxFunds({
        utxos: utxosCoinselect,
        coinControl,
        targets: [],
        remainder: output,
        feeRate
      });
      if (coinselected)
        max = coinselected.targets.reduce(
          (a, { value }) => a + toNumber(value),
          0
        );
    }

    let maxWhen1SxB = null;
    if (utxosCoinselect.length) {
      const coinselected1SxB = maxFunds({
        utxos: utxosCoinselect,
        coinControl,
        targets: [],
        remainder: output,
        feeRate: 1
      });
      if (coinselected1SxB)
        maxWhen1SxB = coinselected1SxB.targets.reduce(
          (a, { value }) => a + toNumber(value),
          0
        );
    }

    return {
      min: toNumber(dustThreshold(output)) + 1,
      max,
      maxWhen1SxB
    };
  }
);

const sendCoinselect = moize.shallow(
  ({
    utxosData,
    coinControl,
    address,
    feeRate,
    amount,
    network,
    changeOutput
  }: {
    utxosData: UtxosData;
    /**
     * When true, `utxosData` is the exact manual UTXO selection from the user.
     * Coin selection must spend every provided UTXO and no others.
     */
    coinControl: boolean;
    address: string | null;
    feeRate: number | null;
    amount: number | null;
    network: Network;
    changeOutput: OutputInstance;
  }): SendCoinselectResult | null => {
    const utxos = getOutputsWithValue(utxosData);
    if (!feeRate || !amount || !address || !utxos.length) return null;
    const utxosCoinselect: Array<CoinselectUtxo> = utxos.map(utxo => ({
      output: utxo.output,
      value: utxo.value
    }));
    const output = address
      ? computeOutput(address, network)
      : DUMMY_PKH_OUTPUT();
    const coinselected = coinselect({
      utxos: utxosCoinselect,
      coinControl,
      targets: [{ output, value: toBigInt(amount) }],
      remainder: changeOutput,
      feeRate
    });
    if (!coinselected) return null;
    return {
      fee: toNumber(coinselected.fee),
      vsize: coinselected.vsize,
      targets: coinselected.targets.map(target => ({
        output: target.output,
        value: toNumber(target.value)
      })),
      selectedUtxos: coinselected.utxos,
      allUtxos: utxosCoinselect
    };
  }
);

export const estimateSendTxFee = ({
  utxosData,
  coinControl,
  address,
  feeRate,
  amount,
  network,
  changeOutput
}: {
  utxosData: UtxosData;
  /**
   * When true, `utxosData` is the exact manual UTXO selection from the user.
   * Coin selection must spend every provided UTXO and no others.
   */
  coinControl: boolean;
  address: string | null;
  feeRate: number | null;
  amount: number | null;
  network: Network;
  changeOutput: OutputInstance;
}) => {
  const coinselected = sendCoinselect({
    utxosData,
    coinControl,
    address,
    feeRate,
    amount,
    network,
    changeOutput
  });
  if (!coinselected) return null;
  return coinselected.fee;
};

const signPsbt = async (
  signer: Signer,
  network: Network,
  psbtVault: Psbt,
  customSignPsbt?: (psbt: Psbt) => Promise<void>
) => {
  if (customSignPsbt) {
    await customSignPsbt(psbtVault);
    return;
  }
  const mnemonic = signer?.mnemonic;
  if (!mnemonic) throw new Error('Could not initialize the signer');
  const masterNode = getMasterNode(mnemonic, network);
  signers.signBIP32({ psbt: psbtVault, masterNode });
};

export const calculateTx = async ({
  utxosData,
  coinControl,
  address,
  feeRate,
  amount,
  network,
  changeOutput,
  signer,
  signPsbt: customSignPsbt
}: {
  utxosData: UtxosData;
  /**
   * When true, `utxosData` is the exact manual UTXO selection from the user.
   * Coin selection must spend every provided UTXO and no others.
   */
  coinControl: boolean;
  address: string | null;
  feeRate: number | null;
  amount: number | null;
  network: Network;
  changeOutput: OutputInstance;
  signer: Signer;
  signPsbt?: (psbt: Psbt, selectedUtxosData: UtxosData) => Promise<void>;
}) => {
  const coinselected = sendCoinselect({
    utxosData,
    coinControl,
    address,
    feeRate,
    amount,
    network,
    changeOutput
  });
  if (!coinselected) return null;
  const targets = coinselected.targets;
  const sendUtxosData =
    coinselected.selectedUtxos.length === utxosData.length
      ? utxosData
      : coinselected.selectedUtxos.map(utxo => {
          const utxoData = utxosData[coinselected.allUtxos.indexOf(utxo)];
          if (!utxoData) throw new Error('Invalid utxoData');
          return utxoData;
        });

  const psbt = new Psbt({ network });
  const finalizers = [];
  for (const utxoData of sendUtxosData) {
    const { output, vout, txHex } = utxoData;
    // Add the utxo as input of psbtVault:
    const inputFinalizer = output.updatePsbtAsInput({
      psbt,
      txHex,
      vout
    });
    finalizers.push(inputFinalizer);
  }
  for (const target of targets) {
    target.output.updatePsbtAsOutput({
      psbt,
      value: toBigInt(target.value),
      includeMetadata: target.output === changeOutput
    });
  }
  //Sign
  await signPsbt(
    signer,
    network,
    psbt,
    customSignPsbt ? p => customSignPsbt(p, sendUtxosData) : undefined
  );
  //Finalize
  finalizers.forEach(finalizer => finalizer({ psbt }));
  const tx = psbt.extractTransaction(true);
  if (psbt.getFee() !== toBigInt(coinselected.fee))
    throw new Error(
      'Final fee in the psbt differs from the one after coinselect'
    );
  return {
    txHex: tx.toHex(),
    fee: coinselected.fee
  };
};
