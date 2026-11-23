// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import React, { useEffect, useRef, useState } from 'react';
import type { Network } from 'bitcoinjs-lib';
import { Alert, Text, View } from 'react-native';
import {
  UNSTABLE_usePreventRemove as usePreventRemove,
  useNavigation
} from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Button, KeyboardAwareScrollView } from '../../common/ui';
import { useSettings } from '../hooks/useSettings';
import { useLocalization } from '../hooks/useLocalization';
import { formatBtc } from '../lib/btcRates';
import { formatBlocks } from '../lib/format';
import { approveVaultPolicy } from '../lib/hww/vaultPolicy';
import type { NavigationPropsByScreenId } from '../screens';
import type { HardwareSigner } from '../lib/wallets';
import type { VaultSettings } from '../lib/vaults';

export default function HardwareVaultReview({
  signer,
  network,
  vaultSettings
}: {
  signer: HardwareSigner;
  network: Network;
  vaultSettings: VaultSettings;
}) {
  const { t } = useTranslation();
  const { locale, currency } = useLocalization();
  const { settings } = useSettings();
  const navigation = useNavigation<NavigationPropsByScreenId['CREATE_VAULT']>();
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const [step, setStep] = useState<
    'idle' | 'connect' | 'readPolicyKey' | 'register' | 'ready'
  >('idle');
  const [error, setError] = useState('');
  const busy = step !== 'idle' && step !== 'ready';
  // Closing an HTTP request doesn't dismiss a prompt on the device.
  usePreventRemove(busy, () =>
    Alert.alert(
      t('hardwareWallet.policyPendingTitle'),
      t('hardwareWallet.policyPendingMessage')
    )
  );
  useEffect(() => {
    navigation.setOptions({
      gestureEnabled: !busy,
      headerBackButtonMenuEnabled: !busy
    });
    return () => {
      navigation.setOptions({
        gestureEnabled: true,
        headerBackButtonMenuEnabled: true
      });
    };
  }, [busy, navigation]);
  const fundingQuote = vaultSettings.fundingQuote;
  if (!fundingQuote || !settings)
    throw new Error('Vault funding quote not set');

  const confirm = async () => {
    if (busy) return;
    setError('');
    setStep('connect');
    try {
      const approved = await approveVaultPolicy({
        signer,
        network,
        lockBlocks: vaultSettings.lockBlocks,
        onStep: nextStep => {
          if (mountedRef.current) setStep(nextStep);
        }
      });
      if (!mountedRef.current) return;
      setStep(approved ? 'ready' : 'idle');
      if (!approved) setError(t('hardwareWallet.policyDeclined'));
    } catch (error) {
      if (!mountedRef.current) return;
      setError(error instanceof Error ? error.message : String(error));
      setStep('idle');
    }
  };
  const amount = (amount: number) =>
    formatBtc({
      amount,
      subUnit: settings.SUB_UNIT,
      btcFiat: vaultSettings.btcFiat,
      locale,
      currency
    });
  const rows = [
    [t('vaultSetup.amountLabel'), amount(fundingQuote.vaultedAmount)],
    [
      t('vaultSetup.securityLockTimeLabel'),
      formatBlocks(vaultSettings.lockBlocks, t, locale, true)
    ],
    [t('hardwareWallet.vaultRescueAddress'), vaultSettings.coldAddress],
    [
      t('vaultSetup.unfreezeReserveLabel'),
      amount(fundingQuote.triggerReserveValue)
    ],
    [
      t('vaultSetup.packageFeeRate'),
      `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(vaultSettings.packageFeeRate)} sat/vB`
    ],
    [t('hardwareWallet.vaultPackageFee'), amount(fundingQuote.packageFee)]
  ];
  return (
    <KeyboardAwareScrollView contentContainerClassName="px-4 py-5 items-center">
      <View className="w-full max-w-screen-sm gap-4">
        <Text className="text-xl font-bold">
          {t('hardwareWallet.previewVault')}
        </Text>
        <Text className="text-base">
          {t('hardwareWallet.vaultPreviewNotice')}
        </Text>
        <View className="bg-white rounded-xl p-4 gap-3">
          {rows.map(([label, value]) => (
            <View key={label}>
              <Text className="font-semibold">{label}</Text>
              <Text selectable className="text-slate-600">
                {value}
              </Text>
            </View>
          ))}
        </View>
        {step === 'connect' && <Text>{t('hardwareWallet.connectSigner')}</Text>}
        {step === 'readPolicyKey' && (
          <Text>{t('hardwareWallet.readPolicyKey')}</Text>
        )}
        {step === 'register' && (
          <Text>{t('hardwareWallet.approvePolicy')}</Text>
        )}
        {step === 'ready' ? (
          <Text
            accessibilityLiveRegion="polite"
            className="text-base font-semibold"
          >
            {t('hardwareWallet.policyReady')}
          </Text>
        ) : (
          <Button
            testID="register-preview-policy"
            onPress={confirm}
            loading={busy}
          >
            {t('hardwareWallet.registerPreviewPolicy')}
          </Button>
        )}
        {!!error && (
          <Text accessibilityRole="alert" className="text-red-600">
            {error}
          </Text>
        )}
        <Text className="text-sm text-slate-600">
          {t('hardwareWallet.previewNextSteps')}
        </Text>
      </View>
    </KeyboardAwareScrollView>
  );
}
