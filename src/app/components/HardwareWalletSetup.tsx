// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import React, { useEffect, useMemo, useState } from 'react';
import {
  useNavigation,
  useRoute,
  type RouteProp
} from '@react-navigation/native';
import { Platform, Pressable, Text, View } from 'react-native';
import AntDesign from '@expo/vector-icons/AntDesign';
import { useTranslation } from 'react-i18next';
import { v4 as uuid } from 'uuid';
import { ElectrumExplorer, EsploraExplorer } from '@bitcoinerlab/explorer';
import { SERIALIZABLE, getAsync } from '../../common/lib/storage';
import { Button, KeyboardAwareScrollView } from '../../common/ui';
import { useLocalization } from '../hooks/useLocalization';
import { useSettings } from '../hooks/useSettings';
import { useWallet } from '../hooks/useWallet';
import {
  discoverHardwareStandardAccounts,
  type DiscoveredHardwareAccountsResult,
  type HardwareReserveMode
} from '../lib/backup/onchain';
import { formatBtc } from '../lib/btcRates';
import {
  findDuplicateHardwareAccount,
  type ExistingHardwareWalletAccount,
  type HardwareOnboardingProfile,
  type HardwareOnboardingStep
} from '../lib/hww/onboarding';
import { networkMapping, type NetworkId } from '../lib/network';
import { defaultSettings } from '../lib/settings';
import { electrumParams, getAPIs } from '../lib/walletDerivedData';
import { walletTitle, type Signers, type Wallet } from '../lib/wallets';
import type { NavigationPropsByScreenId, RootStackParamList } from '../screens';
import NetworksModal from './NetworksModal';

export type BuiltHardwareWalletSigners = {
  signers: Signers;
  reserveAccountIndex: number;
  signersStorageEngine?: Wallet['signersStorageEngine'];
  signersEncryption?: Wallet['signersEncryption'];
};

export type HardwareWalletSetupProps = {
  /** Human-readable device label (e.g. "Ledger", "BitBox02", "Thunder Den"). */
  deviceLabel: string;
  /** Optional custom setup intro; defaults to vendor-agnostic copy. */
  description?: string;
  /** Initial network to scan and bind to the created wallet. */
  networkId: NetworkId;
  /**
   * When true, renders Rewind's network selector (`NetworksModal`) before
   * connecting so the user can choose BITCOIN / TESTNET / TAPE / REGTEST.
   * Disabled for dev-only fixed-network transports such as Speculos regtest.
   */
  allowNetworkSelection?: boolean;
  /**
   * Reserve strategy for this hardware wallet:
   * - `'same-device'` (default): Rewind keeps vault reserves on a separate
   *   standard BIP84 account on the same device.
   * - `'external-aux'`: Vault reserves live in a dedicated auxiliary software
   *   wallet (e.g. for BitBox02), so no extra device account is reserved.
   */
  reserveMode?: HardwareReserveMode;
  /** Opens a device session and reads the public onboarding profile. */
  readProfile: (options: {
    networkId: NetworkId;
    discoverAccounts: (
      getAccountKeyRoot: (account: number) => Promise<string>
    ) => Promise<DiscoveredHardwareAccountsResult>;
    onStep: (step: HardwareOnboardingStep) => void;
  }) => Promise<HardwareOnboardingProfile>;
  /** Builds the wallet signer(s) for the selected BIP84 account. */
  buildWalletSigners: (args: {
    profile: HardwareOnboardingProfile;
    selectedAccount: number;
  }) => Promise<BuiltHardwareWalletSigners> | BuiltHardwareWalletSigners;
  /** Optional vendor-specific error formatter (e.g. mapping device rejection codes). */
  formatError?: (error: unknown) => string;
};

/**
 * Vendor-agnostic hardware wallet onboarding and multi-account selector UI.
 * Reused across Ledger (Speculos / USB / BLE), Thunder Den, Jade, and BitBox02.
 */
