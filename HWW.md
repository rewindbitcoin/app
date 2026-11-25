# Rewind2 Hardware Wallet Study

Reviewed on 2026-11-19. This is the phase 1 design, not implemented HWW support.
No physical device has been tested. Source inspection, mock adapters, Speculos
and isolated Core tests are identified separately below.

## Requirements

- Start with one TRUC v3 and P2A profile. Do not downgrade or add a software
  reserve for unverified firmware. Revisit compatibility separately if needed.
  The demo-only fast path stays separate.
- Assume Bitcoin Core 31 or newer for package submission. Require the
  broadcaster to support the actual package flow, not just an Electrum
  protocol version. Keep P2A; a keyed anchor is not the proposed BitBox fix.
- A fresh app plus the primary HWW and blockchain history must recover vaults,
  financial history, pre-signed transactions and usable reserves. No additional
  mnemonic, policy export, app backup or saved registration receipt is required.
  Labels are not required.
- The primary HWW signs backup publication and normal fee children with the
  user's own funds. Rewind derives no auxiliary spending keys. External
  sponsorship is an exceptional recovery option, not a normal dependency.
- Mixed-account input selection is not a HWW requirement. Use one active account
  and compatible policy per operation, with automatic compatible change.
- A separate HWW for the deletable ephemeral key is optional. Its private keys
  must never enter the Rewind app in that mode.
- Rewind2 is unpublished, so experimental Rewind2 paths and formats can change.
  Preserve Rewind1 Community Backup recovery and laddered transaction behavior.

TRUC mitigates important pinning strategies through relay/replacement rules; it
is not a promise of immunity to every attack or guaranteed confirmation time.

## Roles

| Role | Purpose | Lifetime |
| --- | --- | --- |
| Primary HWW | Signs funding, backup publication, fee children and delayed vault spends | Retained |
| Ephemeral signer | Pre-signs trigger and rescue, then loses its private keys | Kept until setup and backup confirm and recovery is verified |
| Rewind app | Builds transactions, encrypts and discovers recovery records and broadcasts signed packages | Reinstallable |

"Secondary HWW" means the optional EPHEMERAL hardware signer. It is not another
reserve wallet. With the current default, this ephemeral signer is generated in
software; hardware generation/signing is an optional stronger creation mode.

Use one derived ephemeral key per vault for both parents. Two transactions still
normally need two hardware signing requests. Never derive the deletable private
key from the retained primary seed: it would remain recoverable.
Resetting a device also does not erase mnemonic or SD-card copies.

## Main Conclusion

Use the same transaction builders, recovery format and UX for every device. Put
transport, xpub export, policy registration and PSBT signing behind the signer
interface. Gate support by model, firmware, platform and the operations needed
for the selected role. Do not branch the vault protocol by vendor.

| Capability | BitBox 9.27.1 | Ledger Bitcoin Testnet 2.6.0 (Speculos) | Jade 1.0.41 |
| --- | --- | --- | --- |
| Export material at the proposed hardened Rewind branch | Source/API permits, with unusual-path confirmation | Uncached export matched a test vector after approval | Source/API permits after authentication |
| Sign v3 transactions | Explicitly rejected | Signed publication, fee-child and delayed-spend fixtures | No v3 exclusion found in reviewed signing path |
| Sign own fee inputs alongside a 0-sat P2A input | Rejected | Signed and mined the fixture | Source supports foreign inputs; exact PSBT untested |
| Publish the backup in v3 | Rejected in v3 | Rejected 200 bytes in one output; signed 200/300 bytes split across outputs | Exact PSBT untested |
| Be the optional ephemeral signer for v3 P2A parents | Rejected: v3 and P2A-output limitations | Exact parents still need testing | Promising source path, but P2A may display as `Unknown Address` |
| Existing descriptors adapter | Present | Present | Not present |

Ledger is the first integration target. Thunder Den is the next reference
signer for the same flow, with Jade after its adapter is available. BitBox is
blocked for now; its firmware is not a dependency for starting.

## Reproducible Rewind Secret

### Recommended common mechanism

Use the Electrum PATTERN with a Rewind-specific fully hardened BIP32 branch.
An illustrative proposed allocation is:

