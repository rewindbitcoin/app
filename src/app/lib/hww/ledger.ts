// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import {
  address as bitcoinAddress,
  networks,
  type Network,
  type Psbt
} from 'bitcoinjs-lib';
import type Transport from '@ledgerhq/hw-transport';
import { compare } from 'uint8array-tools';
// @ts-expect-error The legacy tsc resolver does not read package exports. Metro does.
import * as ledger from '@bitcoinerlab/descriptors/ledger';
import { LEDGER, type LedgerPolicyReceipt, type Signer } from '../wallets';
import type { NetworkId } from '../network';
import { ensureDescriptorsFactoryInstance } from '../descriptorsFactory';
import {
  DEFAULT_PRIMARY_RESERVE_ACCOUNT,
  getRecoverySecretOriginPath,
  getReserveAccountPath,
  getVaultPolicyOriginPath
} from '../rewindPaths';
import {
  resolveHardwareAccountSelection,
  type DiscoveredHardwareAccountsResult
} from '../backup/onchain';
import { getReserveAccountExternalDescriptor } from '../backup/reserveAccount';
import { deriveRecoverySecretFromXpub } from '../backup/recoverySecret';

export type LedgerSigner = Extract<Signer, { type: typeof LEDGER }>;

export type LedgerTransportModule = {
  default: {
    create: (...args: never[]) => Promise<Transport>;
  };
};

export type LedgerConnectionOptions = {
  transport: LedgerTransportModule | Promise<LedgerTransportModule>;
  network: Network;
  device?: unknown;
};

const VAULT_POLICY_NAME = 'Rewind Vault';

export const isLedgerUserRejection = (error: unknown): boolean =>
  error !== null &&
  typeof error === 'object' &&
  'statusCode' in error &&
  error.statusCode === 0x6985;

const parseKeyRootParts = (
  descriptorOrKeyRoot: string
): { originPath: string; xpub: string; keyRoot: string } | undefined => {
  const match = descriptorOrKeyRoot.match(
    /\[([0-9a-f]{8})(\/[^[\]]+)\]([a-zA-Z0-9]+)/i
  );
  if (!match?.[1] || !match[2] || !match[3]) return undefined;
  const fingerprint = match[1].toLowerCase();
  const originPath = match[2].replace(/[hH]/g, "'");
  const xpub = match[3];
  return {
    originPath,
    xpub,
    keyRoot: `[${fingerprint}${originPath}]${xpub}`
  };
};

const buildSessionStore = (signer?: LedgerSigner) => {
  const xpubs: Record<string, string> = {};
  if (signer) {
    for (const source of [
      signer.account,
      signer.reserveKeyRoot,
      signer.vaultPolicyKeyRoot
    ]) {
      const parsed = parseKeyRootParts(source);
      if (parsed) xpubs[parsed.originPath] = parsed.xpub;
    }
  }
  const policies: LedgerPolicyReceipt[] = signer
    ? signer.ledgerPolicies.map(policy => ({
        ...policy,
        keyRoots: [...policy.keyRoots]
      }))
    : [];
  return {
    ...(signer?.masterFingerprint
      ? { masterFingerprint: signer.masterFingerprint }
      : {}),
    xpubs,
    policies
  };
};

const connectLedger = ({
  transport,
  network,
  device,
  signer
}: LedgerConnectionOptions & { signer?: LedgerSigner }) =>
  ledger.connect({
    driver: {
      transport,
      bitcoinApi: import('@ledgerhq/ledger-bitcoin'),
      ...(device !== undefined ? { device } : {}),
      app: {
        name: network === networks.bitcoin ? 'Bitcoin' : 'Bitcoin Test',
        minVersion: '2.6.0'
      }
    },
    network,
    store: buildSessionStore(signer)
  });

export type LedgerSession = Awaited<ReturnType<typeof connectLedger>>;

