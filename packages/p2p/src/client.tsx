/**
 * packages/p2p/src/client.ts
 *
 * Exposes a React hook: useScanSession()
 *
 * Caller:
 *   function ClientScreen() {
 *     const { Scanner, result } = useScanSession();
 *
 *     useEffect(() => {
 *       result.then((r) => {
 *         if (r.success) git.clone({ fs, http, dir, url: r.url });
 *         else handleError(r.error);
 *       });
 *     }, []); // result ref is stable — safe in deps array
 *
 *     return <Scanner />;
 *   }
 *
 * Dependencies:
 *   expo-camera  (SDK 50+)
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';

// ─── Types ────────────────────────────────────────────────────────────────────

export type ScanResult =
  | { success: true; url: string }
  | { success: false; error: 'PERMISSION_DENIED' | 'UNREACHABLE' | 'INVALID_QR' | 'CANCELLED' };

export interface ScanSession {
  /**
   * Stable component reference — safe to render directly.
   * Created once via useMemo inside the hook; will not remount on re-renders.
   */
  Scanner: React.FC;
  /**
   * Stable Promise that resolves exactly once with the final result.
   * Safe to use in a useEffect([]) dependency array.
   */
  result: Promise<ScanResult>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function extractURL(raw: string): string | null {
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  try {
    const p = JSON.parse(raw);
    if (typeof p?.url === 'string') return p.url;
  } catch {}
  return null;
}

async function canReachServer(url: string): Promise<boolean> {
  console.log(`[p2p/client] canReachServer: testing connection to ${url}`);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const base = url.replace(/\.git$/, '');
    const testUrl = `${base}.git/info/refs?service=git-upload-pack`;
    console.log(`[p2p/client] canReachServer: fetching ${testUrl}`);
    const res = await fetch(testUrl, { signal: ctrl.signal });
    console.log(`[p2p/client] canReachServer: response status=${res.status}`);
    return res.status === 200 || res.status === 401;
  } catch (e: any) {
    console.log(`[p2p/client] canReachServer: failed - ${e?.message ?? e}`);
    return false;
  } finally {
    clearTimeout(timer);
  }
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useScanSession(): ScanSession {
  // Stable promise + settler created once per hook mount
  const settleRef = useRef<(r: ScanResult) => void>(null!);
  const resultPromise = useMemo<Promise<ScanResult>>(
    () => new Promise<ScanResult>((res) => { settleRef.current = res; }),
    [], // created once; never changes
  );

  // Scanner component is memoized so its reference never changes across
  // parent re-renders — prevents the camera from unmounting/remounting.
  const Scanner = useMemo<React.FC>(() => {
    // The component is defined here once and captured in the memo.
    const ScannerComponent: React.FC = () => {
      const [permission, requestPermission] = useCameraPermissions();
      const [active, setActive] = useState(true);
      const [status, setStatus] = useState('');

      // Request permission on first render
      useEffect(() => {
        if (!permission) return;
        if (permission.granted) return;
        if (!permission.canAskAgain) {
          settleRef.current({ success: false, error: 'PERMISSION_DENIED' });
          return;
        }
        requestPermission().then((p) => {
          if (!p.granted) settleRef.current({ success: false, error: 'PERMISSION_DENIED' });
        });
      }, [permission]);

      const onScanned = useCallback(async ({ data }: { data: string }) => {
        if (!active) return;
        setActive(false);
        setStatus('Connecting…');
        console.log(`[p2p/client] onScanned: raw data=${data}`);

        const url = extractURL(data);
        if (!url) {
          console.log(`[p2p/client] onScanned: invalid QR code`);
          setStatus('Invalid QR — please scan a GitLane code.');
          setTimeout(() => setActive(true), 2000);
          return;
        }

        console.log(`[p2p/client] onScanned: extracted URL=${url}`);
        const reachable = await canReachServer(url);
        if (!reachable) {
          console.log(`[p2p/client] onScanned: server unreachable`);
          setStatus('Cannot reach host. Ensure you are on the same network.');
          settleRef.current({ success: false, error: 'UNREACHABLE' });
          return;
        }

        console.log(`[p2p/client] onScanned: server reachable, resolving success`);
        settleRef.current({ success: true, url });
      }, [active]);

      const onCancel = useCallback(() => {
        setActive(false);
        settleRef.current({ success: false, error: 'CANCELLED' });
      }, []);

      // Still waiting for permission API response
      if (!permission) {
        return (
          <View style={s.center}>
            <ActivityIndicator color="#fff" size="large" />
          </View>
        );
      }

      if (!permission.granted) {
        return (
          <View style={s.center}>
            <Text style={s.error}>Camera permission denied.</Text>
          </View>
        );
      }

      return (
        <View style={s.container}>
          <CameraView
            style={StyleSheet.absoluteFillObject}
            onBarcodeScanned={active ? onScanned : undefined}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          />
          <View style={s.overlay}>
            <View style={s.finder} />
            <Text style={status ? s.status : s.hint}>
              {status || "Point at the host's QR code"}
            </Text>
          </View>
          <TouchableOpacity style={s.cancel} onPress={onCancel}>
            <Text style={s.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      );
    };

    return ScannerComponent;
  }, []); // empty deps — component reference never changes

  return { Scanner, result: resultPromise };
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container:  { flex: 1, backgroundColor: '#000' },
  center:     { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' },
  overlay:    { flex: 1, justifyContent: 'center', alignItems: 'center' },
  finder:     { width: 220, height: 220, borderWidth: 2, borderColor: '#fff', borderRadius: 10 },
  hint:       { marginTop: 16, color: '#fff', fontSize: 15 },
  status:     { marginTop: 16, color: '#facc15', fontSize: 15, textAlign: 'center', paddingHorizontal: 24 },
  error:      { color: '#f87171', fontSize: 15, textAlign: 'center', padding: 24 },
  cancel:     { position: 'absolute', bottom: 48, alignSelf: 'center', padding: 14, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 8 },
  cancelText: { color: '#fff', fontSize: 16 },
});