```text
m/1073'/coin_type'/2'
```

This is separate from the existing vault-identity branch `.../0'` and app-data
branch `.../1'`. The final allocation and exact byte-level KDF contract must be
fixed before publication.

```text
material       = compressed_public_key || chain_code
rewindSecret   = HKDF-SHA256(material, Rewind recovery domain and network)
backupKeys     = HKDF-SHA256(rewindSecret, backup domains and vault context)
```

The exported node contains no primary private key. Its public key and chain code
must nevertheless be treated as a SECRET, not as normal public wallet metadata.
A public account xpub cannot be substituted. Do not derive coin addresses from
the source node or put it into logs, watch-only exports or public descriptor
caches. Both installed descriptors `getXpub` helpers cache results publicly, so
this needs a separate sensitive export path.

Normalize key bytes, not xpub/tpub display strings. The result must depend only
on the seed/passphrase and documented path/network/domains, never a device ID,
firmware version, app-generated wallet ID, label or lost policy receipt.

### Why not simply use the Electrum encryption key?

BitBox's `ElectrumEncryptionKey` itself returns an xpub at
`m/4541509'/1112098098'`. Electrum uses its compressed public key as its storage
password. Electrum's generic hardware client follows the same public-export
pattern for devices such as Ledger and Jade. This is not a special private-key
export that the Rewind proposal lacks.

Do not reuse that exact Electrum secret with a public Rewind KDF label: any
application holding the Electrum material could then derive the Rewind backup
keys. A separate hardened branch isolates those applications.

No equivalent general application-secret API was found across all three reviewed
Bitcoin interfaces. Jade has BIP85 entropy export and identity ECDH. BitBox's
BIP39 BIP85 workflow displays words; its host Lightning export is restricted to
that application's account. Ledger's wallet-policy HMAC is a registration receipt
for normal app storage, not an encryption-secret contract. Device-specific
derivations would also complicate restoring the same seed with another brand.

The same hardened-node proposal is supported by the reviewed Ledger and Jade
export APIs, not just BitBox. Physical cross-vendor vectors remain a release gate.

## Hardware-Signed Publication and Fees

Fund the publication budget and reserve through outputs of the setup
transaction. Keep them on deterministically discoverable scripts controlled by
the primary HWW. Select additional compatible confirmed coins from the same
account and return change there. Separate reserve coins per vault avoid tying
multiple activations to one pending child.

Prototype one ordered, versioned recovery record split into zero-value `OP_RETURN`
outputs with up to 80 data bytes each, in one transaction. Authenticate the data
and its ordering and verify reconstruction. Use a shared format, not a
Ledger-specific encoding. Revisit chunking if larger outputs are supported
before the format is frozen.

Give the signer the full previous transaction for the foreign P2A input and
BIP32 derivation metadata for verified change. An anchor `witnessUtxo` and a bare
change script worked for signing in Speculos but prevented useful fee review.

Do not persist the dedicated xpub or `secretoRewind`. Keep normal public account
data separate so address generation and read-only screens work while disconnected.

## Production Transaction and Signing Flow

The default mainnet profile is:

| Transaction | Mainnet version | Signer |
| --- | --- | --- |
| Setup/funding | 3 | Primary HWW |
| Recovery-record publication | 3 | Primary HWW |
| Pre-signed trigger parent | 3 | Independent ephemeral signer |
| Pre-signed rescue parent | 3 | Independent ephemeral signer |
| Trigger/rescue fee child | 3 | Primary HWW |
| Delayed vault spend | 3 | Primary HWW |

Use confirmation boundaries and confirmed reserve funding appropriate to TRUC.
Do not promise a single three-generation trigger/rescue/fee-child package. The
delayed principal spend still requires a policy-compatible primary signer.

Hardware ephemeral mode adds two parent-signing requests during creation. Save
public policies/receipts to avoid repeated work, but recovery must work without
those caches. Device warnings and policy/address verification are still necessary.

### Deferred BitBox v2 Research

These are historical compatibility experiments, not part of the initial
integration. Keep them as evidence if firmware support becomes unavailable.

