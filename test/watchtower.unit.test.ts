// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getExpoPushTokenAsync: jest.fn(async () => ({
    data: 'ExponentPushToken[mock]'
  }))
}));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: { eas: { projectId: 'mock-project' } } } }
}));
jest.mock('expo-device', () => ({ isDevice: true }));
jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  AppState: {
    currentState: 'active',
    addEventListener: jest.fn(() => ({ remove: jest.fn() }))
  }
}));

import {
  buildWatchtowerRegistrationVaults,
  watchVaults
} from '../dist/src/app/lib/watchtower';
import type { Vault, Vaults, VaultsStatuses } from '../dist/src/app/lib/vaults';

const WATCHTOWER_API = 'http://127.0.0.1:3621/regtest/watchtower';

function makeVault(overrides: Partial<Vault> = {}): Vault {
  const triggerTxHex = '03000000trigger';
  const vaultTxHex = '03000000vault';
  return {
    vaultId: 'vault-1',
    vaultPath: "m/84'/1'/1'/1/0",
    vaultedAmount: 50_000,
    vaultAddress: 'bcrt1qvault',
    triggerAddress: 'bcrt1qtrigger',
    coldAddress: 'bcrt1qcold',
    lockBlocks: 144,
    vaultTxHex,
    txMap: {
      [vaultTxHex]: { txId: 'a'.repeat(64), fee: 0, feeRate: 0 },
      [triggerTxHex]: { txId: 'b'.repeat(64), fee: 0, feeRate: 0 }
    },
    triggerMap: { [triggerTxHex]: ['03000000rescue'] },
    networkId: 'REGTEST',
    unvaultKey: 'unvault-key',
    triggerDescriptor: 'wsh(...)',
    creationTime: 1_700_000_000,
    ...overrides
  };
}

describe('Watchtower registration payload', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test('includes backupTx when present and omits it when absent, filtering already-registered vaults', () => {
    const r2WithBackup = makeVault({
      vaultId: 'vault-r2-new',
      backupTxHex: '03000000backup',
      creationTime: 1_700_000_200
    });
    const r2WithoutBackup = makeVault({
      vaultId: 'vault-r2-old',
      creationTime: 1_700_000_100
    });
    const alreadyRegistered = makeVault({
      vaultId: 'vault-registered',
      backupTxHex: '03000000backup-already',
      creationTime: 1_700_000_050
    });

    const vaults: Vaults = {
      [r2WithBackup.vaultId]: r2WithBackup,
      [r2WithoutBackup.vaultId]: r2WithoutBackup,
      [alreadyRegistered.vaultId]: alreadyRegistered
    };
    const vaultsStatuses: VaultsStatuses = {
      [r2WithBackup.vaultId]: {},
      [r2WithoutBackup.vaultId]: {},
      [alreadyRegistered.vaultId]: {
        registeredWatchtowers: [WATCHTOWER_API]
      }
    };

    const payload = buildWatchtowerRegistrationVaults({
      vaults,
      vaultsStatuses,
      watchtowerAPI: WATCHTOWER_API
    });

    expect(payload).toHaveLength(2);
    const withBackup = payload.find(v => v.vaultId === 'vault-r2-new');
    const withoutBackup = payload.find(v => v.vaultId === 'vault-r2-old');
    expect(withBackup).toEqual({
      vaultId: 'vault-r2-new',
      vaultNumber: 3,
      triggerTxIds: ['b'.repeat(64)],
      commitment: '03000000vault',
      backupTx: '03000000backup'
    });
    expect(withoutBackup).toEqual({
      vaultId: 'vault-r2-old',
      vaultNumber: 2,
      triggerTxIds: ['b'.repeat(64)],
      commitment: '03000000vault'
    });
    expect('backupTx' in withoutBackup!).toBe(false);
  });

  test('watchVaults posts commitment + backupTx and surfaces server JSON error messages', async () => {
    const vault = makeVault({
      vaultId: 'vault-hw-1',
      backupTxHex: '03000000backup-ledger'
    });
    const fetchMock = jest.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      statusText: 'OK'
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const registered = await watchVaults({
      pushToken: 'ExponentPushToken[hw]',
      watchtowerAPI: WATCHTOWER_API,
      vaults: { [vault.vaultId]: vault },
      vaultsStatuses: { [vault.vaultId]: {} },
      networkTimeout: 5000,
      walletName: 'Ledger Nano X',
      locale: 'es',
      walletUUID: 'uuid-hw-1'
    });

    expect(registered).toEqual(['vault-hw-1']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${WATCHTOWER_API}/register`);
    const body = JSON.parse(init.body as string);
    expect(body.vaults[0].backupTx).toBe('03000000backup-ledger');
    expect(body.vaults[0].commitment).toBe(vault.vaultTxHex);

    // Server 403 JSON error message is surfaced clearly
    const errorMock = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: false,
        status: 403,
        statusText: 'Forbidden',
        json: async () => ({
          error: 'Invalid commitment',
          message:
            'No authorized service address or on-chain Rewind2 backup found'
        })
      }) as unknown as typeof fetch;

      await expect(
        watchVaults({
          pushToken: 'ExponentPushToken[hw]',
          watchtowerAPI: WATCHTOWER_API,
          vaults: { [vault.vaultId]: vault },
          vaultsStatuses: { [vault.vaultId]: {} },
          networkTimeout: 5000,
          walletName: 'Ledger Nano X',
          locale: 'es',
          walletUUID: 'uuid-hw-1'
        })
      ).rejects.toThrow(
        'Watchtower registration failed (403): No authorized service address or on-chain Rewind2 backup found'
      );
    } finally {
      errorMock.mockRestore();
    }
  });
});
