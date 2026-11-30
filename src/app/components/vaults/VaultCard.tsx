// Copyright (C) 2025 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';

const IRREVERSIBLE_BLOCKS = 4; // Number of blocks after which a transaction is considered irreversible
//const IRREVERSIBLE_BLOCKS = 0; // For Screenshots
import { View, Text } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { RECEIVE, type NavigationPropsByScreenId } from '../../screens';
import { batchedUpdates } from '~/common/lib/batchedUpdates';

import {
  type Vault,
  type VaultStatus,
  createCpfpChildTxHex,
  getVaultFrozenBalance,
  getVaultMode,
  getRemainingBlocks,
  getVaultUnfrozenBalance,
  getVaultRescuedBalance
} from '../../lib/vaults';
import VaultIcon from '../VaultIcon';
import { useTranslation } from 'react-i18next';
import { formatBalance, formatBlocks } from '../../lib/format';
import { ActivityIndicator, Modal, useToast } from '../../../common/ui';

import { useSettings } from '../../hooks/useSettings';
import type { BlockStatus } from '@bitcoinerlab/explorer';
import AddReserve from './modals/AddReserve';
import PresignedVaultAction from './modals/PresignedVaultAction';
import RescueReserveWalletWizard from './modals/RescueReserveWalletWizard';
import type { EphemeralWalletData } from '../EphemeralWalletWizard';
import VaultActionButton from './card/VaultActionButton';
import VaultBalance from './card/VaultBalance';
import VaultNameEditor from './card/VaultNameEditor';
import VaultStatusLine from './card/VaultStatusLine';
import VaultWatchtowerIndicator from './card/VaultWatchtowerIndicator';
import { formatVaultDate, getVaultInitDate } from './vaultDates';
import {
  getVaultActionBlocker,
  getLadderedRescueSortedTxs,
  getLadderedTriggerSortedTxs,
  getP2ARescueInfo,
  getP2ATriggerInfo,
  getAdditionalOutputValue,
  type PresignedTxInfo,
  type VaultActionData
} from '../../lib/vaultActionTx';
import { useWallet } from '../../hooks/useWallet';
import Delegate from './modals/Delegate';
import ModalInfoButton from '../ModalInfoButton';
import * as Notifications from 'expo-notifications';
import { useLocalization } from '../../hooks/useLocalization';
import { useNetStatus } from '../../hooks/useNetStatus';
import {
  canReceiveNotifications,
  sendAckToWatchtower
} from '../../lib/watchtower';
import SkeletonPulse from '../SkeletonPulse';
import { networkMapping } from '../../lib/network';
import {
  useRescueReserveBumpPlan,
  useTriggerReserveBumpPlan
} from './useReserveBumpPlans';
import AddressActionRow from '../AddressActionRow';
import {
  getCpfpChangeOutputRef,
  getTriggerOutputRef,
  getVaultName,
  getVaultOutputRef
} from '../../lib/vaultLabels';
import { transactionFromHex } from '../../lib/bitcoin';
import { computeOutput } from '../../lib/vaultDescriptors';
import type { FeeEstimates } from '../../lib/fees';
import {
  classifyHardwareError,
  formatHardwareErrorMessage,
  signHardwarePsbt,
  type HardwareSignStep
} from '../../lib/hww/hardwareSigner';

const LOADING_TEXT = '     ';
const INITIAL_NOW_SECONDS = Math.floor(Date.now() / 1000);
const REGTEST_FALLBACK_FEE_ESTIMATES: FeeEstimates = {
  '1': 1,
  '6': 1,
  '144': 1
};

