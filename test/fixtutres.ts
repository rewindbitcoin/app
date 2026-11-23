// Copyright (C) 2025 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

export const fixtures = {
  edge2edge: {
    MNEMONIC:
      'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
    COLD_MNEMONIC: 'oil oil oil oil oil oil oil oil oil oil oil oil',
    BURN_MNEMONIC:
      'term title ship scorpion ahead blade error sentence tongue law afford slush',
    FAUCET_AMOUNT: 1000000,
    VAULTED_AMOUNT: 100000,
    GAP_LIMIT: 20,
    SAMPLES: 60,
    PRESIGNED_FEE_RATE_CEILING: 100,
    MAX_PRESIGNED_FEE_RATE_CEILING: 10000,
    LOCK_BLOCKS: 10,
    TRIGGER_FEE_RATE: 1,
    VAULT_PATH: `m/84'/<network>'/1073'/1/<index>`,
    expected: {
      masterFingerprint: '73c5da0a',
      unvaultKey:
        "[73c5da0a/48'/1'/0'/2']tpubDFH9dgzveyD8zTbPUFuLrGmCydNvxehyNdUXKJAQN8x4aZ4j6UZqGfnqFrD4NqyaTVGKbvEW54tsvPTK2UoSbCC1PJY8iCNiwTL3RWZEheQ/0/0",
      unvaultPubKeyHex:
        '030b90ed2e86bad7f2a4fe9769bb417d7ba9caa1124807dbfb362dfbeeb65e7e01',
      coldAddress: 'bcrt1qdj8q2slg766q6c6atuz0vqjghzrtaum39nxal0',
      defaultAccount:
        "wpkh([73c5da0a/84'/1'/0']tpubDC8msFGeGuwnKG9Upg7DM2b4DaRqg3CUZa5g8v2SRQ6K4NSkxUgd7HsL2XVWbVm39yBA4LAxysQAm397zwQSQoQgewGiYZqrA9DsP4zbQ1M/0/*)",
      descriptors: [
        "wpkh([73c5da0a/84'/1'/0']tpubDC8msFGeGuwnKG9Upg7DM2b4DaRqg3CUZa5g8v2SRQ6K4NSkxUgd7HsL2XVWbVm39yBA4LAxysQAm397zwQSQoQgewGiYZqrA9DsP4zbQ1M/0/*)",
        "wpkh([73c5da0a/84'/1'/0']tpubDC8msFGeGuwnKG9Upg7DM2b4DaRqg3CUZa5g8v2SRQ6K4NSkxUgd7HsL2XVWbVm39yBA4LAxysQAm397zwQSQoQgewGiYZqrA9DsP4zbQ1M/1/*)"
      ],
      changeDescriptor:
        "wpkh([73c5da0a/84'/1'/0']tpubDC8msFGeGuwnKG9Upg7DM2b4DaRqg3CUZa5g8v2SRQ6K4NSkxUgd7HsL2XVWbVm39yBA4LAxysQAm397zwQSQoQgewGiYZqrA9DsP4zbQ1M/1/*)"
    }
  }
};