export default function HardwareWalletSetup({
  deviceLabel,
  description,
  networkId,
  allowNetworkSelection = false,
  reserveMode = 'same-device',
  readProfile,
  buildWalletSigners,
  formatError
}: HardwareWalletSetupProps) {
  const { t } = useTranslation();
  const { locale, currency } = useLocalization();
  const { settings } = useSettings();
  const { onWallet, wallets } = useWallet();
  const { params } = useRoute<RouteProp<RootStackParamList, 'NEW_WALLET'>>();
  const navigation = useNavigation<NavigationPropsByScreenId['NEW_WALLET']>();
  const [selectedNetworkId, setSelectedNetworkId] =
    useState<NetworkId>(networkId);
  const [networkModalVisible, setNetworkModalVisible] =
    useState<boolean>(false);
  const [existingAccounts, setExistingAccounts] = useState<
    ExistingHardwareWalletAccount[]
  >([]);
  const [status, setStatus] = useState<
    'idle' | HardwareOnboardingStep | 'saving'
  >('idle');
  const [error, setError] = useState('');
  const [profile, setProfile] = useState<HardwareOnboardingProfile>();
  const [selectedAccount, setSelectedAccount] = useState<number>(0);
  const [showAccountPicker, setShowAccountPicker] = useState<boolean>(false);

  const busy = status !== 'idle';
  const activeSettings = settings ?? defaultSettings;
  const network = networkMapping[selectedNetworkId];

  // Load public watch-only hardware accounts on the chosen network (no biometrics)
  // so onboarding can flag accounts already managed in Rewind.
  useEffect(() => {
    let cancelled = false;
    if (!wallets) {
      setExistingAccounts([]);
      return;
    }
    const candidates = Object.values(wallets).filter(
      w =>
        w.networkId === selectedNetworkId &&
        w.signersEncryption === 'NONE' &&
        w.signersStorageEngine !== 'SECURESTORE'
    );
    Promise.all(
      candidates.map(async w => {
        try {
          const storedSigners = (await getAsync(
            `SIGNERS_${w.walletId}`,
            SERIALIZABLE,
            w.signersStorageEngine
          )) as Signers | undefined;
          const primary = storedSigners?.[0];
          if (primary && primary.type !== 'SOFTWARE') {
            return {
              walletId: w.walletId,
              walletName: walletTitle(w, wallets, t),
              networkId: w.networkId,
              masterFingerprint: primary.masterFingerprint,
              account: primary.account
            } satisfies ExistingHardwareWalletAccount;
          }
        } catch {}
        return undefined;
      })
    ).then(results => {
      if (!cancelled) {
        setExistingAccounts(
          results.filter(
            (item): item is ExistingHardwareWalletAccount => item !== undefined
          )
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, [wallets, selectedNetworkId, t]);

  const discoverAccounts = async (
    getAccountKeyRoot: (account: number) => Promise<string>
  ): Promise<DiscoveredHardwareAccountsResult> => {
    const { electrumAPI, esploraAPI } = getAPIs(
      selectedNetworkId,
      activeSettings
    );
    if (Platform.OS === 'web' ? !esploraAPI : !electrumAPI)
      throw new Error('Explorer endpoint unavailable');
    const explorer =
      Platform.OS === 'web'
        ? new EsploraExplorer({
            url: esploraAPI!,
            timeout: activeSettings.NETWORK_TIMEOUT
          })
        : new ElectrumExplorer({
            network,
            ...electrumParams(electrumAPI!),
            timeout: activeSettings.NETWORK_TIMEOUT
          });
    try {
      await explorer.connect();
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { DiscoveryFactory } = require('@bitcoinerlab/discovery');
      const { Discovery } = DiscoveryFactory(explorer, network);
      const discovery = new Discovery();
      return await discoverHardwareStandardAccounts({
        discovery,
        getAccountKeyRoot,
        network,
        reserveMode,
        gapLimit: activeSettings.GAP_LIMIT
      });
    } finally {
      try {
        await explorer.close();
      } catch {}
    }
  };

  const connect = async () => {
    setStatus('connect');
    setError('');
    try {
      const nextProfile = await readProfile({
        networkId: selectedNetworkId,
        discoverAccounts,
        onStep: step => {
          if (navigation.isFocused()) setStatus(step);
        }
      });
      if (!navigation.isFocused()) return;
      const detectedUserAccounts = nextProfile.discoveryResult.accounts.filter(
        entry => entry.role === 'user'
      );
      const isDuplicate = (
        externalDescriptor: (typeof nextProfile.discoveryResult.accounts)[number]['externalDescriptor']
      ) =>
        Boolean(
          findDuplicateHardwareAccount({
            existingAccounts,
            networkId: selectedNetworkId,
            masterFingerprint: nextProfile.masterFingerprint,
            accountDescriptor: externalDescriptor
          })
        );
      const hasAnyDuplicate = nextProfile.discoveryResult.accounts.some(
        entry =>
          entry.role !== 'reserve' && isDuplicate(entry.externalDescriptor)
      );
      const firstFreshUser = detectedUserAccounts.find(
        entry => !isDuplicate(entry.externalDescriptor)
      );
      const firstFreshSelectable = nextProfile.discoveryResult.accounts.find(
        entry =>
          entry.role !== 'reserve' && !isDuplicate(entry.externalDescriptor)
      );
      const firstSelectable =
        firstFreshUser ??
        firstFreshSelectable ??
        detectedUserAccounts[0] ??
        nextProfile.discoveryResult.accounts.find(
          entry => entry.role !== 'reserve'
        );
      setProfile(nextProfile);
      setSelectedAccount(firstSelectable?.account ?? 0);
      setShowAccountPicker(
        detectedUserAccounts.length > 1 ||
          nextProfile.discoveryResult.multipleReserveAccountsDetected ||
          hasAnyDuplicate
      );
    } catch (err) {
      if (navigation.isFocused()) {
        setError(
          formatError
            ? formatError(err)
            : err instanceof Error
              ? err.message
              : String(err)
        );
      }
    } finally {
      if (navigation.isFocused()) setStatus('idle');
    }
  };

  const userAccounts = useMemo(
    () =>
      profile?.discoveryResult.accounts.filter(
        entry => entry.role === 'user'
      ) ?? [],
    [profile]
  );
  const duplicateByAccount = useMemo(() => {
    const map: Record<number, ExistingHardwareWalletAccount> = {};
    if (!profile) return map;
    for (const entry of profile.discoveryResult.accounts) {
      if (entry.role === 'reserve') continue;
      const dup = findDuplicateHardwareAccount({
        existingAccounts,
        networkId: selectedNetworkId,
        masterFingerprint: profile.masterFingerprint,
        accountDescriptor: entry.externalDescriptor
      });
      if (dup) map[entry.account] = dup;
    }
    return map;
  }, [existingAccounts, profile, selectedNetworkId]);

  const canToggleAccountPicker = useMemo(() => {
    if (!profile) return false;
    const selectableCount = profile.discoveryResult.accounts.filter(
      entry => entry.role !== 'reserve'
    ).length;
    return selectableCount > 1;
  }, [profile]);
  const selectedEntry = useMemo(
    () =>
      profile?.discoveryResult.accounts.find(
        entry => entry.account === selectedAccount
      ),
    [profile, selectedAccount]
  );
  const selectedDuplicate = duplicateByAccount[selectedAccount];

  const openWallet = async () => {
    if (!profile) return;
    setStatus('saving');
    setError('');
    try {
      if (selectedDuplicate && wallets?.[selectedDuplicate.walletId]) {
        const existingWallet = wallets[selectedDuplicate.walletId]!;
        await onWallet({ wallet: existingWallet });
        if (navigation.isFocused())
          navigation.replace('WALLET_HOME', {
            walletId: existingWallet.walletId
          });
        return;
      }

      const { walletId } = params;
      const {
        signers,
        reserveAccountIndex,
        signersStorageEngine = 'MMKV',
        signersEncryption = 'NONE'
      } = await buildWalletSigners({
        profile,
        selectedAccount
      });
      const wallet: Wallet = {
        walletId,
        walletUUID: uuid(),
        walletName:
          selectedAccount > 0
            ? `${deviceLabel} #${selectedAccount + 1}`
            : deviceLabel,
        creationEpoch: Math.floor(Date.now() / 1000),
        version: defaultSettings.WALLETS_DATA_VERSION,
        networkId: selectedNetworkId,
        reserveAccountIndex,
        signersEncryption,
        signersStorageEngine,
        encryption: 'NONE'
      };
      await onWallet({
        wallet,
        newSigners: signers,
        isGenerated: false
      });
      if (navigation.isFocused())
        navigation.replace('WALLET_HOME', { walletId });
    } catch (err) {
      if (navigation.isFocused())
        setError(
          formatError
            ? formatError(err)
            : err instanceof Error
              ? err.message
              : String(err)
        );
    } finally {
      if (navigation.isFocused()) setStatus('idle');
    }
  };

  const formatBalance = (sats: number) =>
    formatBtc({
      amount: sats,
      subUnit: activeSettings.SUB_UNIT,
      btcFiat: undefined,
      locale,
      currency
    });

  const statusHint =
    status === 'connect'
      ? t('hardwareWallet.connectSigner')
      : status === 'discoverAccounts'
        ? t('hardwareWallet.discoveringReserveAccount')
        : null;

  const capitalizedNetworkId =
    selectedNetworkId.charAt(0).toUpperCase() +
    selectedNetworkId.slice(1).toLowerCase();

  return (
    <KeyboardAwareScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="flex-grow justify-center px-6 py-6 items-center"
    >
      <View className="w-full max-w-screen-sm gap-4">
        <Text className="text-xl font-semibold">{deviceLabel}</Text>
        <Text className="text-base text-slate-600">
          {description ?? t('hardwareWallet.setupDescription')}
        </Text>

        {allowNetworkSelection && !profile && (
          <View className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex-row items-center justify-between gap-4">
            <Text className="text-sm font-medium text-slate-700">
              {t('hardwareWallet.networkLabel')}
            </Text>
            <Pressable
              testID="hardware-network-selector"
              disabled={busy}
              onPress={() => setNetworkModalVisible(true)}
              className="flex-row items-center gap-2"
            >
              <Text className="text-sm font-medium text-primary">
                {selectedNetworkId === 'BITCOIN'
                  ? t('network.realBitcoin')
                  : t('network.testOn', { networkId: capitalizedNetworkId })}
              </Text>
              <AntDesign name="right" size={12} color="#3b82f6" />
            </Pressable>
            <NetworksModal
              isVisible={networkModalVisible}
              networkId={selectedNetworkId}
              onSelect={nextId => {
                setSelectedNetworkId(nextId);
                setNetworkModalVisible(false);
              }}
              onClose={() => setNetworkModalVisible(false)}
            />
          </View>
        )}

        {statusHint && (
          <Text className="text-sm text-primary font-medium">{statusHint}</Text>
        )}
        {profile ? (
          <>
            <Text className="text-base font-semibold">
              {t('hardwareWallet.accountReady')}
            </Text>

            {profile.discoveryResult.multipleReserveAccountsDetected &&
              profile.discoveryResult.existingReserveAccount && (
                <View className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5">
                  <Text className="text-xs text-amber-900">
                    {t('hardwareWallet.multipleReserveAccountsWarning', {
                      path: profile.discoveryResult.existingReserveAccount.path
                    })}
                  </Text>
                </View>
              )}

            {showAccountPicker ? (
              <View className="gap-2">
                <Text className="text-sm font-medium text-slate-700">
                  {t('hardwareWallet.selectAccountTitle')}
                </Text>
                {profile.discoveryResult.accounts.map(entry => {
                  const isReserve = entry.role === 'reserve';
                  const isEmptyNew =
                    entry.role === 'empty' && userAccounts.length > 0;
                  const isSelected =
                    !isReserve && entry.account === selectedAccount;
                  const duplicate = duplicateByAccount[entry.account];
                  return (
                    <Pressable
                      key={entry.account}
                      testID={`hardware-account-option-${entry.account}`}
                      disabled={isReserve || busy}
                      onPress={() => setSelectedAccount(entry.account)}
                      className={`rounded-xl border px-4 py-3 ${
                        isReserve
                          ? 'border-slate-200 bg-slate-100 opacity-70'
                          : isSelected
                            ? 'border-primary bg-primary-light'
                            : 'border-slate-200 bg-white'
                      }`}
                    >
                      <View className="flex-row items-center justify-between gap-2">
                        <View className="flex-1">
                          <Text
                            className={`text-sm font-semibold ${
                              isReserve ? 'text-slate-500' : 'text-slate-900'
                            }`}
                          >
                            {isEmptyNew
                              ? t('hardwareWallet.newAccountOption')
                              : t('hardwareWallet.accountNumber', {
                                  number: entry.account + 1
                                })}
                          </Text>
                          <Text className="text-xs text-slate-500">
                            {entry.path}
                          </Text>
                          {isReserve && (
                            <Text className="text-xs text-slate-600 mt-1">
                              {t('hardwareWallet.reserveAccountBadge')}
                            </Text>
                          )}
                          {duplicate && (
                            <Text className="text-xs text-primary mt-1">
                              {t('hardwareWallet.alreadyAddedBadge', {
                                walletName: duplicate.walletName
                              })}
                            </Text>
                          )}
                        </View>
                        {entry.role === 'user' && (
                          <Text className="text-sm font-medium text-slate-800">
                            {formatBalance(entry.balance)}
                          </Text>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
                {userAccounts.length <= 1 &&
                  !profile.discoveryResult.multipleReserveAccountsDetected &&
                  Object.keys(duplicateByAccount).length === 0 && (
                    <Button
                      mode="text"
                      disabled={busy}
                      onPress={() => setShowAccountPicker(false)}
                    >
                      {t('hardwareWallet.hideAccountPicker')}
                    </Button>
                  )}
              </View>
            ) : (
              selectedEntry && (
                <View className="gap-1">
                  <Text className="text-sm text-slate-600">
                    {selectedEntry.role === 'empty' && userAccounts.length > 0
                      ? `${t('hardwareWallet.newAccountOption')} (${selectedEntry.path})`
                      : `${t('hardwareWallet.accountNumber', {
                          number: selectedEntry.account + 1
                        })} (${selectedEntry.path})${
                          selectedEntry.role === 'user'
                            ? ` · ${formatBalance(selectedEntry.balance)}`
                            : ''
                        }`}
                  </Text>
                  {canToggleAccountPicker && (
                    <Button
                      testID="toggle-hardware-account-picker"
                      mode="text"
                      containerClassName="self-start !min-w-0"
                      textClassName="!text-xs"
                      disabled={busy}
                      onPress={() => setShowAccountPicker(true)}
                    >
                      {t('hardwareWallet.chooseDifferentAccount')}
                    </Button>
                  )}
                </View>
              )
            )}

            {selectedDuplicate && (
              <View className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5">
                <Text className="text-xs text-blue-900">
                  {t('hardwareWallet.duplicateAccountNotice', {
                    walletName: selectedDuplicate.walletName
                  })}
                </Text>
              </View>
            )}

            <Button
              testID={
                selectedDuplicate
                  ? 'open-existing-hardware-wallet'
                  : 'open-hardware-wallet'
              }
              loading={status === 'saving'}
              disabled={busy}
              onPress={openWallet}
            >
              {selectedDuplicate
                ? t('hardwareWallet.openExistingWallet')
                : t('hardwareWallet.openWallet')}
            </Button>
          </>
        ) : (
          <Button
            testID="connect-hardware-wallet"
            loading={busy}
            disabled={busy}
            onPress={connect}
          >
            {t('hardwareWallet.connect', { device: deviceLabel })}
          </Button>
        )}
        {!!error && (
          <Text accessibilityRole="alert" className="text-red-600">
            {error}
          </Text>
        )}
      </View>
    </KeyboardAwareScrollView>
  );
}