If only the transactions BitBox signs must be v2, prefer testing v2 setup and
publication, then v3 trigger/rescue and fee children after setup and reserves
confirm. BitBox signs the eventual delayed spend in v2 from confirmed outputs.
This preserves TRUC where the activation/rescue competition matters, with no
extra normal transaction. The unconfirmed setup itself has no TRUC protections.
The current backup reader infers mode from the setup version, so a new record
must encode the activation mode explicitly.

If the entire graph must be v2, there is no TRUC protection. Zero parent fee is
valid at consensus, but relay differs: Core 30.4 rejects a v2 zero-fee parent even
in a fee-paying package; Core 31 accepts it in a qualifying one-parent-one-child
package. Both behaviors were reproduced with 0-sat and 241-sat P2A anchors. Both
versions reject the zero-fee parent alone under the tested settings. The anchor
value and the parent miner fee are distinct.

A fully v2 profile can therefore use a zero-fee P2A trigger with the Core 31
baseline. It is still not TRUC, and a local acceptance result does not guarantee
relay through old/configured peers or mining. Validate the actual broadcast and
propagation path before enabling it. A positive parent fee and non-dust anchor
remain the option for broader relay if needed, but also make the fully signed
parent independently publishable when the node's fee floors allow.

The Core requirement applies to the transaction-package backend. Native
discovery uses Electrum, but `src/app/contexts/WalletContext.tsx` currently sends
packages separately to Esplora `POST /txs/package`. Pointing discovery at an
Electrum server backed by Core 31 does not ensure that the broadcaster uses
Core 31. Check the supported package path, including for a self-hosted setup.

## Fresh-App Recovery and On-Chain Data

Recovery must work with the primary HWW and available blockchain history alone:

1. Export the dedicated material and regenerate the backup cipher keys.
2. Derive the publication locators without knowing lost app counters or policy names.
3. Scan spent as well as unspent address history, under documented index/gap rules.
4. Read/decrypt the on-chain records and reconstruct the vaults and pre-signed parents.
5. Reconstruct public signing policies and register them again only when needed.
6. Scan reserve funding, spending, replacements and surviving change.

The record must preserve non-deterministic information the retained seed cannot
recreate: ephemeral xpub/derivation context, descriptor parameters, timelock and
pre-signed signatures. The existing raw ephemeral pubkey is insufficient to
recreate the xpub-based hardware policy after erasing the ephemeral signer.
Do not store its private seed, even encrypted under the primary recovery secret.

Current `src/app/lib/backup/onchainFormat.ts` and `onchain.ts` need a new Rewind2
format/codec. Encode activation mode explicitly rather than infer it from setup
version. More data can increase backup weight and fees without adding another
publication transaction. When publication spends an unconfirmed TRUC setup, its
complete transaction must fit the 1,000-vB child limit. Check the worst-case new
record, not just the current 188/200-byte payload. Registration receipts are
caches, not required backups.
Main signing keys also need compatible ranged xpub/origin paths instead of relying
on the current fixed `/0'/0` key layout.

Show an explicit **Keep your ephemeral HWW. Do not reset it yet** state. At a
minimum, wait for both setup and publication to confirm on-chain. Re-fetch the
confirmed record and verify that the primary-only recovery path can find,
decrypt and reconstruct the expected policy and both pre-signed transactions
without reading the in-memory draft. Only then show **Safe to reset the
ephemeral HWW**. If publication is missing or recovery validation fails, keep
the device and retry; a broadcast acknowledgement or local check is not enough.

Before any broadcast, have both signed transactions, verify that the backup
reconstructs both parents and durably retain what is needed to retry the same
package. Package submission can partially succeed. If the funding is visible
without its backup, resume publication rather than creating another vault.

The rule is the same for all vaults sharing a disposable device: every one
must pass the gate before reset. Trigger/rescue execution is not itself required
before reset. The proposal does not recover never-recorded drafts or transactions
lost from all mempools.

## Security and Emergency Funding

The current rescue parent commits at least the configured 100 sat/vB, using
15,200 sats under current worst-case sizing. It is paid by reducing the emergency
output, not from a separately drainable reserve UTXO. The TRUC trigger has zero
parent fee and needs its fee-paying child.

