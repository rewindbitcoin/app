// Copyright (C) 2025 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

//Treat this as a glorified json with comments & multi-line using string literals

export default {
  app: {
    buildNumber: 'Build',
    unknownError: 'An unknown error occurred.',
    syncP2PVaultsError: `Unable to connect to the P2P backup network. This issue prevents syncing vaults created on other devices.

{{message}}`,
    syncOnChainVaultsError: `Unable to restore vaults from on-chain backups. This issue prevents syncing vaults created on other devices.

{{message}}`,
    watchtowerError: `Failed to connect to the Watchtower. This prevents detecting access to your vaults and sending alerts when they are accessed.

{{message}}`,
    syncNetworkError: `There was an issue during a network request while updating your wallet.

{{message}}`,
    syncUnexpectedError: `An unexpected issue has occurred while updating your wallet.

{{message}}`,
    pushError: `Oops! There was a problem submitting your transaction. Please check your connection and try again.

{{message}}`,
    newWalletTitle: 'New Wallet',
    mainTitle: 'Wallets',
    createVaultTitle: 'Creating Vault',

    walletTitle: 'Wallet',
    //settingsButton: 'Settings',
    settingsTitle: 'Settings',
    feeEstimatesError: `Unable to retrieve up-to-date fee estimates. Fee amounts may be slightly off.`,
    tipStatusError:
      'Unable to retrieve the latest blockchain block. The displayed data may not be up-to-date.',
    btcRatesError:
      'Unable to retrieve current BTC rates. The displayed amounts in {{currency}} may not be accurate.',
    //blockchainDataError:
    //  'Unable to retrieve up-to-date blockchain data. Transaction times and fee amounts may be slightly off. Please check your internet connection. Retrying in 60 seconds and will notify you if the problem persists.',
    secureStorageAuthenticationPrompt:
      "Please authenticate to access your wallet's sensitive data.",
    secureStorageCreationAuthenticationPrompt:
      'Please authenticate to securely create a new wallet and encrypt your sensitive data.'
  },
  netStatus: {
    internetNotReachableWarning:
      'No Internet connection detected. This prevents checking wallet status, managing vaults and sending or receiving funds.',
    apiNotReachableWarning:
      'Unable to connect to our services. This affects Bitcoin price updates and prevents vault operations due to disrupted backups.',
    communityBackupsdNotReachableWarning:
      'Unable to connect to the Community Backups node. This prevents vault operations due to disrupted backups.',
    watchtowerNotReachableWarning: `Unable to connect to the Watchtower. This prevents alerts from being sent when your vaults are accessed.`,
    blockchainExplorerNotReachableWarning:
      'Unable to connect to the blockchain explorer. This prevents updating the status of your transactions and accessing up-to-date information on the Bitcoin network.',
    blockchainMainnetExplorerNotReachableWarning:
      'Unable to connect to the blockchain explorer. This prevents updating the status of your transactions and accessing up-to-date information on the Bitcoin network.',
    connectionRestoredInfo:
      'Connectivity restored. All wallet features are now fully operational.'
  },
  wallets: {
    addNew: 'Add New',
    //importWalletButton: 'Import Wallet',
    mainWallet: 'Main Wallet',
    testWallet: 'Test Wallet',
    noRealValue: 'No Real Value',
    notificationWarningTitle: 'Unauthorized Access Detected',
    notificationWarningMessage_one:
      "An unauthorized access attempt to one of your Vaults was detected. If this wasn't you, open your wallet now and take action immediately.",
    notificationWarningMessage_other:
      "Unauthorized access attempts to multiple Vaults were detected. If this wasn't you, open your wallets now and take action immediately.",
    //As in Created on January 19, 2010
    createdOn: 'Created on',
    walletId: 'Wallet {{id}}',
    orphanedWatchtowerWalletUUID_one:
      "An access attempt to one of your Vaults was detected and the app was notified. It belongs to a wallet that no longer exists on this device. You probably deleted this wallet or reinstalled the app. We can't help further, but we wanted to let you know.",
    orphanedWatchtowerWalletUUID_other:
      "Access attempts to {{count}} of your Vaults were detected and the app was notified, but the wallets they belong to no longer exist on this device. You probably deleted those wallets or reinstalled the app. We can't help further, but we wanted to let you know."
  },
  hardwareWallet: {
    chooseType: 'Add or recover a wallet',
    software: 'Software wallet',
    ledger: 'Ledger (Speculos)',
    setupDescription:
      'Add or recover your Native SegWit account from your hardware wallet. Rewind keeps vault fee reserves in a separate standard SegWit account so they remain recoverable in any standard Bitcoin wallet. Only public account data is saved.',
    connect: 'Connect {{device}}',
    accountReady: 'Account ready',
    openWallet: 'Open wallet',
    discoveringReserveAccount:
      'Discovering your standard SegWit accounts...',
    selectAccountTitle: 'Choose which account to manage in Rewind',
    accountNumber: 'Account #{{number}}',
    newAccountOption: '+ New account',
    reserveAccountBadge: 'Rewind Vault Reserves (managed automatically)',
    chooseDifferentAccount: 'Choose a different account',
    hideAccountPicker: 'Hide account list',
    multipleReserveAccountsWarning:
      'More than one account with Rewind vault backups was detected on this seed. Rewind selected {{path}} automatically.',
    approveRecoverySecret:
      'Approve the Rewind recovery key export on your device (kept in memory only, never saved).',
    approveFundingTx:
      'Review and sign the vault funding transaction on your device. Nothing is broadcast yet.',
    presigningVault:
      'Pre-signing trigger and rescue transactions with temporary ephemeral key...',
    approveBackupTx:
      'Review and sign the encrypted on-chain backup transaction on your device (multiple zero-value OP_RETURN outputs).',
    verifyingBackup:
      'Verifying that the encrypted backup reproduces your vault before broadcasting...',
    createVaultIntro:
      'Review your vault details. Your hardware wallet will approve the recovery key, funding transaction, and encrypted on-chain backup before anything is broadcast.',
    signAndCreateVault: 'Sign & Create Vault',
    retryBroadcast: 'Retry Broadcast',
    broadcastRetryHint:
      'Your transactions are already signed and verified. Retry broadcast to submit the exact same package.',
    deviceApprovalTitle: 'Approve on Hardware Wallet',
    approveSendTx: 'Review and sign the transaction on your device.',
    approveVaultSpendPolicy:
      'Review and register the "Rewind Vault" policy on your device to spend this unfrozen vault.',
    approveTriggerCpfpTx:
      'Review and sign the unfreeze fee transaction on your device. The 0-sat P2A anchor appears as an external input.',
    approveRescueCpfpTx:
      'Review and sign the rescue fee transaction on your device. The P2A anchor appears as an external input.',
    pendingBroadcastBanner:
      'A signed vault is waiting to finish broadcasting. Retry to submit the exact same package without signing again.',
    discardPendingBroadcast: 'Discard',
    discardPendingBroadcastConfirmTitle: 'Discard pending vault?',
    discardPendingBroadcastConfirmMessage:
      'Only discard this if the vault funding transaction was never broadcast. If it was already sent, keep it and retry broadcast so the encrypted backup is published.',
    alreadyAddedBadge: 'Already in Rewind ({{walletName}})',
    duplicateAccountNotice:
      'This account is already added as "{{walletName}}". Open the existing wallet or choose another account.',
    openExistingWallet: 'Open existing wallet',
    networkLabel: 'Network',
    verifyAddressOnDevice: 'Verify address on device',
    verifyAddressHint:
      'Compare and confirm the address displayed on your device.',
    addressVerified: 'Address verified on device',
    addressVerificationDeclined: 'Address verification was declined on device.',
    recoverVaultsDetected_one:
      'Found {{count}} encrypted vault on the blockchain. Connect your hardware wallet to decrypt and restore it.',
    recoverVaultsDetected_other:
      'Found {{count}} encrypted vaults on the blockchain. Connect your hardware wallet to decrypt and restore them.',
    recoverVaultsButton: 'Recover vaults',
    scanningVaults: 'Scanning blockchain for encrypted vaults...',
    recoverVaultsSuccess_one: 'Recovered {{count}} vault from the blockchain.',
    recoverVaultsSuccess_other:
      'Recovered {{count}} vaults from the blockchain.',
    recoverVaultsAlreadySynced_one:
      'All {{count}} on-chain vault is already in this wallet.',
    recoverVaultsAlreadySynced_other:
      'All {{count}} on-chain vaults are already in this wallet.',
    recoverVaultsNone: 'No on-chain vaults were found for this wallet.',
    vaultPackageFee: 'Estimated setup and backup fee',
    connectSigner: 'Connect your hardware wallet.',
    policyPendingTitle: 'Device approval pending',
    policyPendingMessage:
      'Approve or reject the request on your device before going back.',
    policyDeclined: 'Device approval was declined. Nothing was sent.',
    deviceLocked:
      'Your hardware wallet is locked. Unlock it with your PIN and try again.',
    appNotOpen:
      'Open the {{appName}} app on your hardware wallet and try again.',
    appOutdated:
      'Update the {{appName}} app on your hardware wallet to version {{minVersion}} or newer and try again.',
    wrongDevice:
      'The connected hardware wallet does not match this wallet. Connect the device that owns this account.',
    deviceDisconnected:
      'Could not communicate with your hardware wallet. Check the connection and try again.'
  },
  wallet: {
    vaultTab: 'Vaults',
    historyTab: 'History',
    receive: 'Receive',
    send: 'Send',
    freeze: 'Freeze',
    optionalSetPasswordTitle: `Protect Wallet`,
    focedSetPasswordTitle: 'Set New Password',
    forcedSetPasswordText: `Please set a new password (8-32 chars).

If you ever forget your password, you can recover your wallet\
 using your mnemonic Recovery Phrase.`,
    optionalSetPasswordText: `We suggest setting a password to boost your wallet's security.

Though optional, a password safeguards your assets,\
 especially on platforms where biometric encryption cannot be used.`,
    //Important: skipOptionalSetPasswordButton + setPasswordButton should not use
    //more than ~30 chars combined
    skipOptionalSetPasswordButton: `Don't Use Password`,
    setPasswordButton: 'Set Password',

    requestPasswordTitle: `Enter Password`,
    requestPasswordButton: `Enter Password`,
    requestPasswordText: `Please enter the wallet's password to continue.

If you've forgotten the password for your wallet, you can create a new wallet using your Recovery Phrase to regain access.`,
    advancedOptionsTitle: 'Advanced Options',
    usePasswordTitle: 'Use Password',
    biometricEncryptionTitle: 'Biometric Security',
    passwordProtectionTitle: 'Password Protect',
    encryptAppDataTitle: 'Encrypt App Data',
    //networkTitle: 'Network',
    //importButton: 'Import',
    createNonRealBtcButton: 'Create Test Wallet',
    createRealBtcButton: 'Create Wallet',
    importNonRealBtcButton: 'Import Test Wallet',
    importRealBtcButton: 'Import Wallet',
    testingWalletInfo: 'This wallet will not use real Bitcoin.',
    realWalletWarning: 'Real Bitcoin wallets currently discouraged.',
    creatingWallet: `⚡ Building your Rewind Wallet...

Zapping bytes and lining up the bits. Hang tight!`,
    biometricsErrorTitle: 'Biometrics Error',
    new: {
      //Messages to show when accessing biometrics while setting up a new wallet
      biometricsRequestDeclined: `We couldn't set up biometric security (facial recognition or fingerprint authentication) for your wallet.

This may be because you didn't grant the necessary permissions, or your device doesn't support biometrics.`,
      biometricsCurrentlyDisabledNonIOS: `Since biometrics cannot be used on this device, new wallets will default to non-biometric security.

Tap the button below to Open your Device's Settings and ensure that biometric permissions are enabled to re-activate them.`, //Logic will prevent this one from showing up
      biometricsCurrentlyDisabledIOS: `Since biometrics cannot be used on this device, new wallets will default to non-biometric security.

Tap the button below to go to your device's Settings and turn on Face ID or Touch ID (this may vary based on your OS version and device) to re-activate them.`,
      biometricsHowDisable: `Please try again and grant the necessary permissions.

If you prefer not to use biometrics, you can disable this feature in the "Advanced Options" during the New Wallet setup process.`,
      openSettingsButton: 'Open Device Settings',
      //Old Samsung devices, repeated failures in authentication when creating wallet:
      biometricsReadWriteError: `The biometric implementation on your device has issues.

This may be due to incompatibilities with your device, recent updates to your biometric settings (such as adding a new fingerprint or updating facial recognition), or repeated authentication failures (biometrics may get locked for a couple of minutes or until you lock and unlock your device with your PIN/pattern and restart the App).

Since biometrics cannot be used, we recommend adjusting the wallet creation process. Please disable biometrics and select a password under 'Advanced Options' during the New Wallet setup.`
    },
    existing: {
      //Messages to show when accessing biometrics while accessing an existin wallet
      biometricsRequestDeclined:
        'Access to your wallet was canceled. To continue, please allow biometric authentication when prompted.',
      biometricsAccessFailureIOS: `We're having trouble accessing your wallet due to issues with biometric permissions.

This might be because biometric permissions were disabled or revoked, or due to repeated authentication failures.

Also, updating your device's biometric settings, such as adding a new fingerprint or updating facial recognition, can sometimes invalidate previous configurations.

If you have disabled biometric access, tap 'Open Device Settings' below to re-enable Face ID or Touch ID.

This error can also occur if the app was reinstalled and restored with old iCloud data from a previous install, as biometrics are not included. If so, delete this wallet.

If the issue persists, you can recreate your wallet using your Recovery Phrase to regain access to your funds and vaults.`,
      biometricsAccessFailureNonIOS: `We're having trouble accessing your wallet due to issues with biometric permissions.

This might be because biometric permissions were disabled or revoked, or due to repeated authentication failures (biometrics may get locked for a couple of minutes or until you lock and unlock your device with your PIN/pattern and restart the App).

Also, updating your device's biometric settings, such as adding a new fingerprint or updating facial recognition, can sometimes invalidate previous configurations.

If you've recently changed any biometric settings, please try re-enabling biometrics in your device or restoring the app's permissions.

This error can also occur if the app was reinstalled and restored with old Google Drive data from a previous install, as biometrics are not included. If so, delete this wallet.

If the issue persists, you can recreate your wallet using your Recovery Phrase to regain access to your funds and vaults.`
    },
    errors: {
      //storageTitle: 'Storage Error',
      storage: `There was an error reading from or writing to your device's\
 storage. This issue may be due to corrupt data, insufficient storage space,\
 or other storage-related problems. Please note that all your wallet data is\
 securely backed up in an encrypted format on Rewinds's P2P network.

To resolve this issue, please try accessing your wallet again. If the problem\
 persists, you can safely recreate your wallet using your mnemonic Recovery\
 Phrase. This will restore all your data securely from the backups.

If you need further assistance, please contact Rewind Support.`
    },

    vault: {
      hideButton: 'Hide',
      rescueButton: 'Rescue',
      delegateButton: 'Delegate',
      triggerUnfreezeButton: 'Init Unfreeze',
      vaultTitle: 'Vault {{vaultName}}',
      vaultNamePrefix: 'Vault',
      editName: 'Edit name',
      nameSaveError: 'Could not save vault name.',
      vaultDate: 'Created on {{date}}',
      actionLabels: {
        createVault: 'Vault activation: {{vaultName}}',
        onChainBackup: 'On-chain backup: {{vaultName}}',
        initUnfreeze: 'Unfreeze: {{vaultName}}',
        rescue: 'Rescue: {{vaultName}}',
        unfreezeOutput: 'Unfreeze output: {{vaultName}}',
        unfreezeFeeReserve: 'Unfreeze fee reserve: {{vaultName}}',
        unfreezeFeeReserveChange: 'Unfreeze fee boost change: {{vaultName}}',
        unfreezeFeeBump: 'Unfreeze fee boost: {{vaultName}}',
        rescueFeeBump: 'Rescue fee boost: {{vaultName}}',
        emergencyAddress: 'Emergency address: {{vaultName}}',
        vaultCreationChange: 'Vault change: {{vaultName}}'
      },
      amountFrozen: 'Amount Frozen',
      amountBeingUnfrozen: 'Amount Being Unfrozen',
      unfrozenAmount: 'Unfrozen Amount',
      rescuedAmount: 'Rescued Amount',
      //frozenAmount: 'Amount Frozen: {{amount}}.',
      confirming: 'Confirming',
      //confirmed: 'Confirmed',

      //pushedTrigger: 'An unfreeze request was made on {{triggerPushDate}}.',
      pushedTriggerUnconfirmed: 'Unfreeze requested on {{triggerPushDate}}.',
      pushedTriggerUnconfirmedWithUnknownDate: 'Unfreeze recently requested.',
      //confirmedTrigger: 'Unfreeze countdown began on {{triggerConfirmedDate}}.',
      confirmedTrigger:
        '{{lockTime}} countdown started on {{triggerConfirmedDate}}.',
      //triggerWithEstimatedDate:
      //  'The estimated unfreeze date is {{estimatedUnfreezeDate}}.',
      triggerWithEstimatedDate:
        'Unfreeze estimated for {{estimatedUnfreezeDate}}.',
      triggerWithEstimatedDateButRescued:
        'Unfreeze planned for {{plannedUnfreezeButRescuedDate}}.',
      unfrozenDate: 'Unfrozen on {{unfrozenDate}}.',
      unfrozenOnNextBlock:
        'The vault just became virtually unfrozen. Funds can be spent in the next block.',
      timeRemaining: '{{timeRemaining}} remaining',
      untriggeredLockTime: 'Lock Time: {{timeRemaining}}',
      vaultNotFound:
        'This vault was never included in the blockchain. The fees might have been too low, it could have been replaced by another transaction, or there might have been a network error during submission.',
      canBeTriggeredEvenIfVaultUnconfirmed: `Your vault is waiting for final blockchain confirmation (this may take a few minutes).
If you press 'Init Unfreeze', a waiting period of {{lockTime}} will begin, after which the funds will be available.`,
      cannotBeTriggeredBecauseVaultUnconfirmed_TRUC: `Your vault is waiting for final blockchain confirmation (this may take a few minutes).
Once it confirms, you can press 'Init Unfreeze' to start the {{lockTime}} countdown.`,
      // Reserve-copy rules for future edits:
      // - Use "funds reserved to pay network fees" in reserve-state messages.
      // - In the temporary fee-wallet intro, "funds to pay network fees" is enough.
      // - Use "network fees" in reserve-flow copy; avoid "mining fees" here.
      // - Keep the CTA short: "Add funds". Explain why in the body text.
      // - For parent-only fallback, say "built-in network fee" instead of presigned-fee jargon.
      cannotBeTriggeredBecauseReserveUnconfirmed_TRUC: `Unfreeze is not available yet because the funds reserved to pay network fees are still waiting for blockchain confirmation (this may take a few minutes).
Once they confirm, you can press 'Init Unfreeze' to start the {{lockTime}} countdown.`,
      cannotBeRescuedBecauseReserveUnconfirmed_TRUC: `Rescue is not available yet because the funds reserved to pay network fees are still waiting for blockchain confirmation (this may take a few minutes).
Once they confirm, you can press 'Rescue'.`,
      //canBeTriggered:
      //  'Funds are safely frozen. Initiating unfreeze starts a {{lockTime}} countdown before funds are available.',
      canBeTriggered:
        "Funds are safely frozen. If you press 'Init Unfreeze', a waiting period of {{lockTime}} will begin, after which the funds will be available.",
      rescueUnconfirmed: `Rescue requested on {{rescuePushDate}}.`,
      rescueUnconfirmedWithUnknownDate: `Rescue requested recently.`,
      confirmedRescue: `Rescued on {{rescuedDate}}.`,
      rescueUnconfirmedEmergencyAddressIntro:
        'Rescue successfully requested (awaiting for confirmation). Funds are being moved to your safe address right now:',
      rescueConfirmedEmergencyAddressIntro:
        'The vault was successfully rescued and funds were moved to your secure address:',
      unfrozenAndSpent:
        'The vault was successfully unfrozen. The unfrozen funds were spent on {{spentAsHotDate}} and are no longer available.',
      unfrozenAndSpentPushed:
        'The vault was successfully unfrozen. The unfrozen funds are in the process of being spent in a recent transaction.',
      unfrozenAndHotBalance:
        'The vault was successfully unfrozen and is now part of your available balance.',
      //triggerWithRemainingTime:
      //  "It's currently being unfrozen with {{remainingTime}} remaining.",

      //beingUnfrozen: 'This vault is currently being unfrozen.',
      //triggerLabel: 'Unfreeze Request Date',
      //rescueDateLabel: 'Rescue Date',
      //rescueAddressLabel: 'Rescue Address',
      //vaultSpendableDateLabel: 'Lock Period End Date',
      //frozenRemainingDateLabel: 'Funds Unlock Estimated Date',

      cannotAccelerateMaxFee: `You are already on the highest fee. Acceleration isn't available.`,
      addReserveFundsButton: 'Add funds',
      accelerateSuccess:
        'Acceleration submitted successfully. Waiting for confirmation.',
      funding: {
        addButton: 'Add',
        belowRecommended:
          'You can send the request with this fee, but confirmation may take longer.',
        insufficient: 'The available funds cannot pay the selected fee.',
        wallet: 'Enable "{{walletFundsLabel}}" to help pay {{feeRate}} sat/vB.',
        receive:
          'To use a fee of {{feeRate}} sat/vB, add funds to this wallet. You can also lower the fee.',
        reserve:
          'Use a separate temporary wallet to fund a rescue fee of {{feeRate}} sat/vB.',
        wait: 'Some wallet funds are not usable until their transactions confirm. Wait for confirmation before adding more funds.',
        changeUnavailable:
          'Could not prepare the change address. Check your connection and try again.',
        triggerUnconfirmed:
          'To send the rescue using additional funds for fees, the unfreeze request must confirm first. Try again after confirmation.'
      },
      triggerUnfreeze: {
        intro: `You're about to start the process of unlocking your vault funds,\
 which will eventually be ready for spending.

This will start the unfreeze countdown. The funds will become unlocked and available\
 after {{timeLockTime}}.`,
        introAccelerate: `READ CAREFULLY:

"Accelerate" will boost your unfreeze request by offering a higher fee to miners. Your original request is already pending, but this can move it ahead in the confirmation queue.

Remember, "Accelerate" won't shorten the lock period. It only speeds up when your unfreeze process actually begins if low fees had held it up.

You likely only need to wait around 10 minutes and really don't need this. Use "Accelerate" only if waiting that time (which could stretch to a couple of hours) isn't acceptable.`,
        reserveUnconfirmed: `The funds reserved to pay network fees for this unfreeze are still waiting for final blockchain confirmation.

Wait a little longer, then try again.`,
        reserveScanError: `Rewind could not check the funds reserved to pay network fees for this unfreeze.

Check your connection and try again.`,
        walletSupplementCheckbox:
          'The fee reserve is used first. Wallet funds are only added if needed for your chosen fee.',
        // Keep short: this appears in a narrow checkbox row.
        manualWalletSupplementCheckbox: 'Advanced: choose coins manually.',
        pickedWalletSupplementBelowRecommended:
          'Your selected coins cover this fee, but not the recommended fee. You can continue now, or use "{{advancedLabel}}" to select more coins or switch to automatic selection.',
        pickedWalletSupplementUtxosInsufficient: `The coins you selected cannot pay this unfreeze fee.

In "{{advancedLabel}}", select more coins or switch to automatic selection.`,
        walletFundingHint:
          'Your wallet balance is still short by at least {{amount}}.',
        parentOnlyConfirmation: `Rewind is ready to start the unfreeze now.`,
        confirmationSpeedLabel: 'Mining Fee',
        feeSelectorExplanation:
          'Confirm the mining fee to request the start of the unfreeze countdown.',
        postActionExplanation: `The {{timeLockTime}} countdown will start as soon as the unfreeze is requested.`
      },
      rescue: {
        intro: `You're about to initiate the rescue of your vault funds. This will move the funds to your pre-configured Emergency Address immediately:

{{rescueAddress}}

This address will likely be difficult to access if you followed the recommended guidelines during Vault Setup. Ensure you can eventually access it. Once the funds are sent, this wallet will no longer have access to them.

This action is designed for extreme situations, such as theft or extortion, to ensure the safety of your Bitcoin. Make sure this is a deliberate decision.`,
        introAccelerate: `READ CAREFULLY:

"Accelerate" will boost your rescue request by offering miners a higher fee. Your original request is already pending, but this can move it up in the confirmation queue.

You likely only need to wait around 10 minutes and really don't need this. Use "Accelerate" only if waiting that time (which could stretch to a couple of hours) isn't acceptable.`,
        reserveUnconfirmed: `The funds reserved to pay network fees for this rescue are still waiting for final blockchain confirmation.

Wait a little longer, then try again.`,
        reserveScanError: `Rewind could not check the funds reserved to pay network fees for this rescue.

Check your connection and try again.`,
        parentOnlyConfirmation: `Rewind is ready to send the rescue now.`,
        confirmationSpeedLabel: 'Mining Fee',
        feeSelectorExplanation:
          'Confirm the mining fee for the rescue transaction to ensure prompt processing.',
        postActionExplanation: `Once the rescue request is confirmed, the funds will be moved to your Emergency Address instantly.`
      },
      addReserve: {
        backToRescue: 'Back to Rescue',
        target: 'Funding target: {{feeRate}} sat/vB',
        funded:
          'The funds cover this fee target. Return to Rescue to review and confirm. Required blockchain confirmations still apply.',
        checkFunds: 'Check funds',
        triggerTitle: 'Add Funds for Unfreeze',
        rescueTitle: 'Add Funds for Rescue',
        triggerIntro: `Send {{amount}} to this address. Rewind will reserve it to pay network fees for this unfreeze. Any unused amount goes back to your wallet.`,
        rescueIntro: `Send {{amount}} to this temporary address. Rewind will reserve it to pay network fees for this rescue. Any unused amount goes back to the temporary wallet for fees.`,
        trucConfirmationNote: `After sending funds here, you'll need to wait for confirmation. This usually takes around 10 minutes.`,
        addressLabel: 'Funding Address'
      },
      rescueReserveWallet: {
        leaveTitle: 'Leave temporary rescue wallet?',
        leaveButton: 'Leave wallet',
        leaveWarning:
          'Leaving this wallet discards its temporary rescue wallet from memory, even if Rewind stays open. Keep its Recovery Phrase to import it again and recover any remaining funds. Do not leave while you still need it for this rescue.',
        modalTitle: 'Temporary Wallet for Fees',
        intro_TRUC: `During a rescue, Rewind uses a temporary wallet to hold funds to pay network fees. This is because your regular wallet should be treated as compromised during a rescue.

Rewind does not save this temporary wallet. Keep Rewind open and stay in this wallet until the rescue finishes; otherwise you will need its Recovery Phrase to restore it.

After sending funds to this temporary wallet, wait until they are confirmed. Then try Rescue again.`,
        intro_NON_TRUC: `During a rescue, Rewind uses a temporary wallet to hold funds to pay network fees. This is because your regular wallet should be treated as compromised during a rescue.

Rewind does not save this temporary wallet. Keep Rewind open and stay in this wallet until the rescue finishes; otherwise you will need its Recovery Phrase to restore it.

After sending funds to this temporary wallet, try Rescue again.`,
        createButton: 'Create new',
        importButton: 'Import',
        importText: `Enter the Recovery Phrase only if you already created a temporary wallet to pay fees for this same rescue.

Do not import your regular wallet here. This is only for funds reserved to pay network fees during this rescue.`,
        importConfirmButton: 'Import temporary wallet',
        bip39Proposal: `This is the Recovery Phrase for this temporary wallet. Write it down before continuing.`,
        bip39ProposalPart2_TRUC: `This phrase is your only backup. Rewind does not save it. Keep Rewind open and stay in this wallet until the funds to pay network fees confirm and the rescue finishes.`,
        bip39ProposalPart2_NON_TRUC: `This phrase is your only backup. Rewind does not save it. Keep Rewind open and stay in this wallet until the rescue finishes.`,
        confirmBip39ProposalButton: 'I have written it down',
        created: 'Temporary wallet for fees created.',
        imported: 'Temporary wallet for fees imported.'
      },
      delegate: {
        title: 'Delegation File',
        text: `You're about to generate a delegation file. This file can be shared with a trusted person who can help protect your Bitcoin.

In case of an emergency, the delegated person can use the file to send your funds to the Emergency Address you specified during Vault Setup. The file only contains the necessary info for this and does not include any keys to access your funds.

Delegates should visit rewindbitcoin.com and follow the straightforward instructions to complete the rescue operation easily. Bitcoin tech-savvy delegates can read the file and follow the instructions directly.

Tap "Delegate" to generate and share the delegation file.`
      },
      help: {
        delegate: {
          title: 'Delegate Control',
          text: `The 'Delegate' action allows you to prepare in advance by assigning a trusted person to help during emergencies.

If you're physically unable to access your wallet due to circumstances like incapacitation or coercion, the delegated person can secure your funds by moving them to your Emergency Address.

The delegate cannot access or spend the funds; they can only send the funds to the Emergency Address you specified during Setup. The delegate never has access to any of your keys and only handles pre-signed transactions, ensuring it's safe to pass on this responsibility.`
        },
        rescue: {
          title: 'Rescue Funds',
          text: `The 'Rescue' action allows you to immediately move your vault funds to the Emergency Address you set up during the Vault Setup. This action is designed for extreme situations, such as theft or extortion, to ensure the safety of your Bitcoin.

Once the rescue is initiated, the funds will be sent to the Emergency Address and this wallet will no longer have access to them. This process is irreversible.`
        },
        initUnfreeze: {
          title: 'Initiate Unfreeze',
          text: `The 'Init Unfreeze' action starts the countdown to unfreeze your vault. During this countdown period, your funds remain locked and cannot be accessed by anyone, including you.

Once the countdown ends, your funds will be unlocked and accessible.`
        }
      },
      noFundsTile: 'No Funds Frozen Yet',
      noFundsBody:
        'Keep your savings secure by freezing the funds not needed daily in Vaults.',
      watchtower: {
        permissionTitle: 'Vault Alerts',
        retryButton: 'Retry',
        retryingButton: 'Retrying',
        openSystemPrompt: 'Allow',
        goToSettings: 'Open Settings',
        apiPending: 'Checking Vault monitoring status…',
        permissionExplanation: `Rewind needs permission to send critical security alerts about your Vaults.

We strongly recommend enabling them.

If someone gains access to your Recovery Phrase (e.g., through theft or loss) and attempts to unfreeze your Vaults, Rewind can instantly alert *this specific device*. This gives you a crucial window to secure your Bitcoin before it's too late.

Tap 'Continue'. Your device will then prompt you to allow notifications.`,
        statusTitle: 'Vault Monitoring Status',
        registered:
          "This Vault is being monitored. You'll receive a notification if unauthorized activity is detected.",
        watchtowerServiceError:
          "Couldn't connect to the Vault monitoring service. Please check your internet connection and ensure the watchtower service is available. You can also try selecting a different watchtower in the app's settings.",
        registrationFailed:
          "We couldn't register your Vault for monitoring. Please check your internet connection and try again in a few minutes.",
        pushTokenFailed:
          "Couldn't connect to the Vault notifications service. Please check your internet connection. If the issue persists, try again in a few minutes or contact RewindBitcoin support.",
        notGranted:
          'To enable monitoring and receive alerts, please allow notifications when prompted.',
        systemNotGranted: `Notifications are currently disabled.

Rewind needs permission to send you critical security alerts about your Vaults. Tap 'Open Settings' below to open your device's notification settings and enable alerts for this app.

You'll be instantly notified if someone gains access to your keys and attempts to unfreeze your Vault.`
      }
    },
    password: {
      validation: {
        tooShort: 'Password must be at least 8 characters',
        tooLong: 'Password cannot be longer than 32 characters'
      }
    }
  },
  walletHome: {
    faucetStartMsg:
      "Hang tight! We're sending you some coins to get started. This takes just a few seconds.",
    faucetDetectedMsg:
      'Hooray! Your test coins have arrived. Why not try freezing them to see how it works?',
    faucetAddressLabel: 'Test coins',
    faucetErrorMsg:
      "Oops! There was a glitch sending your coins. Tap 'Receive' to try getting your test coins again.",
    header: {
      checkNetwork: 'Check again',
      checkingNetwork: 'Checking',
      hotSubTitle: 'Hot Balance: Ready for immediate use',
      frozenSubTitle: 'Frozen Balance: Safeguarded in vaults',
      testWalletWarning:
        'Test Wallet: Prices displayed as real Bitcoin for realism but hold no real value.',
      tapeWalletPlusWarning: 'Fees mimic real ones for realism, too.'
    },
    delegateReadme: `For immediate action, open this file at:
https://rescue.rewindbitcoin.com

Introduction:
You have been given this file because you are trusted to assist in
the event of unauthorized vault access, aiming to protect the owner's
Bitcoin funds from theft or extortion. Use it wisely and verify the
threat before proceeding.

Recovery Steps:
If unauthorized transactions are threatening the assets, this document
allows you to cancel those transactions, ensuring the security of the funds.

VERIFY OWNER'S RISK STATUS BEFORE ACTING.

Usage Instructions:
1. Automated Recovery:
   For a simplified process, visit https://rescue.rewindbitcoin.com.

2. Manual Recovery:
   This file contains a recovery transaction map. Each index in this map
   corresponds to a transaction ID that might have initiated the
   unauthorized vault release. Your task is to identify which transaction ID
   started the unvaulting process.
   Associated with each transaction ID, you will find an array of possible
   transactions that can cancel this unvaulting, effectively reversing the
   unauthorized access.
   - To manually cancel an unauthorized release, locate the initiating
     transaction ID, then select and push one of the provided cancellation
     transactions using a blockchain explorer with an appropriate fee rate
     for the current network conditions.
   - Remember, all these steps can be handled automatically by using the
     online tool at https://rescue.rewindbitcoin.com, which simplifies
     the identification and cancellation process`
  },
  transaction: {
    noTransactionsTitle: 'No Transactions Yet',
    noTransactionsBody:
      'Your transactions will show up here once you start making moves.',
    pushedMinsAgo_zero: 'Confirming... Submitted less than a minute ago',
    pushedMinsAgo_one: 'Confirming... Submitted {{count}} minute ago',
    pushedMinsAgo_other: 'Confirming... Submitted {{count}} minutes ago',
    pushedOnDate: 'Confirming... Submitted on {{date}}',
    recentlyPushed: 'Confirming... Recently submitted',

    confirmedMinsAgo_zero: 'Less than a minute ago',
    confirmedMinsAgo_one: '{{count}} minute ago',
    confirmedMinsAgo_other: '{{count}} minutes ago',
    confirmedOnDate: '{{date}}',
    confirmedOnBlock: 'Confirmed on block {{block}}',

    header: {
      vault: 'Vault {{vaultName}} Creation',
      trigger: 'Vault {{vaultName}} Unfreeze',
      rescue: 'Vault {{vaultName}} Rescue',
      feePayerTrigger: 'Vault {{vaultName}} Unfreeze Fee-Payer',
      feePayerRescue: 'Vault {{vaultName}} Rescue Fee-Payer',
      received: 'Received',
      sent: 'Sent',
      receivedAndSent: 'Received and Sent',
      consolidated: 'Consolidated'
    },
    details: {
      vault: 'Frozen amount after fees: {{amount}}.',
      //Old text is correct but too complex in the UI:
      //triggerConfirmingRescue:
      //  'Rescuing the {{amount}} received in this transaction after fees. Confirming...',
      triggerConfirmingRescue:
        'This transaction started the unfreeze countdown. A rescue process has been detected and the countdown is being interrupted. The rescue is still confirming. Please hold on for final confirmation...',
      //Old text is correct but too complex in the UI:
      //triggerConfirmedRescue: 'This transaction started the unfreeze countdown, but it was interrupted and the {{amount}} transferred in this transaction, after fees, was rescued.',
      triggerConfirmedRescue:
        'This transaction started the unfreeze countdown, but it was interrupted because the funds were rescued.',
      triggerWaiting:
        'This transaction started the unfreeze countdown, which is still in progress. The funds, {{amount}} after this transaction fee, are still frozen.',
      triggerHotWallet:
        'This transaction started the unfreeze countdown. The countdown completed and the funds, after fees, became part of your hot wallet.',
      rescued: 'Rescued amount after fees: {{amount}}.',
      rescuedConfirming:
        'Rescuing your vault. The final rescued amount after fees will be {{amount}}. Awaiting final confirmation...',
      feePayerTrigger:
        'This transaction used funds reserved to pay network fees to help confirm your unfreeze. Any unused amount went back to your wallet.',
      feePayerTriggerConfirming:
        'This transaction is using funds reserved to pay network fees to help confirm your unfreeze. Waiting for confirmation... Any unused amount will go back to your wallet.',
      feePayerRescue:
        'This transaction used funds reserved to pay network fees to help confirm your rescue. Any unused amount went back to the temporary wallet for fees.',
      feePayerRescueConfirming:
        'This transaction is using funds reserved to pay network fees to help confirm your rescue. Waiting for confirmation... Any unused amount will go back to the temporary wallet for fees.'
    },
    labelPlaceholder: 'Private note for this transaction',
    addPrivateNote: 'Add private note',
    noteHelpToggle: 'What are notes?',
    noteHelpHide: 'Hide help',
    noteHelp: `Rewind uses the BIP-329 standard to save private notes for things in your wallet, like transactions, receiving addresses, and coins.

Notes are never sent to the blockchain and can be imported or exported for compatible wallets.

Use this note to recognize this transaction when reviewing your wallet history.`,
    txId: 'Tx {{txid}}',
    receivingAddressNoteContext: 'Receiving address: {{label}}',
    copyTxIdSuccess: 'Transaction ID copied.'
  },
  network: {
    testOn: 'Test on {{networkId}}',
    realBitcoin: 'Use real Bitcoin',
    testOrRealTitle: 'Test or Real Bitcoin',
    testOrRealSubTitle:
      'Experiment safely on test networks or proceed with real Bitcoin.',
    help: {
      tapeNetworkBrief:
        "Test risk-free on Tape, Rewind's own test network that mirrors real Bitcoin. Receive tokens at setup and request more as needed.",
      testnetNetworkBrief:
        'A public network for Bitcoin testing. Obtaining Testnet tokens can be challenging.',
      bitcoinNetworkBrief:
        "Real Bitcoin network. Not recommended for use until you've first experimented with test networks, especially if you're not yet experienced with Bitcoin.",
      regtestNetworkBrief: 'Specifically for developer use.'
    }
  },
  help: {
    biometric: `We protect your Recovery Phrase with your device's biometric system (fingerprint or face scan) and a tamper-resistant co-processor embedded in your device's hardware, completely isolated from the main processor.

This isn't just an app lock. Your Recovery Phrase is stored only as encrypted data, with its decryption key sealed inside that secure chip and never exposed.

Whenever you authenticate with biometrics, the secure co-processor decrypts your phrase for the app. Without a valid fingerprint or face match, the data stays entirely inaccessible, even if someone gains physical access to your device.`,
    //Please note, if your biometric data changes (like adding a new fingerprint), the system will invalidate the encryption key, making the mnemonic Recovery Phrase unreadable. In such cases, you'll need to re-enter the mnemonic. This measure ensures that only you can access your wallet.

    //    password: `Setting a password encrypts your mnemonic Recovery Phrase, providing a secure layer of protection for your wallet.
    //
    //Each time you access the wallet, you will need to enter this password to decrypt the mnemonic phrase.`,
    password: `When enabled, the wallet is ciphered behind a password you choose.

You'll need to enter this password every time you open the wallet, ensuring only you can access it.`,
    passwordWithBiometric: `If you have biometric encryption enabled, a password may not be necessary as biometrics already offer robust security.`,
    encryptAppData: `This option encrypts your non-mnemonic data, like vaults and transaction details,\
 shielding your transaction patterns and addresses from potential exposure, preserving your anonymity.

While leaking this data wouldn't compromise your funds, encrypting it\
 ensures that even if it is accessed by unauthorized parties, they won't be able\
 to discern how you use your wallet, such as your spending habits or whom you transact with.`,
    //The encryption uses the XChaCha20-Poly1305 algorithm, with a key that's securely\
    // derived from your mnemonic Recovery Phrase.
    network: `Rewind provides a choice between testing environments and the real Bitcoin network (via Advanced Options).

If you're not yet experienced with Bitcoin Vaults, we advise starting with the Tape Network, Rewind's own test network. Tape mirrors Bitcoin's real functionality and lets you explore send, receive and vaulting operations safely, with free tokens for practice.`
  },
  learnMoreAboutVaults: {
    link: 'Learn More About Vaults',
    title: 'Learn About Vaults',
    //    body_old_delete: `Wallet funds are secured by a Recovery Phrase, which acts as a password. If someone gains access to your phrase through extortion, theft, or misuse, they can access your funds. Rewind offers a solution by allowing you to freeze funds into Vaults.
    //
    //In Vaults, your funds are frozen for a few days, preventing both attackers and even yourself from making transactions. This time-lock gives you a window to rescue your Bitcoin if compromised. You can also delegate this task to a trusted person.
    //
    //Here's how it works: during the time-lock, while regular transactions are blocked, you can still move your funds instantly to a special Bitcoin mergency Address. This address is secured by an Emergency Recovery Phrase, distinct from the regular phrase and should be stored in a separate, ultra-secure location out of daily reach.
    //
    //You'll find help icons next to each input field during the Vault Set Up with specific explanations.`,
    body: `Your wallet is secured with a Recovery Phrase, similar to a password. If someone else gains access to this phrase through extortion, theft, or misuse, they can access your funds. To prevent this, Rewind lets you freeze your money in Vaults.

When you freeze money, it remains locked until you choose to unfreeze it. Unfreezing doesn't provide immediate access; instead, it initiates a countdown, giving you time to act if necessary.

Suppose an attacker gains access and tries to unfreeze your funds to steal them. During the countdown, you can cancel this unauthorized attempt by immediately moving the funds to an Emergency Address. Rewind offers a wizard to help you set up and secure this rescue address.

Also, you can delegate the rescue task to a trusted person in case you face extortion, duress or become incapacitated.

Help icons and tips are available during Vault setup to guide you through the process.`
  },
  vaultSetup: {
    title: 'Vault Set Up',
    //subTitle: 'Secure Your Bitcoin',
    fillInAll: 'Please fill in all the fields above to continue.',
    coldAddressMissing: 'Please fill in the Emergency Address to continue.',
    //intro: 'Set the amount to secure and protection time-lock.',
    intro: 'Secure funds not needed daily by freezing them.',
    prefilledAddress: 'Pre-filled with your last unused one.',
    prefilledAddressHelpTitle: 'Pre-filled Address',
    prefilledAddressHelp: `The Emergency Address of your most recent vault is pre-filled for convenience, so you don't need to keep track of multiple Emergency Phrases. For privacy, an Emergency Address will not be used again once it has been utilized.

You can replace the pre-filled address or click "Create" to open a wizard and generate a new Emergency Address.

Verify the address carefully to ensure it corresponds to an Emergency Phrase under your control:
{{coldAddress}}.`,
    somePendingUtxosWarning: `Some funds need confirmation before they can be used for this vault.

You can still continue, but the setup will skip those funds. That means the maximum amount you can freeze may be lower until the rest confirms.

If you recently received or moved bitcoin, the rest should usually become available after about 10 minutes.`,
    notEnoughFunds: `<strong>Not Enough Funds to Create This Vault</strong>

The smallest vault Rewind can create right now needs about {{minimumRequiredFunds}} in your wallet.

Of that, {{minimumVaultedAmount}} ends up frozen in the vault. The rest is needed to save a backup and keep a reserve for unfreezing later.

<strong>Suggested Action:</strong> Please add about {{missingFunds}} more and try again.`,
    blockedByPendingUtxosNotice: `<strong>More Confirmed Funds Needed</strong>

Some funds need confirmation before this vault can be created.

<strong>Suggested Action:</strong> Wait around 10 minutes for confirmation and then try again. Once those funds confirm, they can be used to create the vault.`,
    somePendingUtxosBanner: `<strong>Some Funds Need Confirmation</strong>

You can continue with your available funds, but some pending funds are not included. They will be available after confirmation.`,
    amountLabel: 'Amount to Freeze',
    unfreezeReserveLabel: 'Unfreeze Reserve',
    unfreezeReserveHelpTitle: 'Unfreeze Reserve',
    unfreezeReserveHelp: `When you want to unfreeze this vault in the future, some bitcoin will be needed for network fees.

Because nobody knows future network fees today, Rewind sets aside this small reserve and keeps it out of your normal wallet balance so you do not spend it by accident.

After you unfreeze the vault, any part of this reserve that was not needed comes back to you.`,
    securityLockTimeLabel: 'Theft-Protection Time-Lock',
    securityLockTimeDescription: 'Unlocks {{blocks}} after unfreeze',
    confirmationSpeedLabel: 'Mining Fee',
    packageFeeRate: 'Package fee rate',
    lowerFeeRate: `Your available funds cannot create the minimum vault at this fee.

Please lower the fee rate or add more funds.`,
    invalidFeeRate: `Please select a valid fee rate.`,
    pickedUtxosInsufficient: `The coins you selected cannot create this vault at the selected fee.

In "{{advancedLabel}}", select more coins or switch to automatic selection. You can also lower the fee.`,
    vaultTransactionFeeLabel: 'Vault Transaction Fee',
    backupFundingLabel: 'On-chain Backup Cost',
    totalTakenFromWalletNowLabel: 'Total Taken From Wallet Now',
    //lockTimeError: 'Pick a valid Lock Time.',
    //feeRateError: 'Pick a valid Fee Rate.',
    //amountError: 'Pick a valid amount of Btc.',
    //invalidValues: 'Invalid Values.',
    //reduceVaultAmount:
    //  'Faster vault creation fees reduce maximum to {{amount}}',
    //days: 'days',
    //blocks: 'blocks',
    //feeRate: 'sats/vB',
    //vaultAllFundsShortBadge: 'All Funds',
    interrupt: `We've detected changes in your wallet while you were setting up a new vault.

For your security, please review these changes before proceeding.`
  },
  send: {
    title: 'Send Bitcoin',
    notEnoughFunds:
      'Your available funds cannot cover this transaction. Add funds to your wallet and try again.',
    blockedByPendingUtxos:
      'Some funds need confirmation before this send can be created. Please wait for confirmation and try again.',
    somePendingUtxosTitle: 'Some Funds Need Confirmation',
    somePendingUtxosBody:
      'You can continue with your available funds, but some pending funds are not included. They will be available after confirmation.',
    lowerFeeRate: `Transaction not possible with the selected fee rate and your available funds.

Please lower the fee rate or add more funds.`,
    invalidFeeRate: `Please select a valid fee rate.`,
    pickedUtxosInsufficient: `The coins you selected cannot create this transaction at the selected fee.

In "{{advancedLabel}}", select more coins or switch to automatic selection. You can also lower the fee.`,
    amountLabel: 'Amount to Send',
    confirmationSpeedLabel: 'Mining Fee',
    txCalculateError:
      'The transaction could not be created. Sync your wallet and try again.',
    txPushError:
      "Connection issues. We're unsure if the transaction was sent to the blockchain. Refresh to check and if it's missing, try again.",
    txSuccess:
      'Your transaction has been successfully created and sent to the blockchain.',
    confirm: `Your transaction is ready for submission. Please review the following values before proceeding:`,
    confirmModalTitle: 'Review and Confirm',
    interrupt: `We've detected changes in your wallet while you were setting up a new transaction.

For your security, please review these changes before proceeding.`,

    confirmLabels: {
      miningFee: 'Mining Fee',
      amountLabel: 'Amount',
      recipientAddress: 'Address',
      label: 'Note'
    }
  },
  receive: {
    title: 'Receive Bitcoin',
    clipboard: 'Address copied to clipboard!',
    doneButton: 'Done',
    shareAddress: 'Share',
    copyAddress: 'Copy',
    intro: 'Share this address to receive Bitcoin',
    advancedAddressOptions: 'Advanced address options',
    addressNoteTitle: 'Private address note',
    addressNoteIntro: 'Add a note to remember what this address is for.',
    addAddressNote: 'Add note',
    editAddressNote: 'Edit note',
    labelPlaceholder: 'Private note for this address',
    addressNoteHelp: `Rewind uses the BIP-329 standard to save private notes for things in your wallet, like transactions, receiving addresses, and coins.

Address notes help you remember what this receiving address is for or who you shared it with.

Notes are never sent to the blockchain and can be imported or exported for compatible wallets.`,
    faucetIntro: 'Need test coins?',
    requestTokens: 'Request them here!',
    faucetNote:
      'Coins are provided for practice on the {{networkName}} test network. These test tokens have no real value.'
  },
  createVault: {
    intro: `Preparing your vault summary...

Next, you'll review everything before activating it.`,
    miningFee: 'Mining Fee',
    serviceFee: 'Vaulting Fee',
    allFees: 'Fees',
    timeLock: 'Time-Lock',
    label: 'Vault Name',
    editName: 'Edit name',
    txLabel: 'Transaction Note',
    //Note to transalators: make this text below as short as possible. This is the
    //label for Emergency Address in the summary that users review before
    //final submission
    emergencyAddress: 'Emergency Address',
    //vaultedAmount: 'Amount to Freeze:',
    confirmBackupSendVault: `Your vault is ready for submission. Please review the following values before proceeding:`,
    explainConfirm: `Select 'Submit' to activate your vault.`,
    onChainBackupCostHelp: `Rewind stores the vault information on-chain in an encrypted backup.

That way, if you ever need to restore the vault, Rewind can rebuild everything from your mnemonic and the blockchain alone.`,
    zeroVaultTransactionFeeHelp: `This is not an error. The vault transaction itself can have zero fee.

Rewind does this to make sure the on-chain backup is mined too. The fee is paid by the backup transaction, which is linked to the vault transaction as its child, so both are created together as one package.`,
    //    encryptionBackupExplain: `We will also encrypt and back up the vault settings on Rewind's P2P network for added security.
    //
    //If you lose this device, you can recover the vault using your Recovery Phrase.
    //
    //Select 'Submit' to activate your vault.`,
    //Each peer helps store these backups, but the vault details remain fully encrypted, so no one can access them. Only you can with your Recovery Phrase.
    //Anyone can easily run a peer to support the network. Learn more at rewindbitcoin.com.
    // The backup will be stored on one peer and retrieved from another to verify its integrity.
    submittingVault: `Rewind is sending your vault and encrypted on-chain backup to the blockchain.

Please keep the app open.`,
    fetchIssues: `Connection issues detected. The vault was not created. Please check your internet connection and try again.

{{message}}`,
    backupScanPending:
      'Cannot create a vault until your wallet has been fully synchronized. Refresh your wallet and try again.',
    connectivityIssues:
      'Connection issues detected. The vault was not created. Please check your internet connection and try again.',
    vaultBackupError: `Error during backup. The vault was not created. Please check your connection and try again.

{{message}}`,
    vaultPushError: `Connection issues. Backup is complete, but we're unsure if the vault was sent to the blockchain. Refresh to check and if it's missing, try again.

{{message}}`,
    onChainBackupVerificationError: `Rewind stopped before sending the vault. The on-chain backup could not be verified, so no vault was created. Please try again.

{{message}}`,
    vaultSuccess:
      'Your vault has been successfully created and sent to the blockchain.',
    unexpectedError:
      'The vault could not be created due to an unexpected error. Please try again and notify the RewindBitcoin team about the following error: {{message}}.'
  },
  editableSlider: {
    maxValueError: 'Maximum is {{maximumValue}}',
    minValueError: 'Minimum is {{minimumValue}}',
    invalidValue: 'Invalid Value'
  },
  timeEstimate: {
    minutes_one: '{{formattedCount}} min',
    minutes_other: '{{formattedCount}} mins',
    hours_one: '{{formattedCount}} hour',
    hours_other: '{{formattedCount}} hours',
    days_one: '{{formattedCount}} day',
    days_other: '{{formattedCount}} days'
  },
  feeRate: {
    waitingForRates: 'Waiting for BTC/{{currency}} rates...',
    waitingForEstimates: 'Waiting for fee estimates...',
    noConfirmationEstimate: 'No confirmation estimate available',
    fee: 'Fee: {{amount}}',
    confirmationTime: 'Confirms in ~{{blocks}}',
    mayNotConfirm: 'May Never Confirm',
    expressConfirmation: 'Express Confirmation'
  },
  bip39: {
    validWordsThatDontMatch: 'The entered Recovery Phrase does not match.',
    chooseImport: 'Want to import instead?',
    chooseNew: 'Need to create a new wallet?',
    //importWalletText: 'Restore Your Wallet',
    importWalletSubText:
      'Enter the mnemonic Recovery Phrase you saved when you first set up your wallet. This restores access to your existing wallet and its funds.',
    //createWalletText: 'Your New Wallet Awaits',
    createWalletSubText:
      "Below is your wallet's Recovery Phrase. Think of it as your password to the Bitcoin network. It's crucial for accessing your wallet if you switch devices or loose/damage your current one. Write it down and keep it somewhere safe.",
    segmented12: '12 Words',
    segmented24: '24 Words',
    //selectWordsLength: 'Number of words:',
    //enterMnemonicText: 'Word #{{wordNumber}}:',
    //importWalletButton: 'Import Wallet',
    invalidErrorMessage:
      'The word sequence you entered is not valid. Please double-check your words for any errors.',
    confirmTitle: 'Phrase Verification',
    //This will be rendered as subTitle in a Modal. In iphone 4 and small devices this should not go
    //over 3 lines of text:
    //    confirmText: `Enter the Recovery Phrase for verification.\
    // This confirms you've noted it correctly and your wallet can be recovered.`,
    confirmText: `Re-enter the Phrase to verify it and ensure wallet recoverability.`,
    testingWalletsCanSkip: 'Test wallets can skip this tedious step.'
  },
  amount: {
    //This should not be larger than 10~12 chars. Could also be Max or similar
    maxLabel: 'All Funds'
  },
  units: {
    preferredUnitTitle: 'Preferred Unit'
  },
  feeInput: {
    autoOptimal: 'Optimal Fee',
    unavailable: 'Not available',
    helpTitle: 'Confirmation Speed',
    helpText: `You are creating a new Bitcoin transaction that will need to be processed by miners.

Miners prioritize transactions with higher fees due to limited space in each block.

The fee you choose determines how quickly your transaction will be processed, with higher fees resulting in faster confirmation.`
  },
  blocksInput: {
    days: 'days',
    blocks: 'blocks',
    coldAddress: {
      helpTitle: 'Time-Lock Protection',
      helpText: `Imagine a scenario where someone gains unauthorized access to your wallet and tries to move your funds. The Theft-Protection Time-Lock is designed to protect you in such situations.

When you create a Vault, your funds stay locked and cannot be moved by anyone. Not even you. If you initiate the unfreeze process, a Time-Lock countdown begins. During the countdown, your funds remain locked, with one exception: you can immediately transfer them to a secure Emergency Address if needed.

For example, if you set a time-lock of 7 days, your funds will remain locked for that period after the unfreeze process starts. However, if you are under attack and the unfreeze is unauthorized, you can secure your funds by transferring them to an Emergency Address. If everything is normal and there's no threat, your funds will become fully accessible once the countdown ends, enabling regular transactions afterward.`
    }
  },
  addressInput: {
    invalidAddress: 'Invalid {{network}} address',
    invalidEmergencyAddress:
      'Invalid {{network}} emergency address. Supported types: {{types}}.',
    //textInputPlaceholder: 'Enter an Address',
    createNewButton: 'Create',
    coldAddress: {
      label: 'Emergency Address',
      textInputPlaceholderWithCreate: 'Bitcoin Address',
      createNewModalTitle: 'Emergency Address',
      intro: `Welcome to the Emergency Address creation wizard.

This process will set up a Bitcoin address where your funds can be safely sent in case of an emergency, such as extortion or theft.

This address will be generated with a new Recovery Phrase. Think of it as the password for the address. Store this phrase in a place that is very difficult to access, even for you. Keep it separate from your regular wallet's Recovery Phrase.

This address will be your last line of defense.`,
      bip39Proposal: `Below is your Emergency Recovery Phrase. This is your key to accessing your funds in an emergency.`,
      bip39ProposalPart2: `This phrase won't be retrievable later on since it's not stored in the app. It's crucial to save it now.`,
      confirmBip39ProposalButton: 'I have written it down',
      newColdAddressSuccessfullyCreated:
        'Your new Emergency Address has been successfully created.',
      helpTitle: 'Emergency Address',
      helpText: `Rewind gives you a few days to undo any theft attempt after an attack has occurred. During this time-lock, while your funds are frozen, you have the option to move the funds to an Emergency Bitcoin Address. This address is protected by a Recovery Phrase that is different from your regular one.

Store this Emergency Recovery Phrase in an extremely safe location that is not easily accessible, even for you. This is to ensure that, in case of extortion, you cannot be forced to reveal it to attackers. Examples include a safebox deposit abroad, buried in a secret remote location, or held by a trusted third-party custodian.

You can either use the 'Create' wizard to generate a new Emergency Address or use an existing secure address you already own.`
    },
    recipientAddress: {
      label: 'Recipient Address',
      textInputPlaceholder: 'Bitcoin Address'
    },
    scan: 'Scan',
    scanQRModalTitle: 'Scan Bitcoin QR',
    flipCam: 'Flip Camera',
    openSettingsButton: 'Open Device Settings',
    cameraPermissionDenied: `Access to the camera has been permanently denied for this app.

Tap the button below to go to your device's settings and manually enable camera permissions for this app.`,
    requestPermissionRationale: `We need your permission to access the camera.

The camera is used to scan QR codes containing Bitcoin addresses.`,
    triggerNativeRequestPermissionButton: 'Grant Camera Access',
    scanQRCall2Action:
      'Align the QR code within the frame to scan the Bitcoin address.'
  },
  settings: {
    defaultButton: 'Reset to Default',
    resetToDefaults: 'Reset All Settings to Defaults',
    resetToDefaultsTitle: 'Reset Settings',
    resetToDefaultsConfirm:
      'Are you sure you want to reset all settings to their default values? This cannot be undone.',
    resetButton: 'Reset',
    wallet: {
      name: 'Name',
      export: 'Export Wallet',
      exportProgress: 'Packaging...',
      recoveryPhrase: 'Recovery Phrase',
      showRecoveryPhrase: 'Show Recovery Phrase',
      exportInstructions: `This file contains the output descriptors for this wallet and
its associated vaults, where applicable.

Each vault includes a trigger transaction map (triggerMap).
In this map, each index corresponds to a Hex-formatted transaction
that can initiate the unvaulting process.

Multiple unvaulting transactions are provided for each vault, each
associated with a different fee rate, allowing you to choose
based on current network fee conditions.
See txMap for specific details on fees.

For each unvaulting transaction, an array of rescue transactions
is provided.
These can cancel the unvaulting and come with varying fee rates,
offering flexibility to respond to unauthorized access under
different network conditions.
Further details on these fee rates are also available in txMap.

Please handle this information with care as it contains
sensitive details crucial for the security of your funds.`,
      delete: 'Delete Wallet',
      deleteInfo: `Are you sure you want to delete this wallet? This action cannot be reversed.

Please ensure you have backed up your Recovery Phrase and exported your wallet. If you have not done so, you will lose access to your funds forever.

Type 'DELETE' below to confirm and proceed with the deletion.`,
      confirmDelete: 'Confirm Delete',
      deleteClosingNetwork: `Deletion in progress...

Finalizing network operations.
Please wait a few moments until completion.`,
      deletePlaceholder: 'Type DELETE to confirm',
      deleteText: 'DELETE',
      deleteError: `Deletion failed. Please try again or restart the app if the problem persists.`,
      gapLimitError: 'Gap Limit must be an integer between 1 and 100.',
      electrumError:
        'Invalid Electrum URL or server is down. Please check the URL and try again.',
      esploraError:
        'Invalid Esplora URL or server is down. Please check the URL and try again.',
      communityBackupsError:
        'Invalid Community Backups API Base. Please check the URL and try again.',
      tapeFeeEstimateOverrideError:
        'Tape fee simulation must be 0 or a number greater than or equal to 0.1 sat/vB.',
      regtestHostNameFormatError:
        'Invalid format. Please enter only a hostname or IP address without protocol (http://, ssl://, etc.), port (:8080), or path (/api).',
      regtestHttpError:
        'Invalid Regtest HTTP connection. Please check the host name and try again.',
      regtestElectrumError:
        'Invalid Regtest Electrum connection. Please check the host name and try again.',
      watchtowerError:
        'Invalid Watchtower API Base. Please check the URL and try again.'
    },
    labels: {
      export: 'Export Labels',
      import: 'Import Labels',
      count_one: '{{count}} label',
      count_other: '{{count}} labels',
      exportFile: 'Export File',
      importButton: 'Choose BIP-329 File',
      exportSuccess: 'Labels exported.',
      exportError: 'Could not export labels.',
      importError: 'Could not import labels.',
      importPartial:
        'Some label records were skipped or could not be imported.',
      importSummary:
        'Imported {{imported}} label records. Skipped {{skipped}} unsupported records. Conflicts: {{conflicts}}. Errors: {{errors}}.',
      importErrorLine: 'Line {{line}}: {{message}}',
      importConflictLine: 'Line {{line}}: conflicting record skipped.',
      exportWarning:
        'Labels can reveal private wallet context such as people, exchanges, addresses, and spending intent. Only export them if you know where you will store or send them.',
      importWarning:
        'Importing labels will add or update private wallet metadata on this device. Choose only a BIP-329 labels file from a source you trust.'
    },
    general: {
      title: 'General',
      electrumBitcoin: 'Electrum Bitcoin',
      watchtowerApi: 'Watchtower Alerts',
      electrumTape: 'Electrum Tape',
      electrumTestnet: 'Electrum Testnet',
      electrumRegtest: 'Electrum Regtest',
      esploraBitcoin: 'Esplora Bitcoin',
      esploraTape: 'Esplora Tape',
      esploraTestnet: 'Esplora Testnet',
      tapeFees: 'Tape Fees',
      defaultMainnet: 'Default (Mainnet)',
      tapeFeeEstimateOverrideHelp: `Tape normally uses real mainnet fee estimates.

Use this to simulate higher fees and extreme mempool conditions on Tape.`,
      communityBackups: 'Community Backups',
      regtestHostName: 'Regtest Host',
      vaultMode: 'Vault Mode',
      vaultModeFastDemo: 'Fast Demo',
      vaultModeRealisticTruc: 'Safe Mode (TRUC)',
      vaultModeHelp: `"Fast Demo" is better for quick testing because it avoids some confirmation waits.

"Safe Mode (TRUC)" protects against fee-pinning attacks but requires confirmed transactions. It is the only allowed mode on the real Bitcoin network. Turn it on when you want to simulate real-world usage as closely as possible.`,
      gapLimit: 'Gap Limit',
      currency: 'Currency',
      language: 'Language',
      systemDefault: 'System Default',
      //These below must be set in their native language
      languageNames: {
        en: 'English',
        es: 'Español'
      }
    }
  },
  labels: {
    add: 'Add note',
    edit: 'Edit note',
    saveError: 'Could not save note.'
  },
  addressPicker: {
    title: 'Advanced Address Options',
    intro:
      'For advanced users. The default address is recommended unless you know why you need another script, account or index.',
    receiveIntro:
      'Choose the exact receiving address to show. The default address is recommended for most users.',
    changeIntro:
      'Choose the exact change address for this transaction. The default change address is recommended for most users.',
    script: 'Script',
    addressType: 'Address type',
    external: 'Receive',
    change: 'Change',
    account: 'Account',
    index: 'Index',
    pathSummary:
      "/ {{script}}: {{purpose}}' / {{coinType}} / Account: {{account}}' / {{changeType}}: {{change}} / #{{index}}",
    coinTypes: {
      bitcoin: "Bitcoin: 0'",
      test: "Test: 1'"
    },
    nextIndex: 'Next unused: {{index}}',
    checking: 'Checking...',
    used: 'Used before',
    unused: 'Unused',
    unknown: 'Unknown',
    invalid: 'Enter account and index from 0 to {{max}}.',
    gapBlocked:
      'Choose an index up to {{max}}. Higher indexes may not be found when restoring the wallet.',
    accountGapBlocked:
      'Account {{account}} is too far ahead. Use account {{previousAccount}} first so restored wallets can find this account later.',
    previousAccountChecking:
      'Checking account history for account {{previousAccount}} before allowing account {{account}}.',
    newAccountWarning: 'This account has no history yet.',
    usedWarning: 'This address has been used before.',
    unsupportedSigner:
      'Advanced address selection is not available for this wallet signer yet.',
    useAddress: 'Use address',
    useReceiveAddress: 'Use receive address',
    trackError:
      'This address is shown, but the wallet could not save it for future balance updates. Open Advanced address options and choose it again before receiving bitcoin.',
    scripts: {
      taproot: 'Taproot',
      nativeSegwit: 'SegWit',
      wrappedSegwit: 'Wrapped SegWit',
      legacy: 'Legacy'
    }
  },
  coinControl: {
    advanced: 'Advanced',
    advancedActive: 'Advanced on',
    walletFunds: 'Use wallet balance if needed',
    walletFundsEnabled: 'On',
    walletFundsOff: 'Off',
    coinsAutomaticStatus: 'Coins: auto',
    coinsManualStatus: 'Coins: custom',
    changeAutomaticStatus: 'Change: auto',
    changeCustomStatus: 'Change: custom',
    chooseCoins: 'Choose coins',
    chooseCoinsIntro:
      'Manually choose which coins to spend. Automatic selection is recommended for most users.',
    automaticCoins: 'Automatic coins',
    useAutomaticCoins: 'Use automatic coins',
    selectedCoins_one: '{{count}} coin selected',
    selectedCoins_other: '{{count}} coins selected',
    changeAddress: 'Change address',
    chooseChangeAddress: 'Choose change address',
    editChangeAddress: 'Change',
    changeAddressIntro:
      'Choose where change goes for this transaction. Automatic change is recommended.',
    useChangeAddress: 'Use change address',
    customChangeAddress: 'Custom change address',
    defaultChangeAddress: 'Automatic change',
    clearChangeAddress: 'Use automatic change',
    useDefaults: 'Use defaults',
    done: 'Done',
    back: 'Back',
    backToAdvancedOptions: 'Back to Advanced Options',
    useSelectedCount: 'Use selected ({{selectedCount}})',
    discardSelectionChanges: 'Discard your coin selection changes?',
    discardChanges: 'Discard changes',
    keepEditing: 'Continue editing',
    title: 'Advanced Options',
    intro:
      'Optional controls for advanced users. The defaults are recommended.',
    noUtxos: 'No UTXOs are available for manual selection.',
    labelPlaceholder: 'Private note for this coin',
    parentTxLabel: 'From tx: {{label}}',
    addressNoteContext: 'Address: {{label}}',
    outpointId: 'Coin {{outpoint}}',
    copyOutpointSuccess: 'Coin ID copied.',
    originConfirming: 'Confirming',
    originSubmittedOn: 'Submitted {{date}}',
    originConfirmedOn: 'Confirmed {{date}}',
    originConfirmedBlock: 'Confirmed in block {{block}}',
    disabledReasons: {
      unconfirmedAcceleratableOutput:
        'Comes from an unconfirmed transaction that can still be accelerated. If accelerated, this output may disappear. Wait for one confirmation.',
      unconfirmedV3Output:
        'Comes from an unconfirmed v3 transaction. Wait for one confirmation before selecting it.',
      trucRequiresConfirmedInput:
        'This vault mode can only use confirmed wallet funds. Wait for one confirmation before selecting it.',
      frozenVaultOutput:
        'This vault output is still frozen. It will be available in about {{timeRemaining}}.'
    },
    groups: {
      taproot: 'Taproot',
      nativeSegwit: 'Native SegWit',
      wrappedSegwit: 'Wrapped SegWit',
      legacy: 'Legacy',
      vault: 'Vault Funds',
      wallet: 'Wallet Funds',
      account: 'Account {{account}}'
    }
  },
  continueButton: 'Continue',
  imInDangerButton: "I'm in danger",
  accelerateButton: 'Accelerate',
  //okButton: 'OK',
  loadMoreButton: 'Load More',
  viewButton: 'View',
  copyButton: 'Copy',
  dismissButton: 'Dismiss',
  goBack: 'Go Back',
  verifyButton: 'Verify',
  skipButton: 'Skip',
  confirmButton: 'Confirm',
  submitButton: 'Submit',
  saveButton: 'Save',
  savingButton: 'Saving...',
  cancelButton: 'Cancel',
  closeButton: 'Close',
  understoodButton: 'Understood',
  //factoryResetButton: 'Factory Reset',
  tryAgain: 'Try Again',
  learnMore: 'Learn More.',
  helpButton: 'Help',
  globalError: {
    general: `An unexpected error has occurred. Below you will find additional details that may help identify the issue. Some of this information is technical and intended for developers. There is no need for immediate concern.

Your wallet should still be secure. Please tap on 'Try Again' to reload the app. If the problem persists, consider restoring your wallet using your Recovery Phrase. Your vaults and related data will be retrieved from community backups online.

For further assistance or to report this issue, please contact RewindBitcoin support at rewindbitcoin.com or contact us at x.com/rewindbitcoin.`
  },
  termsModal: {
    title: 'Accept Terms',
    intro: 'Please read and agree to the following terms before you continue.',
    checkbox1:
      "I understand I'm solely responsible for my wallet's security and backup, not Rewind Bitcoin.",
    checkbox2:
      'I understand using Rewind Bitcoin for illegal purposes is against our terms.',
    checkbox3:
      'I understand that Rewind Bitcoin is not a bank, exchange or financial institution.',
    checkbox4:
      'I understand if I lose wallet access, Rewind is not liable and cannot help.',
    checkbox5_part1: 'I have read and agreed to the',
    termsLink: 'Terms of Service',
    checkbox5_part2: 'and',
    privacyLink: 'Privacy Policy',
    checkbox5_part3: '.',
    agreementNotice: 'By checking the boxes, you agree to these terms.',
    continueButton: 'I Understand, Continue'
  }
};
