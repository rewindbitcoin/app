// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { address, networks, Psbt } from 'bitcoinjs-lib';
// @ts-expect-error The legacy tsc resolver does not read package exports. Metro does.
import * as ledger from '@bitcoinerlab/descriptors/ledger';
import { ensureDescriptorsFactoryInstance } from '../lib/descriptorsFactory';
import SpeculosTransport from '../lib/hww/SpeculosTransport';
import { P2A_OUTPUT_SCRIPT } from '../lib/p2aPolicy';

const FIXTURE_URL = 'http://10.0.2.2:5001';

const connectSpeculos = () => {
  ensureDescriptorsFactoryInstance();
  return ledger.connect({
    driver: {
      transport: { default: SpeculosTransport },
      bitcoinApi: import('@ledgerhq/ledger-bitcoin'),
      app: { name: 'Bitcoin Test', minVersion: '2.6.0' }
    },
    network: networks.regtest,
    store: {}
  });
};

type Session = Awaited<ReturnType<typeof connectSpeculos>>;

async function verifyAddress(session: Session) {
  const descriptor = await ledger.scriptExpressions.wpkh({
    session,
    account: 0,
    change: 0,
    index: 0
  });
  const displayed = await ledger.displayAddress({ descriptor, session });
  // Ledger shows tb1, while regtest uses bcrt1 for the same script.
  const shownScript = address.toOutputScript(displayed, networks.testnet);
  const { Output } = ensureDescriptorsFactoryInstance();
  const expectedScript = new Output({
    descriptor,
    network: networks.regtest
  }).getScriptPubKey();
  if (!Buffer.from(shownScript).equals(Buffer.from(expectedScript)))
    throw new Error('The Speculos address does not match the descriptor');
  Alert.alert('Speculos address verified', displayed);
}

async function signCpfp(session: Session) {
  const response = await fetch(`${FIXTURE_URL}/fixture`, {
    signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) throw new Error('Could not load the regtest CPFP fixture');
  const fixture: { psbt: string; fee: number } = await response.json();
  const psbt = Psbt.fromBase64(fixture.psbt, { network: networks.regtest });
  const anchor = psbt.data.inputs[0]?.witnessUtxo;
  if (
    psbt.version !== 3 ||
    psbt.inputCount !== 2 ||
    anchor?.value !== 0n ||
    !Buffer.from(anchor.script).equals(Buffer.from(P2A_OUTPUT_SCRIPT))
  )
    throw new Error('Unexpected regtest CPFP fixture');

  await ledger.signers.sign({ psbt, session });
  if (
    psbt.data.inputs[0]?.partialSig ||
    psbt.data.inputs[1]?.partialSig?.length !== 1
  )
    throw new Error('Expected a signature on the Ledger input only');
  psbt.finalizeInput(0, () => ({
    finalScriptSig: new Uint8Array(0),
    finalScriptWitness: Uint8Array.of(0)
  }));
  psbt.finalizeInput(1);
  if (psbt.getFee() !== BigInt(fixture.fee))
    throw new Error('The child fee does not match the fixture');

  const check = await fetch(`${FIXTURE_URL}/check`, {
    method: 'POST',
    body: psbt.extractTransaction().toHex(),
    signal: AbortSignal.timeout(10_000)
  });
  if (!check.ok) throw new Error('Core rejected the signed regtest package');
  Alert.alert(
    'Speculos CPFP verified',
    `Core accepted the package with a ${fixture.fee} sat child fee on isolated regtest.`
  );
}

export default function SpeculosTestButton() {
  const [running, setRunning] = useState<'address' | 'cpfp' | null>(null);

  const run = async (operation: 'address' | 'cpfp') => {
    setRunning(operation);
    try {
      const session = await connectSpeculos();
      try {
        if (operation === 'address') await verifyAddress(session);
        else await signCpfp(session);
      } finally {
        await session.close();
      }
    } catch (error) {
      Alert.alert(
        'Speculos test did not complete',
        error instanceof Error ? error.message : String(error)
      );
    } finally {
      setRunning(null);
    }
  };

  return (
    <View className="items-center gap-2">
      <Pressable
        testID="speculos-test"
        accessibilityRole="button"
        disabled={running !== null}
        onPress={() => run('address')}
        className="rounded-full bg-primary px-4 py-2"
      >
        <Text className="font-semibold text-white">
          {running === 'address'
            ? 'Check the address in Speculos'
            : 'Verify address in Speculos'}
        </Text>
      </Pressable>
      <Pressable
        testID="speculos-cpfp-test"
        accessibilityRole="button"
        disabled={running !== null}
        onPress={() => run('cpfp')}
        className="rounded-full bg-primary px-4 py-2"
      >
        <Text className="font-semibold text-white">
          {running === 'cpfp' ? 'Review CPFP in Speculos' : 'Sign test CPFP'}
        </Text>
      </Pressable>
    </View>
  );
}
