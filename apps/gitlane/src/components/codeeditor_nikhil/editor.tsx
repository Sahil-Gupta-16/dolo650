import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ActivityIndicator, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Palette, Typography } from '../../../Theme';
import { add } from '@repo/gitlib';

export default function CodeEditor({
  repo,
  filePath: initialFilePath,
  currentPath,
  onBack,
  mode = 'edit',
  initialContentOverride,
  onChangeContentOverride,
  hideSaveBtn = false
}: {
  repo: any,
  filePath: string,
  currentPath?: string,
  onBack: () => void,
  mode?: 'view' | 'edit' | 'diff',
  initialContentOverride?: string,
  onChangeContentOverride?: (val: string) => void,
  hideSaveBtn?: boolean
}) {
  const [filePath, setFilePath] = useState(initialFilePath);
  const [content, setContent] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const webViewRef = useRef<WebView>(null);
  const initialContentRef = useRef<string>('');

  // Renaming state
  const [isRenaming, setIsRenaming] = useState(false);
  const [editFileName, setEditFileName] = useState('');
  const renameInputRef = useRef<TextInput>(null);

  useEffect(() => {
    loadContent();
  }, [repo, filePath]);

  const loadContent = async () => {
    if (initialContentOverride !== undefined) {
      initialContentRef.current = initialContentOverride;
      setContent(initialContentOverride);
      setLoading(false);
      return;
    }

    try {
      // Read file from local device storage [cite: 153]
      const text = await repo.fs.readFile(`${repo.dir}/${filePath}`, 'utf8');
      initialContentRef.current = text;
      setContent(text);
    } catch (e) {
      initialContentRef.current = '';
      setContent('');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!filePath) return;
    setSaving(true);
    try {
      // 1. Write to local file system
      await repo.fs.writeFile(`${repo.dir}/${filePath}`, content, 'utf8');

      Alert.alert("Success", "File saved successfully.");
    } catch (e: any) {
      Alert.alert('Save Failed', e.message);
    } finally {
      setSaving(false);
    }
  };

  const startRename = () => {
    setEditFileName(filePath ? filePath.split('/').pop() || '' : '');
    setIsRenaming(true);
    setTimeout(() => renameInputRef.current?.focus(), 100);
  };

  const submitRename = async () => {
    if (!editFileName.trim() || editFileName === filePath.split('/').pop()) {
      setIsRenaming(false);
      return;
    }
    setSaving(true);
    try {
      const parts = filePath.split('/');
      parts.pop();
      const newPath = parts.length > 0 ? `${parts.join('/')}/${editFileName}` : editFileName;
      await repo.fs.rename(`${repo.dir}/${filePath}`, `${repo.dir}/${newPath}`);
      setFilePath(newPath);
    } catch (e) {
      console.error('Rename failed:', e);
    } finally {
      setSaving(false);
      setIsRenaming(false);
    }
  };

  const getLanguage = (fname: string) => {
    const ext = fname.split('.').pop()?.toLowerCase() || '';
    const map: Record<string, string> = { js: 'javascript', ts: 'javascript', json: 'application/json', md: 'markdown', html: 'htmlmixed', css: 'css' };
    return map[ext] || 'javascript';
  };

  // FULLY EDITABLE CODEMIRROR BRIDGE
  const webviewSource = React.useMemo(() => {
    if (loading) return { html: '' };
    const safeContent = initialContentRef.current.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$/g, '\\$');
    return {
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
            <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.2/codemirror.min.css">
            <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.2/theme/material-ocean.min.css">
            <script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.2/codemirror.min.js"></script>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.2/mode/javascript/javascript.min.js"></script>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.2/mode/css/css.min.js"></script>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.2/mode/markdown/markdown.min.js"></script>
            <style>
              body, html { margin: 0; padding: 0; height: 100%; background: ${Palette.background}; overflow: hidden; }
              .CodeMirror { height: 100vh; font-family: ${Typography.mono}; font-size: 14px; background: transparent !important; }
              .CodeMirror-gutters { background: ${Palette.surface} !important; border-right: 1px solid ${Palette.border}; }
              .CodeMirror-linenumber { color: ${Palette.textSecondary}; padding: 0 8px; }
              .CodeMirror-cursor { border-left: 2px solid ${Palette.primary} !important; }
            </style>
          </head>
          <body>
            <textarea id="editor"></textarea>
            <script>
              var editor = CodeMirror.fromTextArea(document.getElementById('editor'), {
                lineNumbers: true,
                theme: 'material-ocean',
                mode: '${getLanguage(filePath)}',
                lineWrapping: true,
                viewportMargin: Infinity,
                readOnly: ${mode === 'view' ? 'true' : 'false'},
                extraKeys: {"Tab": function(cm) { cm.replaceSelection("  ", "end"); }}
              });

              // Set content safely handling backticks and symbols
              editor.setValue(\`${safeContent}\`);
              
              // TWO-WAY SYNC: Send data back to React Native on every change
              editor.on('change', (cm) => {
                window.ReactNativeWebView.postMessage(cm.getValue());
              });
            </script>
          </body>
        </html>
      `
    };
  }, [loading, filePath, mode]);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Animated.View entering={FadeInDown.duration(400)} style={styles.container}>
        {/* 1. Header Logic (Rename, Back, Save) */}
        <View style={styles.headerRow}>
          <View style={styles.leftNav}>
            <TouchableOpacity onPress={onBack} style={styles.backBtn}>
              <MaterialCommunityIcons name="arrow-left" size={20} color={Palette.textPrimary} />
            </TouchableOpacity>
            <MaterialCommunityIcons name="file-code-outline" size={20} color={Palette.primary} style={{ marginRight: 8 }} />

            {isRenaming ? (
              <TextInput
                ref={renameInputRef}
                style={styles.renameInput}
                value={editFileName}
                onChangeText={setEditFileName}
                onBlur={submitRename}
                onSubmitEditing={submitRename}
                autoCapitalize="none"
                autoCorrect={false}
              />
            ) : (
              <TouchableOpacity onPress={startRename} style={styles.fileLabel} disabled={mode !== 'edit'}>
                <Text style={styles.fileName}>{filePath ? filePath.split('/').pop() : 'Untitled'}</Text>
                {mode === 'edit' && <MaterialCommunityIcons name="pencil-outline" size={14} color={Palette.textSecondary} style={{ marginLeft: 6 }} />}
              </TouchableOpacity>
            )}
          </View>

          {mode === 'edit' && !hideSaveBtn && (
            <TouchableOpacity onPress={handleSave} style={styles.saveBtn} disabled={saving}>
              {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.saveBtnText}>Save</Text>}
            </TouchableOpacity>
          )}
        </View>

        {/* 2. Editable CodeMirror Area */}
        <View style={styles.editorWrapper}>
          {loading ? (
            <ActivityIndicator color={Palette.primary} style={{ marginTop: 40 }} />
          ) : (
            <WebView
              ref={webViewRef}
              originWhitelist={['*']}
              source={webviewSource}
              onMessage={(event) => {
                const newContent = event.nativeEvent.data;
                setContent(newContent);
                if (onChangeContentOverride) {
                  onChangeContentOverride(newContent);
                }
              }}
              style={{ backgroundColor: Palette.background }}
              scrollEnabled={false}
              hideKeyboardAccessoryView={true}
              javaScriptEnabled={true}
            />
          )}
        </View>

        {/* 3. IDE Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>{getLanguage(filePath).toUpperCase()}  •  {mode.toUpperCase()} MODE</Text>
        </View>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.background },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
    backgroundColor: Palette.surface
  },
  leftNav: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  backBtn: { marginRight: 12 },
  fileLabel: { flexDirection: 'row', alignItems: 'center' },
  fileName: { color: Palette.textPrimary, fontSize: 15, fontWeight: '700', fontFamily: Typography.mono },
  renameInput: { color: Palette.primary, fontSize: 15, fontWeight: '700', fontFamily: Typography.mono, flex: 1, padding: 0 },
  saveBtn: { backgroundColor: Palette.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  editorWrapper: { flex: 1, overflow: 'hidden' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 6,
    backgroundColor: Palette.surface,
    borderTopWidth: 1,
    borderTopColor: Palette.border
  },
  footerText: { color: Palette.textSecondary, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
});