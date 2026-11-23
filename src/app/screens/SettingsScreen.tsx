// Copyright (C) 2025 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

const URL_MAX_LENGTH = 256;
const NAME_MAX_LENGTH = 32;
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import Bip39 from '../components/Bip39';
import * as Icons from '@expo/vector-icons';
import { Platform, Pressable, Text, TextInput } from 'react-native';
import {
  ActivityIndicator,
  Button,
  IconType,
  KeyboardAwareScrollView,
  Modal,
  useToast
} from '../../common/ui';
import { useTranslation } from 'react-i18next';
import { useWallet } from '../hooks/useWallet';
import { View } from 'react-native';

import AntDesign from '@expo/vector-icons/AntDesign';
import { useSettings } from '../hooks/useSettings';
import { defaultSettings, currencyCodes, Settings } from '../lib/settings';
import { walletTitle } from '../lib/wallets';
import {
  type RouteProp,
  useNavigation,
  useRoute
} from '@react-navigation/native';
import {
  NavigationPropsByScreenId,
  type RootStackParamList,
  WALLETS
} from '../screens';
import { exportLabels, exportWallet } from '../lib/backup/walletExport';
import { isHardwareUserRejection } from '../lib/hww/hardwareSigner';
import { electrumParams, getAPIs } from '../lib/walletDerivedData';
import { ElectrumExplorer, EsploraExplorer } from '@bitcoinerlab/explorer';
import { NetworkId, networkMapping } from '../lib/network';
import { useLocalization } from '../hooks/useLocalization';

import {
  applicationName,
  nativeApplicationVersion,
  nativeBuildVersion
} from 'expo-application';
import * as DocumentPicker from 'expo-document-picker';
import { EncodingType, readAsStringAsync } from 'expo-file-system';
import { locales } from '~/i18n-locales/init';
import { batchedUpdates } from '~/common/lib/batchedUpdates';
import { LayoutChangeEvent } from 'react-native';

function sanitizeFilename(name: string) {
  // Regex to remove invalid file path characters
  return (
    name
      .replace(/[/\\?%*:|"<>]/g, '_') // Replaces invalid characters with underscore
      // eslint-disable-next-line no-control-regex
      .replace(/[\x00-\x1f\x80-\x9f]/g, '') // Removes non-printable characters
      .replace(/^\./, '_') // Prevents hidden files (filenames that start with a dot)
      .replace(/^(\.\.\/)+/, '') // Removes directory traversal attempts
      .replace(/\s+/g, '_')
  ); // Replaces spaces with underscores
}

async function readLabelFile(asset: DocumentPicker.DocumentPickerAsset) {
  if (Platform.OS === 'web' && asset.file) return asset.file.text();
  return readAsStringAsync(asset.uri, { encoding: EncodingType.UTF8 });
}

const SettingsItem = ({
  icon,
  label,
  modalTitle,
  danger = false,
  initialValue,
  defaultValue,
  validateValue,
  onValue,
  onPress,
  maxLength = 32,
  showSeparator = true
}: {
  icon: IconType;
  danger?: boolean;
  label: string;
  modalTitle?: string;
  onPress?: () => void;
  initialValue?: string;
  maxLength?: number;
  /**
   * for allowing a button "set default initialValue
   */
  defaultValue?: string;
  validateValue?: (value: string) => Promise<true | string>;
  onValue?: (value: string) => void;
  showSeparator?: boolean;
}) => {
  const { t } = useTranslation();
  const [errorMessage, setErrorMessage] = useState<false | string>(false);
  const [isModalVisible, setIsModalVisible] = useState<boolean>(false);
  const [value, setValue] = useState<string>(initialValue || '');
  const [isValidatingValue, setIsValidatingValue] = useState<boolean>(false);
  if (!modalTitle) modalTitle = label;

  const hideModal = useCallback(() => {
    setIsModalVisible(false);
  }, []);

  const onPressInternal = useCallback(() => {
    if (onPress) onPress();
    else setIsModalVisible(true);
  }, [onPress]);

  const handleValueChange = useCallback((text: string) => {
    batchedUpdates(() => {
      setErrorMessage(false);
      setValue(text);
    });
  }, []);

  const onCancel = useCallback(() => {
    if (initialValue !== undefined) {
      batchedUpdates(() => {
        setValue(initialValue);
        setErrorMessage(false);
      });
    }
    hideModal();
  }, [hideModal, initialValue]);

  const textInputRef = useRef<TextInput>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (isModalVisible) textInputRef.current?.focus();
    }, 100);
    return () => clearTimeout(timer);
  }, [isModalVisible]);

  const onSave = useCallback(async () => {
    if (validateValue) {
      setIsValidatingValue(true);
      const validation = await validateValue(value);
      if (validation !== true) {
        batchedUpdates(() => {
          setIsValidatingValue(false);
          setErrorMessage(validation);
        });
        return;
      }
      setIsValidatingValue(false);
    }
    if (onValue) {
      onValue(value);
    }
    setIsModalVisible(false); // Close the modal after saving
  }, [value, validateValue, onValue]);

  const onSetDefault = useCallback(() => {
    if (defaultValue !== undefined) {
      batchedUpdates(() => {
        setValue(defaultValue);
        setErrorMessage(false);
      });
      if (onValue) onValue(defaultValue);
      hideModal();
    }
  }, [defaultValue, hideModal, onValue]);

  const Icon = Icons[icon.family];
  const dangerColor = 'rgb(239,68,69)'; //text-red-500
  const gray400 = 'rgb(156,163,175)';

  // NativeWind's `text-base` sets a lineHeight, which causes a subtle jump/flicker
  // on each keystroke in TextInput. This is a known React Native quirk.
  // Setting lineHeight to `undefined` prevents layout recalculations while typing.
  const fixTextFlicker = useMemo(() => ({ lineHeight: undefined }), []);
  return (
    <Pressable onPress={onPressInternal} className="w-full active:bg-gray-200">
      <View className="flex-row items-center">
        <Icon
          size={16}
          className="pl-3"
          name={icon.name}
          {...(danger && { color: dangerColor })}
        />

        <View className="flex-1 ml-3">
          <View className="flex-row items-center justify-between py-2">
            <Text
              className={`text-base flex-1 ${danger ? 'text-red-500' : ''}`}
            >
              {label}
            </Text>
            {initialValue !== undefined && (
              <Text
                numberOfLines={1}
                className={`text-base mr-4 flex-auto overflow-hidden text-right ml-4 max-w-[40%] ${danger ? 'text-red-500' : 'text-gray-400'}`}
              >
                {initialValue}
              </Text>
            )}
            <AntDesign
              name="right"
              size={12}
              color={danger ? dangerColor : gray400}
              className="pr-2"
            />
          </View>
          {showSeparator && <View className="border-b border-gray-300" />}
        </View>
      </View>
      <Modal
        icon={icon}
        title={modalTitle}
        isVisible={isModalVisible}
        {...(!isValidatingValue && { onClose: hideModal })}
        customButtons={
          <View className="items-center gap-6 gap-y-4 flex-row flex-wrap justify-center pb-4 px-2">
            <Button
              mode="secondary"
              disabled={isValidatingValue}
              onPress={onCancel}
            >
              {t('cancelButton')}
            </Button>
            {defaultValue && defaultValue !== value && (
              <Button
                mode="secondary"
                disabled={isValidatingValue}
                onPress={onSetDefault}
              >
                {t('settings.defaultButton')}
              </Button>
            )}
            <Button
              mode="primary"
              onPress={onSave}
              disabled={value.length === 0}
              loading={isValidatingValue}
            >
              {isValidatingValue ? t('savingButton') : t('saveButton')}
            </Button>
          </View>
        }
      >
        <View className="px-4 gap-2">
          <TextInput
            ref={textInputRef}
            className="text-base outline-none flex-1 web:w-full rounded bg-slate-200 py-2 px-4"
            style={fixTextFlicker}
            value={value}
            enablesReturnKeyAutomatically
            autoComplete="off"
            spellCheck={false}
            autoCorrect={false}
            autoCapitalize="none"
            onSubmitEditing={onSave}
            maxLength={maxLength}
            editable={!isValidatingValue}
            onChangeText={handleValueChange}
          />
          {errorMessage && (
            <View>
              <Text className="text-base text-red-500">{errorMessage}</Text>
            </View>
          )}
        </View>
      </Modal>
    </Pressable>
  );
};

