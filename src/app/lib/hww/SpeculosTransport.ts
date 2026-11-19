// Copyright (C) 2026 Jose-Luis Landabaso - https://rewindbitcoin.com
// Licensed under the GNU GPL v3 or later. See the LICENSE file for details.

import Transport from '@ledgerhq/hw-transport';
import { Platform } from 'react-native';

// 10.0.2.2 is the Android emulator's alias for the host's loopback interface.
const SPECULOS_APDU_URL = 'http://10.0.2.2:5000/apdu';
const REVIEW_TIMEOUT_MS = 120_000;

export default class SpeculosTransport extends Transport {
  private closed = false;
  private controller: AbortController | undefined;

  static override async create() {
    if (
      !__DEV__ ||
      Platform.OS !== 'android' ||
      process.env.EXPO_PUBLIC_REWIND_SPECULOS !== '1'
    )
      throw new Error(
        'Speculos is only available in opted-in Android development builds'
      );

    return new SpeculosTransport();
  }

  override exchange(
    apdu: Buffer,
    { abortTimeoutMs = REVIEW_TIMEOUT_MS }: { abortTimeoutMs?: number } = {}
  ): Promise<Buffer> {
    return this.exchangeAtomicImpl(async () => {
      if (this.closed) throw new Error('Speculos transport is closed');
      const controller = new AbortController();
      this.controller = controller;
      const timeout = setTimeout(() => controller.abort(), abortTimeoutMs);
      try {
        // The Ledger SDK builds the APDU and handles the status word. We only
        // translate the binary exchange to and from the emulator's HTTP API.
        const response = await fetch(SPECULOS_APDU_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: apdu.toString('hex') }),
          signal: controller.signal
        });
        if (!response.ok)
          throw new Error(`Speculos returned HTTP ${response.status}`);
        const { data }: { data?: unknown } = await response.json();
        if (typeof data !== 'string' || !/^(?:[0-9a-f]{2}){2,}$/i.test(data))
          throw new Error('Invalid Speculos APDU response');
        return Buffer.from(data, 'hex');
      } finally {
        clearTimeout(timeout);
        this.controller = undefined;
      }
    });
  }

  override close(): Promise<void> {
    this.closed = true;
    this.controller?.abort();
    return super.close();
  }
}