const policiesChanged = (
  before: readonly LedgerPolicyReceipt[] | undefined,
  after: readonly LedgerPolicyReceipt[] | undefined
): boolean => {
  if (!after || after.length === 0) return false;
  if (!before || before.length !== after.length) return true;
  return after.some((policy, i) => {
    const prev = before[i];
    return (
      !prev ||
      prev.name !== policy.name ||
      prev.descriptorTemplate !== policy.descriptorTemplate ||
      prev.policyId !== policy.policyId ||
      prev.policyHmac !== policy.policyHmac ||
      prev.keyRoots.length !== policy.keyRoots.length ||
      prev.keyRoots.some((root, j) => root !== policy.keyRoots[j])
    );
  });
};

const verifyConnectedFingerprint = async (
  session: LedgerSession,
  expectedFingerprint: string
) => {
  const rawFingerprint: string = await session.client.getMasterFingerprint();
  if (rawFingerprint.toLowerCase() !== expectedFingerprint.toLowerCase())
    throw new Error('The connected Ledger does not match this wallet');
};

/**
 * Opens a Ledger Bitcoin app session, verifies the connected device matches
 * `signer` when provided, persists any newly registered policy HMACs through
 * `onPoliciesUpdated`, and always closes the transport.
 */
export async function withLedgerSession<T>(
  options: LedgerConnectionOptions & {
    signer?: LedgerSigner;
    onPoliciesUpdated?: (
      policies: LedgerPolicyReceipt[]
    ) => Promise<void> | void;
  },
  fn: (session: LedgerSession) => Promise<T>
): Promise<T> {
  const session = await connectLedger(options);
  try {
    if (options.signer)
      await verifyConnectedFingerprint(
        session,
        options.signer.masterFingerprint
      );
    const result = await fn(session);
    const updatedPolicies = session.store.policies as
      | LedgerPolicyReceipt[]
      | undefined;
    if (
      options.onPoliciesUpdated &&
      updatedPolicies &&
      policiesChanged(options.signer?.ledgerPolicies, updatedPolicies)
    ) {
      await options.onPoliciesUpdated(updatedPolicies);
    }
    return result;
  } finally {
    await session.close();
  }
}

export type LedgerOnboardingProfile = {
  masterFingerprint: string;
  vaultPolicyKeyRoot: string;
  discoveryResult: DiscoveredHardwareAccountsResult;
  offlineFallback: boolean;
};

/**
 * Builds the final watch-only `LedgerSigner` for the account chosen by the
 * user during onboarding.
 */
export function buildLedgerSignerFromSelection({
  profile,
  selectedAccount
}: {
  profile: LedgerOnboardingProfile;
  selectedAccount: number;
}): { signer: LedgerSigner; reserveAccountIndex: number } {
  const { account, reserveKeyRoot, reserveAccountIndex } =
    resolveHardwareAccountSelection({
      discoveryResult: profile.discoveryResult,
      selectedAccount
    });
  return {
    signer: {
      type: LEDGER,
      masterFingerprint: profile.masterFingerprint,
      account,
      reserveKeyRoot,
      vaultPolicyKeyRoot: profile.vaultPolicyKeyRoot,
      ledgerPolicies: []
    },
    reserveAccountIndex
  };
}

/**
 * Opens a single silent Ledger session (0 on-device confirmation prompts) to
 * read the device's master fingerprint, BIP48 vault policy root, and discover
 * standard BIP84 accounts (`0', 1', ...`) via `discoverAccounts`.
 *
 * When `discoverAccounts` is omitted or fails (e.g. offline onboarding), falls
 * back silently to standard account `0'` + reserve account `1'`.
 *
 * Never reads or stores the recovery secret path `m/1073'/c'/2'`.
 */
