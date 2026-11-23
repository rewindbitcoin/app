// Copyright (C) 2025 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

//These are the tests needed to run in case biometrics code is changed:✅❔❌
//  Do not grant system permissions on the systems popup on wallet creation
//    iOS (biometricsCurrentlyDisabledIOS) ✅
//    samsung SM_A515F CANNOT TEST - CAN NEVER HAPPEN ✅
//    samsung SM_G965F (red cover) CANNOT TEST - CAN NEVER HAPPEN ✅
//  After a Wallet was created with Biometrics, then disabled on the device.
//    iOS ✅
//    samsung SM_A515F CANNOT TEST - CAN NEVER HAPPEN ✅
//  Enter wrong finger/face and then Cancel the Biometrics Retry Popup on Wallet Creation
//    iOS ✅
//    samsung SM_G965F (red cover) ✅
//    samsung SM_A515F ✅
//  Cancel the Biometrics Popup on Wallet Login (already granted)
//    iOS ✅
//    samsung SM_G965F (red cover) ✅
//    samsung SM_A515F ✅
//  Repeated failures on Biometrics on Wallet Creation
//    iOS ✅
//    samsung SM_G965F (red cover) ✅
//      (Es necesario hacer un unlock con el patron para q vuelva a funcionar)
//    samsung SM_A515F ✅
//  Repeated failures on Biometrics on Wallet Login
//    iOS ✅
//    samsung SM_G965F (red cover) ✅
//    samsung SM_A515F ✅
//  Signup/signin with NO password and NO bio.
//    iOS ✅
//    samsung SM_G965F (red cover) ✅
//    samsung SM_A515F ✅
//  Test that if bio is disabled or cannot be used it prompts for password.
//    iOS ✅
//    samsung SM_G965F (red cover) CANNOT TEST - CANNOT DISABLE PER APP ✅
//    samsung SM_A515F CANNOT TEST - CANNOT DISABLE PER APP ✅
//  If bio is enabled but the user turns it off, the App does not prompt for password since this was a deliberate action by the user.
//    iOS ✅
//    samsung SM_G965F (red cover) CANNOT TEST - CANNOT DISABLE PER APP ✅
//    samsung SM_A515F CANNOT TEST - CANNOT DISABLE PER APP ✅
//  Add a new fingerprint/face
//    iOS ❔
//    samsung SM_G965F (red cover) ❔
//    samsung SM_A515F ❔
//  Biometrics broken on the device
//    faulty samsung SM_G965F (the one without red cover) ✅
//  Signup + Login with biometrics + password + verifying mnemonic (not skipping)
//    iOS ✅
//    samsung SM_G965F (red cover) ✅
//    samsung SM_A515F ✅

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { v4 as uuid } from 'uuid';
import { toHex } from 'uint8array-tools';
import { defaultSettings } from '../lib/settings';
import type { Wallet, Signer } from '../lib/wallets';
import {
  View,
  Text,
  Pressable,
  Keyboard,
  Platform,
  Linking
} from 'react-native';
import {
  checkReadWriteBiometricsAccessAsync,
  type Engine as StorageEngine
} from '../../common/lib/storage';
import {
  Button,
  ActivityIndicator,
  KeyboardAwareScrollView,
  Modal
} from '../../common/ui';
import { useTranslation } from 'react-i18next';
import Bip39, { validateMnemonic } from '../components/Bip39';
import ConfirmBip39 from '../components/ConfirmBip39';
import WalletAdvancedSettings, {
  type AdvancedSettings
} from '../components/WalletAdvancedSettings';
import { useSecureStorageInfo } from '../../common/contexts/SecureStorageInfoContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { generateMnemonic } from 'bip39';
import { isDevice } from 'expo-device';
import { NetworkId, networkMapping } from '../lib/network';
import {
  useNavigation,
  type RouteProp,
  useRoute
} from '@react-navigation/native';
import { getPasswordDerivedCipherKey } from '../../common/lib/cipher';
import { getMasterNode } from '../lib/vaultDescriptors';
import Password from '../components/Password';
import type { RootStackParamList, NavigationPropsByScreenId } from '../screens';
import { shallowEqualArrays } from 'shallow-equal';
import { useWallet } from '../hooks/useWallet';

