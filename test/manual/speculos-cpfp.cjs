// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

// Manual Android/Speculos check. Only the isolated Core node sees the package.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createServer } = require('node:http');
const { networks, Psbt, Transaction } = require('bitcoinjs-lib');
const { signers } = require('@bitcoinerlab/descriptors');
const {
  ensureDescriptorsFactoryInstance
} = require('../../dist/src/app/lib/descriptorsFactory');
const {
  createP2WPKHDescriptor,
  getMasterNode
} = require('../../dist/src/app/lib/vaultDescriptors');

const container = 'rewind-ledger-speculos-core';
const network = networks.regtest;
const { Output } = ensureDescriptorsFactoryInstance();
const anchorScript = Buffer.from('51024e73', 'hex');
const fee = 1800n;

function rpc(method, ...args) {
  const result = execFileSync(
    'docker',
    [
      'exec',
      container,
      'bitcoin-cli',
      '-regtest',
      '-rpcwait',
      '-rpcwaittimeout=15',
      '-datadir=/tmp/rewind-ledger-core',
      '-rpcuser=review',
      '-rpcpassword=review',
      method,
      ...args.map(arg => (typeof arg === 'string' ? arg : JSON.stringify(arg)))
    ],
    { encoding: 'utf8' }
  ).trim();
  try {
    return JSON.parse(result);
  } catch {
    return result;
  }
}

assert.equal(
  execFileSync(
    'docker',
    ['inspect', '--format', '{{.HostConfig.NetworkMode}}', container],
    { encoding: 'utf8' }
  ).trim(),
  'none'
);
assert.equal(rpc('getblockchaininfo').chain, 'regtest');
assert.equal(rpc('getblockcount'), 0, 'Start with a fresh isolated node');
assert.equal(rpc('getnetworkinfo').version, 310000);
rpc('createwallet', 'speculos-cpfp');
const miner = rpc('getnewaddress');
rpc('generatetoaddress', 101, miner);

// Public test seeds. Only Speculos signs the child.
const payer =
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const ephemeral =
  'term title ship scorpion ahead blade error sentence tongue law afford slush';
const wpkh = (mnemonic, change, index) =>
  new Output({
    descriptor: createP2WPKHDescriptor({ mnemonic, network, change }),
    network,
    index
  });
function makeFixture() {
  const funding = [wpkh(ephemeral, 0, 0), wpkh(payer, 0, 0)];
  const fundingIds = funding.map(out =>
    rpc('sendtoaddress', out.getAddress(), 0.005)
  );
  rpc('generatetoaddress', 1, miner);
  const [parentCoin, feeCoin] = funding.map((out, i) => {
    const txHex = rpc('getrawtransaction', fundingIds[i]);
    const tx = Transaction.fromHex(txHex);
    const vout = tx.outs.findIndex(output =>
      Buffer.from(output.script).equals(Buffer.from(out.getScriptPubKey()))
    );
    assert(vout >= 0);
    return { out, txHex, vout, value: tx.outs[vout].value };
  });

  const parentPsbt = new Psbt({ network }).setVersion(3);
  const finishParent = parentCoin.out.updatePsbtAsInput({
    psbt: parentPsbt,
    ...parentCoin
  });
  wpkh(ephemeral, 0, 1).updatePsbtAsOutput({
    psbt: parentPsbt,
    value: parentCoin.value
  });
  parentPsbt.addOutput({ script: anchorScript, value: 0n });
  signers.signBIP32({
    psbt: parentPsbt,
    masterNode: getMasterNode(ephemeral, network)
  });
  finishParent({ psbt: parentPsbt });
  const parent = parentPsbt.extractTransaction();

  const psbt = new Psbt({ network }).setVersion(3);
  psbt.addInput({
    hash: parent.getId(),
    index: 1,
    sequence: 0xfffffffd,
    witnessUtxo: parent.outs[1],
    nonWitnessUtxo: parent.toBuffer()
  });
  feeCoin.out.updatePsbtAsInput({ psbt, ...feeCoin });
  wpkh(payer, 1, 0).updatePsbtAsOutput({ psbt, value: feeCoin.value - fee });
  const changePath = "m/84'/1'/0'/1/0";
  const payerNode = getMasterNode(payer, network);
  psbt.updateOutput(0, {
    bip32Derivation: [
      {
        masterFingerprint: payerNode.fingerprint,
        path: changePath,
        pubkey: payerNode.derivePath(changePath).publicKey
      }
    ]
  });
  return {
    parent,
    childId: Transaction.fromBuffer(
      psbt.data.globalMap.unsignedTx.toBuffer()
    ).getId(),
    payload: { psbt: psbt.toBase64(), fee: Number(fee) }
  };
}

let fixture;
createServer(async (req, res) => {
  const reply = (code, body) => {
    res.writeHead(code, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  try {
    if (req.method === 'GET' && req.url === '/fixture') {
      fixture ??= makeFixture();
      console.log('Served the unsigned CPFP fixture');
      return reply(200, fixture.payload);
    }
    if (req.method !== 'POST' || req.url !== '/check') return reply(404, {});

    req.setEncoding('utf8');
    let hex = '';
    for await (const chunk of req) {
      hex += chunk;
      assert(hex.length <= 4000, 'Child is too large');
    }
    assert.match(hex, /^(?:[0-9a-f]{2})+$/);
    assert(fixture, 'No fixture to validate');
    const { parent, childId } = fixture;
    const child = Transaction.fromHex(hex);
    assert.equal(child.getId(), childId, 'The signed transaction changed');
    assert.equal(
      child.ins[0].witness.length,
      0,
      'The P2A input does not need a witness'
    );
    assert.equal(
      child.ins[1].witness.length,
      2,
      'Expected a signed P2WPKH input'
    );
    assert.deepEqual(rpc('getrawmempool'), []);
    // On Core 31 testmempoolaccept rejects this zero-fee parent. Use the
    // actual package submission path, on an isolated regtest node only.
    const result = rpc('submitpackage', [parent.toHex(), hex]);
    assert.equal(result.package_msg, 'success', JSON.stringify(result));
    assert(
      Object.values(result['tx-results']).every(tx => !tx.error),
      JSON.stringify(result)
    );
    assert.deepEqual(
      rpc('getrawmempool').sort(),
      [parent.getId(), childId].sort()
    );
    rpc('generatetoaddress', 1, miner);
    assert(rpc('getrawtransaction', childId, true).confirmations > 0);
    fixture = undefined;
    console.log(
      'Core 31 accepted and mined the CPFP package in isolated regtest'
    );
    reply(200, { accepted: true });
  } catch (error) {
    console.error(error.message);
    reply(422, { accepted: false });
  }
}).listen(5001, '127.0.0.1', () =>
  console.log('Speculos CPFP fixture ready on localhost:5001')
);