const RawVault = ({
  setVaultNotificationAcknowledged,
  updateVaultStatus,
  pushTx,
  btcFiat,
  tipStatus,
  vault,
  vaultNumber,
  vaultStatus,
  blockExplorerURL,
  syncingBlockchain,
  watchtowerAPI,
  syncWatchtowerRegistration,
  ensurePermissionsAndToken,
  notificationPermissions,
  pushToken,
  onTemporaryRescueWalletChange
}: {
  setVaultNotificationAcknowledged: (vaultId: string) => void;
  updateVaultStatus: (vaultId: string, vaultStatus: VaultStatus) => void;
  pushTx: (txHex: string) => Promise<void>;
  btcFiat: number | undefined;
  tipStatus: BlockStatus | undefined;
  vault: Vault;
  vaultNumber: number;
  vaultStatus: VaultStatus | undefined;
  blockExplorerURL: string | undefined;
  syncingBlockchain: boolean;
  watchtowerAPI: string | undefined;
  syncWatchtowerRegistration: ({
    pushToken,
    isUserTriggered
  }: {
    pushToken: string;
    isUserTriggered: boolean;
  }) => Promise<void>;
  ensurePermissionsAndToken: (mode: 'GET' | 'REQUEST') => Promise<{
    notificationPermissions:
      | Notifications.NotificationPermissionsStatus
      | undefined;
    pushToken: string | undefined;
  }>;

  notificationPermissions:
    | Notifications.NotificationPermissionsStatus
    | undefined;
  pushToken: string | undefined;
  onTemporaryRescueWalletChange: (vaultId: string, active: boolean) => void;
}) => {
  const { netRequest } = useNetStatus();
  const navigation = useNavigation<NavigationPropsByScreenId['WALLET_HOME']>();
  const [isTriggerBeingHandled, setIsTriggerBeingHandled] =
    useState<boolean>(false);
  const [hardwareSignPrompt, setHardwareSignPrompt] = useState<{
    step: HardwareSignStep;
    action: 'trigger' | 'rescue';
  } | null>(null);

  const { t } = useTranslation();
  const toast = useToast();
  const vaultMode = useMemo(() => getVaultMode(vault), [vault]);
  const isLadderedVault = vaultMode === 'LADDERED';
  const p2aVaultMode = isLadderedVault ? null : vaultMode;

  const { settings } = useSettings();
  if (!settings) throw new Error('Settings has not been retrieved');
  const {
    feeEstimates: rawFeeEstimates,
    historyData,
    labels,
    networkId,
    accounts,
    discoveryReady,
    getChangeDescriptorWithNextIndex,
    pushTxPackage,
    setWalletLabelText,
    setWalletLabelTextsIfEmpty,
    trackAccount,
    updateLedgerPolicies
  } = useWallet();
  const feeEstimates =
    rawFeeEstimates && Object.keys(rawFeeEstimates).length > 0
      ? rawFeeEstimates
      : vault.networkId === 'REGTEST'
        ? REGTEST_FALLBACK_FEE_ESTIMATES
        : rawFeeEstimates;
  const vaultName = getVaultName({
    vault,
    labels,
    defaultName: String(vaultNumber)
  });
  const attemptedAutoLabelTxIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!labels || !vaultStatus) return;
    const labelEntries: Array<{ type: 'tx'; ref: string; label: string }> = [];
    const attemptedTxIds: string[] = [];
    const addTxLabel = (txHex: string | undefined, label: string) => {
      if (!txHex) return;
      const txId = transactionFromHex(txHex).txId;
      if (attemptedAutoLabelTxIdsRef.current.has(txId)) return;
      attemptedAutoLabelTxIdsRef.current.add(txId);
      attemptedTxIds.push(txId);
      labelEntries.push({ type: 'tx', ref: txId, label });
    };

    addTxLabel(
      vaultStatus.triggerTxHex,
      t('wallet.vault.actionLabels.initUnfreeze', { vaultName })
    );
    addTxLabel(
      vaultStatus.triggerCpfpTxHex,
      t('wallet.vault.actionLabels.unfreezeFeeBump', { vaultName })
    );
    addTxLabel(
      vaultStatus.panicTxHex,
      t('wallet.vault.actionLabels.rescue', { vaultName })
    );
    addTxLabel(
      vaultStatus.panicCpfpTxHex,
      t('wallet.vault.actionLabels.rescueFeeBump', { vaultName })
    );

    if (labelEntries.length === 0) return;
    setWalletLabelTextsIfEmpty(labelEntries).catch(error => {
      attemptedTxIds.forEach(txId =>
        attemptedAutoLabelTxIdsRef.current.delete(txId)
      );
      console.warn('Failed to backfill vault action labels', error);
    });
  }, [labels, vaultStatus, setWalletLabelTextsIfEmpty, t, vaultName]);
  //don't do this since VaultCard is not a short-lived screen.
  //feeEstimates = useFirstDefinedValue(feeEstimates);
  const {
    p2aBumpPlan: triggerBumpPlan,
    isRefreshing: isTriggerBumpPlanRefreshing,
    value: triggerReserveValue,
    syncBumpPlan: syncTriggerReserveBumpPlan
  } = useTriggerReserveBumpPlan({
    enabled: !isLadderedVault,
    vault,
    networkId,
    syncingBlockchain
  });
  const [isTriggerModalVisible, setIsTriggerModalVisible] =
    useState<boolean>(false);
  const [initialTriggerChildChange, setInitialTriggerChildChange] = useState<{
    descriptor: string;
    index: number;
  }>();
  const closeTriggerModal = useCallback(
    () => setIsTriggerModalVisible(false),
    []
  );
  const receiveAfterTriggerHideRef = useRef(false);
  const openWalletFunding = useCallback(() => {
    receiveAfterTriggerHideRef.current = true;
    setIsTriggerModalVisible(false);
  }, []);
  const handleTriggerModalHide = useCallback(() => {
    if (!receiveAfterTriggerHideRef.current) return;
    receiveAfterTriggerHideRef.current = false;
    navigation.navigate(RECEIVE);
  }, [navigation]);
  const openTriggerModal = useCallback(async () => {
    if (!discoveryReady) return;
    if (triggerBumpPlan !== 'error') syncTriggerReserveBumpPlan();
    if (!isLadderedVault && accounts) {
      try {
        // Pick the default child change when the modal opens and keep it stable.
        // This flow is short-lived and the wallet is effectively locked while it is open.
        setInitialTriggerChildChange(await getChangeDescriptorWithNextIndex());
      } catch (error) {
        console.warn('Could not prepare trigger child change', error);
        setInitialTriggerChildChange(undefined);
      }
    } else setInitialTriggerChildChange(undefined);
    setIsTriggerModalVisible(true);
  }, [
    accounts,
    discoveryReady,
    getChangeDescriptorWithNextIndex,
    isLadderedVault,
    syncTriggerReserveBumpPlan,
    triggerBumpPlan
  ]);
  const retryTriggerPreparation = useCallback(() => {
    if (triggerBumpPlan === 'error') syncTriggerReserveBumpPlan();
    void openTriggerModal();
  }, [triggerBumpPlan, syncTriggerReserveBumpPlan, openTriggerModal]);
  // Broadcasts the selected trigger action. It acknowledges the watchtower for
  // this local action, then pushes parent-only txs directly or builds the P2A
  // parent+reserve-child package when reserve UTXOs exist.
  const handleTrigger = useCallback(
    async (triggerData: VaultActionData) => {
      batchedUpdates(() => {
        setIsTriggerModalVisible(false);
        setIsTriggerBeingHandled(true);
      });
      const wasTriggerTxPendingConfirmation =
        vaultStatus?.triggerTxBlockHeight !== undefined
          ? vaultStatus.triggerTxBlockHeight === 0
          : !!vaultStatus?.triggerPushTime;
      let triggerCpfpTxHex: string | undefined;
      let triggerCpfpChangeOutputRef: string | undefined;
      try {
        const { status: pushStatus } = await netRequest({
          whenToastErrors: 'ON_ANY_ERROR',
          errorMessage: (message: string) => t('app.pushError', { message }),
          func: async () => {
            setVaultNotificationAcknowledged(vault.vaultId);
            try {
              // `sendAckToWatchtower` is normally submitted by `handleWatchtowerNotification`
              // when a notification is received (and after `setVaultNotificationAcknowledged` has been called - see above).
              // We call `sendAckToWatchtower` immediately here as a proactive measure.
              // If the user closes the app before `handleWatchtowerNotification`
              // can handle an incoming notification, sending the ack now prevents the same device
              // that triggered the transaction (tx) from receiving a redundant push notification.
              if (pushToken && watchtowerAPI)
                await sendAckToWatchtower({
                  pushToken,
                  watchtowerAPI,
                  vaultId: vault.vaultId,
                  networkTimeout: settings?.NETWORK_TIMEOUT
                });
            } catch (err) {
              console.warn(
                'Could not ack the watchtower for an auto-trigger from this wallet',
                err,
                pushToken,
                watchtowerAPI,
                vault.vaultId
              );
            }
            if (isLadderedVault) {
              await pushTx(triggerData.parentTxHex);
              return;
            }

            const actionBumpPlan = triggerData.p2aBumpPlan;
            const walletSupplementUtxosData = Array.isArray(
              triggerData.walletSupplementUtxosData
            )
              ? triggerData.walletSupplementUtxosData
              : [];
            if (
              !actionBumpPlan ||
              (actionBumpPlan.txosData.length === 0 &&
                walletSupplementUtxosData.length === 0)
            ) {
              await pushTx(triggerData.parentTxHex);
              return;
            }

            if (!networkId || !accounts || !actionBumpPlan.signer)
              throw new Error('Wallet not ready for Rewind2 trigger package');
            const network = networkMapping[networkId];
            const finalChildChange = triggerData.finalChildChange;
            if (!finalChildChange)
              throw new Error('Trigger package requires child change');
            const changeOutput = computeOutput(
              {
                descriptor: finalChildChange.descriptor,
                index: finalChildChange.index
              },
              network
            );
            if (finalChildChange.walletAccountToTrack) {
              await trackAccount(finalChildChange.walletAccountToTrack);
            }
            // Trigger fee bumping always spends the full reserve set first; any
            // normal wallet inputs here were explicitly selected by the user as
            // a supplement and return leftover value to wallet change.
            const bumpSigner = actionBumpPlan.signer;
            const childTxHex = await createCpfpChildTxHex({
              parentTxHex: triggerData.parentTxHex,
              parentFee: triggerData.parentFee,
              targetPackageFeeRate: triggerData.actionFeeRate,
              utxosData: [
                ...actionBumpPlan.txosData,
                ...walletSupplementUtxosData
              ],
              changeOutput,
              signer: bumpSigner,
              network,
              ...(bumpSigner.type !== 'SOFTWARE'
                ? {
                    signPsbt: async psbt => {
                      try {
                        await signHardwarePsbt({
                          signer: bumpSigner,
                          network,
                          psbt,
                          onStep: step =>
                            setHardwareSignPrompt({ step, action: 'trigger' }),
                          onPoliciesUpdated: updateLedgerPolicies
                        });
                      } catch (signError) {
                        if (classifyHardwareError(signError).kind !== 'unknown')
                          throw new Error(
                            formatHardwareErrorMessage({
                              error: signError,
                              t,
                              networkId
                            })
                          );
                        throw signError;
                      } finally {
                        setHardwareSignPrompt(null);
                      }
                    }
                  }
                : {})
            });
            if (!childTxHex)
              throw new Error('Cannot build trigger fee-bump transaction');
            triggerCpfpTxHex = childTxHex;
            triggerCpfpChangeOutputRef = getCpfpChangeOutputRef({
              txHex: childTxHex,
              changeOutput
            });
            await pushTxPackage({
              parentTxHex: triggerData.parentTxHex,
              childTxHex
            });
          }
        });

        if (pushStatus !== 'SUCCESS') return;
        try {
          const labelEntries: Array<{
            type: 'tx' | 'output';
            ref: string;
            label: string;
          }> = [
            {
              type: 'tx' as const,
              ref: transactionFromHex(triggerData.parentTxHex).txId,
              label: t('wallet.vault.actionLabels.initUnfreeze', { vaultName })
            }
          ];
          const triggerOutputRef = getTriggerOutputRef({
            vault,
            txHex: triggerData.parentTxHex
          });
          if (triggerOutputRef !== undefined)
            labelEntries.push({
              type: 'output' as const,
              ref: triggerOutputRef,
              label: t('wallet.vault.actionLabels.unfreezeOutput', {
                vaultName
              })
            });
          if (triggerCpfpTxHex !== undefined)
            labelEntries.push({
              type: 'tx' as const,
              ref: transactionFromHex(triggerCpfpTxHex).txId,
              label: t('wallet.vault.actionLabels.unfreezeFeeBump', {
                vaultName
              })
            });
          if (triggerCpfpChangeOutputRef !== undefined)
            labelEntries.push({
              type: 'output' as const,
              ref: triggerCpfpChangeOutputRef,
              label: t('wallet.vault.actionLabels.unfreezeFeeReserveChange', {
                vaultName
              })
            });
          await setWalletLabelTextsIfEmpty(labelEntries);
        } catch (error) {
          console.warn('Failed to save trigger labels', error);
        }
        if (wasTriggerTxPendingConfirmation)
          toast.show(t('wallet.vault.accelerateSuccess'), { type: 'success' });
        if (!vaultStatus)
          throw new Error('vault status should exist for existing vault');
        const newVaultStatus = {
          ...vaultStatus,
          triggerTxHex: triggerData.parentTxHex,
          triggerTxBlockHeight: 0,
          triggerPushTime: Math.floor(Date.now() / 1000),
          ...(triggerCpfpTxHex !== undefined && { triggerCpfpTxHex })
        };
        updateVaultStatus(vault.vaultId, newVaultStatus);
      } finally {
        setHardwareSignPrompt(null);
        setIsTriggerBeingHandled(false);
      }
    },
    [
      setVaultNotificationAcknowledged,
      pushToken,
      watchtowerAPI,
      settings?.NETWORK_TIMEOUT,
      networkId,
      accounts,
      trackAccount,
      pushTxPackage,
      pushTx,
      isLadderedVault,
      vault,
      vaultStatus,
      updateVaultStatus,
      updateLedgerPolicies,
      netRequest,
      toast,
      t,
      vaultName,
      setWalletLabelTextsIfEmpty
    ]
  );

  const [showDelegate, setShowDelegate] = useState<boolean>(false);
  const handleCloseDelegate = useCallback(() => setShowDelegate(false), []);
  const handleShowDelegate = useCallback(() => setShowDelegate(true), []);

  const [isRescueBeingHandled, setIsRescueBeingHandled] =
    useState<boolean>(false);
  const [isRescueModalVisible, setIsRescueModalVisible] =
    useState<boolean>(false);
  const [rescueFundingFeeRate, setRescueFundingFeeRate] = useState<number>();
  const closeRescueModal = useCallback(() => {
    setIsRescueModalVisible(false);
    setRescueFundingFeeRate(undefined);
  }, []);
  // Same-session rescue reserve wallet. It is not persisted; the reserve hook
  // uses it to scan funding UTXOs and build the rescue package plan.
  const [rescueReserveData, setRescueReserveData] =
    useState<EphemeralWalletData>();
  const hasTemporaryRescueWallet = rescueReserveData !== undefined;
  useEffect(() => {
    onTemporaryRescueWalletChange(vault.vaultId, hasTemporaryRescueWallet);
    return () => onTemporaryRescueWalletChange(vault.vaultId, false);
  }, [hasTemporaryRescueWallet, onTemporaryRescueWalletChange, vault.vaultId]);
  const {
    p2aBumpPlan: rescueBumpPlan,
    isRefreshing: isRescueBumpPlanRefreshing,
    nextOutput: nextRescueReserveOutput,
    syncBumpPlan: syncRescueReserveBumpPlan
  } = useRescueReserveBumpPlan({
    enabled: !isLadderedVault,
    reserveData: rescueReserveData,
    networkId,
    syncingBlockchain
  });
  const initialRescueChildChange = useMemo(() => {
    if (isLadderedVault || !rescueReserveData) return undefined;
    return { descriptor: rescueReserveData.changeDescriptor, index: 0 };
  }, [isLadderedVault, rescueReserveData]);
  const rescueChildChangeOutput = useMemo(() => {
    if (!networkId || !initialRescueChildChange) return undefined;
    return computeOutput(
      {
        descriptor: initialRescueChildChange.descriptor,
        index: initialRescueChildChange.index
      },
      networkMapping[networkId]
    );
  }, [networkId, initialRescueChildChange]);
  const openRescueModal = useCallback(() => {
    if (!discoveryReady) return;
    if (rescueReserveData && rescueBumpPlan !== 'error')
      syncRescueReserveBumpPlan();
    setIsRescueModalVisible(true);
  }, [
    discoveryReady,
    rescueBumpPlan,
    rescueReserveData,
    syncRescueReserveBumpPlan
  ]);
  // Rescue reserve funding can open another modal from PresignedVaultAction:
  // either the wallet wizard first, or the AddReserve address modal once a
  // temporary reserve signer exists. Wait until Rescue has fully closed before
  // showing the next modal to avoid react-native-modal glitches.
  const [isRescueReserveWizardVisible, setIsRescueReserveWizardVisible] =
    useState<boolean>(false);
  const [isAddRescueReserveVisible, setIsAddRescueReserveVisible] =
    useState<boolean>(false);
  const [pendingRescueReserveModal, setPendingRescueReserveModal] = useState<
    'walletWizard' | 'addReserve' | 'rescue' | null
  >(null);
  const closeRescueReserveWalletWizard = useCallback(() => {
    setPendingRescueReserveModal('rescue');
    setIsRescueReserveWizardVisible(false);
  }, []);
  const closeAddRescueReserve = useCallback(() => {
    setPendingRescueReserveModal('rescue');
    setIsAddRescueReserveVisible(false);
  }, []);
  // Called when the user needs to create or add more funds to a bump reserve.
  const openRescueReserveFunds = useCallback(
    (targetFeeRate: number) => {
      setRescueFundingFeeRate(targetFeeRate);
      // First close the presigned action modal. The next modal opens from
      // handleRescueFlowModalHide after the close animation completes.
      setPendingRescueReserveModal(
        rescueReserveData ? 'addReserve' : 'walletWizard'
      );
      setIsRescueModalVisible(false);
    },
    [rescueReserveData]
  );
  const handleRescueFlowModalHide = useCallback(() => {
    if (pendingRescueReserveModal === 'walletWizard') {
      setPendingRescueReserveModal(null);
      setIsRescueReserveWizardVisible(true);
    } else if (pendingRescueReserveModal === 'addReserve') {
      setPendingRescueReserveModal(null);
      setIsAddRescueReserveVisible(true);
    } else if (pendingRescueReserveModal === 'rescue') {
      setPendingRescueReserveModal(null);
      setIsRescueModalVisible(true);
    }
  }, [pendingRescueReserveModal]);
  const handleRescueReserveWallet = useCallback(
    (walletData: EphemeralWalletData) => {
      setRescueReserveData(walletData);
      setPendingRescueReserveModal('addReserve');
      setIsRescueReserveWizardVisible(false);
    },
    []
  );
  // Broadcasts the selected rescue action. The modal has already selected a
  // valid parent or package. Parent-only rescue pushes the parent directly;
  // reserve-backed rescue builds the child package.
  const handleRescue = useCallback(
    async (rescueData: VaultActionData) => {
      batchedUpdates(() => {
        setIsRescueModalVisible(false);
        setRescueFundingFeeRate(undefined);
        setIsRescueBeingHandled(true);
      });
      const wasRescueTxPendingConfirmation =
        vaultStatus?.panicTxBlockHeight !== undefined
          ? vaultStatus.panicTxBlockHeight === 0
          : !!vaultStatus?.panicPushTime;
      let rescueCpfpTxHex: string | undefined;
      try {
        const { status: pushStatus } = await netRequest({
          whenToastErrors: 'ON_ANY_ERROR',
          errorMessage: (message: string) => t('app.pushError', { message }),
          func: async () => {
            if (isLadderedVault) {
              await pushTx(rescueData.parentTxHex);
              return;
            }

            if (Array.isArray(rescueData.walletSupplementUtxosData))
              throw new Error('Rescue cannot use wallet supplement inputs');
            if (
              !rescueData.p2aBumpPlan ||
              rescueData.p2aBumpPlan.txosData.length === 0
            ) {
              await pushTx(rescueData.parentTxHex);
              return;
            }
            if (
              vaultMode === 'P2A_TRUC' &&
              !(
                vaultStatus?.triggerTxBlockHeight &&
                vaultStatus.triggerTxBlockHeight > 0
              )
            )
              throw new Error(t('wallet.vault.funding.triggerUnconfirmed'));
            if (
              !networkId ||
              !rescueData.finalChildChange ||
              !rescueData.p2aBumpPlan.signer
            )
              throw new Error('Wallet not ready for Rewind2 rescue package');
            const network = networkMapping[networkId];
            const changeOutput = computeOutput(
              {
                descriptor: rescueData.finalChildChange.descriptor,
                index: rescueData.finalChildChange.index
              },
              network
            );
            const rescueBumpSigner = rescueData.p2aBumpPlan.signer;
            const childTxHex = await createCpfpChildTxHex({
              parentTxHex: rescueData.parentTxHex,
              parentFee: rescueData.parentFee,
              targetPackageFeeRate: rescueData.actionFeeRate,
              utxosData: rescueData.p2aBumpPlan.txosData,
              changeOutput,
              signer: rescueBumpSigner,
              network,
              ...(rescueBumpSigner.type !== 'SOFTWARE'
                ? {
                    signPsbt: async psbt => {
                      try {
                        await signHardwarePsbt({
                          signer: rescueBumpSigner,
                          network,
                          psbt,
                          onStep: step =>
                            setHardwareSignPrompt({ step, action: 'rescue' }),
                          onPoliciesUpdated: updateLedgerPolicies
                        });
                      } catch (signError) {
                        if (classifyHardwareError(signError).kind !== 'unknown')
                          throw new Error(
                            formatHardwareErrorMessage({
                              error: signError,
                              t,
                              networkId
                            })
                          );
                        throw signError;
                      } finally {
                        setHardwareSignPrompt(null);
                      }
                    }
                  }
                : {})
            });
            if (!childTxHex)
              throw new Error('Cannot build rescue fee-bump transaction');
            rescueCpfpTxHex = childTxHex;
            await pushTxPackage({
              parentTxHex: rescueData.parentTxHex,
              childTxHex
            });
          }
        });

        if (pushStatus !== 'SUCCESS') return;
        try {
          const labelEntries = [
            {
              type: 'tx' as const,
              ref: transactionFromHex(rescueData.parentTxHex).txId,
              label: t('wallet.vault.actionLabels.rescue', { vaultName })
            }
          ];
          if (rescueCpfpTxHex !== undefined)
            labelEntries.push({
              type: 'tx' as const,
              ref: transactionFromHex(rescueCpfpTxHex).txId,
              label: t('wallet.vault.actionLabels.rescueFeeBump', {
                vaultName
              })
            });
          await setWalletLabelTextsIfEmpty(labelEntries);
        } catch (error) {
          console.warn('Failed to save rescue labels', error);
        }
        if (wasRescueTxPendingConfirmation)
          toast.show(t('wallet.vault.accelerateSuccess'), { type: 'success' });
        if (!vaultStatus)
          throw new Error('vault status should exist for existing vault');
        const newVaultStatus = {
          ...vaultStatus,
          panicTxHex: rescueData.parentTxHex,
          panicTxBlockHeight: 0,
          panicPushTime: Math.floor(Date.now() / 1000),
          ...(rescueCpfpTxHex !== undefined && {
            panicCpfpTxHex: rescueCpfpTxHex
          })
        };
        updateVaultStatus(vault.vaultId, newVaultStatus);
      } finally {
        setIsRescueBeingHandled(false);
      }
    },
    [
      pushTx,
      vault.vaultId,
      vaultStatus,
      updateVaultStatus,
      netRequest,
      toast,
      t,
      networkId,
      pushTxPackage,
      isLadderedVault,
      vaultMode,
      vaultName,
      setWalletLabelTextsIfEmpty,
      updateLedgerPolicies
    ]
  );

  const tipHeight = tipStatus?.blockHeight;
  //const tipTime = blockchainData?.tipStatus.blockTime;
  const remainingBlocks =
    tipHeight &&
    vaultStatus &&
    getRemainingBlocks(vault, vaultStatus, tipHeight);
  const { locale, currency } = useLocalization();
  const rescuedDate = formatVaultDate(vaultStatus?.panicTxBlockTime, locale);
  const rescuePushDate = formatVaultDate(vaultStatus?.panicPushTime, locale);
  const rescueAddress = vault.coldAddress;
  const spentAsHotDate = formatVaultDate(
    vaultStatus?.spendAsHotTxBlockTime,
    locale
  );
  const unfrozenDate = formatVaultDate(vaultStatus?.hotBlockTime, locale);

  const isVaultTxConfirmed =
    vaultStatus?.vaultTxBlockHeight !== undefined &&
    vaultStatus.vaultTxBlockHeight > 0;
  const isVaultTxInMempool = vaultStatus?.vaultTxBlockHeight === 0;
  const isVaultTxPushed = !!vaultStatus?.vaultPushTime;
  const vaultNotFound =
    !isVaultTxPushed && !isVaultTxInMempool && !isVaultTxConfirmed;

  const isTriggerTxConfirmed =
    vaultStatus?.triggerTxBlockHeight !== undefined &&
    vaultStatus.triggerTxBlockHeight > 0;
  const isTriggerTxInMempool = vaultStatus?.triggerTxBlockHeight === 0;
  const isTriggerTxConfirmedButReversible =
    !!tipHeight &&
    !!vaultStatus?.triggerTxBlockHeight &&
    tipHeight - vaultStatus.triggerTxBlockHeight < IRREVERSIBLE_BLOCKS - 1;
  const isTriggerTxNotFound = remainingBlocks === 'TRIGGER_NOT_FOUND';
  const isTriggerTxPushed = !!vaultStatus?.triggerPushTime;
  const isTriggerPushedButUnconfirmed =
    vaultStatus?.triggerTxBlockHeight !== undefined
      ? isTriggerTxInMempool
      : isTriggerTxPushed;
  const triggerPushedTxHex = vaultStatus?.triggerTxHex;
  const hasTriggerStarted =
    isTriggerPushedButUnconfirmed || isTriggerTxConfirmed;
  const isUnfrozen =
    remainingBlocks === 0 || remainingBlocks === 'FOUND_AS_HOT';
  const isRescueTxPushed = !!vaultStatus?.panicPushTime;
  const isRescueTxInMempool = vaultStatus?.panicTxBlockHeight === 0;
  const isRescueTxConfirmed =
    vaultStatus?.panicTxBlockHeight !== undefined &&
    vaultStatus.panicTxBlockHeight > 0;
  const isRescuePushedButUnconfirmed =
    vaultStatus?.panicTxBlockHeight !== undefined
      ? isRescueTxInMempool
      : isRescueTxPushed;
  const rescuePushedTxHex = vaultStatus?.panicTxHex;
  const hasRescueStarted = isRescuePushedButUnconfirmed || isRescueTxConfirmed;

  // P2A_TRUC start packages must not spend unconfirmed non-anchor inputs.
  // Rescue reserves may come from a separate in-memory wallet, so their
  // confirmation state must travel with the bump plan instead of wallet history.
  const isTriggerModalBlockedByUnconfirmedVault =
    vaultMode === 'P2A_TRUC' && !isVaultTxConfirmed;
  const isTriggerModalBlockedByUnconfirmedReserve =
    vaultMode === 'P2A_TRUC' &&
    typeof triggerBumpPlan === 'object' &&
    triggerBumpPlan.hasUnconfirmedUtxos;
  const isRescueModalBlockedByUnconfirmedReserve =
    vaultMode === 'P2A_TRUC' &&
    typeof rescueBumpPlan === 'object' &&
    rescueBumpPlan.hasUnconfirmedUtxos;
  const showDelegateButton = !vaultNotFound && !isUnfrozen && !hasRescueStarted;
  const showHideButton =
    vaultNotFound ||
    //can be hidden if irreversible after specified blocks
    //since either a rescue tx or after having reached a hot status
    (tipHeight &&
      ((vaultStatus?.panicTxBlockHeight &&
        tipHeight - vaultStatus.panicTxBlockHeight >=
          IRREVERSIBLE_BLOCKS - 1) ||
        (vaultStatus?.hotBlockHeight &&
          tipHeight - vaultStatus.hotBlockHeight >= IRREVERSIBLE_BLOCKS - 1)));

  const triggerPresignedTxInfos = useMemo<PresignedTxInfo[]>(
    () =>
      isLadderedVault
        ? getLadderedTriggerSortedTxs(vault)
        : [getP2ATriggerInfo(vault)],
    [isLadderedVault, vault]
  );
  const rescuePresignedTxInfos = useMemo<PresignedTxInfo[] | null>(
    () =>
      !vaultStatus?.triggerTxHex
        ? null
        : isLadderedVault
          ? getLadderedRescueSortedTxs(vault, vaultStatus.triggerTxHex)
          : [getP2ARescueInfo(vault, vaultStatus.triggerTxHex)],
    [isLadderedVault, vault, vaultStatus?.triggerTxHex]
  );
  const trigger = useMemo(() => {
    const startButtonVisible = !vaultNotFound && !hasTriggerStarted;
    const bumpPlanLoading = !isLadderedVault && triggerBumpPlan === 'loading';
    const bumpPlanError = !isLadderedVault && triggerBumpPlan === 'error';
    const triggerBumpPlanNeedsFeeEstimates =
      !isLadderedVault &&
      typeof triggerBumpPlan === 'object' &&
      triggerBumpPlan.txosData.length > 0;
    const modalNeedsFeeEstimates =
      isLadderedVault || triggerBumpPlanNeedsFeeEstimates;

    const hasModalPrerequisites =
      !isTriggerBeingHandled &&
      discoveryReady &&
      !isTriggerModalBlockedByUnconfirmedVault &&
      !isTriggerModalBlockedByUnconfirmedReserve &&
      !bumpPlanLoading &&
      (bumpPlanError || !modalNeedsFeeEstimates || !!feeEstimates);

    let accelerationButtonEnabled = false;
    if (
      discoveryReady &&
      bumpPlanError &&
      !hasRescueStarted &&
      isTriggerPushedButUnconfirmed
    ) {
      accelerationButtonEnabled = true;
    } else if (
      hasModalPrerequisites &&
      !bumpPlanError &&
      // Once rescue starts, acceleration belongs to the rescue action. For
      // laddered vaults, replacing the trigger after rescue was pushed could
      // invalidate the rescue tx that spends the prior trigger.
      !hasRescueStarted &&
      isTriggerPushedButUnconfirmed &&
      triggerPushedTxHex &&
      historyData
    ) {
      if (isLadderedVault) {
        const accelerationBlocker = getVaultActionBlocker({
          vaultMode,
          ...(feeEstimates ? { feeEstimates } : {}),
          pushedTxHex: triggerPushedTxHex,
          presignedTxInfos: triggerPresignedTxInfos,
          coinControl: false,
          historyData
        });
        accelerationButtonEnabled = accelerationBlocker.reason === null;
      } else accelerationButtonEnabled = true;
    }

    return {
      accelerationStatusVisible: isTriggerPushedButUnconfirmed,
      startButtonVisible,
      startDisabled: !hasModalPrerequisites,
      startLoading:
        (!triggerPushedTxHex && isTriggerBeingHandled) ||
        (startButtonVisible &&
          discoveryReady &&
          !isTriggerModalBlockedByUnconfirmedVault &&
          !isTriggerModalBlockedByUnconfirmedReserve &&
          !hasModalPrerequisites &&
          (bumpPlanLoading ||
            (!bumpPlanError && modalNeedsFeeEstimates && !feeEstimates))),
      accelerationButtonEnabled,
      accelerationLoading: isTriggerBeingHandled
    };
  }, [
    vaultNotFound,
    hasTriggerStarted,
    isLadderedVault,
    triggerBumpPlan,
    isTriggerBeingHandled,
    discoveryReady,
    isTriggerModalBlockedByUnconfirmedVault,
    isTriggerModalBlockedByUnconfirmedReserve,
    feeEstimates,
    hasRescueStarted,
    isTriggerPushedButUnconfirmed,
    triggerPushedTxHex,
    historyData,
    vaultMode,
    triggerPresignedTxInfos
  ]);

  const rescue = useMemo(() => {
    const startButtonVisible =
      hasTriggerStarted && !isUnfrozen && !hasRescueStarted;
    const rescueBumpPlanNeedsFeeEstimates =
      !isLadderedVault &&
      typeof rescueBumpPlan === 'object' &&
      rescueBumpPlan.txosData.length > 0;
    const bumpPlanLoading = !isLadderedVault && rescueBumpPlan === 'loading';
    const bumpPlanError = !isLadderedVault && rescueBumpPlan === 'error';
    const modalNeedsFeeEstimates =
      isLadderedVault || rescueBumpPlanNeedsFeeEstimates;
    const hasModalPrerequisites =
      !isRescueBeingHandled &&
      discoveryReady &&
      !!rescuePresignedTxInfos &&
      !bumpPlanLoading &&
      (bumpPlanError || !modalNeedsFeeEstimates || !!feeEstimates);

    let accelerationButtonEnabled = false;
    if (
      bumpPlanError &&
      discoveryReady &&
      isRescuePushedButUnconfirmed &&
      rescuePresignedTxInfos
    ) {
      accelerationButtonEnabled = true;
    } else if (
      hasModalPrerequisites &&
      !bumpPlanError &&
      isRescuePushedButUnconfirmed &&
      rescuePushedTxHex &&
      rescuePresignedTxInfos &&
      historyData
    ) {
      if (isLadderedVault) {
        const accelerationBlocker = getVaultActionBlocker({
          vaultMode,
          ...(feeEstimates ? { feeEstimates } : {}),
          pushedTxHex: rescuePushedTxHex,
          presignedTxInfos: rescuePresignedTxInfos,
          coinControl: false,
          historyData
        });
        accelerationButtonEnabled = accelerationBlocker.reason === null;
      } else accelerationButtonEnabled = true;
    }

    return {
      accelerationStatusVisible: isRescuePushedButUnconfirmed,
      startButtonVisible,
      startDisabled: !hasModalPrerequisites,
      startLoading:
        (!rescuePushedTxHex && isRescueBeingHandled) ||
        (startButtonVisible &&
          discoveryReady &&
          !hasModalPrerequisites &&
          (bumpPlanLoading ||
            (!bumpPlanError && modalNeedsFeeEstimates && !feeEstimates))),
      accelerationButtonEnabled,
      accelerationLoading: isRescueBeingHandled
    };
  }, [
    hasTriggerStarted,
    isUnfrozen,
    hasRescueStarted,
    isLadderedVault,
    rescueBumpPlan,
    isRescueBeingHandled,
    discoveryReady,
    rescuePresignedTxInfos,
    feeEstimates,
    isRescuePushedButUnconfirmed,
    rescuePushedTxHex,
    historyData,
    vaultMode
  ]);

  const [scheduledNow, setScheduledNow] = useState<number>(INITIAL_NOW_SECONDS);
  //update now every 5 minutes...
  useEffect(() => {
    const interval = setInterval(
      () => {
        setScheduledNow(Math.floor(Date.now() / 1000));
      },
      5 * 60 * 1000
    );
    return () => clearInterval(interval);
  }, []);
  const now = scheduledNow;

  const triggerBlockTimeBestGuess = vaultStatus?.triggerTxBlockTime
    ? vaultStatus.triggerTxBlockTime
    : isTriggerTxPushed || isTriggerTxInMempool
      ? now + 10 * 60 //expected is always 10' from now
      : undefined;

  //It's better to find out the unfreeze expected time based on the remainig time
  // and not using triggerTime + blockBlocks since previous blocks until now
  // may have not been 10' exactly
  const unfreezeTimeBestGuess = !triggerBlockTimeBestGuess
    ? undefined
    : typeof remainingBlocks !== 'number'
      ? undefined
      : remainingBlocks === 0
        ? undefined //this means it already is unfrozen
        : now + remainingBlocks * 10 * 60; //expected is always 10' from now, whatever is now

  const estimatedUnfreezeDate =
    unfreezeTimeBestGuess && formatVaultDate(unfreezeTimeBestGuess, locale);

  const triggerConfirmedDate = formatVaultDate(
    vaultStatus?.triggerTxBlockTime,
    locale
  );

  const plannedUnfreezeTimeButRescued =
    triggerBlockTimeBestGuess &&
    triggerBlockTimeBestGuess + vault.lockBlocks * 10 * 60;
  const plannedUnfreezeButRescuedDate = formatVaultDate(
    plannedUnfreezeTimeButRescued,
    locale
  );
  const triggerPushDate = formatVaultDate(vaultStatus?.triggerPushTime, locale);

  const vaultInitDate =
    vaultStatus && getVaultInitDate(vault, vaultStatus, locale);
  const vaultStatusRef = useRef(vaultStatus);
  useEffect(() => {
    return () => {
      vaultStatusRef.current = undefined; //unset on unmount
    };
  }, []);

  const handleHideVault = useCallback(() => {
    const newVaultStatus = {
      ...vaultStatus,
      isHidden: true
    };
    updateVaultStatus(vault.vaultId, newVaultStatus);
  }, [updateVaultStatus, vaultStatus, vault.vaultId]);

  const amountMode =
    settings.FIAT_MODE && typeof btcFiat === 'number'
      ? 'Fiat'
      : settings.SUB_UNIT;
  const rescueReserveTopUpValue =
    typeof rescueBumpPlan === 'object' &&
    rescueChildChangeOutput &&
    nextRescueReserveOutput &&
    historyData &&
    rescuePresignedTxInfos?.[0] &&
    rescueFundingFeeRate !== undefined
      ? getAdditionalOutputValue({
          p2aBumpPlan: rescueBumpPlan,
          additionalOutput: nextRescueReserveOutput,
          childChangeOutput: rescueChildChangeOutput,
          parentTxInfo: rescuePresignedTxInfos[0],
          targetPackageFeeRate: rescueFundingFeeRate,
          ...(isRescuePushedButUnconfirmed && vaultStatus?.panicCpfpTxHex
            ? { pushedChildTxHex: vaultStatus.panicCpfpTxHex }
            : {}),
          historyData
        })
      : undefined;
  const rescueReserveAddress = nextRescueReserveOutput?.getAddress();
  const canOpenRescueReserveFunds = !!networkId && !!p2aVaultMode;

  const frozenBalance =
    tipHeight &&
    vaultStatus &&
    getVaultFrozenBalance(vault, vaultStatus, tipHeight);
  const unfrozenBalance =
    tipHeight &&
    vaultStatus &&
    getVaultUnfrozenBalance(vault, vaultStatus, tipHeight);
  const rescuedBalance =
    tipHeight && vaultStatus && getVaultRescuedBalance(vault, vaultStatus);
  const showUnfreezeReserveValue =
    !isLadderedVault && !!frozenBalance && !vaultStatus?.triggerTxHex;
  const unfreezeReserveValue = showUnfreezeReserveValue
    ? triggerReserveValue
    : undefined;
  const handleSaveVaultName = useCallback(
    (name: string) =>
      setWalletLabelText({
        type: 'output',
        ref: getVaultOutputRef(vault),
        label: name
      }),
    [setWalletLabelText, vault]
  );

  return (
    <View
      key={vault.vaultId}
      className="rounded-3xl bg-white overflow-hidden p-4"
    >
      {/* Header: Icon + Vault name + Creation Date  */}
      <View className="flex-row items-start justify-start mb-4">
        <VaultIcon remainingBlocks={remainingBlocks} />
        <View className="flex-1 pl-2">
          <VaultNameEditor
            vaultName={vaultName}
            disabled={!labels}
            onSave={handleSaveVaultName}
          />
        </View>
        <SkeletonPulse active={!vaultInitDate}>
          <Text
            className={`text-slate-500 flex-1 text-right pl-4 native:text-sm web:text-xs`}
          >
            {vaultInitDate
              ? t('wallet.vault.vaultDate', {
                  date: vaultInitDate
                })
              : LOADING_TEXT}
          </Text>
        </SkeletonPulse>
      </View>
      <View>
        <View className="flex-row justify-between items-center">
          <View className="flex-1">
            {!!frozenBalance && (
              <VaultBalance
                title={
                  hasTriggerStarted
                    ? t('wallet.vault.amountBeingUnfrozen')
                    : t('wallet.vault.amountFrozen')
                }
                isConfirming={
                  (isVaultTxPushed || isVaultTxInMempool) && !isVaultTxConfirmed
                }
                satsBalance={frozenBalance}
                btcFiat={btcFiat}
                mode={amountMode}
              />
            )}
            {!!unfrozenBalance && (
              <VaultBalance
                title={t('wallet.vault.unfrozenAmount')}
                isConfirming={false}
                satsBalance={unfrozenBalance}
                btcFiat={btcFiat}
                mode={amountMode}
              />
            )}
            {!!rescuedBalance && (
              <VaultBalance
                title={t('wallet.vault.rescuedAmount')}
                isConfirming={
                  (isRescueTxPushed || isRescueTxInMempool) &&
                  !isRescueTxConfirmed
                }
                satsBalance={rescuedBalance}
                btcFiat={btcFiat}
                mode={amountMode}
              />
            )}
          </View>
          {canReceiveNotifications &&
            (isTriggerTxNotFound ||
              isTriggerTxInMempool ||
              isTriggerTxConfirmedButReversible) && (
              <VaultWatchtowerIndicator
                vaultStatus={vaultStatus}
                watchtowerAPI={watchtowerAPI}
                notificationPermissions={notificationPermissions}
                pushToken={pushToken}
                syncingBlockchain={syncingBlockchain}
                ensurePermissionsAndToken={ensurePermissionsAndToken}
                syncWatchtowerRegistration={syncWatchtowerRegistration}
              />
            )}
        </View>
        {typeof remainingBlocks === 'number' && remainingBlocks > 0 && (
          <View className="flex-row items-center mt-2">
            {/*<MaterialCommunityIcons
              name="lock-clock"
              size={14}
              className="text-slate-900 pr-1"
            />*/}
            <Text className="native:text-sm web:text-xs uppercase text-primary-dark font-semibold">
              {t('wallet.vault.timeRemaining', {
                timeRemaining: formatBlocks(remainingBlocks, t, locale, true)
              })}
            </Text>
          </View>
        )}
        {isTriggerTxNotFound && (
          <View className="flex-row items-center mt-2.5">
            {/*<MaterialCommunityIcons
              name="lock-clock"
              size={16}
              className="text-slate-900 pr-1"
            />*/}
            <Text className="native:text-sm web:text-xs uppercase text-primary-dark font-semibold">
              {t('wallet.vault.untriggeredLockTime', {
                timeRemaining: formatBlocks(vault.lockBlocks, t, locale, true)
              })}
            </Text>
          </View>
        )}
        {showUnfreezeReserveValue ? (
          <View className="w-full flex-row items-start gap-2 pt-2">
            <View className="shrink flex-row flex-wrap items-center">
              <Text className="text-slate-500 native:text-sm web:text-xs">
                {t('vaultSetup.unfreezeReserveLabel')}:{' '}
              </Text>
              <SkeletonPulse active={unfreezeReserveValue === undefined}>
                <Text className="text-slate-500 native:text-sm web:text-xs">
                  {unfreezeReserveValue === undefined
                    ? LOADING_TEXT + LOADING_TEXT //this needs a few more spaces than LOADING_TEXT...
                    : formatBalance({
                        satsBalance: unfreezeReserveValue,
                        btcFiat,
                        currency,
                        locale,
                        mode: amountMode,
                        appendSubunit: true
                      })}
                </Text>
              </SkeletonPulse>
            </View>
            <ModalInfoButton
              title={t('vaultSetup.unfreezeReserveHelpTitle')}
              icon={{ family: 'FontAwesome5', name: 'coins' }}
              text={t('vaultSetup.unfreezeReserveHelp')}
            />
          </View>
        ) : null}
        <View className={`gap-4 ${!vaultNotFound ? 'pt-4' : ''}`}>
          {trigger.accelerationStatusVisible && (
            <VaultStatusLine
              icon={{
                name: 'clock-fast',
                family: 'MaterialCommunityIcons'
              }}
              accelerateLoading={trigger.accelerationLoading}
              {...(trigger.accelerationButtonEnabled
                ? { onAccelerate: openTriggerModal }
                : {})}
            >
              {triggerPushDate
                ? t('wallet.vault.pushedTriggerUnconfirmed', {
                    triggerPushDate
                  })
                : t('wallet.vault.pushedTriggerUnconfirmedWithUnknownDate')}
            </VaultStatusLine>
          )}
          {triggerConfirmedDate && (
            <VaultStatusLine
              icon={{
                name: 'clock-fast',
                family: 'MaterialCommunityIcons'
              }}
            >
              {t('wallet.vault.confirmedTrigger', {
                lockTime: formatBlocks(vault.lockBlocks, t, locale, true),
                triggerConfirmedDate
              })}
            </VaultStatusLine>
          )}
          {hasTriggerStarted &&
            !isUnfrozen &&
            !hasRescueStarted &&
            estimatedUnfreezeDate && (
              <VaultStatusLine
                icon={{
                  name: 'flag-checkered',
                  family: 'MaterialCommunityIcons'
                }}
              >
                {t('wallet.vault.triggerWithEstimatedDate', {
                  estimatedUnfreezeDate
                })}
              </VaultStatusLine>
            )}
          {hasTriggerStarted && isUnfrozen && (
            <VaultStatusLine
              icon={{
                name: 'flag-checkered',
                family: 'MaterialCommunityIcons'
              }}
            >
              {unfrozenDate
                ? t('wallet.vault.unfrozenDate', { unfrozenDate })
                : t('wallet.vault.unfrozenOnNextBlock')}
            </VaultStatusLine>
          )}
          {hasRescueStarted && plannedUnfreezeButRescuedDate && (
            <VaultStatusLine
              danger
              icon={{
                name: 'flag-off',
                family: 'MaterialCommunityIcons'
              }}
            >
              {t('wallet.vault.triggerWithEstimatedDateButRescued', {
                plannedUnfreezeButRescuedDate
              })}
            </VaultStatusLine>
          )}
          {rescuedDate && (
            <VaultStatusLine
              icon={{
                name: 'shield-alert-outline',
                family: 'MaterialCommunityIcons'
              }}
            >
              {t('wallet.vault.confirmedRescue', {
                rescuedDate,
                rescueAddress
              })}
            </VaultStatusLine>
          )}
          {rescue.accelerationStatusVisible && (
            <VaultStatusLine
              icon={{
                name: 'shield-alert-outline',
                family: 'MaterialCommunityIcons'
              }}
              accelerateLoading={rescue.accelerationLoading}
              {...(rescue.accelerationButtonEnabled
                ? { onAccelerate: openRescueModal }
                : {})}
            >
              {rescuePushDate
                ? t('wallet.vault.rescueUnconfirmed', {
                    rescuePushDate,
                    rescueAddress
                  })
                : t('wallet.vault.rescueUnconfirmedWithUnknownDate')}
            </VaultStatusLine>
          )}
          {rescue.startButtonVisible &&
            isRescueModalBlockedByUnconfirmedReserve && (
              <Text className="pt-2">
                {t(
                  'wallet.vault.cannotBeRescuedBecauseReserveUnconfirmed_TRUC'
                )}
              </Text>
            )}
          {vaultNotFound && (
            <Text className="pt-2">{t('wallet.vault.vaultNotFound')}</Text>
          )}
          {isTriggerTxNotFound && (
            <Text className="pt-2">
              {isVaultTxConfirmed
                ? isTriggerModalBlockedByUnconfirmedReserve
                  ? t(
                      'wallet.vault.cannotBeTriggeredBecauseReserveUnconfirmed_TRUC',
                      {
                        lockTime: formatBlocks(
                          vault.lockBlocks,
                          t,
                          locale,
                          true
                        )
                      }
                    )
                  : t('wallet.vault.canBeTriggered', {
                      lockTime: formatBlocks(vault.lockBlocks, t, locale, true)
                    })
                : t(
                    vaultMode === 'P2A_TRUC'
                      ? 'wallet.vault.cannotBeTriggeredBecauseVaultUnconfirmed_TRUC'
                      : 'wallet.vault.canBeTriggeredEvenIfVaultUnconfirmed',
                    {
                      lockTime: formatBlocks(vault.lockBlocks, t, locale, true)
                    }
                  )}
            </Text>
          )}
          {remainingBlocks === 'FOUND_AS_HOT' && (
            <Text className="pt-2">
              {spentAsHotDate
                ? t('wallet.vault.unfrozenAndSpent', { spentAsHotDate })
                : t('wallet.vault.unfrozenAndSpentPushed')}
            </Text>
          )}
          {remainingBlocks === 0 && (
            <Text className="pt-2">
              {t('wallet.vault.unfrozenAndHotBalance')}
            </Text>
          )}
          {hasRescueStarted && (
            // native:text-sm web:text-xs web:sm:text-sm
            <>
              <Text className="pt-2 pb-0">
                {isRescueTxConfirmed
                  ? t('wallet.vault.rescueConfirmedEmergencyAddressIntro')
                  : t('wallet.vault.rescueUnconfirmedEmergencyAddressIntro')}
              </Text>
              <AddressActionRow
                address={rescueAddress}
                blockExplorerURL={blockExplorerURL}
              />
            </>
          )}
        </View>
        {(rescue.startButtonVisible ||
          trigger.startButtonVisible ||
          showDelegateButton ||
          showHideButton) && (
          <View
            className={`w-full flex-row ${[rescue.startButtonVisible, trigger.startButtonVisible, showDelegateButton, showHideButton].filter(Boolean).length > 1 ? 'justify-between flex-wrap' : 'justify-end'} pt-8 px-0 moblg:px-4 gap-4 moblg:gap-6`}
          >
            {rescue.startButtonVisible && (
              <VaultActionButton
                mode="secondary-alert"
                onPress={openRescueModal}
                loading={rescue.startLoading}
                disabled={rescue.startDisabled}
                msg={t('wallet.vault.rescueButton')}
                infoButton={
                  <ModalInfoButton
                    title={t('wallet.vault.help.rescue.title')}
                    icon={{
                      family: 'MaterialCommunityIcons',
                      name: 'alarm-light'
                    }}
                    text={t('wallet.vault.help.rescue.text')}
                    buttonContainerClassName=""
                  />
                }
              />
            )}
            {trigger.startButtonVisible && (
              <VaultActionButton
                mode="secondary"
                onPress={openTriggerModal}
                loading={trigger.startLoading}
                disabled={trigger.startDisabled}
                msg={t('wallet.vault.triggerUnfreezeButton')}
                infoButton={
                  <ModalInfoButton
                    title={t('wallet.vault.help.initUnfreeze.title')}
                    icon={{
                      family: 'MaterialCommunityIcons',
                      name: 'snowflake-melt'
                    }}
                    text={t('wallet.vault.help.initUnfreeze.text')}
                    buttonContainerClassName=""
                  />
                }
              />
            )}
            {showDelegateButton && (
              <VaultActionButton
                mode="secondary"
                onPress={handleShowDelegate}
                loading={false}
                msg={t('wallet.vault.delegateButton')}
                infoButton={
                  <ModalInfoButton
                    title={t('wallet.vault.help.delegate.title')}
                    icon={{ family: 'FontAwesome5', name: 'hands-helping' }}
                    text={t('wallet.vault.help.delegate.text')}
                    buttonContainerClassName=""
                  />
                }
              />
            )}
            {showHideButton && (
              <VaultActionButton
                mode="secondary"
                onPress={handleHideVault}
                loading={false}
                msg={t('wallet.vault.hideButton')}
              />
            )}
          </View>
        )}
      </View>
      {vaultStatus ? (
        <>
          {/* Modal that lets the user start or accelerate unfreezing, choose a fee when needed, and confirm broadcasting the trigger transaction/package. */}
          <PresignedVaultAction
            role="TRIGGER"
            vault={vault}
            vaultStatus={vaultStatus}
            p2aBumpPlan={triggerBumpPlan}
            {...(initialTriggerChildChange
              ? { initialChildChange: initialTriggerChildChange }
              : {})}
            p2aBumpPlanRefreshing={isTriggerBumpPlanRefreshing}
            isVisible={isTriggerModalVisible}
            lockBlocks={vault.lockBlocks}
            onClose={closeTriggerModal}
            onModalHide={handleTriggerModalHide}
            onWalletFundsMissing={openWalletFunding}
            onReserveSync={retryTriggerPreparation}
            onAction={handleTrigger}
          />
          {/* Modal that lets the user start or accelerate an emergency rescue, choose a fee when needed, and confirm broadcasting the rescue transaction/package. */}
          <PresignedVaultAction
            role="RESCUE"
            vault={vault}
            vaultStatus={vaultStatus}
            p2aBumpPlan={rescueBumpPlan}
            {...(initialRescueChildChange
              ? { initialChildChange: initialRescueChildChange }
              : {})}
            p2aBumpPlanRefreshing={isRescueBumpPlanRefreshing}
            isVisible={isRescueModalVisible}
            onClose={closeRescueModal}
            onModalHide={handleRescueFlowModalHide}
            onReserveSync={syncRescueReserveBumpPlan}
            {...(canOpenRescueReserveFunds
              ? { onReserveFundsMissing: openRescueReserveFunds }
              : {})}
            onAction={handleRescue}
          />
        </>
      ) : null}
      {/* Follow-up modal opened after the rescue modal closes; asks the user to create or import a temporary wallet used only to fund high-fee rescue packages. */}
      {networkId && p2aVaultMode && (
        <RescueReserveWalletWizard
          networkId={networkId}
          vaultMode={p2aVaultMode}
          isVisible={isRescueReserveWizardVisible}
          onWallet={handleRescueReserveWallet}
          onClose={closeRescueReserveWalletWizard}
          onModalHide={handleRescueFlowModalHide}
        />
      )}
      {/* Follow-up modal opened after the rescue modal closes; tells the user to send funds to the temporary rescue reserve address so rescue packages can pay higher fees. */}
      {p2aVaultMode &&
      rescueReserveData &&
      rescueFundingFeeRate !== undefined ? (
        <AddReserve
          role="RESCUE"
          vaultMode={p2aVaultMode}
          address={rescueReserveAddress}
          additionalSats={rescueReserveTopUpValue}
          targetFeeRate={rescueFundingFeeRate}
          plan={rescueBumpPlan}
          isRefreshing={isRescueBumpPlanRefreshing}
          onRefresh={syncRescueReserveBumpPlan}
          isVisible={isAddRescueReserveVisible}
          onClose={closeAddRescueReserve}
          onModalHide={handleRescueFlowModalHide}
        />
      ) : null}
      <Delegate
        vault={vault}
        isVisible={showDelegate}
        onClose={handleCloseDelegate}
      />
      <Modal
        headerMini
        title={t('hardwareWallet.deviceApprovalTitle')}
        isVisible={hardwareSignPrompt !== null}
      >
        <View className="px-4 py-3 items-center gap-3">
          <ActivityIndicator size="large" />
          <Text className="text-base text-center text-slate-700">
            {hardwareSignPrompt?.step === 'connect'
              ? t('hardwareWallet.connectSigner')
              : hardwareSignPrompt?.action === 'rescue'
                ? t('hardwareWallet.approveRescueCpfpTx')
                : t('hardwareWallet.approveTriggerCpfpTx')}
          </Text>
        </View>
      </Modal>
    </View>
  );
};

const VaultCard = React.memo(RawVault);

export default VaultCard;
