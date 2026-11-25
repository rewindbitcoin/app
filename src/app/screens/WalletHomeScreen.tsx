// Copyright (C) 2025 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

//TODO:: disable Send and Freeze buttons if !apiReachable (for freeze cBVaultsReaderAPIReachable)
//Receive may be left... for offline receive
import React, {
  useCallback,
  useRef,
  useEffect,
  useMemo,
  useState
} from 'react';
import Password from '../components/Password';
import Transactions from '../components/Transactions';
import RefreshIconAnimated from '../components/RefreshIconAnimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Alert,
  View,
  Text,
  Pressable,
  Platform,
  NativeSyntheticEvent,
  NativeScrollEvent,
  LayoutChangeEvent,
  ScrollView,
  Linking
} from 'react-native';
import { RefreshControl } from 'react-native-web-refresh-control';

import {
  KeyboardAwareScrollView,
  useTheme,
  TabBar,
  Button,
  ActivityIndicator,
  Modal,
  useToast
} from '../../common/ui';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import {
  useNavigation,
  type RouteProp,
  useRoute,
  useIsFocused,
  UNSTABLE_usePreventRemove as usePreventRemove,
  type NavigationAction
} from '@react-navigation/native';
import { getPasswordDerivedCipherKey } from '../../common/lib/cipher';

import WalletButtons from '../components/WalletButtons';
import WalletHeader from '../components/WalletHeader';
import Vaults from '../components/Vaults';
import {
  type RootStackParamList,
  type NavigationPropsByScreenId,
  SETTINGS
} from '../screens';
import { lighten } from 'polished';

import { useFaucet } from '../hooks/useFaucet';
import { useWallet } from '../hooks/useWallet';
import { walletTitle } from '../lib/wallets';
import { isHardwareUserRejection } from '../lib/hww/hardwareSigner';
import { transactionFromHex } from '../lib/bitcoin';
import {
  getVaultCreationChangeOutputRef,
  getVaultOutputRef,
  getVaultTriggerReserveOutputRef
} from '../lib/vaultLabels';
import { useSecureStorageInfo } from '../../common/contexts/SecureStorageInfoContext';
import { useNetStatus } from '../hooks/useNetStatus';

const ErrorView = ({
  errorMessage,
  goBack,
  action
}: {
  errorMessage: string;
  goBack: () => void;
  action?: React.ReactNode;
}) => {
  const { t } = useTranslation();
  return (
    <View className="flex-1 justify-center p-4 gap-2 max-w-screen-sm">
      <KeyboardAwareScrollView contentContainerClassName="items-center">
        <Text className="text-base mb-4">{errorMessage}</Text>
      </KeyboardAwareScrollView>
      <View className="items-center gap-6 gap-y-4 flex-row flex-wrap justify-center mt-4 mb-8">
        <Button mode={action ? 'secondary' : 'text'} onPress={goBack}>
          {t('goBack')}
        </Button>
        {action}
      </View>
    </View>
  );
};

//Using chrome dev tools, refresh the screen, after choosing a mobile size to activate it:
const hasTouch =
  Platform.OS === 'web'
    ? 'ontouchstart' in window || navigator.maxTouchPoints > 0
    : true; // Assume touch is available for iOS and Android

