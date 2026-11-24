// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import React, { useMemo, useState } from 'react';
import {
  useNavigation,
  useRoute,
  type RouteProp
} from '@react-navigation/native';
import { Platform, Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { v4 as uuid } from 'uuid';
import { ElectrumExplorer, EsploraExplorer } from '@bitcoinerlab/explorer';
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
import type {
  HardwareOnboardingProfile,
  HardwareOnboardingStep
} from '../lib/hww/onboarding';
import { networkMapping, type NetworkId } from '../lib/network';
import { defaultSettings } from '../lib/settings';
import { electrumParams, getAPIs } from '../lib/walletDerivedData';
import type { Signers, Wallet } from '../lib/wallets';
import type { NavigationPropsByScreenId, RootStackParamList } from '../screens';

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
  /** Network to scan and bind to the created wallet. */
  networkId: NetworkId;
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
  reserveMode = 'same-device',
  readProfile,
  buildWalletSigners,
  formatError
}: HardwareWalletSetupProps) {
  const { t } = useTranslation();
  const { locale, currency } = useLocalization();
  const { settings } = useSettings();
  const { onWallet } = useWallet();
  const { params } = useRoute<RouteProp<RootStackParamList, 'NEW_WALLET'>>();
  const navigation = useNavigation<NavigationPropsByScreenId['NEW_WALLET']>();
  const [status, setStatus] = useState<
    'idle' | HardwareOnboardingStep | 'saving'
  >('idle');
  const [error, setError] = useState('');
  const [profile, setProfile] = useState<HardwareOnboardingProfile>();
  const [selectedAccount, setSelectedAccount] = useState<number>(0);
  const [showAccountPicker, setShowAccountPicker] = useState<boolean>(false);

  const busy = status !== 'idle';
  const activeSettings = settings ?? defaultSettings;
  const network = networkMapping[networkId];

  const discoverAccounts = async (
    getAccountKeyRoot: (account: number) => Promise<string>
  ): Promise<DiscoveredHardwareAccountsResult> => {
    const { electrumAPI, esploraAPI } = getAPIs(networkId, activeSettings);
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
        discoverAccounts,
        onStep: step => {
          if (navigation.isFocused()) setStatus(step);
        }
      });
      if (!navigation.isFocused()) return;
      const detectedUserAccounts = nextProfile.discoveryResult.accounts.filter(
        entry => entry.role === 'user'
      );
      const firstSelectable =
        detectedUserAccounts[0] ??
        nextProfile.discoveryResult.accounts.find(
          entry => entry.role !== 'reserve'
        );
      setProfile(nextProfile);
      setSelectedAccount(firstSelectable?.account ?? 0);
      setShowAccountPicker(
        detectedUserAccounts.length > 1 ||
          nextProfile.discoveryResult.multipleReserveAccountsDetected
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

  const openWallet = async () => {
    if (!profile) return;
    setStatus('saving');
    setError('');
    try {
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
        networkId,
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
                  !profile.discoveryResult.multipleReserveAccountsDetected && (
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

            <Button
              testID="open-hardware-wallet"
              loading={status === 'saving'}
              disabled={busy}
              onPress={openWallet}
            >
              {t('hardwareWallet.openWallet')}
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