Distinguish a leaked pre-signed parent, a leaked recovery secret and a compromised
creation session:

- Access to a fully signed trigger changes the result: with public P2A, someone
  can fund its child independently of the reserve. That can start the timelock
  without user approval. It is not by itself authorization to spend the principal.
- The exported recovery secret gives access to the encrypted pre-signed parents,
  not the primary spending keys. A compromised host can copy it during export,
  even if the app never caches it. Hardware fee approval protects the user's
  fee coins, not against funding a leaked trigger with other coins. Likewise,
  `0 fee` is a relay condition, not authorization.
- A compromised setup is a different threat. A software ephemeral signer can
  expose the actual ephemeral private key during creation. Hardware ephemeral
  mode helps only if the signed transaction and destinations are verified.

Keep on-chain monitoring and independent trigger notifications in the threat
model. An app confirmation alone is not protection from a compromised app.

An independent party can pay extra fees by spending the P2A anchor with its own
confirmed UTXOs. It cannot change the signed parent's emergency output. This is
an optional last resort, not normal operation and not a reason to rely on a thief
to broadcast the trigger. Do not send emergency top-ups to a stolen-seed address;
the independent payer should spend its own inputs directly in the child.

A card-funded service is one possible independent payer. It need not receive the
primary seed or recovery secret, but transaction disclosure, timing, availability,
payment processing and privacy remain concerns. Keep an open handoff to other
payers. Sponsor-only children also need a recoverable exact-outpoint lookup or
unique on-chain hint; the current reserve-input lookup alone will miss them.

### Hardware Fee Approval and Real Trigger Authorization

Ledger signed this shape in Speculos. Jade is still a candidate. Validate the
exact PSBTs and warnings on physical devices before enabling either.

BitBox cannot sign the same PSBT. Making the reserve software+hardware 2-of-2
does not help: the P2A input is still foreign to BitBox. Treat Trezor as unverified
for this exact shape; its documented external-input support has verification and
mode constraints, not a general guarantee. Do not infer exact P2A behavior for
other devices from generic foreign-input or multisig support.

Keep P2A instead of using a keyed anchor as the BitBox workaround. The latter
would lose permissionless trigger sponsorship without reliably preventing
broadcast of a fully signed trigger.

If real trigger authorization becomes a requirement, consider requiring a
fresh hardware signature on the trigger itself. For example, the initial vault
output could require both the ephemeral and primary keys. Store only the
ephemeral trigger signature at setup and require primary approval at activation.
A SegWit trigger's txid can be fixed before adding its final witnesses so rescue
can still be pre-signed. This adds an approval and prevents independent parties
from starting an unapproved trigger without the primary. BitBox cannot sign that
trigger with current P2A outputs. This is a separate design change and not the
chosen way to protect fee coins.

## Transaction Count and UX

With sufficient confirmed reserves and compatible primary inputs:

| Action | Published transactions |
| --- | --- |
| Creation | Setup plus publication: 2 |
| TRUC trigger | Parent plus fee child: 2 |
| Rescue at its committed fee | Parent: 1 |
| Extra rescue acceleration | Parent plus fee child: 2 |
| Compatible delayed spend | 1 |

No normal operation transfers funds into software custody. Larger backup records
increase size and fees, not the expected number of transactions. Add compatible
confirmed coins from the primary account to the same child when needed. If
there are no compatible coins, show what is missing rather than switching signers.

### Phase 1 UX sketches

```text
Add or recover hardware wallet
  Choose device and connect -> Read public account -> Discover from chain
  Result: balances and history viewable while disconnected

Receive (later)
  Offer verification of the actual receive address on the device before sharing it

Create vault
  Review amount, delay, rescue address and fees
  Primary: approve funding (not broadcast yet)
  Ephemeral: pre-sign trigger, then rescue
  Primary: approve backup publication -> Verify both before broadcasting
  Status: Keep the ephemeral signer until backup confirmation and verification
  Result: Backup confirmed and verified -> Safe to reset the ephemeral signer

Activate / bump / rescue
  Review the effective fee -> Primary: approve the fee child when needed
  Rescue at its committed fee: no device request if the signed rescue is available
```