const SettingsScreen = () => {
  const navigation = useNavigation<NavigationPropsByScreenId['SETTINGS']>();
  const route = useRoute<RouteProp<RootStackParamList, 'SETTINGS'>>();
  const routeWalletId = route.params?.walletId;
  const lastMissingRouteWalletWarningRef = useRef<number | undefined>(
    undefined
  );
  const goBackToWallets = useCallback(() => {
    //In react navigation v6 navigation.navigate behaves as if doing a
    //navigation.pop(2). So it unmounts this screen.
    //Note that on version v7 the behaviour will change. Since a reset of all
    //states and refs is necessary when leaving this screen, then make sure
    //
    //I will still be using the same behaviupur when i upgrade to v7
    //https://reactnavigation.org/docs/7.x/upgrading-from-6.x#the-navigate-method-no-longer-goes-back-use-popto-instead
    //
    // @ts-expect-error: Using popTo for future upgrade to v7
    if (navigation.popTo) navigation.popTo(WALLETS);
    else navigation.navigate(WALLETS);
  }, [navigation]);
  const { t } = useTranslation();
  const {
    wallet,
    wallets,
    onWallet,
    accounts,
    vaults,
    labels,
    importBip329Labels,
    exportBip329Labels,
    signers,
    syncingBlockchain,
    deleteWallet,
    recoverHardwareVaults
  } = useWallet();
  useEffect(() => {
    // Dev Fast Refresh can reset WalletContext while preserving this route.
    // Warn once if Settings was opened from a wallet but the in-memory active
    // wallet disappeared; wallet-specific settings will hide until the wallet is
    // opened again through the normal flow.
    if (
      !wallet &&
      routeWalletId !== undefined &&
      lastMissingRouteWalletWarningRef.current !== routeWalletId
    ) {
      lastMissingRouteWalletWarningRef.current = routeWalletId;
      console.warn(
        `Settings route still has walletId ${routeWalletId}, but WalletContext lost its active wallet. This is likely a dev Fast Refresh/navigation-state reset; wallet-specific settings are hidden until the wallet is opened again.`
      );
    } else if (wallet) lastMissingRouteWalletWarningRef.current = undefined;
  }, [wallet, routeWalletId]);
  const toast = useToast();
  const { settings, setSettings } = useSettings();
  const {
    currency,
    setCurrency,
    locale: currentLocale,
    setLocale
  } = useLocalization();
  const getLanguageName = useCallback(
    (locale: string) => {
      switch (locale) {
        case 'en':
          return t('settings.general.languageNames.en');
        case 'es':
          return t('settings.general.languageNames.es');
        default:
          throw new Error(`Unhandled locale: ${locale}`);
      }
    },
    [t]
  );
  const [isBip39ModalVisible, setIsBip39ModalVisible] =
    useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<string>('');
  const [isLabelsExportModalVisible, setIsLabelsExportModalVisible] =
    useState<boolean>(false);
  const [isLabelsImportModalVisible, setIsLabelsImportModalVisible] =
    useState<boolean>(false);
  const [labelsImportReport, setLabelsImportReport] = useState<string>('');
  const [isImportingLabelsFile, setIsImportingLabelsFile] =
    useState<boolean>(false);

  const [isLanguageModalVisible, setIsLanguageModalVisible] =
    useState<boolean>(false);
  const [isCurrencyModalVisible, setIsCurrencyModalVisible] =
    useState<boolean>(false);
  const [isVaultModeModalVisible, setIsVaultModeModalVisible] =
    useState<boolean>(false);
  const [
    isTapeFeeEstimateOverrideModalVisible,
    setIsTapeFeeEstimateOverrideModalVisible
  ] = useState<boolean>(false);
  const [isResetModalVisible, setIsResetModalVisible] =
    useState<boolean>(false);

  //delete
  const [isDeleteModalVisible, setIsDeleteModalVisible] =
    useState<boolean>(false);
  const [deleteInputValue, setDeleteInputValue] = useState<string>('');

  const [deleteRequested, setDeleteRequested] = useState<boolean>(false);
  useEffect(() => {
    const del = async () => {
      if (syncingBlockchain === false && deleteRequested && wallet) {
        try {
          await deleteWallet(wallet.walletId);
          goBackToWallets();
        } catch (err) {
          void err;
          setIsDeleteModalVisible(false); //toasts are not compatible with Modals in android (toasts appear behind the modal opacity effect
          toast.show(t('settings.wallet.deleteError'), { type: 'warning' });
        }
      }
    };
    del();
  }, [
    syncingBlockchain,
    deleteWallet,
    deleteRequested,
    wallet,
    toast,
    t,
    goBackToWallets
  ]);

  const validateGapLimit = async (gapLimitStr: string) => {
    // Check if the string is a number and falls within the range 1 to 100
    const gapLimit = Number(gapLimitStr);
    if (
      isNaN(gapLimit) ||
      gapLimit.toString() !== gapLimitStr ||
      gapLimit < 1 ||
      gapLimit > 100
    ) {
      return t('settings.wallet.gapLimitError');
    }
    return true;
  };

  const validateCommunityBackupsAPI = async (settings: Settings) => {
    const { generate204CbVaultsReaderAPI } = getAPIs('BITCOIN', settings);
    const networkTimeout = settings.NETWORK_TIMEOUT;
    if (!generate204CbVaultsReaderAPI) return t('app.unknownError');
    try {
      const response = await fetch(generate204CbVaultsReaderAPI, {
        signal: AbortSignal.timeout(networkTimeout)
      });
      if (response.status === 204) {
        return true;
      }
    } catch (err) {
      console.warn(err);
    }
    return t('settings.wallet.communityBackupsError');
  };

  const validateWatchTowerAPI = async (settings: Settings) => {
    const { generate204WatchtowerAPI } = getAPIs('BITCOIN', settings);
    const networkTimeout = settings.NETWORK_TIMEOUT;
    if (!generate204WatchtowerAPI) return t('app.unknownError');
    try {
      const response = await fetch(generate204WatchtowerAPI, {
        signal: AbortSignal.timeout(networkTimeout)
      });
      if (response.status === 204) {
        return true;
      }
    } catch (err) {
      console.warn(err);
    }
    return t('settings.wallet.watchtowerError');
  };

  const validateExplorerURL = async (
    url: string,
    networkId: NetworkId,
    type: 'electrum' | 'esplora'
  ) => {
    try {
      const network = networkMapping[networkId];
      const explorer =
        type === 'electrum'
          ? new ElectrumExplorer({ network, ...electrumParams(url) })
          : new EsploraExplorer({ url });
      await explorer.connect();
      const isConnected = await explorer.isConnected();

      if (isConnected) {
        explorer.close();
        return true;
      } else console.warn(`Server ${url} is not connected`);
    } catch (err) {
      console.warn(err);
    }
    return t(
      type === 'electrum'
        ? 'settings.wallet.electrumError'
        : 'settings.wallet.esploraError'
    );
  };

  const validateRegtestHostName = async (settings: Settings) => {
    const hostname = settings.REGTEST_HOST_NAME;

    // Check if hostname contains protocol or port/path
    if (
      hostname.includes('://') ||
      hostname.includes(':') ||
      hostname.includes('/')
    ) {
      return t('settings.wallet.regtestHostNameFormatError');
    }

    // Get APIs using the candidate settings
    const { generate204API, faucetURL, electrumAPI } = getAPIs(
      'REGTEST',
      settings
    );
    const networkTimeout = settings.NETWORK_TIMEOUT;
    if (!generate204API || !faucetURL || !electrumAPI)
      return t('app.unknownError');

    try {
      // Test HTTP services - generate204
      const response = await fetch(generate204API, {
        signal: AbortSignal.timeout(networkTimeout)
      });
      if (response.status !== 204) return t('settings.wallet.regtestHttpError');
      // Test HTTP services - faucet
      const faucetResponse = await fetch(faucetURL, {
        signal: AbortSignal.timeout(networkTimeout)
      });
      if (faucetResponse.status !== 200)
        return t('settings.wallet.regtestHttpError');
    } catch (httpErr) {
      console.warn(httpErr);
      return t('settings.wallet.regtestHttpError');
    }

    // Test Electrum connection using the existing validateExplorerURL function
    const electrumValidation = await validateExplorerURL(
      electrumAPI,
      'REGTEST',
      'electrum'
    );
    if (electrumValidation !== true)
      return t('settings.wallet.regtestElectrumError');

    return true;
  };

  // Fix for Android placeholder text breaking into multiple lines after text deletion
  // See: https://github.com/facebook/react-native/issues/30666#issuecomment-2681501484
  const [inputWidth, setInputWidth] = useState<number | undefined>();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const handleInputLayout = useCallback(
    (e: LayoutChangeEvent) => {
      if (inputWidth !== undefined) return;
      //if (deleteInputValue !== '') return;
      // e.persist() is not available in React for web
      if (e.persist) e.persist();
      if (timeoutRef.current) clearTimeout(timeoutRef.current);

      //android may call onLayout before the layout is complete...
      //then it calls it again...
      //so just wait for 300ms to be sure its been rendered
      timeoutRef.current = setTimeout(() => {
        const { width } = e.nativeEvent.layout;
        setInputWidth(prev => (prev === width ? prev : Math.floor(width - 1)));
      }, 300);
    },
    [inputWidth]
  );

  const title = wallet && wallets ? walletTitle(wallet, wallets, t) : '';
  const labelCount = labels ? Object.keys(labels).length : 0;

  const shouldShowVaultModeSetting =
    wallet?.networkId === 'TESTNET' ||
    wallet?.networkId === 'TAPE' ||
    wallet?.networkId === 'REGTEST';
  const shouldShowTapeFeeEstimateOverrideSetting = wallet?.networkId === 'TAPE';

  const currentVaultMode =
    settings?.TESTING_VAULT_MODE ?? defaultSettings.TESTING_VAULT_MODE;

  const currentVaultModeLabel =
    currentVaultMode === 'P2A_TRUC'
      ? t('settings.general.vaultModeRealisticTruc')
      : t('settings.general.vaultModeFastDemo');
  const currentTapeFeeEstimateOverrideLabel =
    settings?.TAPE_FEE_ESTIMATE_OVERRIDE === 0
      ? t('settings.general.defaultMainnet')
      : `${settings?.TAPE_FEE_ESTIMATE_OVERRIDE} sat/vB`;

  // Close modals whose prerequisites disappeared. This can happen in dev if
  // Fast Refresh resets the in-memory active wallet while keeping Settings open,
  // or in normal flow when a network-specific option is no longer applicable.
  useEffect(() => {
    if (!wallet) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsBip39ModalVisible(false);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsDeleteModalVisible(false);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDeleteRequested(false);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDeleteInputValue('');
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsLabelsExportModalVisible(false);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsLabelsImportModalVisible(false);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLabelsImportReport('');
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsImportingLabelsFile(false);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!shouldShowVaultModeSetting) setIsVaultModeModalVisible(false);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!shouldShowTapeFeeEstimateOverrideSetting)
      setIsTapeFeeEstimateOverrideModalVisible(false);
  }, [
    wallet,
    shouldShowVaultModeSetting,
    shouldShowTapeFeeEstimateOverrideSetting
  ]);

  /** Saves vault mode for all testing networks. */
  const setTestingVaultMode = useCallback(
    (mode: 'P2A_TRUC' | 'P2A_NON_TRUC') => {
      if (!settings) return;
      setSettings({ ...settings, TESTING_VAULT_MODE: mode });
      setIsVaultModeModalVisible(false);
    },
    [setSettings, settings]
  );
  const openTapeFeeEstimateOverrideModal = useCallback(() => {
    setIsTapeFeeEstimateOverrideModalVisible(true);
  }, []);
  const setTapeFeeEstimateOverride = useCallback(
    (feeRate: number) => {
      if (!settings) return;
      setSettings({
        ...settings,
        TAPE_FEE_ESTIMATE_OVERRIDE: feeRate
      });
      setIsTapeFeeEstimateOverrideModalVisible(false);
    },
    [settings, setSettings]
  );

  const signer = signers?.[0];
  const mnemonic = signer?.mnemonic;
  const isHardwareWallet = signer !== undefined && signer.type !== 'SOFTWARE';
  const [isRecoveringHardwareVaults, setIsRecoveringHardwareVaults] =
    useState<boolean>(false);

  const handleRecoverHardwareVaults = useCallback(async () => {
    if (isRecoveringHardwareVaults) return;
    setIsRecoveringHardwareVaults(true);
    try {
      const { recoveredCount, addedCount } = await recoverHardwareVaults();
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
    } catch (error) {
      toast.show(
        isHardwareUserRejection(error)
          ? t('hardwareWallet.policyDeclined')
          : error instanceof Error
            ? error.message
            : String(error),
        { type: 'warning', duration: 4000 }
      );
    } finally {
      setIsRecoveringHardwareVaults(false);
    }
  }, [isRecoveringHardwareVaults, recoverHardwareVaults, t, toast]);

  const openLabelsImportModal = useCallback(() => {
    batchedUpdates(() => {
      setLabelsImportReport('');
      setIsLabelsImportModalVisible(true);
    });
  }, []);

  const closeLabelsImportModal = useCallback(() => {
    batchedUpdates(() => {
      setIsLabelsImportModalVisible(false);
      setLabelsImportReport('');
      setIsImportingLabelsFile(false);
    });
  }, []);

  const handleExportLabels = useCallback(async () => {
    try {
      await exportLabels({
        name: sanitizeFilename(title),
        labels: exportBip329Labels()
      });
      setIsLabelsExportModalVisible(false);
      toast.show(t('settings.labels.exportSuccess'), { type: 'success' });
    } catch (error) {
      console.warn('Failed to export labels', error);
      toast.show(t('settings.labels.exportError'), { type: 'warning' });
    }
  }, [exportBip329Labels, t, title, toast]);

  const handleImportLabels = useCallback(async () => {
    if (isImportingLabelsFile) return;
    setIsImportingLabelsFile(true);
    setLabelsImportReport('');
    try {
      const document = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
        base64: false
      });
      if (document.canceled) return;

      const asset = document.assets[0];
      if (!asset) throw new Error('No label file selected');

      const result = await importBip329Labels(await readLabelFile(asset));
      const summary = t('settings.labels.importSummary', {
        imported: result.importedCount,
        skipped: result.skippedUnsupportedCount,
        conflicts: result.conflictingRecordCount,
        errors: result.errors.length
      });
      const firstErrors = result.errors
        .slice(0, 3)
        .map(error =>
          t('settings.labels.importErrorLine', {
            line: error.line,
            message: error.message
          })
        )
        .join('\n');
      const firstConflicts = result.warnings
        .filter(warning => warning.code === 'conflicting-record')
        .slice(0, 3)
        .map(warning =>
          t('settings.labels.importConflictLine', { line: warning.line })
        )
        .join('\n');

      if (result.errors.length || result.conflictingRecordCount > 0) {
        const details = [firstErrors, firstConflicts]
          .filter(Boolean)
          .join('\n');
        setLabelsImportReport(details ? `${summary}\n${details}` : summary);
        toast.show(t('settings.labels.importPartial'), { type: 'warning' });
      } else {
        closeLabelsImportModal();
        toast.show(summary, { type: 'success' });
      }
    } catch (error) {
      console.warn('Failed to import labels', error);
      toast.show(t('settings.labels.importError'), { type: 'warning' });
    } finally {
      setIsImportingLabelsFile(false);
    }
  }, [
    closeLabelsImportModal,
    importBip329Labels,
    isImportingLabelsFile,
    t,
    toast
  ]);

  // NativeWind's `text-base` sets a lineHeight, which causes a subtle jump/flicker
  // on each keystroke in TextInput. This is a known React Native quirk.
  // Setting lineHeight to `undefined` prevents layout recalculations while typing.
  const fixTextFlicker = useMemo(() => ({ lineHeight: undefined }), []);

  if (!settings)
    return (
      <KeyboardAwareScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="items-center pt-5 px-5"
      >
        <ActivityIndicator size="large" />
      </KeyboardAwareScrollView>
    );
  else
    return (
      <KeyboardAwareScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="items-center pt-5 px-5"
      >
        {wallet && wallets && (
          <View className="w-full mb-6 max-w-screen-sm">
            <Text className="font-bold uppercase text-slate-600 pl-4 mb-2 text-sm">
              {title}
            </Text>
            <View className="bg-white rounded-xl overflow-hidden">
              <SettingsItem
                icon={{
                  family: 'FontAwesome6',
                  name: 'tag'
                }}
                label={t('settings.wallet.name')}
                maxLength={NAME_MAX_LENGTH}
                onValue={(walletName: string) => {
                  navigation.setOptions({
                    headerBackTitle: walletName
                  });
                  onWallet({ wallet: { ...wallet, walletName } });
                }}
                initialValue={title}
              />
              <SettingsItem
                icon={{
                  family: 'MaterialCommunityIcons',
                  name: 'database-refresh'
                }}
                label={t('settings.wallet.export')}
                initialValue={exportProgress}
                onPress={() => {
                  if (exportProgress === '')
                    exportWallet({
                      name: sanitizeFilename(title),
                      exportInstuctions: t(
                        'settings.wallet.exportInstructions'
                      ),
                      accounts: accounts || {},
                      vaults: vaults || {},
                      ...(signer ? { signer } : {}),
                      onProgress: (progress: number) => {
                        if (progress !== 1)
                          setExportProgress(
                            Math.round(progress * 100).toString() +
                              '% - ' +
                              t('settings.wallet.exportProgress')
                          );
                        else setExportProgress('');
                        return true;
                      }
                    });
                }}
              />
              <SettingsItem
                icon={{
                  family: 'MaterialIcons',
                  name: 'label-outline'
                }}
                label={t('settings.labels.export')}
                initialValue={t('settings.labels.count', { count: labelCount })}
                onPress={() => setIsLabelsExportModalVisible(true)}
              />
              <SettingsItem
                icon={{
                  family: 'MaterialIcons',
                  name: 'label'
                }}
                label={t('settings.labels.import')}
                onPress={openLabelsImportModal}
              />
              {isHardwareWallet && (
                <SettingsItem
                  icon={{
                    family: 'MaterialCommunityIcons',
                    name: 'shield-sync-outline'
                  }}
                  label={t('hardwareWallet.recoverVaultsButton')}
                  {...(isRecoveringHardwareVaults
                    ? { initialValue: t('hardwareWallet.scanningVaults') }
                    : {})}
                  onPress={handleRecoverHardwareVaults}
                />
              )}
              {mnemonic && (
                <SettingsItem
                  icon={{
                    family: 'FontAwesome5',
                    name: 'key'
                  }}
                  label={t('settings.wallet.showRecoveryPhrase')}
                  modalTitle={t('settings.wallet.recoveryPhrase')}
                  onPress={() => setIsBip39ModalVisible(true)}
                />
              )}
              <SettingsItem
                danger
                icon={{
                  family: 'MaterialIcons',
                  name: 'delete'
                }}
                showSeparator={false}
                onPress={() => setIsDeleteModalVisible(true)}
                label={t('settings.wallet.delete')}
              />
            </View>
          </View>
        )}
        <View className="w-full max-w-screen-sm">
          <Text className="font-bold uppercase text-slate-600 pl-4 mb-2 text-sm">
            {t('settings.general.title')}
          </Text>
          <View className="bg-white rounded-xl">
            <SettingsItem
              icon={{
                family: 'MaterialIcons',
                name: 'language'
              }}
              label={t('settings.general.language')}
              onPress={() => {
                setIsLanguageModalVisible(true);
              }}
              initialValue={
                currentLocale === 'default'
                  ? t('settings.general.systemDefault')
                  : getLanguageName(currentLocale)
              }
            />
            <SettingsItem
              icon={{
                family: 'MaterialIcons',
                name: 'currency-exchange'
              }}
              label={t('settings.general.currency')}
              onPress={() => {
                setIsCurrencyModalVisible(true);
              }}
              initialValue={currency}
            />
            <SettingsItem
              icon={{
                family: 'FontAwesome',
                name: 'chain-broken'
              }}
              label={t('settings.general.gapLimit')}
              initialValue={settings.GAP_LIMIT.toString()}
              defaultValue={defaultSettings.GAP_LIMIT.toString()}
              validateValue={validateGapLimit}
              onValue={(gapLimitStr: string) => {
                setSettings({ ...settings, GAP_LIMIT: parseInt(gapLimitStr) });
              }}
            />
            <SettingsItem
              icon={{
                family: 'MaterialIcons',
                name: 'backup'
              }}
              maxLength={URL_MAX_LENGTH}
              label={t('settings.general.communityBackups')}
              initialValue={settings.COMMUNITY_BACKUPS_API}
              defaultValue={defaultSettings.COMMUNITY_BACKUPS_API}
              validateValue={(url: string) =>
                validateCommunityBackupsAPI({
                  ...settings,
                  COMMUNITY_BACKUPS_API: url
                })
              }
              onValue={(url: string) => {
                setSettings({ ...settings, COMMUNITY_BACKUPS_API: url });
              }}
            />
            <SettingsItem
              icon={{
                family: 'MaterialCommunityIcons',
                name: 'bell-outline'
              }}
              maxLength={URL_MAX_LENGTH}
              label={t('settings.general.watchtowerApi')}
              initialValue={settings.WATCH_TOWER_API}
              defaultValue={defaultSettings.WATCH_TOWER_API}
              validateValue={(url: string) =>
                validateWatchTowerAPI({
                  ...settings,
                  WATCH_TOWER_API: url
                })
              }
              onValue={(url: string) => {
                setSettings({ ...settings, WATCH_TOWER_API: url });
              }}
            />
            {Platform.OS === 'web' ? (
              <>
                <SettingsItem
                  icon={{
                    family: 'MaterialCommunityIcons',
                    name: 'api'
                  }}
                  maxLength={URL_MAX_LENGTH}
                  label={t('settings.general.esploraBitcoin')}
                  initialValue={settings.MAINNET_ESPLORA_API}
                  defaultValue={defaultSettings.MAINNET_ESPLORA_API}
                  validateValue={(url: string) =>
                    validateExplorerURL(url, 'BITCOIN', 'esplora')
                  }
                  onValue={(url: string) => {
                    setSettings({ ...settings, MAINNET_ESPLORA_API: url });
                  }}
                />
                <SettingsItem
                  icon={{
                    family: 'MaterialCommunityIcons',
                    name: 'api'
                  }}
                  maxLength={URL_MAX_LENGTH}
                  label={t('settings.general.esploraTape')}
                  initialValue={settings.TAPE_ESPLORA_API}
                  defaultValue={defaultSettings.TAPE_ESPLORA_API}
                  validateValue={(url: string) =>
                    validateExplorerURL(url, 'TAPE', 'esplora')
                  }
                  onValue={(url: string) => {
                    setSettings({ ...settings, TAPE_ESPLORA_API: url });
                  }}
                />
                <SettingsItem
                  icon={{
                    family: 'MaterialCommunityIcons',
                    name: 'api'
                  }}
                  maxLength={URL_MAX_LENGTH}
                  label={t('settings.general.esploraTestnet')}
                  initialValue={settings.TESTNET_ESPLORA_API}
                  defaultValue={defaultSettings.TESTNET_ESPLORA_API}
                  validateValue={(url: string) =>
                    validateExplorerURL(url, 'TESTNET', 'esplora')
                  }
                  onValue={(url: string) => {
                    setSettings({ ...settings, TESTNET_ESPLORA_API: url });
                  }}
                />
              </>
            ) : (
              <>
                <SettingsItem
                  icon={{
                    family: 'Ionicons',
                    name: 'logo-electron'
                  }}
                  maxLength={URL_MAX_LENGTH}
                  label={t('settings.general.electrumBitcoin')}
                  initialValue={settings.MAINNET_ELECTRUM_API}
                  defaultValue={defaultSettings.MAINNET_ELECTRUM_API}
                  validateValue={(url: string) =>
                    validateExplorerURL(url, 'BITCOIN', 'electrum')
                  }
                  onValue={(url: string) => {
                    setSettings({ ...settings, MAINNET_ELECTRUM_API: url });
                  }}
                />
                <SettingsItem
                  icon={{
                    family: 'Ionicons',
                    name: 'logo-electron'
                  }}
                  maxLength={URL_MAX_LENGTH}
                  label={t('settings.general.electrumTape')}
                  initialValue={settings.TAPE_ELECTRUM_API}
                  defaultValue={defaultSettings.TAPE_ELECTRUM_API}
                  validateValue={(url: string) =>
                    validateExplorerURL(url, 'TAPE', 'electrum')
                  }
                  onValue={(url: string) => {
                    setSettings({ ...settings, TAPE_ELECTRUM_API: url });
                  }}
                />
                <SettingsItem
                  icon={{
                    family: 'Ionicons',
                    name: 'logo-electron'
                  }}
                  maxLength={URL_MAX_LENGTH}
                  label={t('settings.general.electrumTestnet')}
                  initialValue={settings.TESTNET_ELECTRUM_API}
                  defaultValue={defaultSettings.TESTNET_ELECTRUM_API}
                  validateValue={(url: string) =>
                    validateExplorerURL(url, 'TESTNET', 'electrum')
                  }
                  onValue={(url: string) => {
                    setSettings({ ...settings, TESTNET_ELECTRUM_API: url });
                  }}
                />
              </>
            )}
            <SettingsItem
              showSeparator={
                shouldShowVaultModeSetting ||
                shouldShowTapeFeeEstimateOverrideSetting
              }
              icon={{
                family: 'Ionicons',
                name: 'flask'
              }}
              maxLength={NAME_MAX_LENGTH}
              label={t('settings.general.regtestHostName')}
              initialValue={settings.REGTEST_HOST_NAME}
              defaultValue={defaultSettings.REGTEST_HOST_NAME}
              validateValue={(hostname: string) =>
                validateRegtestHostName({
                  ...settings,
                  REGTEST_HOST_NAME: hostname
                })
              }
              onValue={(hostname: string) => {
                setSettings({ ...settings, REGTEST_HOST_NAME: hostname });
              }}
            />
            {shouldShowVaultModeSetting && (
              <SettingsItem
                showSeparator={shouldShowTapeFeeEstimateOverrideSetting}
                icon={{
                  family: 'MaterialCommunityIcons',
                  name: 'package-variant-closed'
                }}
                label={t('settings.general.vaultMode')}
                onPress={() => setIsVaultModeModalVisible(true)}
                initialValue={currentVaultModeLabel}
              />
            )}
            {shouldShowTapeFeeEstimateOverrideSetting && (
              <SettingsItem
                showSeparator={false}
                icon={{
                  family: 'MaterialCommunityIcons',
                  name: 'speedometer'
                }}
                label={t('settings.general.tapeFees')}
                onPress={openTapeFeeEstimateOverrideModal}
                initialValue={currentTapeFeeEstimateOverrideLabel}
              />
            )}
          </View>
          <Button
            mode="text"
            onPress={() => setIsResetModalVisible(true)}
            className="my-4"
          >
            {t('settings.resetToDefaults')}
          </Button>
          {Platform.OS !== 'web' && (
            <Text className="text-center my-8 text-gray-400">
              {applicationName} {nativeApplicationVersion} (
              {t('app.buildNumber')} {nativeBuildVersion})
            </Text>
          )}
        </View>
        <Modal
          icon={{
            family: 'MaterialIcons',
            name: 'restore'
          }}
          title={t('settings.resetToDefaultsTitle')}
          isVisible={isResetModalVisible}
          onClose={() => setIsResetModalVisible(false)}
          customButtons={
            <View className="items-center gap-6 gap-y-4 flex-row flex-wrap justify-center pb-4 px-2">
              <Button
                mode="secondary"
                onPress={() => setIsResetModalVisible(false)}
              >
                {t('cancelButton')}
              </Button>
              <Button
                mode="primary"
                onPress={() => {
                  setSettings(defaultSettings);
                  setIsResetModalVisible(false);
                }}
              >
                {t('settings.resetButton')}
              </Button>
            </View>
          }
        >
          <View className="p-4">
            <Text className="text-base">
              {t('settings.resetToDefaultsConfirm')}
            </Text>
          </View>
        </Modal>
        <Modal
          icon={{
            family: 'FontAwesome5',
            name: 'key'
          }}
          title={t('settings.wallet.recoveryPhrase')}
          isVisible={isBip39ModalVisible}
          closeButtonText={t('closeButton')}
          onClose={() => setIsBip39ModalVisible(false)}
        >
          {mnemonic && <Bip39 readonly words={mnemonic.split(' ')} />}
        </Modal>
        <Modal
          icon={{
            family: 'MaterialIcons',
            name: 'label-outline'
          }}
          title={t('settings.labels.export')}
          isVisible={isLabelsExportModalVisible}
          onClose={() => setIsLabelsExportModalVisible(false)}
          customButtons={
            <View className="items-center gap-6 gap-y-4 flex-row flex-wrap justify-center pb-4">
              <Button
                mode="secondary"
                onPress={() => setIsLabelsExportModalVisible(false)}
              >
                {t('cancelButton')}
              </Button>
              <Button
                mode="primary"
                disabled={!labels || labelCount === 0}
                onPress={handleExportLabels}
              >
                {t('settings.labels.exportFile')}
              </Button>
            </View>
          }
        >
          <View className="p-2 gap-4">
            <Text className="text-base text-slate-700">
              {t('settings.labels.exportWarning')}
            </Text>
            <Text className="text-sm text-slate-500">
              {t('settings.labels.count', { count: labelCount })}
            </Text>
          </View>
        </Modal>
        <Modal
          icon={{
            family: 'MaterialIcons',
            name: 'label'
          }}
          title={t('settings.labels.import')}
          isVisible={isLabelsImportModalVisible}
          onClose={closeLabelsImportModal}
          customButtons={
            <View className="items-center gap-6 gap-y-4 flex-row flex-wrap justify-center pb-4">
              <Button mode="secondary" onPress={closeLabelsImportModal}>
                {t('cancelButton')}
              </Button>
              <Button
                mode="primary"
                disabled={!labels || isImportingLabelsFile}
                onPress={handleImportLabels}
              >
                {t('settings.labels.importButton')}
              </Button>
            </View>
          }
        >
          <View className="p-2 gap-4">
            <Text className="text-base text-slate-700">
              {t('settings.labels.importWarning')}
            </Text>
            {labelsImportReport ? (
              <Text className="text-sm text-orange-600">
                {labelsImportReport}
              </Text>
            ) : null}
          </View>
        </Modal>
        <Modal
          icon={{
            family: 'MaterialIcons',
            name: 'delete'
          }}
          title={t('settings.wallet.delete')}
          isVisible={isDeleteModalVisible}
          onClose={() => {
            setDeleteInputValue('');
            setIsDeleteModalVisible(false);
          }}
          customButtons={
            <View className="items-center gap-6 gap-y-4 flex-row flex-wrap justify-center pb-4">
              <Button
                mode="secondary"
                onPress={() => {
                  setDeleteInputValue('');
                  setIsDeleteModalVisible(false);
                }}
              >
                {t('cancelButton')}
              </Button>
              <Button
                mode="primary-alert"
                onPress={() => setDeleteRequested(true)}
                disabled={
                  deleteRequested ||
                  deleteInputValue.toUpperCase() !==
                    t('settings.wallet.deleteText')
                }
              >
                {t('settings.wallet.confirmDelete')}
              </Button>
            </View>
          }
        >
          <View className="p-2">
            {deleteRequested && syncingBlockchain ? (
              <Text className="text-base">
                {t('settings.wallet.deleteClosingNetwork')}
              </Text>
            ) : (
              <>
                <Text className="text-base mb-8">
                  {t('settings.wallet.deleteInfo')}
                </Text>
                <TextInput
                  className={`text-base outline-none web:w-full rounded bg-slate-200 py-2 px-4 ${Platform.OS === 'android' && inputWidth && deleteInputValue === '' ? '' : 'flex-1'}`}
                  onLayout={handleInputLayout}
                  style={[
                    fixTextFlicker,
                    Platform.OS === 'android' &&
                    inputWidth &&
                    deleteInputValue === ''
                      ? { width: inputWidth }
                      : {}
                  ]}
                  placeholder={t('settings.wallet.deletePlaceholder')}
                  value={deleteInputValue}
                  autoComplete="off"
                  spellCheck={false}
                  autoCorrect={false}
                  autoCapitalize="none"
                  onChangeText={text => setDeleteInputValue(text)}
                />
              </>
            )}
          </View>
        </Modal>
        <Modal
          icon={{
            family: 'MaterialIcons',
            name: 'language'
          }}
          title={t('settings.general.language')}
          isVisible={isLanguageModalVisible}
          closeButtonText={t('closeButton')}
          onClose={() => setIsLanguageModalVisible(false)}
        >
          <View className="p-4">
            <Pressable
              key="default"
              onPress={() => {
                setLocale('default');
                setIsLanguageModalVisible(false);
              }}
              className={`py-2 px-4 rounded-lg ${
                currentLocale === 'default' ? 'bg-primary' : 'bg-gray-200'
              } my-1`}
            >
              <Text
                className={`${
                  currentLocale === 'default' ? 'text-white' : 'text-black'
                } text-center`}
              >
                {t('settings.general.systemDefault')}
              </Text>
            </Pressable>
            {locales.map(locale => (
              <Pressable
                key={locale}
                onPress={() => {
                  setLocale(locale);
                  setIsLanguageModalVisible(false);
                }}
                className={`py-2 px-4 rounded-lg ${
                  locale === currentLocale ? 'bg-primary' : 'bg-gray-200'
                } my-1`}
              >
                <Text
                  className={`${
                    locale === currentLocale ? 'text-white' : 'text-black'
                  } text-center`}
                >
                  {getLanguageName(locale)}
                </Text>
              </Pressable>
            ))}
          </View>
        </Modal>
        <Modal
          icon={{
            family: 'MaterialIcons',
            name: 'currency-exchange'
          }}
          title={t('settings.general.currency')}
          isVisible={isCurrencyModalVisible}
          closeButtonText={t('closeButton')}
          onClose={() => setIsCurrencyModalVisible(false)}
        >
          <View className="p-4">
            {currencyCodes.map(code => (
              <Pressable
                key={code}
                onPress={() => {
                  setCurrency(code);
                  setIsCurrencyModalVisible(false);
                }}
                className={`py-2 px-4 rounded-lg ${currency === code ? 'bg-primary' : 'bg-gray-200'} my-1`}
              >
                <Text
                  className={`${currency === code ? 'text-white' : 'text-black'} text-center`}
                >
                  {code}
                </Text>
              </Pressable>
            ))}
          </View>
        </Modal>
        <Modal
          icon={{
            family: 'MaterialCommunityIcons',
            name: 'package-variant-closed'
          }}
          title={t('settings.general.vaultMode')}
          isVisible={isVaultModeModalVisible}
          closeButtonText={t('closeButton')}
          onClose={() => setIsVaultModeModalVisible(false)}
        >
          <View className="p-4 gap-3">
            <Text className="text-base text-slate-600 mb-4">
              {t('settings.general.vaultModeHelp')}
            </Text>
            <Pressable
              onPress={() => setTestingVaultMode('P2A_NON_TRUC')}
              className={`py-2 px-4 rounded-lg ${currentVaultMode === 'P2A_NON_TRUC' ? 'bg-primary' : 'bg-gray-200'} my-1`}
            >
              <Text
                className={`${currentVaultMode === 'P2A_NON_TRUC' ? 'text-white' : 'text-black'} text-center`}
              >
                {t('settings.general.vaultModeFastDemo')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setTestingVaultMode('P2A_TRUC')}
              className={`py-2 px-4 rounded-lg ${currentVaultMode === 'P2A_TRUC' ? 'bg-primary' : 'bg-gray-200'} my-1`}
            >
              <Text
                className={`${currentVaultMode === 'P2A_TRUC' ? 'text-white' : 'text-black'} text-center`}
              >
                {t('settings.general.vaultModeRealisticTruc')}
              </Text>
            </Pressable>
          </View>
        </Modal>
        <Modal
          icon={{
            family: 'MaterialCommunityIcons',
            name: 'speedometer'
          }}
          title={t('settings.general.tapeFees')}
          isVisible={isTapeFeeEstimateOverrideModalVisible}
          closeButtonText={t('closeButton')}
          onClose={() => setIsTapeFeeEstimateOverrideModalVisible(false)}
        >
          <View className="p-4 gap-3">
            <Text className="text-base text-slate-600 mb-4">
              {t('settings.general.tapeFeeEstimateOverrideHelp')}
            </Text>
            <Pressable
              onPress={() => setTapeFeeEstimateOverride(0)}
              className={`py-2 px-4 rounded-lg ${settings.TAPE_FEE_ESTIMATE_OVERRIDE === 0 ? 'bg-primary' : 'bg-gray-200'} my-1`}
            >
              <Text
                className={`${settings.TAPE_FEE_ESTIMATE_OVERRIDE === 0 ? 'text-white' : 'text-black'} text-center`}
              >
                {t('settings.general.defaultMainnet')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setTapeFeeEstimateOverride(75)}
              className={`py-2 px-4 rounded-lg ${settings.TAPE_FEE_ESTIMATE_OVERRIDE === 75 ? 'bg-primary' : 'bg-gray-200'} my-1`}
            >
              <Text
                className={`${settings.TAPE_FEE_ESTIMATE_OVERRIDE === 75 ? 'text-white' : 'text-black'} text-center`}
              >
                75 sat/vB
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setTapeFeeEstimateOverride(1000)}
              className={`py-2 px-4 rounded-lg ${settings.TAPE_FEE_ESTIMATE_OVERRIDE === 1000 ? 'bg-primary' : 'bg-gray-200'} my-1`}
            >
              <Text
                className={`${settings.TAPE_FEE_ESTIMATE_OVERRIDE === 1000 ? 'text-white' : 'text-black'} text-center`}
              >
                1000 sat/vB
              </Text>
            </Pressable>
          </View>
        </Modal>
      </KeyboardAwareScrollView>
    );
};

export default SettingsScreen;
