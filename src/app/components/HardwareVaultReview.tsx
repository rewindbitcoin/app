// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import {
  UNSTABLE_usePreventRemove as usePreventRemove,
  useNavigation
} from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Button,
  KeyboardAwareScrollView,
  useToast
} from '../../common/ui';
import { useSettings } from '../hooks/useSettings';
import { useLocalization } from '../hooks/useLocalization';
import { useWallet } from '../hooks/useWallet';
import { useNetStatus } from '../hooks/useNetStatus';
import { formatBtc } from '../lib/btcRates';
import { formatBlocks } from '../lib/format';
import { toBigInt } from '../lib/sats';
import { transactionFromHex } from '../lib/bitcoin';
import type { NetworkId } from '../lib/network';
import {
  getPresignedTriggerFeeRate,
  MAX_TRIGGER_FEERATE,
  PRESIGNED_RESCUE_FEERATE
} from '../lib/vaultFees';
import {
  classifyHardwareError,
  createAndSignHardwareVault,
  formatHardwareErrorMessage,
  type HardwareVaultCreationStep
} from '../lib/hww/hardwareSigner';
import type { PendingHardwareVaultPackage } from '../lib/hww/pendingVaultPackage';
import { ONCHAIN_BACKUP_PRE_BROADCAST_ERROR_PREFIX } from '../lib/backup/onchain';
import {
  getVaultCreationChangeOutputRef,
  getVaultOutputRef,
  getVaultTriggerReserveOutputRef,
  normalizeVaultNameText
} from '../lib/vaultLabels';
import { WALLET_HOME, type NavigationPropsByScreenId } from '../screens';
import type { HardwareSigner } from '../lib/wallets';
import type { Vault, VaultSettings } from '../lib/vaults';
import AddressActionRow from './AddressActionRow';
import LabelEditor from './LabelEditor';
import NoteEditorWithHelp from './NoteEditorWithHelp';

type CreationStep = 'idle' | HardwareVaultCreationStep | 'broadcast';