export async function readLedgerOnboardingProfile({
  transport,
  network,
  device,
  discoverAccounts,
  onStep
}: LedgerConnectionOptions & {
  discoverAccounts?: (
    getAccountKeyRoot: (account: number) => Promise<string>
  ) => Promise<DiscoveredHardwareAccountsResult>;
  onStep?: (step: 'connect' | 'discoverAccounts') => void;
}): Promise<LedgerOnboardingProfile> {
  onStep?.('connect');
  return withLedgerSession({ transport, network, device }, async session => {
    const masterFingerprint = (
      await session.client.getMasterFingerprint()
    ).toLowerCase();
    session.store.masterFingerprint = masterFingerprint;

    const policyOriginPath = getVaultPolicyOriginPath(network);
    const policyXpub: string = await ledger.getXpub({
      session,
      originPath: policyOriginPath
    });
    const vaultPolicyKeyRoot = `[${masterFingerprint}${policyOriginPath}]${policyXpub}`;

    const getAccountKeyRoot = async (accountIndex: number) => {
      const originPath = getReserveAccountPath(network, accountIndex);
      const xpub: string = await ledger.getXpub({
        session,
        originPath
      });
      return `[${masterFingerprint}${originPath}]${xpub}`;
    };

    onStep?.('discoverAccounts');
    if (discoverAccounts) {
      try {
        const discoveryResult = await discoverAccounts(getAccountKeyRoot);
        if (discoveryResult.accounts.length > 0) {
          return {
            masterFingerprint,
            vaultPolicyKeyRoot,
            discoveryResult,
            offlineFallback: false
          };
        }
      } catch (err) {
        console.warn(
          'Could not scan blockchain for Ledger accounts; falling back to default account 0 and reserve 1',
          err
        );
      }
    }

    const keyRoot0 = await getAccountKeyRoot(0);
    const keyRoot1 = await getAccountKeyRoot(DEFAULT_PRIMARY_RESERVE_ACCOUNT);
    return {
      masterFingerprint,
      vaultPolicyKeyRoot,
      discoveryResult: {
        accounts: [
          {
            account: 0,
            path: `m${getReserveAccountPath(network, 0)}`,
            keyRoot: keyRoot0,
            externalDescriptor: getReserveAccountExternalDescriptor(keyRoot0),
            role: 'empty',
            balance: 0
          }
        ],
        multipleReserveAccountsDetected: false,
        fallbackReserveForNewAccount: {
          account: DEFAULT_PRIMARY_RESERVE_ACCOUNT,
          path: `m${getReserveAccountPath(network, DEFAULT_PRIMARY_RESERVE_ACCOUNT)}`,
          keyRoot: keyRoot1,
          externalDescriptor: getReserveAccountExternalDescriptor(keyRoot1),
          role: 'empty',
          balance: 0
        }
      },
      offlineFallback: true
    };
  });
}

/**
 * Convenience wrapper that reads the default Ledger watch-only profile
 * (account 0 + standard reserve account) silently in one session.
 */
export async function readLedgerWalletProfile({
  transport,
  network,
  device,
  discoverAccounts,
  onStep
}: LedgerConnectionOptions & {
  discoverAccounts?: (
    getAccountKeyRoot: (account: number) => Promise<string>
  ) => Promise<DiscoveredHardwareAccountsResult>;
  onStep?: (step: 'connect' | 'discoverAccounts') => void;
}): Promise<LedgerSigner> {
  const profile = await readLedgerOnboardingProfile({
    transport,
    network,
    ...(device !== undefined ? { device } : {}),
    ...(discoverAccounts ? { discoverAccounts } : {}),
    ...(onStep ? { onStep } : {})
  });
  return buildLedgerSignerFromSelection({ profile, selectedAccount: 0 }).signer;
}

/**
 * Exports the dedicated recovery secret from `m/1073'/coin_type'/2'` directly
 * via `session.client.getExtendedPubkey(..., true)` (bypassing `session.store.xpubs`)
 * and immediately normalizes it into a 32-byte HKDF secret in memory.
 */
export async function exportLedgerRecoverySecretInSession({
  session,
  network,
  networkId,
  onStep
}: {
  session: LedgerSession;
  network: Network;
  networkId: NetworkId;
  onStep?: (step: 'recoverySecret') => void;
}): Promise<Uint8Array> {
  onStep?.('recoverySecret');
  const recoveryPath = `m${getRecoverySecretOriginPath(network)}`;
  const xpub: string = await session.client.getExtendedPubkey(
    recoveryPath,
    true
  );
  return deriveRecoverySecretFromXpub({ xpub, network, networkId });
}

