import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Palette, Typography } from '../../../Theme';

export default function CodeEditor({ repo, filePath: initialFilePath, currentPath, onBack }: { repo: any, filePath: string, currentPath?: string, onBack: () => void }) {
  const [filePath, setFilePath] = useState(initialFilePath);
  const [content, setContent] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Renaming state
  const [isRenaming, setIsRenaming] = useState(false);
  const [editFileName, setEditFileName] = useState('');
  const renameInputRef = useRef<TextInput>(null);

  useEffect(() => {
    let isMounted = true;
    const loadContent = async () => {
      if (!filePath) {
        if (isMounted) {
          setContent('');
          setLoading(false);
          setTimeout(() => startRename(), 200);
        }
        return;
      }
      try {
        const text = await repo.fs.readFile(repo.dir + '/' + filePath, 'utf8');
        if (isMounted) {
          setContent(text);
        }
      } catch (e) {
        if (isMounted) {
          setContent('');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };
    loadContent();
    return () => { isMounted = false; };
  }, [repo, filePath]);

  const handleSave = async () => {
    if (!filePath) {
      startRename();
      return;
    }
    setSaving(true);
    try {
      await repo.fs.writeFile(repo.dir + '/' + filePath, content, 'utf8');
      // Briefly show saved state via toast in a real app
    } catch (e) {
      console.error(e);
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
    if (!editFileName.trim()) {
      setIsRenaming(false);
      return;
    }
    
    setSaving(true);
    try {
      const parts = filePath ? filePath.split('/') : (currentPath ? currentPath.split('/') : []);
      if (filePath) parts.pop();
      const newPath = parts.length > 0 ? `${parts.join('/')}/${editFileName}` : editFileName;
      
      // If we are actually changing the name and the old file exists, rename it.
      if (newPath !== filePath) {
        try {
          await repo.fs.stat(repo.dir + '/' + filePath);
          await repo.fs.rename(repo.dir + '/' + filePath, repo.dir + '/' + newPath);
        } catch {
          // File might not exist yet if it's a new unsaved file
        }
        setFilePath(newPath);
      }
    } catch (e) {
      console.error('Rename failed:', e);
    } finally {
      setSaving(false);
      setIsRenaming(false);
    }
  };

  return (
    <Animated.View entering={FadeInDown.duration(400)} style={styles.container}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.leftNav}>
          <TouchableOpacity onPress={onBack} style={styles.backBtn}>
            <MaterialCommunityIcons name="arrow-left" size={20} color={Palette.textPrimary} />
          </TouchableOpacity>
          <MaterialCommunityIcons name="file-document-outline" size={20} color={Palette.primary} style={{ marginRight: 8 }} />
          
          {isRenaming ? (
            <TextInput
              ref={renameInputRef}
              style={styles.renameInput}
              value={editFileName}
              onChangeText={setEditFileName}
              onBlur={submitRename}
              onSubmitEditing={submitRename}
              returnKeyType="done"
              selectTextOnFocus
              autoCapitalize="none"
              autoCorrect={false}
            />
          ) : (
            <TouchableOpacity onPress={startRename} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.fileName}>{filePath ? filePath.split('/').pop() : 'Untitled'}</Text>
              <MaterialCommunityIcons name="pencil-outline" size={14} color={Palette.textSecondary} style={{ marginLeft: 6 }} />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity onPress={handleSave} style={styles.saveBtn} disabled={saving}>
          {saving ? (
            <ActivityIndicator size="small" color={Palette.textOnAction} />
          ) : (
            <>
              <MaterialCommunityIcons name="content-save-outline" size={18} color={Palette.textOnAction} style={{ marginRight: 6 }} />
              <Text style={styles.saveBtnText}>Save</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
      
      {/* Editor Area */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.editorWrapper}>
        {loading ? (
          <ActivityIndicator color={Palette.primary} style={{ marginTop: 24 }} />
        ) : (
          <TextInput
            style={styles.textInput}
            multiline
            textAlignVertical="top"
            value={content}
            onChangeText={setContent}
            placeholder="Type your code here..."
            placeholderTextColor={Palette.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
          />
        )}
      </KeyboardAvoidingView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingBottom: 24 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  leftNav: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 12 },
  backBtn: { marginRight: 12, padding: 4, backgroundColor: Palette.surface, borderRadius: 8, borderWidth: 1, borderColor: Palette.border },
  fileName: { color: Palette.textPrimary, fontSize: 16, fontWeight: '600', fontFamily: Typography.mono },
  renameInput: { color: Palette.textPrimary, fontSize: 16, fontWeight: '600', fontFamily: Typography.mono, flex: 1, borderBottomWidth: 1, borderBottomColor: Palette.primary, padding: 0, margin: 0 },
  saveBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: Palette.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  saveBtnText: { color: Palette.textOnAction, fontWeight: '600', fontSize: 14 },
  editorWrapper: { flex: 1, backgroundColor: Palette.surface, borderRadius: 12, borderWidth: 1, borderColor: Palette.border, overflow: 'hidden' },
  textInput: { flex: 1, padding: 16, color: Palette.textPrimary, fontFamily: Typography.mono, fontSize: 13, lineHeight: 20 },
});