// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import React, { useState } from 'react';
import {
  useNavigation,
  useRoute,
  type RouteProp
} from '@react-navigation/native';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { v4 as uuid } from 'uuid';
import { networks } from 'bitcoinjs-lib';
import { Button } from '../../common/ui';
import { useWallet } from '../hooks/useWallet';
import { readLedgerAccount } from '../lib/hww/ledger';
import SpeculosTransport from '../lib/hww/SpeculosTransport';
import { defaultSettings } from '../lib/settings';
import type { Wallet } from '../lib/wallets';
import type { NavigationPropsByScreenId, RootStackParamList } from '../screens';

export default function SpeculosWalletSetup() {
  const { t } = useTranslation();
  const { onWallet } = useWallet();
  const { params } = useRoute<RouteProp<RootStackParamList, 'NEW_WALLET'>>();
  const navigation = useNavigation<NavigationPropsByScreenId['NEW_WALLET']>();
  const [status, setStatus] = useState<'idle' | 'connecting' | 'saving'>(
    'idle'
  );
  const [error, setError] = useState('');
  const [publicSigner, setPublicSigner] =
    useState<Awaited<ReturnType<typeof readLedgerAccount>>>();

  const connect = async () => {
    setStatus('connecting');
    setError('');
    try {
      const signer = await readLedgerAccount({
        transport: { default: SpeculosTransport },
        network: networks.regtest
      });
      if (navigation.isFocused()) setPublicSigner(signer);
    } catch (error) {
      if (navigation.isFocused())
        setError(error instanceof Error ? error.message : String(error));
    } finally {
      if (navigation.isFocused()) setStatus('idle');
    }
  };

  const openWallet = async () => {
    if (!publicSigner) return;
    setStatus('saving');
    setError('');
    try {
      const { walletId } = params;
      const wallet: Wallet = {
        walletId,
        walletUUID: uuid(),
        walletName: t('hardwareWallet.ledger'),
        creationEpoch: Math.floor(Date.now() / 1000),
        version: defaultSettings.WALLETS_DATA_VERSION,
        networkId: 'REGTEST',
        signersEncryption: 'NONE',
        signersStorageEngine: 'MMKV',
        encryption: 'NONE'
      };
      await onWallet({
        wallet,
        newSigners: { 0: publicSigner },
        isGenerated: false
      });
      if (navigation.isFocused())
        navigation.replace('WALLET_HOME', { walletId });
    } catch (error) {
      if (navigation.isFocused())
        setError(error instanceof Error ? error.message : String(error));
    } finally {
      if (navigation.isFocused()) setStatus('idle');
    }
  };

  return (
    <View className="flex-1 justify-center self-center w-full max-w-screen-sm px-6 gap-4">
      <Text className="text-xl font-semibold">
        {t('hardwareWallet.ledger')}
      </Text>
      <Text className="text-base text-slate-600">
        {t('hardwareWallet.setupDescription')}
      </Text>
      {publicSigner ? (
        <>
          <Text className="text-base font-semibold">
            {t('hardwareWallet.accountReady')}
          </Text>
          <Button
            testID="open-hardware-wallet"
            loading={status === 'saving'}
            onPress={openWallet}
          >
            {t('hardwareWallet.openWallet')}
          </Button>
        </>
      ) : (
        <Button
          testID="connect-hardware-wallet"
          loading={status === 'connecting'}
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
  );
}