// Keep the emulator transport out of production bundles.
const SpeculosWalletSetup =
  __DEV__ && (Platform.OS === 'android' || (Platform.OS === 'ios' && !isDevice))
    ? React.lazy(() => import('../components/SpeculosWalletSetup'))
    : null;

export default function NewWalletScreen() {
  const { t } = useTranslation();
  const [kind, setKind] = useState<'software' | 'speculos'>();
  if (!SpeculosWalletSetup || kind === 'software')
    return <SoftwareWalletSetup />;
  if (kind === 'speculos')
    return (
      <React.Suspense fallback={null}>
        <SpeculosWalletSetup />
      </React.Suspense>
    );
  return (
    <View className="flex-1 justify-center self-center w-full max-w-screen-sm px-6 gap-4">
      <Text className="text-xl font-semibold">
        {t('hardwareWallet.chooseType')}
      </Text>
      <Button mode="secondary" onPress={() => setKind('software')}>
        {t('hardwareWallet.software')}
      </Button>
      <Button
        testID="choose-hardware-wallet"
        onPress={() => setKind('speculos')}
      >
        {t('hardwareWallet.ledger')}
      </Button>
    </View>
  );
}

function SoftwareWalletSetup() {
  const { onWallet, logOut } = useWallet();

  const route = useRoute<RouteProp<RootStackParamList, 'NEW_WALLET'>>();
  const navigation = useNavigation<NavigationPropsByScreenId['NEW_WALLET']>();
  const walletId = route.params?.walletId;
  if (walletId === undefined)
    throw new Error(`Wallets should have been loaded`);
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { secureStorageInfo } = useSecureStorageInfo();
  if (!secureStorageInfo)
    throw new Error('Could not retrieve Secure Storage availability');
  const { canUseSecureStorage } = secureStorageInfo;
  const [isImport, setIsImport] = useState<boolean>(false);
  const [isConfirmBip39, setIsConfirmBip39] = useState<boolean>(false);
  const [isHiddenBip39ConfModal, setIsHiddenBip39ConfModal] =
    useState<boolean>(false);
  //const [words, setWords] = useState<string[]>(Array(12).fill(''));
  const [words, setWords] = useState<string[]>(generateMnemonic().split(' '));
  const validMnemonic = validateMnemonic(words.join(' '));
  const [advancedSettings, setAdvancedSettings] = useState<AdvancedSettings>({
    signersStorageEngine: canUseSecureStorage
      ? 'SECURESTORE'
      : Platform.OS === 'web'
        ? 'IDB'
        : 'MMKV',
    signersPassword: undefined,
    encryption: 'SEED_DERIVED',
    networkId: 'TAPE'
  });
  //If canUseSecureStorage is revoked:
  useEffect(() => {
    if (
      canUseSecureStorage === false &&
      advancedSettings.signersStorageEngine === 'SECURESTORE'
    ) {
      setAdvancedSettings({
        ...advancedSettings,
        signersStorageEngine: Platform.OS === 'web' ? 'IDB' : 'MMKV'
      });
    }
  }, [canUseSecureStorage, advancedSettings]);

  const [creatingWallet, setCreatingWallet] = useState<boolean>(false);
  const [iOSBiometricsDeclined, setIOSBiometricsDeclined] =
    useState<boolean>(false);

  const onAdvancedSettings = useCallback(
    (advancedSettings: AdvancedSettings) =>
      setAdvancedSettings(advancedSettings),
    []
  );

  const onWords = useCallback((words: string[]) => {
    if (validateMnemonic(words.join(' '))) Keyboard.dismiss();
    setWords(words);

    setWords(currentWords => {
      if (!shallowEqualArrays(currentWords, words)) return words;
      else return currentWords;
    });
  }, []);

  useEffect(() =>
    navigation.addListener('beforeRemove', () => {
      //Fired only when going back (not when going fwd / replacing)
      logOut();
    })
  );

  const switchNewImport = useCallback(() => {
    setWords(isImport ? generateMnemonic().split(' ') : Array(12).fill(''));
    setIsImport(!isImport);
  }, [isImport]);
  /**
   * import or create a new wallet
   */
  const addWallet = useCallback(
    async (
      words: string[],
      encryption: 'NONE' | 'SEED_DERIVED',
      signersPassword: string | undefined,
      signersStorageEngine: StorageEngine,
      networkId: NetworkId
    ) => {
      //In iOS the system lets the user encrypt and save data with biometrics
      //without requesting user access to biometrics.
      //iOS only requests bio access grants for reading. So it's better to ask
      //the user grants before creating the wallet. Otherwise the user
      //won't be able to access it if it does not grant biometrics acces when
      //accessing the wallet later.
      //In Android, the user is asked for biometrics access on write operations
      //too. Then it is not necessary to re-request it here (this would require
      //many fingerprint operations).
      //TLDR: user declining biometrics are handled:
      //  - Android: in WalletHomeScreen (See biometricsRequestNotAccepted)
      //  - iOS: in NewWalletScreen (see below)
      if (signersStorageEngine === 'SECURESTORE' && Platform.OS === 'ios') {
        const readWriteAccess = await checkReadWriteBiometricsAccessAsync(
          //This is the authenticatinPrompt. This in fact is only shown in fingerprint dialogs.
          //In iOS (for FaceID) you end up seeing only NSFaceIDUsageDescription.
          //
          //So, try to have a good message for NSFaceIDUsageDescription that works for both creating/reading wallets
          //On fingerprint-devices, users will see:
          t('app.secureStorageCreationAuthenticationPrompt')
        );
        if (!navigation.isFocused()) return; //after each await
        if (readWriteAccess === false) {
          setIOSBiometricsDeclined(true);
          return; //Eary stop here!
        }
      }

      setCreatingWallet(true);
      // We yield TWO frames before the heavy work (getMasterNode which
      // will load discoveryFactory):
      //
      // - setting state setCreatingWallet(true) schedules React to render the spinner.
      // - The 1st requestAnimationFrame callback runs BEFORE the next
      //   frame's paint. If we start
      //   heavy work right after that, we block the paint and the spinner never
      //   appears.
      // - The 2nd RAF gives the UI thread a full frame to actually COMMIT + PAINT
      //   the spinner (and start its animation). We resume on the following frame.
      //   At that point the spinner is spinning, even if we block the next frame.
      //
      // Note: a microtask (Promise.resolve/queueMicrotask) or setTimeout(0) is not
      // enough; they both happen before paint. Two RAFs is the reliable paint-yield.
      await new Promise(resolve => requestAnimationFrame(resolve));
      await new Promise(resolve => requestAnimationFrame(resolve));
      if (!navigation.isFocused()) return; //after each await

      const wallet: Wallet = {
        creationEpoch: Math.floor(Date.now() / 1000),
        walletId,
        walletUUID: uuid(),
        version: defaultSettings.WALLETS_DATA_VERSION,
        networkId,
        ...(!isImport ? { lastP2PBackupVaultIndex: -1 } : {}),
        signersEncryption: signersPassword ? 'PASSWORD' : 'NONE',
        signersStorageEngine,
        encryption
      };
      const signerId = 0; //RewindBitcoin v1.0 has Only 1 signer anyway
      const network = networkMapping[networkId];
      const mnemonic = words.join(' ');
      const masterNode = getMasterNode(mnemonic, network);
      const masterFingerprint = toHex(masterNode.fingerprint);
      const signersCipherKey = signersPassword
        ? await getPasswordDerivedCipherKey(signersPassword)
        : undefined;
      if (!navigation.isFocused()) return; //after each await
      const signer: Signer = {
        masterFingerprint,
        type: 'SOFTWARE',
        mnemonic
      };
      await onWallet({
        wallet,
        ...(signersCipherKey ? { signersCipherKey } : {}),
        newSigners: {
          [signerId]: signer
        },
        isGenerated: !isImport
      });
      if (!navigation.isFocused()) return; //after each await
      navigation.replace('WALLET_HOME', { walletId });
    },
    [navigation, onWallet, walletId, t, isImport]
  );

  const hasAskedNonSecureSignersToSetPassword = useRef<boolean>(false);
  const onImport = useCallback(async () => {
    if (
      !canUseSecureStorage &&
      !advancedSettings.signersPassword &&
      hasAskedNonSecureSignersToSetPassword.current === false
    ) {
      hasAskedNonSecureSignersToSetPassword.current = true;
      setAskNonSecureSignersPassword(true);
    } else {
      await addWallet(
        words,
        advancedSettings.encryption,
        advancedSettings.signersPassword,
        advancedSettings.signersStorageEngine,
        advancedSettings.networkId
      );
    }
  }, [
    canUseSecureStorage,
    addWallet,
    words,
    advancedSettings.encryption,
    advancedSettings.signersPassword,
    advancedSettings.signersStorageEngine,
    advancedSettings.networkId
  ]);

  const onBip39ConfirmationIsRequested = useCallback(() => {
    setIsConfirmBip39(true);
    setIsHiddenBip39ConfModal(false);
  }, []);
  const onBip39Cancel = useCallback(() => {
    setIsConfirmBip39(false);
  }, []);
  //https://github.com/react-native-modal/react-native-modal?tab=readme-ov-file#i-cant-show-multiple-modals-one-after-another
  const onBip39ConfirmationModalHidden = useCallback(() => {
    setIsHiddenBip39ConfModal(true);
  }, []);
  const onBip39ConfirmedOrSkipped = useCallback(async () => {
    setIsConfirmBip39(false);
    if (
      !canUseSecureStorage &&
      !advancedSettings.signersPassword &&
      hasAskedNonSecureSignersToSetPassword.current === false
    ) {
      hasAskedNonSecureSignersToSetPassword.current = true;
      setAskNonSecureSignersPassword(true);
    } else {
      await addWallet(
        words,
        advancedSettings.encryption,
        advancedSettings.signersPassword,
        advancedSettings.signersStorageEngine,
        advancedSettings.networkId
      );
    }
  }, [
    canUseSecureStorage,
    addWallet,
    words,
    advancedSettings.encryption,
    advancedSettings.signersPassword,
    advancedSettings.signersStorageEngine,
    advancedSettings.networkId
  ]);

  const [askNonSecureSignersPassword, setAskNonSecureSignersPassword] =
    useState<boolean>(false);
  const onNonSecureSignerPasswordCancel = useCallback(() => {
    hasAskedNonSecureSignersToSetPassword.current = false;
    setAskNonSecureSignersPassword(false);
  }, []);
  const onNonSecureSignerContinueWithoutPassword = useCallback(async () => {
    setAskNonSecureSignersPassword(false);
    await addWallet(
      words,
      advancedSettings.encryption,
      undefined,
      advancedSettings.signersStorageEngine,
      advancedSettings.networkId
    );
  }, [
    addWallet,
    words,
    advancedSettings.encryption,
    advancedSettings.signersStorageEngine,
    advancedSettings.networkId
  ]);

  const onNonSecureSignerPassword = useCallback(
    async (password: string) => {
      setAskNonSecureSignersPassword(false);
      await addWallet(
        words,
        advancedSettings.encryption,
        password,
        advancedSettings.signersStorageEngine,
        advancedSettings.networkId
      );
    },
    [
      addWallet,
      words,
      advancedSettings.encryption,
      advancedSettings.signersStorageEngine,
      advancedSettings.networkId
    ]
  );

  const [networktHelp, showNetworkHelp] = useState<boolean>(false);
  return canUseSecureStorage === undefined ? (
    <View className="flex-1 justify-center">
      <ActivityIndicator size={'large'} />
    </View>
  ) : creatingWallet ? (
    <View className="flex-1 justify-center px-4">
      <ActivityIndicator size={'large'} />
      <Text className="mt-10 text-center text-xl">
        {t('wallet.creatingWallet')}
      </Text>
    </View>
  ) : (
    <>
      <KeyboardAwareScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          //flexGrow: 1,
          //justifyContent: 'center',
          paddingTop: 20,
          paddingBottom: 20 + insets.bottom,
          alignItems: 'center'
        }}
      >
        <View className="max-w-screen-sm p-4 gap-4">
          <Text className="native:text-base web:text-sm web:sm:text-base text-slate-600">
            {isImport
              ? t('bip39.importWalletSubText')
              : t('bip39.createWalletSubText')}
          </Text>
          <Pressable
            hitSlop={10}
            className="hover:opacity-40 active:opacity-40 self-start"
            onPress={switchNewImport}
          >
            <Text className="pb-2 text-primary native:text-base web:text-sm web:sm:text-base">
              {isImport ? t('bip39.chooseNew') : t('bip39.chooseImport')}
            </Text>
          </Pressable>
          <Bip39
            readonly={!isImport}
            hideWords={isConfirmBip39}
            words={words}
            onWords={onWords}
          />
          <View className="mt-4">
            <WalletAdvancedSettings
              canUseSecureStorage={canUseSecureStorage}
              advancedSettings={advancedSettings}
              onAdvancedSettings={onAdvancedSettings}
            />
          </View>
          <View className="mb-4 mt-4">
            <Button
              disabled={!validMnemonic}
              onPress={isImport ? onImport : onBip39ConfirmationIsRequested}
            >
              {advancedSettings.networkId === 'BITCOIN' && isImport
                ? t('wallet.importRealBtcButton')
                : advancedSettings.networkId !== 'BITCOIN' && isImport
                  ? t('wallet.importNonRealBtcButton')
                  : advancedSettings.networkId === 'BITCOIN' && !isImport
                    ? t('wallet.createRealBtcButton')
                    : t('wallet.createNonRealBtcButton')}
            </Button>
            <View className="flex-row flex-wrap justify-center mt-4">
              <Text
                className={`native:text-sm web:text-xs web:sm:text-sm text-slate-600`}
              >
                {advancedSettings.networkId === 'BITCOIN'
                  ? t('wallet.realWalletWarning')
                  : t('wallet.testingWalletInfo')}{' '}
              </Text>
              <Pressable
                className="active:opacity-60 hover:opacity-60"
                hitSlop={10}
                onPress={() => showNetworkHelp(true)}
              >
                <Text
                  className={`native:text-sm web:text-xs web:sm:text-sm text-primary`}
                >
                  {t('learnMore')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
        <ConfirmBip39
          isVisible={isConfirmBip39}
          network={networkMapping[advancedSettings.networkId]}
          words={words}
          onConfirmedOrSkipped={onBip39ConfirmedOrSkipped}
          onCancel={onBip39Cancel}
          onModalHide={onBip39ConfirmationModalHidden}
        />
      </KeyboardAwareScrollView>
      <Modal
        title={t('network.testOrRealTitle')}
        icon={{
          family: 'FontAwesome5',
          name: 'bitcoin'
        }}
        isVisible={networktHelp}
        onClose={() => showNetworkHelp(false)}
        closeButtonText={t('understoodButton')}
      >
        <Text className="text-base px-2">{t('help.network')}</Text>
      </Modal>
      <Modal
        //This Modal one can open in iOS devices only.
        //User declineations of biometrics in Android are handled in
        //WalletHomeScreen.
        //See: addWallet in NewWalletScreen for detailed explanation.
        title={t('wallet.biometricsErrorTitle')}
        icon={{ family: 'MaterialIcons', name: 'error' }}
        isVisible={isHiddenBip39ConfModal && iOSBiometricsDeclined}
        onClose={() => {
          setIOSBiometricsDeclined(false);
        }}
        customButtons={
          <View className="items-center gap-6 gap-y-4 flex-row flex-wrap justify-center mb-4">
            <Button
              mode={!canUseSecureStorage ? 'secondary' : 'primary'}
              onPress={() => setIOSBiometricsDeclined(false)}
            >
              {t('understoodButton')}
            </Button>
            {!canUseSecureStorage && (
              <Button mode="primary" onPress={Linking.openSettings}>
                {t('wallet.new.openSettingsButton')}
              </Button>
            )}
          </View>
        }
      >
        <View className="px-2 items-center">
          <Text className="text-base">
            {t('wallet.new.biometricsRequestDeclined') +
              '\n\n' +
              (canUseSecureStorage
                ? t('wallet.new.biometricsHowDisable')
                : Platform.OS === 'ios'
                  ? t('wallet.new.biometricsCurrentlyDisabledIOS')
                  : //biometricsCurrentlyDisabledNonIOS will never show up
                    t('wallet.new.biometricsCurrentlyDisabledNonIOS'))}
          </Text>
        </View>
      </Modal>
      <Password
        mode="OPTIONAL_SET"
        isVisible={askNonSecureSignersPassword && isHiddenBip39ConfModal}
        onPassword={onNonSecureSignerPassword}
        onContinueWithoutPassword={onNonSecureSignerContinueWithoutPassword}
        onCancel={onNonSecureSignerPasswordCancel}
      />
    </>
  );
}
