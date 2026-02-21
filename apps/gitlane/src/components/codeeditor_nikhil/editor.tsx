import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Palette, Typography } from '../../../Theme';

export default function CodeEditor({ repo, filePath, onBack }: { repo: any, filePath: string, onBack: () => void }) {
  const [content, setContent] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const loadContent = async () => {
      try {
        const text = await repo.fs.readFile(repo.dir + '/' + filePath, 'utf8');
        if (isMounted) {
          setContent(text);
        }
      } catch (e) {
        if (isMounted) {
          setContent('// Start writing code here...');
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

  return (
    <Animated.View entering={FadeInDown.duration(400)} style={styles.container}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.leftNav}>
          <TouchableOpacity onPress={onBack} style={styles.backBtn}>
            <MaterialCommunityIcons name="arrow-left" size={20} color={Palette.textPrimary} />
          </TouchableOpacity>
          <MaterialCommunityIcons name="file-document-outline" size={20} color={Palette.primary} style={{ marginRight: 8 }} />
          <Text style={styles.fileName}>{filePath.split('/').pop()}</Text>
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
  leftNav: { flexDirection: 'row', alignItems: 'center' },
  backBtn: { marginRight: 12, padding: 4, backgroundColor: Palette.surface, borderRadius: 8, borderWidth: 1, borderColor: Palette.border },
  fileName: { color: Palette.textPrimary, fontSize: 16, fontWeight: '600', fontFamily: Typography.mono },
  saveBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: Palette.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  saveBtnText: { color: Palette.textOnAction, fontWeight: '600', fontSize: 14 },
  editorWrapper: { flex: 1, backgroundColor: Palette.surface, borderRadius: 12, borderWidth: 1, borderColor: Palette.border, overflow: 'hidden' },
  textInput: { flex: 1, padding: 16, color: Palette.textPrimary, fontFamily: Typography.mono, fontSize: 13, lineHeight: 20 },
});