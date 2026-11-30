// Copyright (C) 2025 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

//Treat this as a glorified json with comments & multi-line using string literals
export default {
  app: {
    buildNumber: 'Compilación',
    unknownError: 'Ha ocurrido un error desconocido.',
    syncP2PVaultsError: `No se pudo conectar a la red de backups P2P. Este problema impide sincronizar las bóvedas creadas en otros dispositivos.

{{message}}`,
    syncOnChainVaultsError: `No se pudieron restaurar las bóvedas desde los backups on-chain. Este problema impide sincronizar las bóvedas creadas en otros dispositivos.

{{message}}`,
    watchtowerError: `No se pudo conectar con la Torre de Vigilancia (Watchtower). Esto impide detectar accesos a tus Bóvedas y enviar alertas de seguridad.

{{message}}`,
    syncNetworkError: `Hubo un problema durante una solicitud de red al actualizar tu billetera.

{{message}}`,
    syncUnexpectedError: `Ha ocurrido un problema inesperado al actualizar tu billetera.

{{message}}`,
    pushError: `¡Ups! Hubo un problema al enviar tu transacción. Por favor, verifica tu conexión e inténtalo de nuevo.

{{message}}`,
    newWalletTitle: 'Nueva Billetera',
    mainTitle: 'Billeteras',
    createVaultTitle: 'Creando Bóveda',
    walletTitle: 'Billetera',
    //settingsButton: 'Ajustes',
    settingsTitle: 'Ajustes',
    feeEstimatesError: `No se pudieron obtener estimaciones de comisiones actualizadas. Los montos de las comisiones pueden ser ligeramente inexactos.`,
    tipStatusError:
      'No se pudo obtener el último bloque de la blockchain. Los datos mostrados pueden no estar actualizados.',
    btcRatesError:
      'No se pudieron obtener el cambio actual de BTC. Los montos mostrados en {{currency}} pueden no ser precisos.',
    secureStorageAuthenticationPrompt:
      'Por favor, autentícate para acceder a los datos sensibles de tu billetera.',
    secureStorageCreationAuthenticationPrompt:
      'Por favor, autentícate para crear de forma segura una nueva billetera y cifrar tus datos sensibles.'
  },
  netStatus: {
    internetNotReachableWarning:
      'No se detecta conexión a Internet. Esto impide verificar el estado de la billetera, gestionar bóvedas y enviar o recibir fondos.',
    apiNotReachableWarning:
      'No se puede conectar a nuestros servicios. Esto afecta a las actualizaciones del precio de Bitcoin e impide operaciones con bóvedas debido a la interrupción de las copias de seguridad.',
    communityBackupsdNotReachableWarning:
      'No se puede conectar al nodo de Community Backups. Esto impide operaciones con bóvedas debido a la interrupción de las copias de seguridad.',
    watchtowerNotReachableWarning: `No se pudo conectar con la Torre de Vigilancia (Watchtower). Esto impide enviar alertas si alguien accede a tus Bóvedas.`,
    blockchainExplorerNotReachableWarning:
      'No se puede conectar al explorador de la blockchain. Esto impide actualizar el estado de tus transacciones y acceder a información actualizada de la red Bitcoin.',
    blockchainMainnetExplorerNotReachableWarning:
      'No se puede conectar al explorador de la blockchain. Esto impide actualizar el estado de tus transacciones y acceder a información actualizada de la red Bitcoin.',
    connectionRestoredInfo:
      'Conectividad restaurada. Todas las funciones de la billetera están ahora completamente operativas.'
  },
  wallets: {
    addNew: 'Añadir Nueva',
    //importWalletButton: 'Importar Billetera',
    mainWallet: 'Billetera Principal',
    testWallet: 'Billetera de Prueba',
    noRealValue: 'Sin Valor Real',
    notificationWarningTitle: 'Acceso no autorizado detectado',
    notificationWarningMessage_one:
      'Se ha detectado un intento de acceso no autorizado a una de tus Bóvedas. Si no has sido tú, abre tu billetera ahora y actúa de inmediato.',
    notificationWarningMessage_other:
      'Se han detectado intentos de acceso no autorizado a varias de tus Bóvedas. Si no has sido tú, abre tus billeteras ahora y actúa de inmediato.',
    //As in Created on January 19, 2010
    createdOn: 'Creada el',
    walletId: 'Billetera {{id}}',
    orphanedWatchtowerWalletUUID_one:
      'Se ha detectado un intento de acceso a una de tus Bóvedas y la app fue notificada, pero la billetera a la que pertenece ya no existe en este dispositivo. Probablemente eliminaste la billetera o reinstalaste la app. No podemos ayudar más, pero queríamos informarte.',
    orphanedWatchtowerWalletUUID_other:
      'Se han detectado intentos de acceso a varias de tus Bóvedas y la app fue notificada, pero las billeteras a las que pertenecen ya no existen en este dispositivo. Probablemente eliminaste esas billeteras o reinstalaste la app. No podemos ayudar más, pero queríamos informarte.'
  },
  hardwareWallet: {
    chooseType: 'Añadir o recuperar una billetera',
    software: 'Billetera software',
    ledger: 'Ledger (Speculos)',
    setupDescription:
      'Añade o recupera tu cuenta SegWit nativa desde tu billetera hardware. Rewind guarda las reservas de comisión de tus bóvedas en una cuenta SegWit estándar separada para que sigan siendo recuperables en cualquier billetera Bitcoin estándar. Solo se guardan datos públicos.',
    connect: 'Conectar {{device}}',
    accountReady: 'Cuenta lista',
    openWallet: 'Abrir billetera',
    discoveringReserveAccount:
      'Buscando tus cuentas SegWit estándar...',
    selectAccountTitle: 'Elige qué cuenta gestionar en Rewind',
    accountNumber: 'Cuenta #{{number}}',
    newAccountOption: '+ Nueva cuenta',
    reserveAccountBadge: 'Reservas de bóvedas Rewind (gestionada automáticamente)',
    chooseDifferentAccount: 'Elegir otra cuenta',
    hideAccountPicker: 'Ocultar lista de cuentas',
    multipleReserveAccountsWarning:
      'Se detectó más de una cuenta con copias de bóvedas Rewind en esta semilla. Rewind seleccionó automáticamente {{path}}.',
    approveRecoverySecret:
      'Aprueba la exportación de la clave de recuperación en tu dispositivo (solo en memoria, nunca se guarda).',
    approveFundingTx:
      'Revisa y firma la transacción de financiación de la bóveda en tu dispositivo. Aún no se transmite nada.',
    presigningVault:
      'Prefirmando las transacciones de descongelado y rescate con la clave efímera temporal...',
    approveBackupTx:
      'Revisa y firma la transacción de copia cifrada en cadena en tu dispositivo (varias salidas OP_RETURN de valor cero).',
    verifyingBackup:
      'Verificando que la copia cifrada reconstruye la bóveda antes de transmitir...',
    createVaultIntro:
      'Revisa los detalles de la bóveda. Tu billetera hardware aprobará la clave de recuperación, la transacción de financiación y la copia cifrada en cadena antes de transmitir nada.',
    signAndCreateVault: 'Firmar y Crear Bóveda',
    retryBroadcast: 'Reintentar Envío',
    broadcastRetryHint:
      'Las transacciones ya están firmadas y verificadas. Reintenta para transmitir exactamente el mismo paquete.',
    deviceApprovalTitle: 'Aprueba en la Billetera Hardware',
    approveSendTx: 'Revisa y firma la transacción en tu dispositivo.',
    approveVaultSpendPolicy:
      'Revisa y registra la política «Rewind Vault» en tu dispositivo para gastar esta bóveda descongelada.',
    approveTriggerCpfpTx:
      'Revisa y firma la transacción de comisión de descongelado en tu dispositivo. El ancla P2A de 0 sat aparece como entrada externa.',
    approveRescueCpfpTx:
      'Revisa y firma la transacción de comisión de rescate en tu dispositivo. El ancla P2A aparece como entrada externa.',
    pendingBroadcastBanner:
      'Hay una bóveda firmada pendiente de terminar de transmitirse. Reintenta para enviar exactamente el mismo paquete sin volver a firmar.',
    discardPendingBroadcast: 'Descartar',
    discardPendingBroadcastConfirmTitle: '¿Descartar bóveda pendiente?',
    discardPendingBroadcastConfirmMessage:
      'Descártala solo si la transacción de financiación nunca llegó a transmitirse. Si ya se envió, mantenla y reintenta el envío para publicar también la copia cifrada.',
    alreadyAddedBadge: 'Ya añadida en Rewind ({{walletName}})',
    duplicateAccountNotice:
      'Esta cuenta ya está añadida como «{{walletName}}». Abre la billetera existente o elige otra cuenta.',
    openExistingWallet: 'Abrir billetera existente',
    networkLabel: 'Red',
    verifyAddressOnDevice: 'Verificar dirección en el dispositivo',
    verifyAddressHint:
      'Compara y confirma la dirección que aparece en tu dispositivo.',
    addressVerified: 'Dirección verificada en el dispositivo',
    addressVerificationDeclined:
      'Se rechazó la verificación de la dirección en el dispositivo.',
    recoverVaultsDetected_one:
      'Se encontró {{count}} bóveda cifrada en la cadena. Conecta tu billetera hardware para descifrarla y restaurarla.',
    recoverVaultsDetected_other:
      'Se encontraron {{count}} bóvedas cifradas en la cadena. Conecta tu billetera hardware para descifrarlas y restaurarlas.',
    recoverVaultsButton: 'Recuperar bóvedas',
    scanningVaults: 'Buscando bóvedas cifradas en la cadena...',
    recoverVaultsSuccess_one: 'Se recuperó {{count}} bóveda de la cadena.',
    recoverVaultsSuccess_other: 'Se recuperaron {{count}} bóvedas de la cadena.',
    recoverVaultsAlreadySynced_one:
      'La única bóveda en cadena ({{count}}) ya está en esta billetera.',
    recoverVaultsAlreadySynced_other:
      'Las {{count}} bóvedas en cadena ya están en esta billetera.',
    recoverVaultsNone: 'No se encontraron bóvedas en cadena para esta billetera.',
    vaultPackageFee: 'Comisión estimada de financiación y copia',
    connectSigner: 'Conecta tu billetera hardware.',
    policyPendingTitle: 'Aprobación pendiente en el dispositivo',
    policyPendingMessage:
      'Aprueba o rechaza la solicitud en el dispositivo antes de volver atrás.',
    policyDeclined:
      'Se rechazó la aprobación en el dispositivo. No se envió nada.',
    deviceLocked:
      'Tu billetera hardware está bloqueada. Desbloquéala con tu PIN e inténtalo de nuevo.',
    appNotOpen:
      'Abre la app {{appName}} en tu billetera hardware e inténtalo de nuevo.',
    appOutdated:
      'Actualiza la app {{appName}} de tu billetera hardware a la versión {{minVersion}} o superior e inténtalo de nuevo.',
    wrongDevice:
      'La billetera hardware conectada no coincide con esta billetera. Conecta el dispositivo dueño de esta cuenta.',
    deviceDisconnected:
      'No se pudo comunicar con tu billetera hardware. Revisa la conexión e inténtalo de nuevo.'
  },
  wallet: {
    vaultTab: 'Bóvedas',
    historyTab: 'Historial',
    receive: 'Recibir',
    send: 'Enviar',
    freeze: 'Congelar',
    optionalSetPasswordTitle: 'Proteger Billetera',
    focedSetPasswordTitle: 'Establecer Nueva Contraseña',
    forcedSetPasswordText: `Por favor, establece una nueva contraseña (8-32 caracteres).

Si alguna vez olvidas tu contraseña, puedes recuperar tu billetera usando tu Frase de Recuperación.`,
    optionalSetPasswordText: `Te sugerimos establecer una contraseña para aumentar la seguridad de tu billetera.

Aunque es opcional, una contraseña protege tus activos, especialmente en plataformas donde no se puede usar el cifrado biométrico.`,
    skipOptionalSetPasswordButton: 'No Usar Contraseña',
    setPasswordButton: 'Establecer Contraseña',
    requestPasswordTitle: 'Intoducir Contraseña',
    requestPasswordButton: 'Intoducir Contraseña',
    requestPasswordText: `Por favor, escribe la contraseña de la billetera para continuar.

Si has olvidado la contraseña de tu billetera, puedes crear una nueva usando tu Frase de Recuperación para recuperar el acceso.`,
    advancedOptionsTitle: 'Opciones Avanzadas',
    usePasswordTitle: 'Usar Contraseña',
    biometricEncryptionTitle: 'Seguridad Biométrica',
    passwordProtectionTitle: 'Protección con Contraseña',
    encryptAppDataTitle: 'Cifrar Datos de la App',
    //networkTitle: 'Red',
    //importButton: 'Importar',
    createNonRealBtcButton: 'Crear Billetera de Prueba',
    createRealBtcButton: 'Crear Billetera',
    importNonRealBtcButton: 'Importar Billetera de Prueba',
    importRealBtcButton: 'Importar Billetera',
    testingWalletInfo: 'Esta billetera no usará Bitcoin real.',
    realWalletWarning:
      'Billeteras con Bitcoin real actualmente desaconsejadas.',
    creatingWallet: `⚡ Construyendo tu Billetera Rewind...

¡Organizando bytes y alineando bits. ¡Espera un momento!`,
    biometricsErrorTitle: 'Error Biométrico',
    new: {
      biometricsRequestDeclined: `No pudimos configurar la seguridad biométrica (reconocimiento facial o autenticación de huella digital) para tu billetera.

Esto puede deberse a que no otorgaste los permisos necesarios, o tu dispositivo no es compatible con biometría.`,
      biometricsCurrentlyDisabledNonIOS: `Como la biometría no se puede usar en este dispositivo, las nuevas billeteras usarán seguridad no biométrica por defecto.

Pulsa el botón de abajo para ir a la Configuración de tu dispositivo y asegúrate de que los permisos biométricos estén habilitados para reactivarlos.`,
      biometricsCurrentlyDisabledIOS: `Como la biometría no se puede usar en este dispositivo, las nuevas billeteras usarán seguridad no biométrica por defecto.

Pulsa el botón de abajo para Abrir los Ajustes de tu Dispositivo y activa Face ID o Touch ID (esto puede variar según tu versión de iOS y dispositivo) para reactivarlos.`,
      biometricsHowDisable: `Por favor, inténtalo de nuevo y otorga los permisos necesarios.

Si prefieres no usar biometría, puedes desactivar esta función en "Opciones Avanzadas" durante el proceso de configuración de Nueva Billetera.`,
      openSettingsButton: 'Abrir Ajustes del Dispositivo',
      biometricsReadWriteError: `La implementación biométrica en tu dispositivo tiene problemas.

Esto puede deberse a incompatibilidades con tu dispositivo, actualizaciones recientes en tu configuración biométrica (como agregar una nueva huella digital o actualizar el reconocimiento facial), o fallos repetidos en la autenticación (las biométricas pueden bloquearse durante un par de minutos o hasta que bloquees y desbloquees tu dispositivo con tu PIN/patrón y reinicies la App).

Como no se puede usar la biometría, te recomendamos ajustar el proceso de creación de la billetera. Por favor, desactiva la biometría y selecciona una contraseña en 'Opciones Avanzadas' durante la configuración de Nueva Billetera.`
    },
    existing: {
      biometricsRequestDeclined:
        'Se canceló el acceso a tu billetera. Para continuar, por favor permite la autenticación biométrica cuando se te solicite.',
      biometricsAccessFailureIOS: `Estamos teniendo problemas para acceder a tu billetera debido a problemas con los permisos biométricos.

Esto puede deberse a que los permisos biométricos fueron desactivados o revocados, o debido a fallos repetidos en la autenticación.

Además, actualizar la configuración biométrica de tu dispositivo, como agregar una nueva huella digital o actualizar el reconocimiento facial, puede a veces invalidar las configuraciones anteriores.

Si has deshabilitado el acceso biométrico, toca 'Abrir Ajustes del Dispositivo' a continuación para volver a habilitar Face ID o Touch ID.

Este error también puede ocurrir si la aplicación se reinstala y se restaura con datos antiguos de iCloud de una instalación anterior, ya que la biometría no se incluye. En ese caso, elimina esta billetera.

Si el problema persiste, puedes recrear tu billetera usando tu Frase de Recuperación para recuperar el acceso a tus fondos y bóvedas.`,
      biometricsAccessFailureNonIOS: `Estamos teniendo problemas para acceder a tu billetera debido a problemas con los permisos biométricos.

Esto puede deberse a que los permisos biométricos fueron desactivados o revocados, o debido a fallos repetidos en la autenticación (las biométricas pueden bloquearse durante un par de minutos o hasta que bloquees y desbloquees tu dispositivo con tu PIN/patrón y reinicies la App).

Además, actualizar la configuración biométrica de tu dispositivo, como agregar una nueva huella digital o actualizar el reconocimiento facial, puede a veces invalidar las configuraciones anteriores.

Si has cambiado recientemente alguna configuración biométrica, intenta reactivar la biometría en tu dispositivo o restaurar los permisos de la aplicación.

Este error también puede ocurrir si la aplicación se reinstala y se restaura con datos antiguos de Google Drive de una instalación anterior, ya que la biometría no se incluye. En ese caso, elimina esta billetera.

Si el problema persiste, puedes recrear tu billetera usando tu Frase de Recuperación para recuperar el acceso a tus fondos y bóvedas.`
    },
    errors: {
      //storageTitle: 'Error de Almacenamiento',
      storage: `Hubo un error al leer o escribir en el almacenamiento de tu dispositivo. Este problema puede deberse a datos corruptos, espacio de almacenamiento insuficiente u otros problemas relacionados con el almacenamiento. Ten en cuenta que todos los datos de tu billetera están respaldados de forma segura en formato cifrado en la red P2P de Rewind.

Para resolver este problema, intenta acceder a tu billetera nuevamente. Si el problema persiste, puedes recrear de forma segura tu billetera usando tu Frase Mnemónica de Recuperación. Esto restaurará todos tus datos de forma segura desde los backups.

Si necesitas más ayuda, por favor contacta con el equipo de Soporte de Rewind.`
    },
    vault: {
      hideButton: 'Ocultar',
      rescueButton: 'Rescatar',
      delegateButton: 'Delegar',
      triggerUnfreezeButton: 'Iniciar Descongelación',
      vaultTitle: 'Bóveda {{vaultName}}',
      vaultNamePrefix: 'Bóveda',
      editName: 'Editar nombre',
      nameSaveError: 'No se pudo guardar el nombre de la bóveda.',
      vaultDate: 'Creada el {{date}}',
      actionLabels: {
        createVault: 'Activación de bóveda: {{vaultName}}',
        onChainBackup: 'Backup on-chain: {{vaultName}}',
        initUnfreeze: 'Descongelación: {{vaultName}}',
        rescue: 'Rescate: {{vaultName}}',
        unfreezeOutput: 'Salida de descongelación: {{vaultName}}',
        unfreezeFeeReserve:
          'Reserva para comisión de descongelación: {{vaultName}}',
        unfreezeFeeReserveChange:
          'Cambio tras pago de comisión para descongelar: {{vaultName}}',
        unfreezeFeeBump: 'Pago de comisión para descongelar: {{vaultName}}',
        rescueFeeBump: 'Pago de comisión para rescatar: {{vaultName}}',
        emergencyAddress: 'Dirección de emergencia: {{vaultName}}',
        vaultCreationChange: 'Cambio de bóveda: {{vaultName}}'
      },
      amountFrozen: 'Cantidad Congelada',
      amountBeingUnfrozen: 'Cantidad en Descongelación',
      unfrozenAmount: 'Cantidad Descongelada',
      rescuedAmount: 'Cantidad Rescatada',
      confirming: 'Confirmando',
      pushedTriggerUnconfirmed:
        'Descongelación solicitada el {{triggerPushDate}}.',
      pushedTriggerUnconfirmedWithUnknownDate:
        'Descongelación solicitada recientemente.',
      confirmedTrigger:
        'Cuenta atrás de {{lockTime}} iniciada el {{triggerConfirmedDate}}.',
      triggerWithEstimatedDate:
        'Descongelación estimada para el {{estimatedUnfreezeDate}}.',
      triggerWithEstimatedDateButRescued:
        'Descongelación planeada para el {{plannedUnfreezeButRescuedDate}}.',
      unfrozenDate: 'Descongelada el {{unfrozenDate}}.',
      unfrozenOnNextBlock:
        'La bóveda está virtualmente descongelada. Los fondos podrán ser utilizados en el próximo bloque.',
      timeRemaining: 'Disponible en {{timeRemaining}}',
      untriggeredLockTime: 'Tiempo de Bloqueo: {{timeRemaining}}',
      vaultNotFound:
        'Esta bóveda nunca fue incluida en la blockchain. Las comisiones podrían haber sido muy bajas, podría haber sido reemplazada por otra transacción, o podría haber habido un error de red durante el envío.',
      canBeTriggeredEvenIfVaultUnconfirmed: `La bóveda está pendiente de confirmación final en la blockchain (esto puede tomar unos minutos).
Si pulsas 'Iniciar Descongelación', comenzará un período de espera de {{lockTime}}, después del cual los fondos estarán disponibles.`,
      cannotBeTriggeredBecauseVaultUnconfirmed_TRUC: `La bóveda está pendiente de confirmación final en la blockchain (esto puede tomar unos minutos).
Cuando se confirme, podrás pulsar 'Iniciar Descongelación' para comenzar la cuenta atrás de {{lockTime}}.`,
      // Reserve-copy rules for future edits:
      // - Use "fondos reservados para pagar comisiones de red" in reserve-state messages.
      // - In the temporary fee-wallet intro, "fondos para pagar comisiones de red" is enough.
      // - Use "comisiones de red" in reserve-flow copy; avoid "comisiones de minería" here.
      // - Keep the CTA short: "Añadir fondos". Explain why in the body text.
      // - For parent-only fallback, say "comisión de red que ya lleva incluida" instead of technical jargon.
      cannotBeTriggeredBecauseReserveUnconfirmed_TRUC: `La descongelación todavía no está disponible porque los fondos reservados para pagar comisiones de red siguen esperando confirmación en la blockchain (esto puede tomar unos minutos).
Cuando se confirmen, podrás pulsar 'Iniciar Descongelación' para comenzar la cuenta atrás de {{lockTime}}.`,
      cannotBeRescuedBecauseReserveUnconfirmed_TRUC: `El rescate todavía no está disponible porque los fondos reservados para pagar comisiones de red siguen esperando confirmación en la blockchain (esto puede tomar unos minutos).
Cuando se confirmen, podrás pulsar 'Rescatar'.`,
      canBeTriggered: `Los fondos están congelados de forma segura. Si presionas 'Iniciar Descongelación', comenzará un período de espera de {{lockTime}}, después del cual los fondos estarán disponibles.`,
      rescueUnconfirmed: `Rescate solicitado el {{rescuePushDate}}.`,
      rescueUnconfirmedWithUnknownDate: `Rescate solicitado recientemente.`,
      confirmedRescue: `Rescatada el {{rescuedDate}}.`,
      rescueUnconfirmedEmergencyAddressIntro:
        'Rescate solicitado exitosamente (esperando confirmación). Los fondos están siendo movidos a tu dirección segura ahora mismo:',
      rescueConfirmedEmergencyAddressIntro:
        'La bóveda fue rescatada exitosamente y los fondos fueron movidos a tu dirección segura:',
      unfrozenAndSpent:
        'La bóveda fue descongelada exitosamente. Los fondos descongelados fueron gastados el {{spentAsHotDate}} y ya no están disponibles.',
      unfrozenAndSpentPushed:
        'La bóveda fue descongelada exitosamente. Los fondos descongelados están en proceso de ser gastados en una transacción reciente.',
      unfrozenAndHotBalance:
        'La bóveda fue descongelada exitosamente y ahora forma parte de tu saldo disponible.',
      noFundsTile: 'Sin Fondos Congelados Aún',
      noFundsBody:
        'Mantén tus ahorros seguros congelando en Bóvedas los fondos que no necesitas diariamente.',
      watchtower: {
        permissionTitle: 'Alertas de Bóveda',
        retryButton: 'Reintentar',
        retryingButton: 'Reintentando',
        openSystemPrompt: 'Permitir',
        goToSettings: 'Abrir ajustes',
        apiPending: 'Comprobando el estado del monitoreo de la Bóveda…',
        permissionExplanation: `Rewind necesita permiso para enviarte alertas críticas de seguridad sobre tus Bóvedas.

Recomendamos encarecidamente activarlas.

Si alguien accede a tu Frase de Recuperación (por ejemplo, por robo o pérdida) e intenta desbloquear tus Bóvedas, Rewind podrá alertar *a este dispositivo* al instante. Esto te da una oportunidad crucial para proteger tu Bitcoin antes de que sea demasiado tarde.

Pulsa "Continuar". Después, tu dispositivo te pedirá permiso para permitir las notificaciones.`,
        statusTitle: 'Estado del monitoreo de la Bóveda',
        registered:
          'Esta Bóveda está siendo monitoreada. Recibirás una notificación si se detecta actividad no autorizada.',
        watchtowerServiceError:
          'No se pudo conectar con la Torre de Vigilancia (Watchtower). Verifica tu conexión a internet y asegúrate de que el servicio esté disponible. También puedes probar a seleccionar otra Torre desde los ajustes de la app.',
        registrationFailed:
          'No hemos podido registrar tu Bóveda para el monitoreo. Por favor, comprueba tu conexión a Internet e inténtalo de nuevo en unos minutos.',
        pushTokenFailed:
          'No se ha podido conectar con el servicio de notificaciones de Bóvedas. Por favor, comprueba tu conexión a Internet. Si el problema persiste, inténtalo de nuevo en unos minutos o contacta con el soporte de RewindBitcoin.',
        notGranted:
          'Para activar el monitoreo y recibir alertas, permite las notificaciones cuando se te solicite.',
        systemNotGranted: `Las notificaciones están desactivadas.

Rewind necesita permiso para enviarte alertas críticas de seguridad sobre tus Bóvedas. Pulsa 'Abrir ajustes' abajo para abrir la configuración de notificaciones de tu dispositivo y habilitar las alertas para esta app.

Recibirás un aviso inmediato si alguien accede a tus claves e intenta desbloquear tu Bóveda.`
      },
      cannotAccelerateMaxFee: `Ya estás usando la comisión más alta. No es posible acelerar más.`,
      addReserveFundsButton: 'Añadir fondos',
      accelerateSuccess:
        'Aceleración enviada con éxito. Esperando confirmación.',
      funding: {
        addButton: 'Añadir',
        belowRecommended:
          'Puedes enviar la solicitud con esta comisión, pero podría tardar en confirmarse.',
        insufficient:
          'Los fondos disponibles no alcanzan para pagar la comisión seleccionada.',
        wallet:
          'Activa "{{walletFundsLabel}}" para ayudar a pagar {{feeRate}} sat/vB.',
        receive:
          'Para usar una comisión de {{feeRate}} sat/vB, añade fondos a esta billetera. También puedes bajar la comisión.',
        reserve:
          'Usa una billetera temporal independiente para financiar una comisión de rescate de {{feeRate}} sat/vB.',
        wait: 'Algunos fondos no se pueden usar hasta que sus transacciones se confirmen. Espera la confirmación antes de añadir más fondos.',
        changeUnavailable:
          'No se pudo preparar la dirección de cambio. Comprueba la conexión e inténtalo de nuevo.',
        triggerUnconfirmed:
          'Para enviar el rescate usando fondos adicionales para la comisión, primero debe confirmarse la solicitud de descongelación. Reinténtalo después de la confirmación.'
      },
      triggerUnfreeze: {
        intro: `Estás a punto de iniciar el proceso de desbloqueo de los fondos de tu bóveda, que, llegado el momento, estarán listos para ser gastados.

Esto iniciará la cuenta regresiva de descongelación. Los fondos se desbloquearán y estarán disponibles después de {{timeLockTime}}.`,
        introAccelerate: `LEE CON ATENCIÓN:

"Acelerar" dará prioridad a tu solicitud de descongelación pagando una comisión más alta a los mineros. Tu solicitud original ya está en curso, pero esto puede adelantarla en la cola de confirmación.

Nota: "Acelerar" no reduce el período de bloqueo; sólo ayuda a que el proceso comience antes si una comisión baja lo retrasó.

Seguramente sólo necesitas esperar unos 10 minutos y realmente no necesitas esto. Usa "Acelerar" sólo si esperar ese tiempo (que podría alargarse hasta un par de horas) no es aceptable.`,
        reserveUnconfirmed: `Los fondos reservados para pagar las comisiones de red de esta descongelación siguen esperando la confirmación final en la blockchain.

Espera un poco más y vuelve a intentarlo.`,
        reserveScanError: `Rewind no pudo comprobar los fondos reservados para pagar las comisiones de red de esta descongelación.

Comprueba tu conexión e inténtalo de nuevo.`,
        walletSupplementCheckbox:
          'Primero se usa la reserva para comisiones. Solo se añade saldo de la billetera si hace falta para la comisión elegida.',
        // Mantener corto: aparece en una fila estrecha.
        manualWalletSupplementCheckbox: 'Avanzado: elegir monedas manualmente.',
        pickedWalletSupplementBelowRecommended:
          'Las monedas elegidas cubren esta comisión, pero no la recomendada. Puedes continuar ahora o, en "{{advancedLabel}}", elegir más monedas o usar la selección automática.',
        pickedWalletSupplementUtxosInsufficient: `Las monedas que seleccionaste no alcanzan para pagar esta descongelación.

En "{{advancedLabel}}", selecciona más monedas o usa la selección automática.`,
        walletFundingHint:
          'A tu billetera todavía le faltan al menos {{amount}} de saldo disponible.',
        parentOnlyConfirmation: `Rewind está listo para iniciar la descongelación ahora.`,
        confirmationSpeedLabel: 'Comisión',
        feeSelectorExplanation:
          'Confirma la comisión de minería para iniciar la cuenta regresiva de descongelación.',
        postActionExplanation: `La cuenta regresiva de {{timeLockTime}} comenzará en cuanto se inicie la descongelación.`
      },
      rescue: {
        intro: `Estás a punto de iniciar el rescate de los fondos de tu bóveda. Esto moverá los fondos inmediatamente a tu Dirección de Emergencia preconfigurada:

{{rescueAddress}}

Es probable que esta dirección sea difícil de acceder si seguiste las pautas recomendadas durante la Configuración de la Bóveda. Asegúrate de que, llegado el momento, puedas acceder a ella. Una vez que los fondos sean enviados, esta billetera ya no tendrá acceso a ellos.

Esta acción está diseñada para situaciones extremas, como robo o extorsión, para garantizar la seguridad de tus Bitcoin. Asegúrate de que esta sea una decisión deliberada.`,
        introAccelerate: `LEE CON ATENCIÓN:

"Acelerar" dará prioridad a tu solicitud de rescate aumentando la comisión de los mineros. Tu solicitud original ya está en curso, pero esto puede adelantarla en la cola de confirmación.

Seguramente sólo necesitas esperar unos 10 minutos y realmente no necesitas esto. Usa "Acelerar" sólo si esperar ese tiempo (que podría alargarse hasta un par de horas) no es aceptable.`,
        reserveUnconfirmed: `Los fondos reservados para pagar las comisiones de red de este rescate siguen esperando la confirmación final en la blockchain.

Espera un poco más y vuelve a intentarlo.`,
        reserveScanError: `Rewind no pudo comprobar los fondos reservados para pagar las comisiones de red de este rescate.

Comprueba tu conexión e inténtalo de nuevo.`,
        parentOnlyConfirmation: `Rewind está listo para enviar el rescate ahora.`,
        confirmationSpeedLabel: 'Comisión',
        feeSelectorExplanation:
          'Confirma la comisión de minería de la transacción de rescate para asegurar un procesamiento rápido.',
        postActionExplanation: `Una vez que se confirme la solicitud de rescate, los fondos serán movidos a tu Dirección de Emergencia instantáneamente.`
      },
      addReserve: {
        backToRescue: 'Volver al rescate',
        target: 'Objetivo de financiación: {{feeRate}} sat/vB',
        funded:
          'Los fondos cubren esta comisión. Vuelve al rescate para revisar y confirmar. Siguen siendo necesarias las confirmaciones de la blockchain que correspondan.',
        checkFunds: 'Comprobar fondos',
        triggerTitle: 'Añadir Fondos para la Descongelación',
        rescueTitle: 'Añadir Fondos para el Rescate',
        triggerIntro: `Envía {{amount}} a esta dirección. Rewind la reservará para pagar las comisiones de red de esta descongelación. Lo que no se use volverá a tu billetera.`,
        rescueIntro: `Envía {{amount}} a esta dirección temporal. Rewind la reservará para pagar las comisiones de red de este rescate. Lo que no se use volverá a la billetera temporal para comisiones.`,
        trucConfirmationNote: `Después de enviar fondos aquí, deberás esperar su confirmación. Normalmente tarda unos 10 minutos.`,
        addressLabel: 'Dirección para enviar fondos'
      },
      rescueReserveWallet: {
        leaveTitle: '¿Salir de la billetera de rescate?',
        leaveButton: 'Salir de la billetera',
        leaveWarning:
          'Salir de esta billetera elimina de memoria su billetera temporal de rescate, aunque Rewind siga abierto. Conserva su Frase de Recuperación para importarla de nuevo y recuperar cualquier sobrante. No salgas mientras la necesites para este rescate.',
        modalTitle: 'Billetera Temporal para Comisiones',
        intro_TRUC: `Durante un rescate, Rewind usa una billetera temporal para tener fondos para pagar comisiones de red. Esto se debe a que tu billetera normal debe tratarse como comprometida durante un rescate.

Rewind no guarda esta billetera temporal. Mantén Rewind abierto y permanece en esta billetera hasta que termine el rescate; de lo contrario, necesitarás su Frase de Recuperación para restaurarla.

Después de enviar fondos a esta billetera temporal, espera a que se confirmen. Luego vuelve a intentar el rescate.`,
        intro_NON_TRUC: `Durante un rescate, Rewind usa una billetera temporal para tener fondos para pagar comisiones de red. Esto se debe a que tu billetera normal debe tratarse como comprometida durante un rescate.

Rewind no guarda esta billetera temporal. Mantén Rewind abierto y permanece en esta billetera hasta que termine el rescate; de lo contrario, necesitarás su Frase de Recuperación para restaurarla.

Después de enviar fondos a esta billetera temporal, vuelve a intentar el rescate.`,
        createButton: 'Crear nueva',
        importButton: 'Importar',
        importText: `Introduce la Frase de Recuperación solo si ya creaste una billetera temporal para pagar comisiones en este mismo rescate.

No importes aquí tu billetera normal. Esto es solo para los fondos reservados para pagar comisiones de red durante este rescate.`,
        importConfirmButton: 'Importar billetera para comisiones',
        bip39Proposal: `Esta es la Frase de Recuperación de tu billetera temporal para comisiones. Anótala antes de continuar.`,
        bip39ProposalPart2_TRUC: `Esta frase es tu única copia de seguridad. Rewind no la guarda. Mantén Rewind abierto y permanece en esta billetera hasta que se confirmen los fondos para pagar comisiones de red y termine el rescate.`,
        bip39ProposalPart2_NON_TRUC: `Esta frase es tu única copia de seguridad. Rewind no la guarda. Mantén Rewind abierto y permanece en esta billetera hasta que termine el rescate.`,
        confirmBip39ProposalButton: 'La he anotado',
        created: 'Billetera temporal para comisiones creada.',
        imported: 'Billetera temporal para comisiones importada.'
      },
      delegate: {
        title: 'Archivo de Delegación',
        text: `Estás a punto de generar un archivo de delegación. Este archivo puede ser compartido con una persona de confianza que te pueda ayudar a proteger tus Bitcoin.

En caso de emergencia, la persona delegada puede usar el archivo para enviar tus fondos a la Dirección de Emergencia que especificaste durante la Configuración de la Bóveda. El archivo sólo contiene la información necesaria para hacer esto y no incluye ninguna clave para acceder a tus fondos.

Los delegados deben visitar rewindbitcoin.com y seguir instrucciones sencillas para completar la operación de rescate fácilmente. Los delegados con conocimientos técnicos de Bitcoin pueden leer el archivo y seguir las instrucciones directamente.

Pulsa "Delegar" para generar y compartir el archivo de delegación.`
      },
      help: {
        delegate: {
          title: 'Control Delegado',
          text: `La acción 'Delegar' te permite prepararte con anticipación asignando a una persona de confianza para ayudar durante emergencias.

Si no puedes acceder físicamente a tu billetera debido a circunstancias como incapacitación o coerción, la persona delegada puede asegurar tus fondos moviéndolos a tu Dirección de Emergencia.

El delegado no puede acceder ni gastar los fondos; sólo puede enviar los fondos a la Dirección de Emergencia que especificaste durante la Configuración. El delegado nunca tiene acceso a ninguna de tus claves y sólo maneja transacciones pre-firmadas, lo que hace seguro transferir esta responsabilidad.`
        },
        rescue: {
          title: 'Rescatar Fondos',
          text: `La acción 'Rescatar' te permite mover inmediatamente los fondos de tu bóveda a la Dirección de Emergencia que configuraste durante la Configuración de la Bóveda. Esta acción está diseñada para situaciones extremas, como robo o extorsión, para garantizar la seguridad de tus Bitcoin.

Una vez que se inicia el rescate, los fondos serán enviados a la Dirección de Emergencia y esta billetera ya no tendrá acceso a ellos. Este proceso es irreversible.`
        },
        initUnfreeze: {
          title: 'Iniciar Descongelación',
          text: `La acción 'Iniciar Descongelación' comienza la cuenta regresiva para descongelar tu bóveda. Durante este período de cuenta regresiva, tus fondos permanecen bloqueados y nadie puede acceder a ellos, incluyéndote a ti.

Una vez que termine la cuenta regresiva, tus fondos serán desbloqueados y accesibles.`
        }
      }
    },
    password: {
      validation: {
        tooShort: 'La contraseña debe tener al menos 8 caracteres',
        tooLong: 'La contraseña no puede tener más de 32 caracteres'
      }
    }
  },
  walletHome: {
    faucetStartMsg:
      '¡Espera un momento! Estamos enviándote algunas monedas para empezar. Esto sólo tomará unos segundos.',
    faucetDetectedMsg:
      '¡Genial! Tus monedas de prueba han llegado. ¿Por qué no intentas congelarlas para ver cómo funciona?',
    faucetAddressLabel: 'Monedas de prueba',
    faucetErrorMsg:
      'Ups! Hubo un problema al enviar tus monedas. Pulsa "Recibir" para intentar obtener tus monedas de prueba nuevamente.',
    header: {
      checkNetwork: 'Reintentar',
      checkingNetwork: 'Verificando',
      hotSubTitle: 'Saldo Disponible: Listo para uso inmediato',
      frozenSubTitle: 'Saldo Congelado: Protegido en bóvedas',
      testWalletWarning:
        'Billetera de Prueba: Los precios se muestran como Bitcoin real para mayor realismo pero no tienen valor real.',
      tapeWalletPlusWarning:
        'Las comisiones también son como las reales para mayor realismo.'
    },
    delegateReadme: `Para actuar de forma inmediata, abre este archivo en:
https://rescue.rewindbitcoin.com

Introducción:
Has recibido este archivo porque alguien ha confiado en ti para ayudarle
en caso de acceso no autorizado a una de sus bóvedas, con el objetivo de
proteger sus fondos Bitcoin contra robo o extorsión.
Úsalo con prudencia y verifica la amenaza antes de proceder.

Pasos de Recuperación:
Si existen transacciones no autorizadas que amenazan fondos, este
documento te permite cancelarlas para garantizar su seguridad.

VERIFICA EL ESTADO DEL PROPIETARIO ANTES DE ACTUAR.

Instrucciones de Uso:
1. Recuperación Automatizada:
   Para un proceso simplificado, visita https://rescue.rewindbitcoin.com.

2. Recuperación Manual:
   Este archivo contiene un mapa de transacciones de recuperación. Cada índice
   en este mapa corresponde a un ID de transacción que podría haber iniciado
   un desbloqueo no autorizado. Tu tarea es identificar qué ID de transacción
   inició el proceso de desbloqueo.

   Asociado a cada ID de transacción, encontrarás un conjunto de posibles
   transacciones que pueden cancelar este desbloqueo, revirtiendo el acceso
   no autorizado.

   - Para cancelar manualmente un desbloqueo no autorizado, localiza el ID de
     la transacción inicial, luego selecciona y envía una de las transacciones
     de cancelación proporcionadas usando un explorador de blockchain con una
     comisión adecuada para las condiciones actuales de la red.

   - Recuerda que todos estos pasos pueden gestionarse automáticamente usando
     la herramienta en línea en https://rescue.rewindbitcoin.com, que simplifica
     el proceso de identificación y cancelación.`
  },
  transaction: {
    noTransactionsTitle: 'Aún no hay transacciones',
    noTransactionsBody:
      'Tus transacciones aparecerán aquí una vez que empieces a operar.',
    pushedMinsAgo_zero: 'Confirmando... Enviada hace menos de un minuto',
    pushedMinsAgo_one: 'Confirmando... Enviada hace {{count}} minuto',
    pushedMinsAgo_other: 'Confirmando... Enviada hace {{count}} minutos',
    pushedOnDate: 'Confirmando... Enviada el {{date}}',
    recentlyPushed: 'Confirmando... Enviada recientemente',

    confirmedMinsAgo_zero: 'Hace menos de un minuto',
    confirmedMinsAgo_one: 'Hace {{count}} minuto',
    confirmedMinsAgo_other: 'Hace {{count}} minutos',
    confirmedOnDate: '{{date}}',
    confirmedOnBlock: 'Confirmada en el bloque {{block}}',

    header: {
      vault: 'Creación de Bóveda {{vaultName}}',
      trigger: 'Descongelación de Bóveda {{vaultName}}',
      rescue: 'Rescate de Bóveda {{vaultName}}',
      feePayerTrigger:
        'Pagadora de Comisión de Descongelación de Bóveda {{vaultName}}',
      feePayerRescue: 'Pagadora de Comisión de Rescate de Bóveda {{vaultName}}',
      received: 'Recibido',
      sent: 'Enviado',
      receivedAndSent: 'Recibido y Enviado',
      consolidated: 'Consolidación'
    },
    details: {
      vault: 'Cantidad congelada después de comisiones: {{amount}}.',
      triggerConfirmingRescue:
        'Esta transacción inició la cuenta regresiva de descongelación. Se ha detectado un proceso de rescate y la cuenta regresiva está siendo interrumpida. El rescate aún se está confirmando. Por favor, espera la confirmación final...',
      triggerConfirmedRescue:
        'Esta transacción inició la cuenta regresiva de descongelación, pero fue interrumpida porque los fondos fueron rescatados.',
      triggerWaiting:
        'Esta transacción inició la cuenta regresiva de descongelación, que aún está en progreso. Los fondos, {{amount}} después de esta comisión de transacción, siguen congelados.',
      triggerHotWallet:
        'Esta transacción inició la cuenta regresiva de descongelación. La cuenta regresiva se completó y los fondos, después de comisiones, pasaron a formar parte de tu saldo disponible (caliente).',
      rescued: 'Cantidad rescatada después de comisiones: {{amount}}.',
      rescuedConfirming:
        'Rescatando tu bóveda. La cantidad final rescatada después de comisiones será {{amount}}. Esperando confirmación final...',
      feePayerTrigger:
        'Esta transacción usó fondos reservados para pagar comisiones de red y ayudar a confirmar tu descongelación. La cantidad no utilizada volvió a tu billetera.',
      feePayerTriggerConfirming:
        'Esta transacción está usando fondos reservados para pagar comisiones de red y ayudar a confirmar tu descongelación. Esperando confirmación... La cantidad no utilizada volverá a tu billetera.',
      feePayerRescue:
        'Esta transacción usó fondos reservados para pagar comisiones de red y ayudar a confirmar tu rescate. La cantidad no utilizada volvió a la billetera temporal para comisiones.',
      feePayerRescueConfirming:
        'Esta transacción está usando fondos reservados para pagar comisiones de red y ayudar a confirmar tu rescate. Esperando confirmación... La cantidad no utilizada volverá a la billetera temporal para comisiones.'
    },
    labelPlaceholder: 'Nota privada para esta transacción',
    addPrivateNote: 'Añadir nota privada',
    noteHelpToggle: '¿Qué son las notas?',
    noteHelpHide: 'Ocultar ayuda',
    noteHelp: `Rewind usa el estándar BIP-329 para guardar notas privadas sobre partes de tu billetera, como transacciones, direcciones de recepción y monedas.

Las notas nunca se envían a la blockchain y puedes importarlas o exportarlas para billeteras compatibles.

Usa esta nota para reconocer esta transacción al revisar tu historial.`,
    txId: 'Tx {{txid}}',
    receivingAddressNoteContext: 'Dirección de recepción: {{label}}',
    copyTxIdSuccess: 'ID de transacción copiado.'
  },
  network: {
    testOn: 'Probar en {{networkId}}',
    realBitcoin: 'Usar Bitcoin real',
    testOrRealTitle: 'Bitcoin de Prueba o Real',
    testOrRealSubTitle:
      'Experimenta de forma segura en redes de prueba o procede con Bitcoin real.',
    help: {
      tapeNetworkBrief:
        'Prueba sin riesgo en Tape, la red de prueba propia de Rewind que simula el Bitcoin real. Recibe tokens al crear una billetera y solicita más cuando los necesites.',
      testnetNetworkBrief:
        'Una red pública para pruebas de Bitcoin. Obtener tokens de Testnet puede ser difícil.',
      bitcoinNetworkBrief:
        'La red real de Bitcoin. No recomendada hasta que primero hayas experimentado con redes de prueba, especialmente si aún no tienes experiencia con Bitcoin.',
      regtestNetworkBrief: 'Específica para desarrolladores.'
    }
  },
  help: {
    biometric: `Protegemos tu Frase de Recuperación con el sistema biométrico de tu dispositivo (huella digital o reconocimiento facial) y un coprocesador resistente a manipulaciones integrado en el hardware de tu dispositivo, completamente aislado del procesador principal.

Esto no es sólo un bloqueo de la app. Tu Frase de Recuperación se almacena únicamente como datos cifrados, con su clave de descifrado sellada dentro de ese chip seguro y nunca expuesta.

Cada vez que te autenticas con biometría, el coprocesador seguro descifra tu frase para la app. Sin una huella o reconocimiento facial válidos, los datos permanecen totalmente inaccesibles, incluso si alguien obtiene acceso físico a tu dispositivo.`,
    //Ten en cuenta que si tus datos biométricos cambian (por ejemplo, agregando una nueva huella digital), el sistema invalidará la clave de cifrado, haciendo que la Frase de Recuperación sea ilegible. En estos casos, necesitarás volver a escribir la frase. Esta medida garantiza que sólo tú puedas acceder a tu billetera.`,

    //    password: `Cuando se establece una contraseña, se cifra tu Frase de Recuperación, proporcionando una capa adicional de protección para tu billetera.
    //
    //Cada vez que accedas a la billetera, necesitarás escribir esta contraseña para descifrar la frase.`,
    password: `Cuando está activada, la billetera se protege mediante cifrado con la contraseña que elijas.

Necesitarás introducir esta contraseña cada vez que abras la billetera, garantizando que sólo tú puedas acceder a ella.`,
    passwordWithBiometric: `Si tienes el cifrado biométrico activado, puede que no sea necesaria una contraseña ya que la biometría ya ofrece una seguridad robusta.`,
    encryptAppData: `Esta opción cifra tus datos no mnemónicos, como bóvedas y otros detalles de las transacciones, protegiendo tus patrones de uso y direcciones de una posible exposición, preservando tu anonimato.

Aunque la filtración de estos datos no comprometería tus fondos, cifrarlos asegura que, incluso si son accedidos por partes no autorizadas, nadie podrá discernir cómo usas tu billetera, como son tus hábitos de gasto o con quién realizas transacciones.`,
    network: `Rewind te permite elegir entre diferentes entornos de prueba, así como la red real de Bitcoin (disponible en Opciones Avanzadas).

Si aún no tienes experiencia con las bóvedas de Bitcoin, te recomendamos comenzar con la Red Tape, la red de prueba propia de Rewind. Tape replica la funcionalidad real de Bitcoin y te permite explorar operaciones de envío, recepción y creación de bóvedas de forma segura, con tokens gratuitos para practicar.`
  },
  learnMoreAboutVaults: {
    link: 'Aprende qué son las Bóvedas',
    title: '¿Qué son las Bóvedas?',
    body: `Tu billetera está protegida con una Frase de Recuperación, similar a una contraseña. Si alguien obtiene acceso a esta frase mediante extorsión, robo o por un uso indebido, podrá acceder a tus fondos. Para prevenirlo, Rewind te permite congelar tu dinero en Bóvedas.

Cuando congelas tu dinero, éste permanece bloqueado hasta que elijas descongelarlo. La descongelación no proporciona acceso inmediato. En su lugar, se inicia una cuenta regresiva que te da tiempo para actuar si es necesario.

Supongamos que un atacante accede a tu billetera e intenta descongelar tus fondos para robarlos. Durante la cuenta regresiva, puedes cancelar este intento no autorizado moviendo inmediatamente los fondos a una Dirección de Emergencia. Rewind ofrece un asistente para ayudarte a configurar y asegurar esta dirección de rescate.

Además, puedes delegar la tarea de rescate a una persona de confianza en caso de que te enfrentes a situaciones de extorsión, coacción o quedes incapacitado.

Hay iconos de ayuda y consejos disponibles durante la configuración de la Bóveda para guiarte durante el proceso.`
  },
  vaultSetup: {
    title: 'Configuración de Bóveda',
    fillInAll:
      'Por favor, completa todos los campos anteriores para continuar.',
    coldAddressMissing:
      'Por favor, escribe la Dirección de Emergencia para continuar.',
    intro: 'Asegura los fondos que no necesitas a diario congelándolos.',
    prefilledAddress: 'Pre-rellenada con tu última dirección no utilizada.',
    prefilledAddressHelpTitle: 'Dirección Pre-rellenada',
    prefilledAddressHelp: `La Dirección de Emergencia de tu bóveda más reciente está pre-rellenada para tu comodidad. Así no necesitas mantener un registro de múltiples Frases de Emergencia. Por privacidad, una Dirección de Emergencia no se volverá a usar una vez que haya sido utilizada.

Puedes reemplazar la dirección pre-rellenada o hacer clic en "Crear" para abrir un asistente y generar una nueva Dirección de Emergencia.

Verifica la dirección cuidadosamente para asegurarte de que corresponde a una Frase de Emergencia bajo tu control:
{{coldAddress}}.`,
    somePendingUtxosWarning: `Algunos fondos necesitan confirmación antes de poder usarse para esta bóveda.

Igualmente puedes continuar, pero la configuración omitirá esos fondos. Eso significa que la cantidad máxima que puedes congelar puede ser menor hasta que el resto confirme.

Si recibiste o moviste bitcoin hace poco, el resto normalmente debería quedar disponible en unos 10 minutos.`,
    notEnoughFunds: `<strong>No hay fondos suficientes para crear esta bóveda</strong>

La bóveda más pequeña que Rewind puede crear ahora mismo necesita alrededor de {{minimumRequiredFunds}} en tu billetera.

De eso, {{minimumVaultedAmount}} quedarían congelados en la bóveda. El resto hace falta para guardar un backup y dejar una reserva suficiente para descongelar más adelante.

<strong>Acción Sugerida:</strong> Por favor, agrega unos {{missingFunds}} más y vuelve a intentarlo.`,
    blockedByPendingUtxosNotice: `<strong>Se necesitan más fondos confirmados</strong>

Parte de tus fondos necesitan confirmación antes de poder crear esta bóveda.

<strong>Acción Sugerida:</strong> Espera unos 10 minutos a que confirmen y vuelve a intentarlo. Una vez que esos fondos confirmen, podrán usarse para crear la bóveda.`,
    somePendingUtxosBanner: `<strong>Parte de tus fondos necesitan confirmación</strong>

Puedes continuar con los fondos disponibles, pero algunos fondos pendientes no están incluidos. Estarán disponibles después de confirmarse.`,
    amountLabel: 'Cantidad a Congelar',
    unfreezeReserveLabel: 'Reserva para Descongelar',
    unfreezeReserveHelpTitle: 'Reserva para Descongelar',
    unfreezeReserveHelp: `Cuando en el futuro quieras descongelar esta bóveda, hará falta algo de bitcoin para pagar comisiones de red.

Como hoy nadie sabe cuáles serán esas comisiones, Rewind aparta esta pequeña reserva y la mantiene fuera de tu saldo gastable normal para que no la gastes por accidente.

Después de descongelar la bóveda, la parte de esta reserva que no haya sido necesaria vuelve a ti.`,
    securityLockTimeLabel: 'Tiempo de Bloqueo Anti-robo',
    securityLockTimeDescription: 'Desbloqueo {{blocks}} tras descongelar',
    confirmationSpeedLabel: 'Comisión de minería',
    packageFeeRate: 'Tarifa del paquete',
    lowerFeeRate: `Tus fondos disponibles no pueden crear la bóveda mínima con esta comisión.

Por favor, reduce la comisión o agrega más fondos.`,
    invalidFeeRate: `Por favor, selecciona una comisión válida.`,
    pickedUtxosInsufficient: `Las monedas que seleccionaste no alcanzan para crear esta bóveda con la comisión elegida.

En "{{advancedLabel}}", selecciona más monedas o usa la selección automática. También puedes bajar la comisión.`,
    vaultTransactionFeeLabel: 'Comisión de la Transacción de la Bóveda',
    backupFundingLabel: 'Costo del Backup on-chain',
    totalTakenFromWalletNowLabel: 'Total retirado de tu billetera ahora',
    interrupt: `Hemos detectado cambios en tu billetera mientras configurabas una nueva bóveda.

Por tu seguridad, por favor revisa estos cambios antes de continuar.`
  },
  send: {
    title: 'Enviar Bitcoin',
    notEnoughFunds:
      'Los fondos disponibles no alcanzan para este envío. Añade fondos a tu billetera y vuelve a intentarlo.',
    blockedByPendingUtxos:
      'Parte de tus fondos necesitan confirmación antes de poder crear este envío. Por favor, espera a que confirmen y vuelve a intentarlo.',
    somePendingUtxosTitle: 'Parte de tus fondos necesitan confirmación',
    somePendingUtxosBody:
      'Puedes continuar con los fondos disponibles, pero algunos fondos pendientes no están incluidos. Estarán disponibles después de confirmarse.',
    lowerFeeRate: `No es posible crear la transacción con la comisión seleccionada y tus fondos disponibles.

Por favor, reduce la comisión o agrega más fondos.`,
    invalidFeeRate: `Por favor, selecciona una comisión válida.`,
    pickedUtxosInsufficient: `Las monedas que seleccionaste no alcanzan para crear esta transacción con la comisión elegida.

En "{{advancedLabel}}", selecciona más monedas o usa la selección automática. También puedes bajar la comisión.`,
    amountLabel: 'Cantidad a Enviar',
    confirmationSpeedLabel: 'Comisión de minería',
    txCalculateError:
      'No se pudo crear la transacción. Sincroniza tu billetera e inténtalo de nuevo.',
    txPushError:
      'Problemas de conexión. No estamos seguros si la transacción fue enviada a la blockchain. Actualiza para verificar y si no aparece, inténtalo de nuevo.',
    txSuccess:
      'Tu transacción ha sido creada y enviada exitosamente a la blockchain.',
    confirm: `Tu transacción está lista para ser enviada. Por favor, revisa los siguientes valores antes de proceder:`,
    confirmModalTitle: 'Revisar y Confirmar',
    interrupt: `Hemos detectado cambios en tu billetera mientras preparabas una nueva transacción.

Por tu seguridad, por favor revisa estos cambios antes de continuar.`,
    confirmLabels: {
      miningFee: 'Comisión de minería',
      amountLabel: 'Cantidad',
      recipientAddress: 'Dirección',
      label: 'Nota'
    }
  },
  receive: {
    title: 'Recibir Bitcoin',
    clipboard: '¡Dirección copiada al portapapeles!',
    doneButton: '¡Listo!',
    shareAddress: 'Compartir',
    copyAddress: 'Copiar',
    intro: 'Comparte esta dirección para recibir Bitcoin',
    advancedAddressOptions: 'Opciones avanzadas de dirección',
    addressNoteTitle: 'Nota privada para la dirección',
    addressNoteIntro:
      'Añade una nota para recordar para qué es esta dirección.',
    addAddressNote: 'Añadir nota',
    editAddressNote: 'Editar nota',
    labelPlaceholder: 'Nota privada para esta dirección',
    addressNoteHelp: `Rewind usa el estándar BIP-329 para guardar notas privadas sobre partes de tu billetera, como transacciones, direcciones de recepción y monedas.

Las notas para direcciones te ayudan a recordar para qué es esta dirección de recepción o con quién la compartiste.

Las notas nunca se envían a la blockchain y puedes importarlas o exportarlas para billeteras compatibles.`,
    faucetIntro: '¿Necesitas monedas de prueba?',
    requestTokens: '¡Solicítalas aquí!',
    faucetNote:
      'Las monedas se proporcionan para practicar en la red de prueba {{networkName}}. Estos tokens de prueba no tienen valor real.'
  },
  createVault: {
    intro: `Preparando el resumen de tu bóveda...

A continuación, podrás revisarlo todo antes de activarla.`,
    miningFee: 'Comisión de minería',
    serviceFee: 'Comisión de Bóveda',
    allFees: 'Comisiones',
    timeLock: 'Tiempo de Bloqueo',
    label: 'Nombre de Bóveda',
    editName: 'Editar nombre',
    txLabel: 'Nota para la transacción',
    emergencyAddress: 'Dirección de Emergencia',
    confirmBackupSendVault: `Tu bóveda está lista para ser enviada. Por favor, revisa los siguientes valores antes de proceder:`,
    explainConfirm: `Selecciona 'Enviar' para activar tu bóveda.`,
    onChainBackupCostHelp: `Rewind guarda la información de la bóveda on-chain en un backup encriptado.

Así, si alguna vez necesitas restaurarla, Rewind puede reconstruirlo todo usando solo tu Frase de Recuperación y la blockchain.`,
    zeroVaultTransactionFeeHelp: `Esto no es un error. La transacción de la bóveda puede tener comisión cero.

Rewind hace esto para asegurarse de que el backup on-chain también se mine. La comisión la paga la transacción del backup, que va enlazada a la transacción de la bóveda como hija, así que ambas se crean juntas como un solo paquete.`,
    //    encryptionBackupExplain: `También cifraremos y respaldaremos con un backup la configuración de la bóveda en la red P2P de Rewind para mayor seguridad.
    //
    //Si pierdes este dispositivo, podrás recuperar la bóveda usando tu Frase de Recuperación.
    //
    //Selecciona 'Enviar' para activar tu bóveda.`,
    submittingVault: `Rewind está enviando tu bóveda y el backup on-chain encriptado a la blockchain.

Por favor, mantén la app abierta.`,
    fetchIssues: `Se detectaron problemas de conexión. La bóveda no fue creada. Por favor, verifica tu conexión a Internet e inténtalo de nuevo.

{{message}}`,
    backupScanPending:
      'No se puede crear una bóveda hasta que tu billetera se haya sincronizado completamente. Actualiza la billetera e inténtalo de nuevo.',
    connectivityIssues:
      'Se detectaron problemas de conexión. La bóveda no fue creada. Por favor, verifica tu conexión a Internet e inténtalo de nuevo.',
    vaultBackupError: `Error durante el backup. La bóveda no fue creada. Por favor, verifica tu conexión e inténtalo de nuevo.

{{message}}`,
    vaultPushError: `Problemas de conexión. El backup está completo, pero no estamos seguros si la bóveda fue enviada a la blockchain. Actualiza para verificar y si falta, inténtalo de nuevo.

{{message}}`,
    onChainBackupVerificationError: `Rewind se detuvo antes de enviar la bóveda. El backup on-chain no pudo verificarse, así que no se creó ninguna bóveda. Por favor, inténtalo de nuevo.

{{message}}`,
    vaultSuccess:
      'Tu bóveda ha sido creada y enviada exitosamente a la blockchain.',
    unexpectedError:
      'La bóveda no pudo ser creada debido a un error inesperado. Por favor, inténtalo de nuevo y notifica al equipo de RewindBitcoin sobre el siguiente error: {{message}}.'
  },
  editableSlider: {
    maxValueError: 'El máximo es {{maximumValue}}',
    minValueError: 'El mínimo es {{minimumValue}}',
    invalidValue: 'Valor inválido'
  },
  timeEstimate: {
    minutes_one: '{{formattedCount}} min',
    minutes_other: '{{formattedCount}} mins',
    hours_one: '{{formattedCount}} hora',
    hours_other: '{{formattedCount}} horas',
    days_one: '{{formattedCount}} día',
    days_other: '{{formattedCount}} días'
  },
  feeRate: {
    waitingForRates: 'Cargando el cambio BTC/{{currency}}...',
    waitingForEstimates: 'Cargando estimaciones de comisiones...',
    noConfirmationEstimate: 'No hay estimación de confirmación',
    fee: 'Comisión: {{amount}}',
    confirmationTime: 'Confirmación en ~{{blocks}}',
    mayNotConfirm: 'Podría no confirmarse',
    expressConfirmation: 'Confirmación rápida'
  },
  bip39: {
    validWordsThatDontMatch: 'La Frase de Recuperación no coincide.',
    chooseImport: '¿Quieres importar en su lugar?',
    chooseNew: '¿Necesitas crear una nueva billetera?',
    importWalletSubText:
      'Escribe la Frase de Recuperación que guardaste cuando configuraste tu billetera por primera vez. Esto restaurará el acceso a tu billetera existente y sus fondos.',
    createWalletSubText:
      'Abajo tienes la Frase de Recuperación de tu billetera. Piensa en ella como tu contraseña para la red Bitcoin. Es crucial para acceder a tu billetera si cambias de dispositivo o pierdes/dañas el actual. Escríbela y guárdala en un lugar seguro.',
    segmented12: '12 Palabras',
    segmented24: '24 Palabras',
    invalidErrorMessage:
      'La secuencia de palabras que escribiste no es válida. Por favor, verifica tus palabras en busca de errores.',
    confirmTitle: 'Verificación de Frase',
    confirmText:
      'Vuelve a escribir la Frase para verificarla y garantizar que podrás recuperar la billetera.',
    testingWalletsCanSkip: 'Se puede omitir en billeteras de prueba.'
  },
  amount: {
    //This should not be larger than 10~12 chars. Could also be Max or similar
    maxLabel: 'Máximo'
  },
  units: {
    preferredUnitTitle: 'Unidad Preferida'
  },
  feeInput: {
    autoOptimal: 'Tarifa óptima',
    unavailable: 'No disponible',
    helpTitle: 'Velocidad de Confirmación',
    helpText: `Estás creando una nueva transacción de Bitcoin que necesitará ser procesada por mineros.

Los mineros priorizan transacciones con comisiones más altas debido al espacio limitado en cada bloque.

La comisión que elijas determinará la rapidez con la que tu transacción será procesada, con comisiones más altas resultando en confirmaciones más rápidas.`
  },
  blocksInput: {
    days: 'días',
    blocks: 'bloques',
    coldAddress: {
      helpTitle: 'Protección de Tiempo de Bloqueo',
      helpText: `Imagina un escenario donde alguien obtiene acceso no autorizado a tu billetera e intenta mover tus fondos. El Tiempo de Bloqueo Anti-robo está diseñado para protegerte en tales situaciones.

Cuando creas una Bóveda, tus fondos permanecen bloqueados y nadie puede moverlos. Ni siquiera tú. Si inicias el proceso de descongelación, comienza una cuenta regresiva de Tiempo de Bloqueo. Durante la cuenta regresiva, tus fondos permanecen bloqueados, con una excepción: puedes transferirlos inmediatamente a una Dirección de Emergencia si es necesario.

Por ejemplo, si estableces un tiempo de bloqueo de 7 días, tus fondos permanecerán bloqueados durante ese período después de que comience el proceso de descongelación. Sin embargo, si estás bajo ataque y la descongelación no está autorizada, puedes asegurar tus fondos transfiriéndolos a una Dirección de Emergencia. Si todo es normal y no hay amenaza, tus fondos estarán completamente accesibles una vez que termine la cuenta regresiva, permitiendo transacciones regulares después.`
    }
  },
  addressInput: {
    invalidAddress: 'Dirección {{network}} inválida',
    invalidEmergencyAddress:
      'Dirección de emergencia {{network}} inválida. Tipos compatibles: {{types}}.',
    createNewButton: 'Crear',
    coldAddress: {
      label: 'Dirección de Emergencia',
      textInputPlaceholderWithCreate: 'Dirección Bitcoin',
      createNewModalTitle: 'Dirección de Emergencia',
      intro: `Bienvenido al asistente de creación de la Dirección de Emergencia.

Este proceso configurará una dirección Bitcoin donde tus fondos pueden ser enviados de forma segura en caso de emergencia, como extorsión o robo.

Esta dirección se generará con una nueva Frase de Recuperación. Piensa en ella como la contraseña de la dirección. Guarda esta frase en un lugar muy difícil de acceder, incluso para ti. Mantenla separada de la Frase de Recuperación de tu billetera regular.

Esta dirección será tu última línea de defensa.`,
      bip39Proposal: `Aquí abajo tienes tu Frase de Recuperación de Emergencia. Esta es tu clave para acceder a tus fondos en una emergencia.`,
      bip39ProposalPart2: `Esta frase no será recuperable más adelante ya que no se almacena en la aplicación. Es crucial guardarla ahora.`,
      confirmBip39ProposalButton: 'La he anotado',
      newColdAddressSuccessfullyCreated:
        'Tu nueva Dirección de Emergencia ha sido creada exitosamente.',
      helpTitle: 'Dirección de Emergencia',
      helpText: `Rewind te da unos días para deshacer un robo de claves después de que haya ocurrido. Durante este tiempo de bloqueo, mientras tus fondos están congelados, tienes la opción de mover los fondos a una Dirección de Emergencia Bitcoin. Esta dirección está protegida por una Frase de Recuperación diferente a tu frase regular.

Guarda esta Frase de Recuperación de Emergencia en un lugar extremadamente seguro que no sea fácilmente accesible, incluso para ti. Esto es para asegurar que, en caso de extorsión, no puedas ser forzado a revelarla a los atacantes. Por ejemplo, guárdala en una caja de seguridad en el extranjero, enterrada en un lugar secreto remoto o cédesala a un custodio de confianza.

Puedes usar el asistente pulsando 'Crear' para generar una nueva Dirección de Emergencia o usar una dirección segura existente que ya poseas.`
    },
    recipientAddress: {
      label: 'Dirección del Destinatario',
      textInputPlaceholder: 'Dirección Bitcoin'
    },
    scan: 'Escanear',
    scanQRModalTitle: 'Escanear QR Bitcoin',
    flipCam: 'Cambiar Cámara',
    openSettingsButton: 'Abrir Ajustes del Dispositivo',
    cameraPermissionDenied: `El acceso a la cámara ha sido denegado permanentemente para esta aplicación.

Pulsa el botón de abajo para ir a la configuración de tu dispositivo y habilita manualmente los permisos de cámara para esta aplicación.`,
    requestPermissionRationale: `Necesitamos tu permiso para acceder a la cámara.

La cámara se usa para escanear códigos QR que contienen direcciones Bitcoin.`,
    triggerNativeRequestPermissionButton: 'Permitir Acceso a la Cámara',
    scanQRCall2Action:
      'Alinea el código QR dentro del marco para escanear la dirección Bitcoin.'
  },
  settings: {
    defaultButton: 'Restablecer',
    resetToDefaults: 'Restablecer toda la configuración',
    resetToDefaultsTitle: 'Restablecer Configuración',
    resetToDefaultsConfirm:
      '¿Estás seguro de que deseas restablecer toda la configuración a sus valores predeterminados? Esta acción no se puede deshacer.',
    resetButton: 'Restablecer',
    wallet: {
      name: 'Nombre',
      export: 'Exportar Billetera',
      exportProgress: 'Empaquetando...',
      recoveryPhrase: 'Frase de Recuperación',
      showRecoveryPhrase: 'Mostrar Frase de Recuperación',
      exportInstructions: `Este archivo contiene los descriptores de esta billetera y
sus bóvedas asociadas, cuando corresponda.

Cada bóveda incluye un mapa de transacciones de activación (triggerMap).
En este mapa, cada índice corresponde a una transacción en formato Hex
que puede iniciar el proceso de desbloqueo.

Se proporcionan múltiples transacciones de desbloqueo para cada bóveda,
cada una asociada con una comisión diferente, permitiéndote elegir
según las condiciones actuales de comisiones de la red.
Consulta txMap para detalles específicos sobre las comisiones.

Para cada transacción de desbloqueo, se proporciona un conjunto de
transacciones de rescate. Estas pueden cancelar el desbloqueo y vienen
con diferentes tasas de comisión, ofreciendo flexibilidad para responder
a accesos no autorizados bajo diferentes condiciones de red.
Los detalles sobre estas tasas de comisión también están disponibles en txMap.

Por favor, maneja esta información con cuidado ya que contiene
detalles sensibles cruciales para la seguridad de tus fondos.`,
      delete: 'Eliminar Billetera',
      deleteInfo: `¿Estás seguro de que quieres eliminar esta billetera? Esta acción no se puede deshacer.

Por favor, asegúrate de haber respaldado tu Frase de Recuperación y exportado tu billetera. Si no lo has hecho, perderás el acceso a tus fondos para siempre.

Escribe 'ELIMINAR' abajo para confirmar y proceder con la eliminación.`,
      confirmDelete: 'Confirmar Eliminación',
      deleteClosingNetwork: `Eliminación en progreso...

Finalizando operaciones de red.
Por favor, espera unos momentos hasta que se complete.`,
      deletePlaceholder: 'Escribe ELIMINAR para confirmar',
      deleteText: 'ELIMINAR',
      deleteError: `La eliminación falló. Por favor, inténtalo de nuevo o reinicia la aplicación si el problema persiste.`,
      gapLimitError:
        'El Límite de Exploración (Gap Limit) debe ser un número entero entre 1 y 100.',
      electrumError:
        'URL de Electrum inválida o el servidor está caído. Por favor, verifica la URL e inténtalo de nuevo.',
      esploraError:
        'URL de Esplora inválida o el servidor está caído. Por favor, verifica la URL e inténtalo de nuevo.',
      communityBackupsError:
        'Base de la API de Community Backups no válida. Verifica la URL e inténtalo de nuevo.',
      tapeFeeEstimateOverrideError:
        'La simulación de comisiones de Tape debe ser 0 o un número mayor o igual a 0.1 sat/vB.',
      regtestHostNameFormatError:
        'Formato no válido. Por favor, ingrese sólo un nombre de host o dirección IP sin protocolo (http://, ssl://, etc.), puerto (:8080) o ruta (/api).',
      regtestHttpError:
        'Conexión HTTP de la Regtest no válida. Verifica el nombre del host e inténtalo de nuevo.',
      regtestElectrumError:
        'Conexión Electrum de la Regtest no válida. Verifica el nombre del host e inténtalo de nuevo.',
      watchtowerError:
        'La URL base de la API de la Torre de Vigilancia (Watchtower) no es válida. Verifica la dirección e inténtalo de nuevo.'
    },
    labels: {
      export: 'Exportar Etiquetas',
      import: 'Importar Etiquetas',
      count_one: '{{count}} etiqueta',
      count_other: '{{count}} etiquetas',
      exportFile: 'Exportar Archivo',
      importButton: 'Elegir Archivo BIP-329',
      exportSuccess: 'Etiquetas exportadas.',
      exportError: 'No se pudieron exportar las etiquetas.',
      importError: 'No se pudieron importar las etiquetas.',
      importPartial:
        'Algunos registros de etiquetas se omitieron o no se pudieron importar.',
      importSummary:
        'Registros de etiquetas importados: {{imported}}. Registros no soportados omitidos: {{skipped}}. Conflictos: {{conflicts}}. Errores: {{errors}}.',
      importErrorLine: 'Línea {{line}}: {{message}}',
      importConflictLine: 'Línea {{line}}: registro en conflicto omitido.',
      exportWarning:
        'Las etiquetas pueden revelar contexto privado de tu billetera, como personas, exchanges, direcciones e intención de gasto. Expórtalas solo si sabes dónde las guardarás o enviarás.',
      importWarning:
        'Importar etiquetas añadirá o actualizará metadatos privados de esta billetera en este dispositivo. Elige solo un archivo de etiquetas BIP-329 de una fuente de confianza.'
    },
    general: {
      title: 'General',
      electrumBitcoin: 'Electrum Bitcoin',
      watchtowerApi: 'Torre de Vigilancia (Watchtower)',
      electrumTape: 'Electrum Tape',
      electrumTestnet: 'Electrum Testnet',
      electrumRegtest: 'Electrum Regtest',
      esploraBitcoin: 'Esplora Bitcoin',
      esploraTape: 'Esplora Tape',
      esploraTestnet: 'Esplora Testnet',
      tapeFees: 'Comisiones Tape',
      defaultMainnet: 'Predeterminado (Mainnet)',
      tapeFeeEstimateOverrideHelp: `Tape normalmente usa las comisiones reales de mainnet.

Usa esto para simular comisiones más altas y condiciones extremas de mempool en Tape.`,
      communityBackups: 'Community Backups',
      regtestHostName: 'Host de Regtest',
      vaultMode: 'Modo de Bóveda',
      vaultModeFastDemo: 'Demo Rápida',
      vaultModeRealisticTruc: 'Modo Seguro (TRUC)',
      vaultModeHelp: `"Demo Rápida" es mejor para pruebas rápidas porque evita algunas esperas de confirmación.

"Modo Seguro (TRUC)" protege contra ataques de fee-pinning pero requiere transacciones confirmadas. Es el único modo permitido en la red Bitcoin real. Actívalo cuando quieras simular condiciones lo más parecidas posible al uso real.`,
      gapLimit: 'Límite de Exploración (Gap Limit)',
      currency: 'Moneda',
      language: 'Idioma',
      systemDefault: 'Predeterminado del Sistema',
      languageNames: {
        en: 'English',
        es: 'Español'
      }
    }
  },
  labels: {
    add: 'Añadir nota',
    edit: 'Editar nota',
    saveError: 'No se pudo guardar la nota.'
  },
  addressPicker: {
    title: 'Opciones avanzadas de dirección',
    intro:
      'Para usuarios avanzados. La dirección por defecto es la recomendada salvo que sepas por qué necesitas otro script, cuenta o índice.',
    receiveIntro:
      'Elige la dirección exacta que quieres mostrar para recibir. La dirección por defecto es la recomendada para la mayoría de usuarios.',
    changeIntro:
      'Elige la dirección de cambio exacta para esta transacción. La dirección de cambio por defecto es la recomendada para la mayoría de usuarios.',
    script: 'Script',
    addressType: 'Tipo de dirección',
    external: 'Recibir',
    change: 'Cambio',
    account: 'Cuenta',
    index: 'Índice',
    pathSummary:
      "/ {{script}}: {{purpose}}' / {{coinType}} / Cuenta: {{account}}' / {{changeType}}: {{change}} / #{{index}}",
    coinTypes: {
      bitcoin: "Bitcoin: 0'",
      test: "Test: 1'"
    },
    nextIndex: 'Siguiente sin usar: {{index}}',
    checking: 'Comprobando...',
    used: 'Usada antes',
    unused: 'Sin usar',
    unknown: 'Desconocido',
    invalid: 'Introduce cuenta e índice entre 0 y {{max}}.',
    gapBlocked:
      'Elige un índice hasta {{max}}. Los índices más altos podrían no encontrarse al restaurar la wallet.',
    accountGapBlocked:
      'La cuenta {{account}} está demasiado adelantada. Usa primero la cuenta {{previousAccount}} para que las wallets restauradas puedan encontrar esta cuenta después.',
    previousAccountChecking:
      'Comprobando el historial de la cuenta {{previousAccount}} antes de permitir la cuenta {{account}}.',
    newAccountWarning: 'Esta cuenta todavía no tiene historial.',
    usedWarning: 'Esta dirección ya se ha usado antes.',
    unsupportedSigner:
      'La selección avanzada de dirección aún no está disponible para este firmante.',
    useAddress: 'Usar dirección',
    useReceiveAddress: 'Usar dirección de recepción',
    trackError:
      'La dirección se muestra, pero la wallet no pudo guardarla para futuras actualizaciones del saldo. Abre Opciones avanzadas de dirección y vuelve a elegirla antes de recibir bitcoin.',
    scripts: {
      taproot: 'Taproot',
      nativeSegwit: 'SegWit',
      wrappedSegwit: 'SegWit anidado',
      legacy: 'Legacy'
    }
  },
  coinControl: {
    advanced: 'Avanzado',
    advancedActive: 'Avanzado activo',
    walletFunds: 'Usar saldo de la billetera si hace falta',
    walletFundsEnabled: 'Activado',
    walletFundsOff: 'Desactivado',
    coinsAutomaticStatus: 'Monedas: auto',
    coinsManualStatus: 'Monedas: personalizado',
    changeAutomaticStatus: 'Cambio: auto',
    changeCustomStatus: 'Cambio: personalizado',
    chooseCoins: 'Elegir monedas',
    chooseCoinsIntro:
      'Elige manualmente qué monedas gastar. La selección automática es recomendable para la mayoría.',
    automaticCoins: 'Monedas automáticas',
    useAutomaticCoins: 'Usar monedas automáticas',
    selectedCoins_one: '{{count}} moneda seleccionada',
    selectedCoins_other: '{{count}} monedas seleccionadas',
    changeAddress: 'Dirección de cambio',
    chooseChangeAddress: 'Elegir dirección de cambio',
    editChangeAddress: 'Cambiar',
    changeAddressIntro:
      'Elige a dónde irá el cambio de esta transacción. El cambio automático es lo recomendado.',
    useChangeAddress: 'Usar dirección de cambio',
    customChangeAddress: 'Dirección de cambio personalizada',
    defaultChangeAddress: 'Cambio automático',
    clearChangeAddress: 'Usar cambio automático',
    useDefaults: 'Usar valores por defecto',
    done: 'Listo',
    back: 'Atrás',
    backToAdvancedOptions: 'Volver a opciones avanzadas',
    useSelectedCount: 'Usar selección ({{selectedCount}})',
    discardSelectionChanges: '¿Descartar los cambios de selección de monedas?',
    discardChanges: 'Descartar cambios',
    keepEditing: 'Seguir editando',
    title: 'Opciones avanzadas',
    intro:
      'Controles opcionales para usuarios avanzados. Lo recomendado es usar los valores por defecto.',
    noUtxos: 'No hay UTXOs disponibles para la selección manual.',
    labelPlaceholder: 'Nota privada para esta moneda',
    parentTxLabel: 'Transacción: {{label}}',
    addressNoteContext: 'Dirección: {{label}}',
    outpointId: 'Moneda {{outpoint}}',
    copyOutpointSuccess: 'ID de moneda copiado.',
    originConfirming: 'Confirmando',
    originSubmittedOn: 'Enviada el {{date}}',
    originConfirmedOn: 'Confirmada el {{date}}',
    originConfirmedBlock: 'Confirmada en el bloque {{block}}',
    disabledReasons: {
      unconfirmedAcceleratableOutput:
        'Viene de una transacción sin confirmar que todavía puede acelerarse. Si se acelera, esta salida podría desaparecer. Espera una confirmación.',
      unconfirmedV3Output:
        'Viene de una transacción v3 sin confirmar. Espera una confirmación antes de seleccionarlo.',
      trucRequiresConfirmedInput:
        'Este modo de bóveda solo puede usar fondos confirmados de la billetera. Espera una confirmación antes de seleccionarlo.',
      frozenVaultOutput:
        'Esta salida de bóveda sigue congelada. Estará disponible en aproximadamente {{timeRemaining}}.'
    },
    groups: {
      taproot: 'Taproot',
      nativeSegwit: 'SegWit Nativo',
      wrappedSegwit: 'SegWit Anidado',
      legacy: 'Legacy',
      vault: 'Fondos de Bóveda',
      wallet: 'Fondos de Billetera',
      account: 'Cuenta {{account}}'
    }
  },
  continueButton: 'Continuar',
  imInDangerButton: 'Estoy en Peligro',
  accelerateButton: 'Acelerar',
  loadMoreButton: 'Cargar Más',
  viewButton: 'Ver',
  copyButton: 'Copiar',
  dismissButton: 'Descartar',
  goBack: 'Volver',
  verifyButton: 'Verificar',
  skipButton: 'Omitir',
  confirmButton: 'Confirmar',
  submitButton: 'Enviar',
  saveButton: 'Guardar',
  savingButton: 'Guardando...',
  cancelButton: 'Cancelar',
  closeButton: 'Cerrar',
  understoodButton: 'Entendido',
  tryAgain: 'Intentar de Nuevo',
  learnMore: 'Saber Más.',
  helpButton: 'Ayuda',
  globalError: {
    general: `Ha ocurrido un error inesperado. A continuación encontrarás detalles adicionales que pueden ayudar a identificar el problema. Parte de esta información es técnica y está destinada a desarrolladores. No hay motivo de preocupación inmediata.

Tu billetera debería seguir siendo segura. Por favor, pulsa 'Intentar de Nuevo' para recargar la aplicación. Si el problema persiste, considera restaurar tu billetera usando tu Frase de Recuperación. Tus bóvedas y datos relacionados se recuperarán de los backups comunitarios online.

Para obtener más ayuda o reportar este problema, por favor contacta con el soporte de RewindBitcoin.`
  },
  termsModal: {
    title: 'Aceptar Términos',
    intro:
      'Por favor, lee y acepta los siguientes términos antes de continuar.',
    checkbox1:
      'Entiendo que soy el único responsable de la seguridad y backups de mis billeteras, no Rewind.',
    checkbox2:
      'Entiendo que usar Rewind con fines ilegales va contra nuestros términos.',
    checkbox3:
      'Entiendo que Rewind no es un banco, exchange o institución financiera.',
    checkbox4:
      'Entiendo que si pierdo acceso a mis billeteras, Rewind no es responsable ni puede ayudar.',
    checkbox5_part1: 'He leído y acepto los',
    termsLink: 'Términos de Servicio',
    checkbox5_part2: 'y la',
    privacyLink: 'Política de Privacidad',
    checkbox5_part3: '.',
    agreementNotice: 'Al marcar las casillas, aceptas estos términos.',
    continueButton: 'Entiendo, Continuar'
  }
};