const WalletHomeScreen = () => {
  const navigation = useNavigation<NavigationPropsByScreenId['WALLET_HOME']>();
  const route = useRoute<RouteProp<RootStackParamList, 'WALLET_HOME'>>();
  const walletId = route.params.walletId;
  const { t } = useTranslation();

  const [activeTabIndex, setActiveTabIndex] = useState<number>(0);

  const [userTriggeredRefresh, setUserTriggeredRefresh] =
    useState<boolean>(false);

  const { explorerReachable } = useNetStatus();

  const {
    signersStorageEngineMismatch,
    vaults,
    vaultsStatuses,
    accounts,
    discoveryReady,
    utxosData,
    historyData,
    signers,
    updateVaultStatus,
    syncBlockchain,
    syncingBlockchain,
    wallet,
    wallets,
    walletStatus,
    requiresPassword,
    btcFiat,
    tipStatus,
    onWallet,
    logOut,
    fetchBlockTime,
    pushTx,
    feeEstimates,
    blockExplorerURL,
    watchtowerAPI,
    setVaultNotificationAcknowledged,
    syncWatchtowerRegistration,
    unrecoveredHardwareVaultsCount,
    recoverHardwareVaults,
    pendingHardwareVault,
    clearPendingHardwareVault,
    pushVaultRegisterWTAndUpdateStates,
    setWalletLabelTextsIfEmpty,
    pushToken,
    setPushToken
  } = useWallet();
  const { netRequest } = useNetStatus();
  const toast = useToast();
  const signer = signers?.[0];
  const isHardwareWallet = signer !== undefined && signer.type !== 'SOFTWARE';
  const [hardwareRecoveryStep, setHardwareRecoveryStep] = useState<
    'idle' | 'connect' | 'recoverySecret' | 'scanning'
  >('idle');
  const [retryingPendingVault, setRetryingPendingVault] =
    useState<boolean>(false);
  const tabs = [t('wallet.vaultTab'), t('wallet.historyTab')];

  useEffect(() => {
    if (pendingHardwareVault && vaults?.[pendingHardwareVault.vault.vaultId]) {
      clearPendingHardwareVault().catch(err =>
        console.warn('Could not clear already-synced pending vault', err)
      );
    }
  }, [clearPendingHardwareVault, pendingHardwareVault, vaults]);

  const handleRetryPendingHardwareVault = useCallback(async () => {
    if (!pendingHardwareVault || !signer || retryingPendingVault) return;
    setRetryingPendingVault(true);
    try {
      const { status: pushStatus } = await netRequest({
        whenToastErrors: 'ON_ANY_ERROR',
        errorMessage: message => t('createVault.vaultPushError', { message }),
        func: () =>
          pushVaultRegisterWTAndUpdateStates(
            pendingHardwareVault.vault,
            pendingHardwareVault.customChangeDescriptorWithIndex,
            pendingHardwareVault.backupTxHex
          )
      });
      if (pushStatus === 'SUCCESS') {
        await clearPendingHardwareVault();
        try {
          const { vault, backupTxHex, vaultName, createVaultTxLabel } =
            pendingHardwareVault;
          const autoLabelEntries: Array<{
            type: 'tx' | 'addr' | 'output';
            ref: string;
            label: string;
          }> = [
            { type: 'output', ref: getVaultOutputRef(vault), label: vaultName },
            {
              type: 'addr',
              ref: vault.coldAddress,
              label: t('wallet.vault.actionLabels.emergencyAddress', {
                vaultName
              })
            },
            {
              type: 'tx',
              ref: transactionFromHex(vault.vaultTxHex).txId,
              label: createVaultTxLabel
            },
            {
              type: 'tx',
              ref: transactionFromHex(backupTxHex).txId,
              label: t('wallet.vault.actionLabels.onChainBackup', { vaultName })
            }
          ];
          const triggerReserveRef = getVaultTriggerReserveOutputRef({
            vault,
            signer
          });
          if (triggerReserveRef)
            autoLabelEntries.push({
              type: 'output',
              ref: triggerReserveRef,
              label: t('wallet.vault.actionLabels.unfreezeFeeReserve', {
                vaultName
              })
            });
          const changeRef = getVaultCreationChangeOutputRef({ vault, signer });
          if (changeRef)
            autoLabelEntries.push({
              type: 'output',
              ref: changeRef,
              label: t('wallet.vault.actionLabels.vaultCreationChange', {
                vaultName
              })
            });
          if (autoLabelEntries.length)
            await setWalletLabelTextsIfEmpty(autoLabelEntries);
        } catch (labelErr) {
          console.warn(
            'Failed to save retried hardware vault labels',
            labelErr
          );
        }
        toast.show(t('createVault.vaultSuccess'), {
          type: 'success',
          duration: 4000
        });
      }
    } finally {
      setRetryingPendingVault(false);
    }
  }, [
    clearPendingHardwareVault,
    netRequest,
    pendingHardwareVault,
    pushVaultRegisterWTAndUpdateStates,
    retryingPendingVault,
    setWalletLabelTextsIfEmpty,
    signer,
    t,
    toast
  ]);

  const handleDiscardPendingHardwareVault = useCallback(() => {
    Alert.alert(
      t('hardwareWallet.discardPendingBroadcastConfirmTitle'),
      t('hardwareWallet.discardPendingBroadcastConfirmMessage'),
      [
        { text: t('cancelButton'), style: 'cancel' },
        {
          text: t('hardwareWallet.discardPendingBroadcast'),
          style: 'destructive',
          onPress: () => {
            clearPendingHardwareVault().catch(err =>
              console.warn('Could not discard pending hardware vault', err)
            );
          }
        }
      ]
    );
  }, [clearPendingHardwareVault, t]);

  const handleRecoverHardwareVaults = useCallback(async () => {
    if (hardwareRecoveryStep !== 'idle') return;
    setHardwareRecoveryStep('connect');
    try {
      const { recoveredCount, addedCount } = await recoverHardwareVaults({
        onStep: step => setHardwareRecoveryStep(step)
      });
      toast.show(
        addedCount > 0
          ? t('hardwareWallet.recoverVaultsSuccess', { count: addedCount })
          : recoveredCount > 0
            ? t('hardwareWallet.recoverVaultsAlreadySynced', {
                count: recoveredCount
              })
            : t('hardwareWallet.recoverVaultsNone'),
        { type: addedCount > 0 ? 'success' : 'normal', duration: 4000 }
      );
    } catch (err) {
      toast.show(
        isHardwareUserRejection(err)
          ? t('hardwareWallet.policyDeclined')
          : err instanceof Error
            ? err.message
            : String(err),
        { type: 'warning', duration: 4000 }
      );
    } finally {
      setHardwareRecoveryStep('idle');
    }
  }, [hardwareRecoveryStep, recoverHardwareVaults, t, toast]);
  const [temporaryRescueVaults, setTemporaryRescueVaults] = useState<
    Set<string>
  >(() => new Set());
  const [pendingLeaveAction, setPendingLeaveAction] =
    useState<NavigationAction>();
  const confirmedLeaveAction = useRef<NavigationAction | undefined>(undefined);
  const onTemporaryRescueWalletChange = useCallback(
    (vaultId: string, active: boolean) => {
      setTemporaryRescueVaults(current => {
        if (current.has(vaultId) === active) return current;
        const next = new Set(current);
        if (active) next.add(vaultId);
        else next.delete(vaultId);
        return next;
      });
    },
    []
  );
  usePreventRemove(temporaryRescueVaults.size > 0, ({ data }) =>
    setPendingLeaveAction(data.action)
  );
  if (wallet && walletId !== wallet.walletId)
    throw new Error(
      `Navigated to walletId ${walletId} which does not correspond to the one in the context ${wallet?.walletId}`
    );

  const { secureStorageInfo } = useSecureStorageInfo();
  //if (!secureStorageInfo)
  //  throw new Error('Could not retrieve Secure Storage availability');
  //const { canUseSecureStorage } = secureStorageInfo;

  useEffect(() =>
    navigation.addListener('beforeRemove', event => {
      if (!event.defaultPrevented) logOut();
    })
  );

  const faucetPending = useFaucet();
  const syncingOrFaucetPendingOrExplorerConnecting: boolean =
    syncingBlockchain || faucetPending || explorerReachable === undefined;

  const title =
    !wallet || !wallets
      ? t('app.walletTitle')
      : walletTitle(wallet, wallets, t);

  const theme = useTheme();

  const navOptions = useMemo(
    () => ({
      // In ios the title is rendered with some delay,
      // so better make it appear with a nice fade in touch
      title,
      headerRight: () => (
        <View className="flex-row justify-between gap-5 items-center">
          <Pressable
            hitSlop={10}
            onPress={
              syncingOrFaucetPendingOrExplorerConnecting
                ? undefined
                : syncBlockchain
            }
            className={`${!syncingOrFaucetPendingOrExplorerConnecting ? 'hover:opacity-90' : ''} active:scale-95 active:opacity-90 ${
              syncingOrFaucetPendingOrExplorerConnecting && userTriggeredRefresh //if the user triggered, then we show the native RefreshControl and therefore no need to make this so prominent
                ? 'opacity-20 cursor-default'
                : 'opacity-100'
            }`}
          >
            <RefreshIconAnimated
              hasTouch={hasTouch}
              syncingOrFaucetPendingOrExplorerConnecting={
                syncingOrFaucetPendingOrExplorerConnecting
              }
              userTriggeredRefresh={userTriggeredRefresh}
              size={17}
            />
          </Pressable>
          <Pressable
            hitSlop={10}
            className={`hover:opacity-90 active:scale-95 active:opacity-90`}
            onPress={() => navigation.navigate(SETTINGS, { walletId })}
          >
            <Ionicons
              name="settings-outline"
              size={20}
              color={theme.colors.primary}
            />
          </Pressable>
        </View>
      ),
      headerRightContainerStyle: { marginRight: 16 },
      headerBackButtonMenuEnabled: temporaryRescueVaults.size === 0
    }),
    [
      theme.colors.primary,
      title,
      syncBlockchain,
      userTriggeredRefresh,
      syncingOrFaucetPendingOrExplorerConnecting,
      navigation,
      walletId,
      temporaryRescueVaults.size
    ]
  );
  useEffect(() => navigation.setOptions(navOptions), [navigation, navOptions]);

  const goBack = useCallback(async () => {
    if (navigation.canGoBack()) navigation.goBack();
  }, [navigation]);
  const logOutAndGoBack = useCallback(() => {
    logOut();
    if (navigation.canGoBack()) navigation.goBack();
  }, [navigation, logOut]);

  // Use btcFiat, and any other data or functions provided by the context
  // ...

  const onPasswordCancel = useCallback(() => {
    logOutAndGoBack();
  }, [logOutAndGoBack]);
  const onPassword = useCallback(
    (password: string) => {
      if (!wallet) throw new Error(`wallet not set yet`);
      const cb = async () => {
        const signersCipherKey = await getPasswordDerivedCipherKey(password);
        logOut(); //closes the password modal; nice when entering incorrect pass
        onWallet({
          wallet,
          signersCipherKey
        });
      };
      cb();
    },
    [wallet, onWallet, logOut]
  );

  const handleReceive = useCallback(
    () => navigation.navigate('RECEIVE'),
    [navigation]
  );
  const handleSend = useCallback(
    () => navigation.navigate('SEND'),
    [navigation]
  );
  const handleFreeze = useCallback(
    () => navigation.navigate('SETUP_VAULT'),
    [navigation]
  );

  const [isMounted, setIsMounted] = useState<boolean>(false);
  useEffect(() => {
    // isMounted intentionally flips after the first render to avoid an iOS layout glitch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsMounted(true);
  }, []);

  const isFocused = useIsFocused();

  const onRefresh = useCallback(() => {
    setUserTriggeredRefresh(true);
    syncBlockchain();
  }, [syncBlockchain]);
  useEffect(() => {
    if (!syncingBlockchain) {
      // Reset the manual refresh flag when wallet sync completes.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUserTriggeredRefresh(false);
    }
  }, [syncingBlockchain]);

  /*
   * We **always** create a <RefreshControl> on the first render so that
   * KeyboardAwareScrollView keeps the same native UIScrollView instance.
   * Adding the prop later would force RN to swap the view, UNMOUNTING and
   * REMOUNTING every child (expensive and troublesome).
   *
   * Guard conditions explained:
   * • hasTouch    – don’t show pull-to-refresh on desktop-web.
   * • isMounted   – avoids an iOS flicker that happens before the layout
   *                 is ready. The problem is related to syncingBlockchain being
   *                 true initially; then the transition was not being shown
   * • isFocused   – works around a known iOS bug where a hidden screen
   *                 with an active RefreshControl can freeze
   *                 (RN issue #32613, Reddit thread below).
   * • explorerReachable !== undefined
   *               – wait until the reachability probe has finished;
   *                 after defined the wallet will auto-sync. Only let
   *                 pull-2-refresh when explorer is known to fail or is ok.
   *
   * References / diagnostics:
   *   https://github.com/facebook/react-native/issues/32613
   *   https://www.reddit.com/r/reactnative/comments/x7ygwg/flatlist_refresh_indicator_freeze/
   *
   * Result: the prop is stable, the control is invisible & inert until the
   * above conditions are met, and our children mount only once.
   */

  const refreshControl = useMemo(() => {
    // Conditions under which *real* pull-to-refresh should work
    const canRefresh =
      hasTouch && // don’t show on desktop web
      isMounted && // avoid iOS “layout not ready” flicker
      explorerReachable !== undefined; // wait until status known

    return (
      <RefreshControl
        /*
         The zIndex is related TAGiusfdnisdunf
          Note: Using z-10 using className did not work!
          This is needed to that it's shown on iOS.
          See: https://github.com/facebook/react-native/issues/51914#issuecomment-3275606712
        */
        style={{ zIndex: 2 }}
        /* iOS spinner tint – invisible until we’re ready */
        tintColor={
          canRefresh ? lighten(0.25, theme.colors.primary) : 'transparent'
        }
        /* Android spinner colours – harmless on iOS */
        colors={[theme.colors.primary]}
        /* Spinner state */
        refreshing={
          canRefresh &&
          syncingOrFaucetPendingOrExplorerConnecting &&
          isFocused &&
          userTriggeredRefresh
        }
        /* Android-only; ignored on iOS but keeps API symmetrical */
        enabled={canRefresh}
        /* Callback – no-op until we really want it */
        onRefresh={canRefresh ? onRefresh : () => {}}
      />
    );
  }, [
    isMounted,
    explorerReachable,
    onRefresh,
    syncingOrFaucetPendingOrExplorerConnecting,
    isFocused,
    userTriggeredRefresh,
    theme.colors.primary
  ]);

  const [walletButtonsHeight, setWalletButtonsHeight] = useState(0);

  const stickyHeaderIndices = useMemo(() => [1], []);

  const lastScrollPosition = useRef<number>(0);
  const scrollViewRef = useRef<ScrollView>(null);
  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    lastScrollPosition.current = event.nativeEvent.contentOffset.y;
  };
  const headerHeightRef = useRef(0);

  const handleHeader = (event: LayoutChangeEvent) => {
    const { height } = event.nativeEvent.layout;
    headerHeightRef.current = height;
  };

  const scrollToTop = useCallback(() => {
    if (scrollViewRef.current)
      scrollViewRef.current.scrollTo({
        y: Math.min(lastScrollPosition.current, headerHeightRef.current),
        animated: false
      });
  }, []);

  // Prevent this problem:
  // https://github.com/facebook/react-native/issues/32613
  // https://www.reddit.com/r/reactnative/comments/x7ygwg/flatlist_refresh_indicator_freeze/
  useEffect(() => {
    const unsubBlur = navigation.addListener('blur', () => {
      if (syncingOrFaucetPendingOrExplorerConnecting && userTriggeredRefresh)
        scrollToTop();
    });
    return () => unsubBlur();
  }, [
    navigation,
    userTriggeredRefresh,
    syncingOrFaucetPendingOrExplorerConnecting,
    scrollToTop
  ]);

  const onActiveTab = useCallback(
    (index: number) => {
      scrollToTop();
      setActiveTabIndex(index);
    },
    [scrollToTop]
  );

  const dismissTestWalletWarning = useCallback(() => {
    if (!wallet) throw new Error('Wallet not set in dismissTestWalletWarning');
    if (!wallet.testWalletWarningDismissed)
      onWallet({ wallet: { ...wallet, testWalletWarningDismissed: true } });
  }, [wallet, onWallet]);
  const setSeedBackupDone = useCallback(() => {
    if (!wallet) throw new Error('Wallet not set in setSeedBackupDone');
    if (!wallet.seedBackupDone)
      onWallet({ wallet: { ...wallet, seedBackupDone: true } });
  }, [wallet, onWallet]);

  //Check if wallets already contains this wallet. If not this means
  //this is a new wallet being accessed for the first time.
  const hasStorageEverBeenAccessed = !!wallets?.[walletId];

  //These are the 5 possible storage errors. They are are not exclussive but
  //shown priotarizing how we will display them (using ternary operators)

  //Did the user decline access to biometrics?
  //User declineations of biometrics in iOS are handled in NewWalletScreen.
  //See: addWallet in NewWalletScreen for detailed explanation.
  //This one will be set in Android devices only when creating a wallet and
  //clicking on the "Cancel" button on the system popup
  const biometricsRequestDeclinedOnWalletCreation =
    walletStatus.storageAccess.biometricAuthCancelled &&
    !hasStorageEverBeenAccessed;

  //When the user clicks on "Cancel" to the system dialog asking for permission
  //to read biometrics
  const biometricsRequestDeclinedOnExistingWallet =
    walletStatus.storageAccess.biometricAuthCancelled &&
    hasStorageEverBeenAccessed;

  //This variable flags an issue with some Samsung devices that report they provide
  //SecureStorage (they have biometrics support) but then fail on writing data:
  const biometricsFailureOnWalletCreation =
    !hasStorageEverBeenAccessed &&
    walletStatus.storageAccess.biometricsReadWriteError;

  //This is when a wallet was already created with biometrics and now we're
  //trying to access it but the biometrics are disabled or there is a read/write
  //error accessing the data secured with biometrics
  const biometricsAccessFailureOnExistingWallet =
    //signersStorageEngineMismatch in most of the cases means the user is using
    //SECURESTORAGE but the device (now) does not support it anymore for some
    //reason (user disabled it?).
    //signers will be set to invalidated if a new face or fingerprint is added/removed
    //from the system. See https://docs.expo.dev/versions/latest/sdk/securestore/#securestoregetitemasynckey-options
    signersStorageEngineMismatch ||
    walletStatus.storageAccess.biometricsKeyInvalidated;

  const storageError =
    walletStatus.isCorrupted || walletStatus.storageAccess.readWriteError;

  const insets = useSafeAreaInsets();

  return !secureStorageInfo ? (
    <View className="flex-1 justify-center">
      <ActivityIndicator size={'large'} />
    </View>
  ) : biometricsRequestDeclinedOnWalletCreation ? (
    //True only for Android when clicking Cancel in the popup on wallet creation
    <ErrorView
      errorMessage={
        t('wallet.new.biometricsRequestDeclined') +
        '\n\n' +
        (secureStorageInfo.canUseSecureStorage
          ? t('wallet.new.biometricsHowDisable')
          : // The `!canUseSecureStorage` case will never occur, because secure
            // storage is always available on Android.
            Platform.OS === 'ios'
            ? t('wallet.new.biometricsCurrentlyDisabledIOS')
            : t('wallet.new.biometricsCurrentlyDisabledNonIOS'))
      }
      goBack={goBack}
      action={
        !secureStorageInfo.canUseSecureStorage ? (
          <Button
            mode="primary"
            onPress={Linking.openSettings}
            containerClassName="self-center mt-2"
          >
            {t('wallet.new.openSettingsButton')}
          </Button>
        ) : undefined
      }
    />
  ) : biometricsFailureOnWalletCreation ? (
    <ErrorView
      errorMessage={t('wallet.new.biometricsReadWriteError')}
      goBack={goBack}
    />
  ) : biometricsAccessFailureOnExistingWallet ? (
    <ErrorView
      errorMessage={
        Platform.OS === 'ios'
          ? t('wallet.existing.biometricsAccessFailureIOS')
          : t('wallet.existing.biometricsAccessFailureNonIOS')
      }
      action={
        Platform.OS === 'ios' ? (
          <Button
            mode="primary"
            onPress={Linking.openSettings}
            containerClassName="self-center mt-2"
          >
            {t('wallet.new.openSettingsButton')}
          </Button>
        ) : undefined
      }
      goBack={goBack}
    />
  ) : biometricsRequestDeclinedOnExistingWallet ? (
    <ErrorView
      errorMessage={t('wallet.existing.biometricsRequestDeclined')}
      goBack={goBack}
    />
  ) : storageError ? (
    <ErrorView errorMessage={t('wallet.errors.storage')} goBack={goBack} />
  ) : !wallet ? (
    /*TODO: prepare nicer ActivityIndicator*/
    <View className="flex-1 justify-center">
      <ActivityIndicator size={'large'} />
    </View>
  ) : (
    <>
      {
        //isMounted prevents a rerendering error in iOS where some times
        //the absolute-positioned buttons were not showing in the correct
        //position. For some reason isMounted takes quite a bit to be true...
        isMounted && signer !== undefined && (
          <WalletButtons
            handleReceive={
              discoveryReady && accounts && Object.keys(accounts).length
                ? handleReceive
                : undefined
            }
            handleSend={
              discoveryReady &&
              (feeEstimates !== undefined || wallet.networkId === 'REGTEST') &&
              explorerReachable &&
              utxosData?.length &&
              historyData &&
              vaultsStatuses
                ? handleSend
                : undefined
            }
            handleFreeze={
              discoveryReady &&
              (feeEstimates !== undefined || wallet.networkId === 'REGTEST') &&
              explorerReachable &&
              utxosData?.length &&
              historyData &&
              vaultsStatuses
                ? handleFreeze
                : undefined
            }
            onLayout={e => setWalletButtonsHeight(e.nativeEvent.layout.height)}
          />
        )
      }
      <KeyboardAwareScrollView
        ref={scrollViewRef}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        stickyHeaderIndices={stickyHeaderIndices}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        contentContainerClassName={
          //The -z-10 is related to this issue:
          //https://stackoverflow.com/questions/40366080/2-different-background-colours-for-scrollview-bounce
          //In summary, I have some white headers but the bounce area will show in gray (transparent)
          //This looks weird. So an abslute positioned View is set with some white background
          //See the last elemenbt in the ScrollView
          //Then, the -z-10 is set so that the refresh indicator appears above the
          //white position-absolute View (see TAGiusfdnisdunf). Othwewise
          //the bounce area when pulling to refresh was looking gray or white but
          //the loading indicator was not appearing
          //See TAGiusfdnisdunf below
          //
          //Note: this negative z index is no longer necessary on iOS (since
          //we already use Index: 2.
          //We're using this new idea:
          //https://github.com/facebook/react-native/issues/51914#issuecomment-3275606712
          //(see the code in the MANDATORY Reproducer)
          //Hovewer removing this line below has not been tested on web yet s
          //we leave it as this
          `${Platform.OS === 'ios' || Platform.OS === 'web' ? '-z-10' : ''}`
        }
      >
        <View onLayout={handleHeader}>
          <WalletHeader
            syncBlockchain={syncBlockchain}
            syncingBlockchain={syncingBlockchain}
            networkId={wallet.networkId}
            testWalletWarningDismissed={!!wallet.testWalletWarningDismissed}
            dismissTestWalletWarning={dismissTestWalletWarning}
            seedBackupDone={!!wallet.seedBackupDone}
            setSeedBackupDone={setSeedBackupDone}
            utxosData={utxosData}
            vaults={vaults}
            vaultsStatuses={vaultsStatuses}
            blockchainTip={tipStatus?.blockHeight}
            btcFiat={btcFiat}
            faucetPending={faucetPending}
          />
        </View>

        <View className="bg-white border-b border-b-slate-300 w-full">
          <View className="px-6 max-w-screen-sm self-center w-full">
            <TabBar
              tabs={tabs}
              activeTabIndex={activeTabIndex}
              onActiveTab={onActiveTab}
            />
          </View>
        </View>

        <View
          className={`p-4 max-w-screen-sm w-full self-center ${activeTabIndex === 0 ? '' : 'hidden'}`}
          //The added margin is to let it scroll over the Receive - Send - Freeze buttons.
        >
          <View
            style={{
              marginBottom: walletButtonsHeight + insets.bottom + 8 * 4
            }}
          >
            {isHardwareWallet &&
              pendingHardwareVault &&
              discoveryReady &&
              explorerReachable && (
                <View
                  testID="pending-hardware-vault-banner"
                  className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 gap-2"
                >
                  <Text className="text-sm text-amber-950">
                    {t('hardwareWallet.pendingBroadcastBanner')}
                  </Text>
                  <View className="flex-row flex-wrap items-center gap-2">
                    <Button
                      testID="retry-pending-hardware-vault"
                      loading={retryingPendingVault}
                      disabled={retryingPendingVault}
                      onPress={handleRetryPendingHardwareVault}
                    >
                      {t('hardwareWallet.retryBroadcast')}
                    </Button>
                    <Button
                      mode="text"
                      disabled={retryingPendingVault}
                      onPress={handleDiscardPendingHardwareVault}
                    >
                      {t('hardwareWallet.discardPendingBroadcast')}
                    </Button>
                  </View>
                </View>
              )}
            {isHardwareWallet &&
              (unrecoveredHardwareVaultsCount > 0 ||
                hardwareRecoveryStep !== 'idle') &&
              discoveryReady &&
              explorerReachable && (
                <View className="mb-4 rounded-2xl bg-white px-4 py-3 gap-2 android:elevation ios:shadow web:shadow">
                  <View className="flex-row flex-wrap items-center justify-between gap-2">
                    <Text className="text-sm text-slate-600 flex-1">
                      {hardwareRecoveryStep === 'connect'
                        ? t('hardwareWallet.connectSigner')
                        : hardwareRecoveryStep === 'recoverySecret'
                          ? t('hardwareWallet.approveRecoverySecret')
                          : hardwareRecoveryStep === 'scanning'
                            ? t('hardwareWallet.scanningVaults')
                            : t('hardwareWallet.recoverVaultsDetected', {
                                count: unrecoveredHardwareVaultsCount
                              })}
                    </Text>
                    <Button
                      testID="recover-hardware-vaults"
                      mode="secondary"
                      loading={hardwareRecoveryStep !== 'idle'}
                      disabled={hardwareRecoveryStep !== 'idle'}
                      onPress={handleRecoverHardwareVaults}
                    >
                      {t('hardwareWallet.recoverVaultsButton')}
                    </Button>
                  </View>
                </View>
              )}
            {vaults && vaultsStatuses ? (
              <Vaults
                onTemporaryRescueWalletChange={onTemporaryRescueWalletChange}
                syncWatchtowerRegistration={syncWatchtowerRegistration}
                watchtowerAPI={watchtowerAPI}
                setVaultNotificationAcknowledged={
                  setVaultNotificationAcknowledged
                }
                syncingBlockchain={syncingBlockchain}
                blockExplorerURL={blockExplorerURL}
                updateVaultStatus={updateVaultStatus}
                pushTx={pushTx}
                vaults={vaults}
                vaultsStatuses={vaultsStatuses}
                btcFiat={btcFiat}
                tipStatus={tipStatus}
                pushToken={pushToken}
                setPushToken={setPushToken}
              />
            ) : (
              //FIXME: Here center a bit more and use the natove one or requestAnimatedFrame x 2
              <View className="flex-col items-center self-center my-4 max-w-80">
                <ActivityIndicator size="large" />
              </View>
            )}
          </View>
        </View>
        <View
          className={`p-4 max-w-screen-sm w-full self-center ${activeTabIndex === 1 ? '' : 'hidden'}`}
          //The added margin to let it scroll over the Receive - Send - Freeze buttons. Note there is a mb-8 in <WalletButtons>
        >
          {/* marginBottom is applied to the content inside to ensure scroll area covers buttons */}
          <View
            style={{
              marginBottom: walletButtonsHeight + insets.bottom + 8 * 4
            }}
          >
            <Transactions
              blockExplorerURL={blockExplorerURL}
              tipStatus={tipStatus}
              historyData={historyData}
              fetchBlockTime={fetchBlockTime}
              btcFiat={btcFiat}
              explorerReachable={explorerReachable}
            />
          </View>
        </View>

        <Password
          mode="REQUEST"
          isVisible={requiresPassword}
          onPassword={onPassword}
          onCancel={onPasswordCancel}
        />
        {
          //See TAGiusfdnisdunf above
          //https://stackoverflow.com/questions/40366080/2-different-background-colours-for-scrollview-bounce
          //A negative zindex will be needed in the ScrollView so that the refresh control shows above this View
          (Platform.OS === 'ios' || Platform.OS === 'web') && (
            <View className="absolute bg-white native:h-[1000] native:-top-[1000] web:h-[1000px] web:-top-[1000px] left-0 right-0" />
          )
        }
      </KeyboardAwareScrollView>
      <Modal
        headerMini
        title={t('wallet.vault.rescueReserveWallet.leaveTitle')}
        isVisible={pendingLeaveAction !== undefined}
        onClose={() => setPendingLeaveAction(undefined)}
        onModalHide={() => {
          const action = confirmedLeaveAction.current;
          if (!action) return;
          confirmedLeaveAction.current = undefined;
          logOut();
          navigation.dispatch(action);
        }}
        customButtons={
          <View className="flex-row justify-center gap-4 pb-4">
            <Button
              mode="secondary"
              onPress={() => setPendingLeaveAction(undefined)}
            >
              {t('cancelButton')}
            </Button>
            <Button
              onPress={() => {
                confirmedLeaveAction.current = pendingLeaveAction;
                setPendingLeaveAction(undefined);
              }}
            >
              {t('wallet.vault.rescueReserveWallet.leaveButton')}
            </Button>
          </View>
        }
      >
        <Text className="text-base px-2">
          {t('wallet.vault.rescueReserveWallet.leaveWarning')}
        </Text>
      </Modal>
    </>
  );
};

export default React.memo(WalletHomeScreen);