export default function HardwareVaultReview({
  signer,
  networkId,
  vaultSettings
}: {
  signer: HardwareSigner;
  networkId: NetworkId;
  vaultSettings: VaultSettings;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const { locale, currency } = useLocalization();
  const { settings } = useSettings();
  const { netRequest } = useNetStatus();
  const {
    wallet,
    vaults,
    labels,
    blockExplorerURL,
    getNextOnChainBackupIndex,
    getChangeDescriptorWithNextIndex,
    pushVaultRegisterWTAndUpdateStates,
    setWalletLabelTextsIfEmpty,
    updateLedgerPolicies,
    savePendingHardwareVault,
    clearPendingHardwareVault
  } = useWallet();
  const navigation = useNavigation<NavigationPropsByScreenId['CREATE_VAULT']>();
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  if (!wallet || !vaults || !settings)
    throw new Error('Missing wallet context for hardware vault creation');
  const fundingQuote = vaultSettings.fundingQuote;
  if (!fundingQuote) throw new Error('Vault funding quote not set');

  const defaultVaultName = String(Object.keys(vaults).length + 1);
  const [vaultNameDraft, setVaultNameDraft] =
    useState<string>(defaultVaultName);
  const vaultName = normalizeVaultNameText(vaultNameDraft) || defaultVaultName;
  const defaultCreateVaultTxLabel = t('wallet.vault.actionLabels.createVault', {
    vaultName
  });
  const [createVaultTxLabelDraft, setCreateVaultTxLabelDraft] = useState<
    string | undefined
  >();
  const createVaultTxLabel =
    createVaultTxLabelDraft ?? defaultCreateVaultTxLabel;

  const [step, setStep] = useState<CreationStep>('idle');
  const [error, setError] = useState('');
  // Once both setup and backup txs are signed and verified locally, keep them
  // in both component state and durable storage so a transient broadcast
  // failure or app restart retries the exact same package instead of
  // re-signing a duplicate vault.
  const [signedPackage, setSignedPackage] =
    useState<PendingHardwareVaultPackage>();

  const busy = step !== 'idle';
  const walletId = wallet.walletId;

  // Closing an HTTP/transport request does not dismiss an active prompt on the device.
  usePreventRemove(busy, () =>
    Alert.alert(
      t('hardwareWallet.policyPendingTitle'),
      t('hardwareWallet.policyPendingMessage')
    )
  );
  useEffect(() => {
    navigation.setOptions({
      gestureEnabled: !busy,
      headerBackButtonMenuEnabled: !busy,
      headerBackVisible: !busy
    });
    return () => {
      navigation.setOptions({
        gestureEnabled: true,
        headerBackButtonMenuEnabled: true,
        headerBackVisible: true
      });
    };
  }, [busy, navigation]);

  const goBackToWalletHome = useCallback(() => {
    // @ts-expect-error: Using popTo for future upgrade to v7
    if (navigation.popTo) navigation.popTo(WALLET_HOME, { walletId });
    else navigation.navigate(WALLET_HOME, { walletId });
  }, [navigation, walletId]);

  const saveLabelsAndFinish = useCallback(
    async ({ vault, backupTxHex }: { vault: Vault; backupTxHex: string }) => {
      try {
        const autoLabelEntries: Array<{
          type: 'tx' | 'addr' | 'output';
          ref: string;
          label: string;
        }> = [
          {
            type: 'output',
            ref: getVaultOutputRef(vault),
            label: vaultName
          },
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
      } catch (labelError) {
        console.warn('Failed to save hardware vault labels', labelError);
      }
      toast.show(t('createVault.vaultSuccess'), {
        type: 'success',
        duration: 4000
      });
      goBackToWalletHome();
    },
    [
      createVaultTxLabel,
      goBackToWalletHome,
      setWalletLabelTextsIfEmpty,
      signer,
      t,
      toast,
      vaultName
    ]
  );

  const broadcastSignedPackage = useCallback(
    async (pkg: PendingHardwareVaultPackage) => {
      setStep('broadcast');
      setError('');
      const { status: pushStatus } = await netRequest({
        whenToastErrors: 'ON_ANY_ERROR',
        errorMessage: message => t('createVault.vaultPushError', { message }),
        func: () =>
          pushVaultRegisterWTAndUpdateStates(
            pkg.vault,
            pkg.customChangeDescriptorWithIndex,
            pkg.backupTxHex
          )
      });
      if (pushStatus === 'SUCCESS') {
        try {
          await clearPendingHardwareVault();
        } catch (clearError) {
          console.warn(
            'Could not clear pending hardware vault package',
            clearError
          );
        }
        if (!mountedRef.current) return;
        setStep('idle');
        await saveLabelsAndFinish(pkg);
      } else {
        if (!mountedRef.current) return;
        setStep('idle');
        setError(t('hardwareWallet.broadcastRetryHint'));
      }
    },
    [
      clearPendingHardwareVault,
      netRequest,
      pushVaultRegisterWTAndUpdateStates,
      saveLabelsAndFinish,
      t
    ]
  );

  const handleConfirm = async () => {
    if (busy) return;
    if (signedPackage) {
      await broadcastSignedPackage(signedPackage);
      return;
    }

    setError('');
    setStep('connect');
    try {
      const changeDescriptorWithIndex =
        vaultSettings.customChangeDescriptorWithIndex ??
        (await getChangeDescriptorWithNextIndex());
      const nextVaultIndex = await getNextOnChainBackupIndex();
      if (!mountedRef.current) return;

      const vaultMode = 'P2A_TRUC' as const;
      const pkg = await createAndSignHardwareVault({
        signer,
        networkId,
        vaultIndex: nextVaultIndex,
        vaultMode,
        vaultedAmount:
          vaultSettings.vaultedAmount === 'MAX_FUNDS'
            ? 'MAX_FUNDS'
            : toBigInt(vaultSettings.vaultedAmount),
        coldAddress: vaultSettings.coldAddress,
        lockBlocks: vaultSettings.lockBlocks,
        packageFeeRate: vaultSettings.packageFeeRate,
        backupTxVsize: vaultSettings.backupTxVsize,
        presignedTriggerFeeRate: getPresignedTriggerFeeRate(vaultMode),
        presignedRescueFeeRate: PRESIGNED_RESCUE_FEERATE,
        maxTriggerFeeRate: MAX_TRIGGER_FEERATE,
        utxosData: vaultSettings.utxosData,
        coinControl: vaultSettings.coinControl,
        changeDescriptorWithIndex,
        onStep: nextStep => {
          if (mountedRef.current) setStep(nextStep);
        },
        onPoliciesUpdated: updateLedgerPolicies
      });
      if (!mountedRef.current) return;
      const pendingPkg: PendingHardwareVaultPackage = {
        vault: pkg.vault,
        backupTxHex: pkg.backupTxHex,
        ...(vaultSettings.customChangeDescriptorWithIndex
          ? {
              customChangeDescriptorWithIndex:
                vaultSettings.customChangeDescriptorWithIndex
            }
          : {}),
        vaultName,
        createVaultTxLabel,
        createdAt: Math.floor(Date.now() / 1000)
      };
      try {
        await savePendingHardwareVault(pendingPkg);
      } catch (persistError) {
        console.warn(
          'Could not persist pending hardware vault package before broadcast',
          persistError
        );
      }
      if (!mountedRef.current) return;
      setSignedPackage(pendingPkg);
      await broadcastSignedPackage(pendingPkg);
    } catch (err) {
      if (!mountedRef.current) return;
      setStep('idle');
      let errorMessage: string;
      if (classifyHardwareError(err).kind !== 'unknown') {
        errorMessage = formatHardwareErrorMessage({
          error: err,
          t,
          networkId
        });
      } else {
        const message = err instanceof Error ? err.message : String(err);
        errorMessage = message.startsWith(
          ONCHAIN_BACKUP_PRE_BROADCAST_ERROR_PREFIX
        )
          ? t('createVault.onChainBackupVerificationError', {
              message: message
                .slice(ONCHAIN_BACKUP_PRE_BROADCAST_ERROR_PREFIX.length)
                .trim()
            })
          : message;
      }
      setError(errorMessage);
      toast.show(errorMessage, { type: 'warning', duration: 4000 });
    }
  };

  const amount = (value: number) =>
    formatBtc({
      amount: value,
      subUnit: settings.SUB_UNIT,
      btcFiat: vaultSettings.btcFiat,
      locale,
      currency
    });

  const stepMessage =
    step === 'connect'
      ? t('hardwareWallet.connectSigner')
      : step === 'recoverySecret'
        ? t('hardwareWallet.approveRecoverySecret')
        : step === 'signFunding'
          ? t('hardwareWallet.approveFundingTx')
          : step === 'presign'
            ? t('hardwareWallet.presigningVault')
            : step === 'signBackup'
              ? t('hardwareWallet.approveBackupTx')
              : step === 'verifyBackup'
                ? t('hardwareWallet.verifyingBackup')
                : step === 'broadcast'
                  ? t('createVault.submittingVault')
                  : null;

  return (
    <KeyboardAwareScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="px-4 py-5 items-center"
    >
      <View className="w-full max-w-screen-sm gap-4">
        <Text className="text-base">
          {t('hardwareWallet.createVaultIntro')}
        </Text>

        <View className="bg-gray-50 p-4 rounded-lg android:elevation ios:shadow web:shadow gap-5">
          <View>
            <Text className="text-base font-bold mb-1">
              {t('createVault.label')}
            </Text>
            <LabelEditor
              label={vaultNameDraft}
              placeholder=""
              disabled={!labels || busy}
              editActionText={t('createVault.editName')}
              onSave={label =>
                setVaultNameDraft(
                  normalizeVaultNameText(label) || defaultVaultName
                )
              }
            />
          </View>

          <View>
            <Text className="text-base font-bold mb-1">
              {t('vaultSetup.amountLabel')}
            </Text>
            <Text className="text-base">
              {amount(fundingQuote.vaultedAmount)}
            </Text>
          </View>

          <View>
            <Text className="text-base font-bold mb-1">
              {t('vaultSetup.unfreezeReserveLabel')}
            </Text>
            <Text className="text-base">
              {amount(fundingQuote.triggerReserveValue)}
            </Text>
          </View>

          <View>
            <Text className="text-base font-bold mb-1">
              {t('createVault.timeLock')}
            </Text>
            <Text className="text-base">
              {formatBlocks(vaultSettings.lockBlocks, t, locale, true)}
            </Text>
          </View>

          <View>
            <Text className="text-base font-bold mb-1">
              {t('hardwareWallet.vaultPackageFee')}
            </Text>
            <Text className="text-base">{amount(fundingQuote.packageFee)}</Text>
            <Text className="text-xs text-slate-500 mt-0.5">
              {`${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(vaultSettings.packageFeeRate)} sat/vB`}
            </Text>
          </View>

          <View>
            <Text className="text-base font-bold mb-1">
              {t('createVault.emergencyAddress')}
            </Text>
            <AddressActionRow
              address={vaultSettings.coldAddress}
              blockExplorerURL={blockExplorerURL}
            />
          </View>

          <View>
            <Text className="text-base font-bold mb-1">
              {t('createVault.txLabel')}
            </Text>
            <NoteEditorWithHelp
              label={createVaultTxLabel}
              placeholder=""
              disabled={!labels || busy}
              helpToggleText={t('transaction.noteHelpToggle')}
              hideHelpText={t('transaction.noteHelpHide')}
              helpText={t('transaction.noteHelp')}
              onSave={setCreateVaultTxLabelDraft}
            />
          </View>
        </View>

        {stepMessage && (
          <View className="rounded-xl border border-primary bg-primary-light px-4 py-3 flex-row items-center gap-3">
            <ActivityIndicator size="small" />
            <Text className="flex-1 text-sm font-medium text-slate-800">
              {stepMessage}
            </Text>
          </View>
        )}

        {!!error && (
          <Text accessibilityRole="alert" className="text-red-600 text-sm">
            {error}
          </Text>
        )}

        <View className="items-center gap-6 gap-y-4 flex-row flex-wrap justify-center pt-2">
          <Button
            mode="secondary"
            disabled={busy}
            onPress={() => navigation.goBack()}
          >
            {t('cancelButton')}
          </Button>
          <Button
            testID="create-hardware-vault"
            onPress={handleConfirm}
            loading={busy}
            disabled={busy}
          >
            {signedPackage
              ? t('hardwareWallet.retryBroadcast')
              : t('hardwareWallet.signAndCreateVault')}
          </Button>
        </View>
      </View>
    </KeyboardAwareScrollView>
  );
}