export async function exportLedgerRecoverySecret({
  transport,
  network,
  networkId,
  device,
  signer,
  onStep
}: LedgerConnectionOptions & {
  networkId: NetworkId;
  signer: LedgerSigner;
  onStep?: (step: 'connect' | 'recoverySecret') => void;
}): Promise<Uint8Array> {
  onStep?.('connect');
  return withLedgerSession(
    { transport, network, device, signer },
    async session =>
      exportLedgerRecoverySecretInSession({
        session,
        network,
        networkId,
        ...(onStep ? { onStep } : {})
      })
  );
}

/**
 * Displays a receive or change address on the Ledger screen for physical
 * verification and confirms the returned address script matches the app's
 * derived output script (handling Testnet `tb1` HRP on Regtest).
 */
export async function displayLedgerAddress({
  transport,
  network,
  device,
  signer,
  change,
  index
}: LedgerConnectionOptions & {
  signer: LedgerSigner;
  change: 0 | 1;
  index: number;
}): Promise<{ deviceAddress: string; appAddress: string }> {
  const mainKeyRoot = parseKeyRootParts(signer.account)?.keyRoot;
  if (!mainKeyRoot) throw new Error('Could not parse primary account key root');
  const { Output } = ensureDescriptorsFactoryInstance();
  const descriptor = signer.account.replace(/\/0\/\*/g, `/${change}/*`);
  const expectedOutput = new Output({ descriptor, index, network });
  const expectedScript = expectedOutput.getScriptPubKey();
  const appAddress = expectedOutput.getAddress();

  const deviceAddress = await withLedgerSession(
    { transport, network, device, signer },
    async session => {
      const { DefaultWalletPolicy } = session.bitcoinApi;
      const policy = new DefaultWalletPolicy('wpkh(@0/**)', mainKeyRoot);
      return session.client.getWalletAddress(policy, null, change, index, true);
    }
  );

  // Ledger's Bitcoin Test app formats regtest addresses with the testnet HRP (`tb1`).
  // Compare the decoded scriptPubKey so verification checks the actual witness program.
  let deviceScript: Uint8Array;
  try {
    deviceScript = bitcoinAddress.toOutputScript(deviceAddress, network);
  } catch {
    if (network !== networks.regtest)
      throw new Error('Device returned an invalid address for this network');
    deviceScript = bitcoinAddress.toOutputScript(
      deviceAddress,
      networks.testnet
    );
  }
  if (compare(deviceScript, expectedScript) !== 0)
    throw new Error('Address verified on device does not match app address');

  return { deviceAddress, appAddress };
}

/**
 * Registers any Miniscript vault policies needed by `psbt` (caching the
 * resulting HMACs in `session.store.policies`) and signs the PSBT on Ledger.
 */
export async function signLedgerPsbtInSession({
  session,
  psbt,
  descriptorsToRegister,
  onStep
}: {
  session: LedgerSession;
  psbt: Psbt;
  descriptorsToRegister?: string[];
  onStep?: (step: 'registerPolicy' | 'sign') => void;
}): Promise<void> {
  for (const descriptor of descriptorsToRegister ?? []) {
    onStep?.('registerPolicy');
    await ledger.registerPolicy({
      session,
      descriptor,
      name: VAULT_POLICY_NAME
    });
  }

  onStep?.('sign');
  await ledger.signers.sign({ session, psbt });
}

export async function signLedgerPsbt({
  transport,
  network,
  device,
  signer,
  psbt,
  descriptorsToRegister,
  onStep,
  onPoliciesUpdated
}: LedgerConnectionOptions & {
  signer: LedgerSigner;
  psbt: Psbt;
  descriptorsToRegister?: string[];
  onStep?: (step: 'connect' | 'registerPolicy' | 'sign') => void;
  onPoliciesUpdated?: (policies: LedgerPolicyReceipt[]) => Promise<void> | void;
}): Promise<void> {
  onStep?.('connect');
  await withLedgerSession(
    {
      transport,
      network,
      device,
      signer,
      ...(onPoliciesUpdated ? { onPoliciesUpdated } : {})
    },
    async session => {
      await signLedgerPsbtInSession({
        session,
        psbt,
        ...(descriptorsToRegister ? { descriptorsToRegister } : {}),
        ...(onStep ? { onStep } : {})
      });
    }
  );
}