Use a shared approval step that shows the expected role, operation and next
action. A wrong device or rejected signature cannot advance it. Before
broadcast, cancellation means nothing was sent. After a broadcast attempt,
report observed chain or mempool status and retry only the same transactions.
Explain why backup approval may show several zero-value data outputs and why
the P2A anchor is external before asking the user to approve. Signing does not
start the delay; show the remaining delay after trigger confirmation.

Rewind should list supported devices when the user chooses to connect, not at
startup. For Ledger, the native transport lists Android USB devices or scans
for supported BLE devices with the user's permission. Rewind presents that
list and passes the selected device and transport to `descriptors/ledger` to
open the Bitcoin session. Start with Android USB and add BLE once tested. The
wallet and chain discovery do not need to know which transport is in use.

Commit `f2c38a6` preserves the Android address verification and CPFP experiment,
including its buttons and isolated Core fixture. It verified approval and
cancellation, and Core 31 accepted and mined the signed v3 package through
`submitpackage` (the `testmempoolaccept` path rejected its zero-fee parent).
Keep the Speculos transport for tests. **Wallets > Add New > Ledger (Speculos)**
is available only in development builds on Android and the iOS Simulator.
Publish the Speculos HTTP API at `127.0.0.1:25073` on the host. With Docker,
use `-p 127.0.0.1:25073:5000` to keep the internal default port. With a local
Speculos install, use `--api-port 25073`. This avoids the usual conflict with
AirPlay on port 5000 and does not expose the emulator to the LAN.

- Android emulator: Rewind connects to `10.0.2.2:25073`.
- Physical Android: connect the phone over USB and run
  `adb reverse tcp:25073 tcp:25073`. Rewind uses `localhost:25073` on the phone.
- iOS Simulator: Rewind connects to the Mac's `localhost:25073`.

Rewind only connects after **Connect Ledger**. It does not scan for HTTP
devices. The connection has been tested on the Android emulator. Physical
Android and the iOS Simulator still need a run.

The flow reads the public watch-only profile from the Ledger device **silently
(0 on-device prompts)**:

- BIP84 standard account discovery (`m/84'/coin_type'/0'`, `1'`, `2'`... up
  through the first empty account, silent):
  - If only account `0'` has history, onboarding opens it directly with an
    optional **"Choose a different account"** toggle (allowing the user to pick
    `+ New account` if they prefer to keep `0'` separate).
  - If multiple active user accounts exist, onboarding presents an account
    selector showing each account's path and balance. Any account carrying a
    `REW\x01` backup at `/1/0` is shown **disabled** with a *"Rewind Vault
    Reserves (managed automatically)"* badge so it cannot be picked as a hot
    spending account and leaves no confusing numbering gaps.
- BIP48 P2WSH origin (`m/48'/coin_type'/0'/2'`) for vault Miniscript policies (silent).
- Standard BIP84 reserve/backup account (`m/84'/coin_type'/N'`, `N >= 1`,
  typically `1'`, or whichever free account does not collide with the user's
  chosen hot account or existing non-Rewind accounts), with `/0/<i>` for
  per-vault trigger reserves and `/1/<i>` for per-vault on-chain backup outputs
  (`REW\x01`). Because `N <= 99` is a standard BIP84 account:
  - Ledger exports the xpub silently and signs backup publication and P2A CPFP
    children via `DefaultWalletPolicy` with **zero policy registration**.
  - On fresh import (no metadata required), Rewind scans `N = 1, 2, ...` and
    identifies an existing Rewind reserve account deterministically by checking
    whether `/1/0` is spent into a `REW\x01` `OP_RETURN` backup (excluding it
    from normal spendable hot accounts).
  - Unused trigger reserve UTXOs remain automatically discoverable and
    recoverable in any standard BIP84 wallet (Ledger Live, Sparrow, Electrum)
    from the seed alone if the user stops using Rewind.
