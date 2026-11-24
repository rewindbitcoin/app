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
import { networks } from 'bitcoinjs-lib';
import { ElectrumExplorer, EsploraExplorer } from '@bitcoinerlab/explorer';
import { Button, KeyboardAwareScrollView } from '../../common/ui';
import { useLocalization } from '../hooks/useLocalization';
import { useSettings } from '../hooks/useSettings';
import { useWallet } from '../hooks/useWallet';
import {
  discoverHardwareStandardAccounts,
  type DiscoveredHardwareAccountsResult
} from '../lib/backup/onchain';
import { formatBtc } from '../lib/btcRates';
import {
  buildLedgerSignerFromSelection,
  isLedgerUserRejection,
  readLedgerOnboardingProfile,
  type LedgerOnboardingProfile
} from '../lib/hww/ledger';
import SpeculosTransport from '../lib/hww/SpeculosTransport';
import { defaultSettings } from '../lib/settings';
import { electrumParams, getAPIs } from '../lib/walletDerivedData';
import type { Wallet } from '../lib/wallets';
import type { NavigationPropsByScreenId, RootStackParamList } from '../screens';

export default function SpeculosWalletSetup() {
  const { t } = useTranslation();
  const { locale, currency } = useLocalization();
  const { settings } = useSettings();
  const { onWallet } = useWallet();
  const { params } = useRoute<RouteProp<RootStackParamList, 'NEW_WALLET'>>();
  const navigation = useNavigation<NavigationPropsByScreenId['NEW_WALLET']>();
  const [status, setStatus] = useState<
    'idle' | 'connect' | 'discoverAccounts' | 'saving'
  >('idle');
  const [error, setError] = useState('');
  const [profile, setProfile] = useState<LedgerOnboardingProfile>();
  const [selectedAccount, setSelectedAccount] = useState<number>(0);
  const [showAccountPicker, setShowAccountPicker] = useState<boolean>(false);

  const busy = status !== 'idle';
  const activeSettings = settings ?? defaultSettings;

  const discoverAccounts = async (
    getAccountKeyRoot: (account: number) => Promise<string>
  ): Promise<DiscoveredHardwareAccountsResult> => {
    const { electrumAPI, esploraAPI } = getAPIs('REGTEST', activeSettings);
    const network = networks.regtest;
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
      const nextProfile = await readLedgerOnboardingProfile({
        transport: { default: SpeculosTransport },
        network: networks.regtest,
        discoverAccounts,
        onStep: step => {
          if (navigation.isFocused()) setStatus(step);
        }
      });
      if (!navigation.isFocused()) return;
      const userAccounts = nextProfile.discoveryResult.accounts.filter(
        entry => entry.role === 'user'
      );
      const firstSelectable =
        userAccounts[0] ??
        nextProfile.discoveryResult.accounts.find(
          entry => entry.role !== 'reserve'
        );
      setProfile(nextProfile);
      setSelectedAccount(firstSelectable?.account ?? 0);
      setShowAccountPicker(
        userAccounts.length > 1 ||
          nextProfile.discoveryResult.multipleReserveAccountsDetected
      );
    } catch (err) {
      if (navigation.isFocused()) {
        setError(
          isLedgerUserRejection(err)
            ? t('hardwareWallet.policyDeclined')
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
      const { signer, reserveAccountIndex } = buildLedgerSignerFromSelection({
        profile,
        selectedAccount
      });
      const wallet: Wallet = {
        walletId,
        walletUUID: uuid(),
        walletName:
          selectedAccount > 0
            ? `${t('hardwareWallet.ledger')} #${selectedAccount + 1}`
            : t('hardwareWallet.ledger'),
        creationEpoch: Math.floor(Date.now() / 1000),
        version: defaultSettings.WALLETS_DATA_VERSION,
        networkId: 'REGTEST',
        reserveAccountIndex,
        signersEncryption: 'NONE',
        signersStorageEngine: 'MMKV',
        encryption: 'NONE'
      };
      await onWallet({
        wallet,
        newSigners: { 0: signer },
        isGenerated: false
      });
      if (navigation.isFocused())
        navigation.replace('WALLET_HOME', { walletId });
    } catch (err) {
      if (navigation.isFocused())
        setError(err instanceof Error ? err.message : String(err));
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
        <Text className="text-xl font-semibold">
          {t('hardwareWallet.ledger')}
        </Text>
        <Text className="text-base text-slate-600">
          {t('hardwareWallet.setupDescription')}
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
                      testID={`ledger-account-option-${entry.account}`}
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
                      testID="toggle-ledger-account-picker"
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
            {t('hardwareWallet.connect')}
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
