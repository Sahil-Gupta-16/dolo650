import { Buffer } from 'buffer';
(global as any).Buffer = Buffer;
import React, { useState } from 'react';
import { View, Text, Button, StyleSheet, ActivityIndicator } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { startHosting } from '../../../../../packages/p2p/src';

export default function P2PTestDashboard() {
  const [mode, setMode] = useState<'idle' | 'host' | 'client'>('idle');
  const [log, setLog] = useState<string>('System Idle');
  const [hostUrl, setHostUrl] = useState<string | null>(null);
  const [activeScan, setActiveScan] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  // ─── HOST MODE ──────────────────────────────────────────────────────────
  const handleStartHost = async () => {
    setMode('host');
    setLog('Starting TCP Server...');
    try {
      // Pass an empty dummy object for fs during this UI test. 
      // The server will bind to the port, but will crash if a client actually
      // attempts to fetch packfiles before isomorphic-git is properly wired.
      const dummyFs = {}; 
      const { url, hotspotNote } = await startHosting(dummyFs, '/dummy/dir', 'test-repo');
      
      setHostUrl(url);
      setLog(`Hosting at:\n${url}\n\n${hotspotNote || 'Connected to Local Network'}`);
    } catch (error: any) {
      setLog(`Host Error: ${error.message}`);
      setMode('idle');
    }
  };

  // ─── CLIENT MODE ────────────────────────────────────────────────────────
  const handleStartClient = async () => {
    if (!permission?.granted) {
      const { granted } = await requestPermission();
      if (!granted) {
        setLog('Camera permission denied.');
        return;
      }
    }
    setMode('client');
    setActiveScan(true);
    setLog('Scanning for GitLane QR...');
  };

  const handleBarCodeScanned = ({ data }: { data: string }) => {
    if (!activeScan) return;
    setActiveScan(false);
    setMode('idle');
    // In your final app, this URL gets passed directly to isomorphic-git clone()
    setLog(`✅ Scanned URL: ${data}\n\nReady to trigger git.clone()!`);
  };

  // ─── RENDER ─────────────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      <Text style={styles.logText}>{log}</Text>

      {/* IDLE VIEW */}
      {mode === 'idle' && (
        <View style={styles.buttonRow}>
          <Button title="1. Start Host" onPress={handleStartHost} color="#2563eb" />
          <View style={{ width: 20 }} />
          <Button title="2. Start Client" onPress={handleStartClient} color="#16a34a" />
        </View>
      )}

      {/* HOST VIEW */}
      {mode === 'host' && (
        <View style={styles.center}>
          {hostUrl ? (
            <View style={styles.qrWrapper}>
              <QRCode value={hostUrl} size={200} />
              <Text style={styles.hint}>Scan this on Device B</Text>
            </View>
          ) : (
            <ActivityIndicator size="large" color="#fff" />
          )}
          <View style={{ marginTop: 40 }}>
            <Button title="Stop Hosting" onPress={() => { setMode('idle'); setHostUrl(null); setLog('Host stopped.'); }} color="#dc2626" />
          </View>
        </View>
      )}

      {/* CLIENT VIEW */}
      {mode === 'client' && (
        <View style={styles.cameraWrapper}>
          <CameraView 
            style={StyleSheet.absoluteFillObject}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={activeScan ? handleBarCodeScanned : undefined}
          />
          <View style={styles.overlay}>
            <View style={styles.finder} />
          </View>
          <View style={styles.cancelButton}>
            <Button title="Cancel Scan" onPress={() => { setMode('idle'); setActiveScan(false); setLog('Scan cancelled.'); }} color="#dc2626" />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#000', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  logText: { color: '#0f0', fontFamily: 'monospace', marginBottom: 40, textAlign: 'center', minHeight: 60 },
  buttonRow: { flexDirection: 'row', justifyContent: 'center' },
  qrWrapper: { padding: 20, backgroundColor: '#fff', borderRadius: 10, alignItems: 'center' },
  hint: { marginTop: 15, color: '#000', fontWeight: 'bold' },
  cameraWrapper: { flex: 1, borderRadius: 10, overflow: 'hidden' },
  overlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
  finder: { width: 250, height: 250, borderWidth: 2, borderColor: '#fff', borderRadius: 10 },
  cancelButton: { position: 'absolute', bottom: 40, alignSelf: 'center' }
});