- Future hardware signers that cannot sign P2A or v3 fee children (such as
  BitBox02 while [bitbox02-firmware#2213](https://github.com/BitBoxSwiss/bitbox02-firmware/issues/2213)
  remains open) can pair with a dedicated auxiliary software wallet that uses
  its own standard BIP84 account `0'` (`m/84'/coin_type'/0'`) through the exact
  same `reserveKeyRoot` derivation, backup, and discovery primitives.
- Vendor-agnostic onboarding and multi-account selection live in
  `src/app/lib/hww/onboarding.ts` (`readHardwareOnboardingProfile`,
  `resolveHardwareOnboardingSelection`, `findDuplicateHardwareAccount`),
  `src/app/components/HardwareWalletSetup.tsx` (with optional `NetworksModal`
  selection and duplicate account detection / direct open of existing wallets),
  and `HardwareSignerBase` in `src/app/lib/wallets.ts`. Device adapters only
  supply `{ getMasterFingerprint, getXpub }`, `buildWalletSigners`, and an
  optional `reserveMode: 'same-device' | 'external-aux'` (`'external-aux'` skips
  allocating an extra reserve account on the hardware device when paired with an
  auxiliary software wallet). `SpeculosWalletSetup.tsx` is a thin dev-only
  wrapper over `HardwareWalletSetup.tsx`.
- Durable pre-broadcast package persistence lives in
  `src/app/lib/hww/pendingVaultPackage.ts` (`broadcastOrResumeVaultPackage` +
  `PENDING_HARDWARE_VAULT_<walletId>`): signed & locally verified hardware vault
  packages are saved before broadcast and survive app restarts, resuming
  partial broadcasts (backup-only or already-broadcast) from `WalletHomeScreen`
  without re-signing duplicate vaults. Both unfreeze CPFP and rescue CPFP
  acceleration delegate signing to `signHardwarePsbt`.
- Public registration receipts (`policyId` + `policyHmac`) are cached on the
  watch-only `Signer` (`ledgerPolicies`) solely for `Rewind Vault` Miniscript
  spends; the recovery secret path `m/1073'/coin_type'/2'` is never cached or
  persisted and is exported in memory only during vault creation or explicit
  fresh-app vault decryption (triggered automatically in the UI only when
  watch-only sync detects unrecovered `REW\x01` backups on-chain).

Balance, history, receiving (with on-device address verification), sending
(including delayed unfrozen vault spends via registered `Rewind Vault`
Miniscript policy), real v3 vault creation with the unified Rewind2
XChaCha20-Poly1305 AEAD on-chain backup (`REW\x01`, single `OP_RETURN` for
software / capable signers at 351 vB worst case, or ordered `<= 80`-byte
`OP_RETURN` outputs for Ledger at 383 vB worst case), P2A trigger/accelerate
CPFP (with full `nonWitnessUtxo` for the P2A anchor), rescue (no device
required for the pre-signed parent), and watch-only detection + fresh-app
on-chain vault recovery are implemented over the transport-agnostic
`src/app/lib/hww/ledger.ts` adapter and `SpeculosTransport` for regtest
development builds. Both software and hardware wallets share the exact same
Rewind2 derivation paths (`m/48'/c'/0'/2'`, standard BIP84 `m/84'/c'/N'` with
`N >= 1` for primary seeds or `0'` for a dedicated auxiliary software wallet,
and `m/1073'/c'/2'`) and encrypted backup format so a seed is portable across
software and hardware wallets while preserving Rewind1 legacy P2P Community
Backup recovery (`m/1073'/c'/0'/<i>` and `m/1073'/c'/1'/0`). For an isolated
regtest backend on a fresh emulator profile, set the existing regtest defaults
before starting Metro:

```sh
REGTEST_HOST_NAME=10.0.2.2 \
LOCAL_REGTEST_ELECTRUM_SERVER_PORT=55101 \
LOCAL_REGTEST_ESPLORA_API_PORT=55102 \
npm run start -- --localhost --clear
```

Use `REGTEST_HOST_NAME=localhost` on the iOS Simulator or on physical Android
with your fixture ports forwarded via `adb reverse`. Saved settings take
precedence over these defaults; use a separate test profile rather than
clearing wallet data.

Vault setup uses the existing fee source for the selected network. When regtest
only reports the relay floor, vault setup uses an explicit slider range based
on the buildable package minimum and does not predict a confirmation time. The
setup and review screens remain vendor-agnostic and delegate device signing
through `src/app/lib/hww/hardwareSigner.ts`. While the device is waiting for a
response during vault creation, Back asks the user to approve or reject on the
device before leaving.

HWW mode can simplify Advanced to one active account, compatible inputs and
automatic same-policy change. Mixed-account transactions are out of scope, not
a reason to delay the normal HWW integration. Different vault policies can also
be restricted to separate operations even if their account number is the same.
This scope decision does not require removing software-wallet Advanced features.

## Confirmed Vendor Limits

### BitBox

Firmware 9.27.1 explicitly accepts new signing transactions only at versions 1/2.
Its protocol requires an owned key in every input; this does not mean owning all
keys in a multisig. Finalizing P2A does not bypass the adapter, SDK and firmware
ownership model. The output protocol also lacks a P2A representation.
Host-only changes cannot remove these restrictions. Auxiliary signing handles
fee children but cannot replace the primary signature on a v3 setup.

### Ledger

The Bitcoin app's OP_RETURN formatter rejects scripts over 83 bytes, including
the current 188/200-byte payloads. The failure reaches `SW_NOT_SUPPORTED`, not
merely display truncation. This remains in release 2.4.2 and inspected `develop`
commit `f010982d3050e02813cd7129bebd68cf2d1f2099`.

Issue #245 and PR #259 concerned multiple pushes within one output and retained
the size limit. [Issue #585](https://github.com/LedgerHQ/app-bitcoin/issues/585)
requests larger outputs. Speculos signed a publication split across multiple
outputs under the existing limit, though the Nano X review shows pages of hex.

### Jade

The reviewed PSBT loop skips foreign inputs and its Bitcoin validation has no
equivalent v3 exclusion. Miniscript registration exists. Current output UI can
show P2A as `Unknown Address`; physical review of the complete flow is required.
Jade also needs a descriptors/React Native transport integration. It documents a
maximum of 16 registered descriptor records; history recovery must not require
registering every historical policy merely to display it.

## Evidence and Remaining Release Gates

Reviewed descriptors 3.2.1, BitBox firmware 9.27.1 and its native driver's Go SDK
revision `54ce69d38ae3`, Ledger Bitcoin 2.4.2 and Jade 1.0.41.

Focused machine-local artifacts, not repository tests or physical-device claims:

- `/tmp/opencode/rewind-ledger-speculos/probe.cjs`: official Nano X Bitcoin Testnet
  2.6.0 CI binary at `f010982d3050e02813cd7129bebd68cf2d1f2099`, using
  `descriptors` 3.2.1 and the Ledger JS client over Speculos. Core 31 confirmed
  the v3 CPFP fixture and v3 publications with 200 and 300 test bytes split
  across three and four outputs (314 and 426 vB). A single 200-byte output was
  rejected. The witness-only CPFP showed no verified fee; including the
  anchor's previous transaction and change derivation showed the exact fee.
  The uncached `m/1073'/1'/2'` export required approval and matched the public
  test vector. With two ranged keys at matching origins, Ledger registered the
  actual Rewind `andor` Miniscript and signed its delayed v3 spend. Core rejected
  it before the relative locktime and confirmed it after. These fixtures do not
  yet exercise the final backup codec or the Android transport. Speculos cannot
  establish physical installation-time path permissions.
- `/tmp/opencode/rewind-hww-compat-probes.cjs`: 12 mock-adapter checks.
- `/tmp/opencode/hww-ledger-opreturn-probe.py`: 10 executions of the actual output
  formatter extracted from release/develop; accepts 80 bytes, rejects 81/188/200.
- `/tmp/opencode/rewind-single-aux-wallet-probe.cjs`: 6 proposal checks for canonical
  derivation, one auxiliary root, both signing roles and recoverable addresses.
- `/tmp/opencode/rewind-external-sponsor-regtest.cjs`: 10 isolated Core 30.4 checks,
  including drained primary reserves and independent TRUC trigger/rescue sponsorship.
- `/tmp/opencode/rewind-v2-funding-truc-regtest.cjs`: six isolated Core 30.4 and mock
  adapter checks for the mixed-version candidate. Activation after confirmed v2
  setup works; the v2 delayed spend with a v3 prevtx reached a mock BitBox only.
- `/tmp/opencode/rewind-v2-zero-fee-regtest.cjs`: four package shapes on each of
  Core 30.4 and 31.0, with the same positive minimum relay fee. v2 zero-fee
  P2A parents were accepted only by 31.0 in the tested packages.

Before enabling mainnet support:

1. Verify identical normalized secret material with the same test seed/passphrase
   on actual devices, including recovery after firmware updates.
2. Test v3 setup and delayed policy spending on the selected primary devices.
3. Test both pre-signed v3 P2A parents on any offered hardware ephemeral device.
4. Restore on a fresh app with no caches/exports/extra words, recovering reserve
   history, surviving change, a completely spent vault and acceleration capability.
5. Validate strict TRUC package/replacement rules and recovery-publication failure
   handling. Do not treat the prior prototypes as a complete security audit.
6. Preserve Rewind1 recovery tests and laddered behavior without replacing its
   historical signature-derived cipher key scheme.
7. Verify direct fee supplements and on-device review. Only reconsider the
   historical BitBox exceptions if the strict profile cannot be supported.

## Primary Sources

- [BitBox signing and version checks](https://github.com/BitBoxSwiss/bitbox02-firmware/blob/firmware/v9.27.1/src/rust/bitbox02-rust/src/hww/api/bitcoin/signtx.rs)
- [BitBox unusual-path xpub export](https://github.com/BitBoxSwiss/bitbox02-firmware/blob/firmware/v9.27.1/src/rust/bitbox02-rust/src/hww/api/bitcoin.rs#L89-L136)
- [BitBox protocol](https://github.com/BitBoxSwiss/bitbox02-firmware/blob/firmware/v9.27.1/messages/btc.proto)
- [BitBox Electrum xpub API](https://github.com/BitBoxSwiss/bitbox02-firmware/blob/firmware/v9.27.1/src/rust/bitbox02-rust/src/hww/api/electrum.rs)
- [Core 30.4 per-transaction relay floor](https://github.com/bitcoin/bitcoin/blob/v30.4/src/validation.cpp#L953-L968) and [Core 31 non-TRUC package relay](https://github.com/bitcoin/bitcoin/blob/v31.0/doc/release-notes.md#L126-L131)
- [TRUC topology and pinning rationale](https://bips.dev/431/)
- [Ledger xpub export](https://github.com/LedgerHQ/app-bitcoin/blob/2.4.2/src/handler/get_extended_pubkey.c)
- [Ledger signing](https://github.com/LedgerHQ/app-bitcoin/blob/2.4.2/src/handler/sign_psbt.c)
- [Ledger output formatter](https://github.com/LedgerHQ/app-bitcoin/blob/2.4.2/src/common/script.c)
- [Ledger OP_RETURN issue #245](https://github.com/LedgerHQ/app-bitcoin/issues/245) and [PR #259](https://github.com/LedgerHQ/app-bitcoin/pull/259/files)
- [Jade xpub export](https://github.com/Blockstream/Jade/blob/1.0.41/main/process/get_xpubs.c)
- [Jade PSBT signing](https://github.com/Blockstream/Jade/blob/1.0.41/main/process/sign_psbt.c) and [API documentation](https://github.com/Blockstream/Jade/blob/1.0.41/docs/index.rst)
- [Trezor input verification](https://docs.trezor.io/trezor-firmware/common/bitcoin-signing.html) and [HWI external-input discussion](https://github.com/bitcoin-core/HWI/issues/551)
- [Electrum generic hardware storage password](https://github.com/spesmilo/electrum/blob/ff273162c8c2d7b92866e39df12c8bb643a9ee41/electrum/hw_wallet/plugin.py#L266-L272)
- [Electrum BitBox storage password](https://github.com/spesmilo/electrum/blob/ff273162c8c2d7b92866e39df12c8bb643a9ee41/electrum/plugins/bitbox02/bitbox02.py#L204-L218)
