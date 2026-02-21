import React, { useState, useEffect, useRef, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator, Alert, useWindowDimensions, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { Palette, Typography } from '../../../Theme';
import { FlashList } from '@shopify/flash-list';
import SyntaxHighlighter from 'react-native-syntax-highlighter';
import { atomOneDark } from 'react-syntax-highlighter/dist/esm/styles/hljs';
import * as Diff from 'diff';
import { add } from '@repo/gitlib';

// Add the mode to props
export default function CodeEditor({ 
  repo, 
  filePath: initialFilePath, 
  currentPath, 
  onBack,
  mode = 'edit', // 'view' | 'edit' | 'diff'
  oldContent = '', // for diff mode
  initialContentOverride,
  onChangeContentOverride,
  hideSaveBtn = false
}: { 
  repo: any, 
  filePath: string, 
  currentPath?: string, 
  onBack: () => void,
  mode?: 'view' | 'edit' | 'diff',
  oldContent?: string,
  initialContentOverride?: string,
  onChangeContentOverride?: (val: string) => void,
  hideSaveBtn?: boolean
}) {
  const [filePath, setFilePath] = useState(initialFilePath);
  const [content, setContent] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { width } = useWindowDimensions();
  
  // Renaming state
  const [isRenaming, setIsRenaming] = useState(false);
  const [editFileName, setEditFileName] = useState('');
  const renameInputRef = useRef<TextInput>(null);

  useEffect(() => {
    let isMounted = true;
    const loadContent = async () => {
      // Use override if provided
      if (initialContentOverride !== undefined) {
        if (isMounted) {
          setContent(initialContentOverride);
          setLoading(false);
        }
        return;
      }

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
  }, [repo, filePath, initialContentOverride]);

  const handleChangeContent = (val: string) => {
    setContent(val);
    if (onChangeContentOverride) {
      onChangeContentOverride(val);
    }
  };

  const handleSave = async () => {
    if (!filePath) {
      startRename();
      return;
    }
    setSaving(true);
    try {
      await repo.fs.writeFile(repo.dir + '/' + filePath, content, 'utf8');
      try {
        await add({ fs: repo.fs, dir: repo.dir, filepath: filePath });
      } catch (e) {
         console.warn("Auto-stage failed", e);
      }
      console.log('Saved', filePath);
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

  // 1. Language Detection from extension
  const getLanguage = (fname: string) => {
    const ext = fname.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'js':
      case 'jsx': return 'javascript';
      case 'ts':
      case 'tsx': return 'typescript';
      case 'json': return 'json';
      case 'md': return 'markdown';
      case 'html': return 'html';
      case 'css': return 'css';
      default: return 'text';
    }
  };
  const language = getLanguage(filePath || '');

  // 2. Virtualization Data
  const renderData = useMemo(() => {
    if (mode === 'diff') {
      // Create an array of Diff chunks
      const diffLines = Diff.diffLines(oldContent, content);
      let lines: any[] = [];
      let oldLineNum = 1;
      let newLineNum = 1;

      diffLines.forEach(part => {
        const splitLines = part.value.split('\n');
        if (splitLines[splitLines.length - 1] === '') {
          splitLines.pop(); 
        }
        splitLines.forEach(l => {
          lines.push({
            text: l,
            type: part.added ? 'added' : part.removed ? 'removed' : 'neutral',
            oldLineNum: part.added ? '' : oldLineNum++,
            newLineNum: part.removed ? '' : newLineNum++,
          });
        });
      });
      return lines;
    } else {
      // view / edit: raw array of lines
      return content.split('\n').map((text, i) => ({ text, type: 'neutral', lineNum: i + 1 }));
    }
  }, [content, oldContent, mode]);

  // Diff item renderer
  const renderDiffItem = ({ item }: { item: any }) => {
    const bg = item.type === 'added' ? '#173620' : item.type === 'removed' ? '#3f171c' : 'transparent';
    const numColor = Palette.textSecondary || '#484f58';
    return (
      <View style={{ flexDirection: 'row', backgroundColor: bg, paddingVertical: 2 }}>
        <Text style={[styles.lineNumberText, { width: 35, textAlign: 'right', paddingRight: 4, color: numColor }]}>{item.oldLineNum}</Text>
        <Text style={[styles.lineNumberText, { width: 35, textAlign: 'right', paddingRight: 4, color: numColor }]}>{item.newLineNum}</Text>
        <Text style={{ color: Palette.textPrimary, fontFamily: Typography.mono, paddingLeft: 10, fontSize: 13, flexShrink: 1 }}>{item.text}</Text>
      </View>
    );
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
            <TouchableOpacity onPress={startRename} style={{ flexDirection: 'row', alignItems: 'center' }} disabled={mode !== 'edit'}>
              <Text style={styles.fileName}>{filePath ? filePath.split('/').pop() : 'Untitled'}</Text>
              {mode === 'edit' && <MaterialCommunityIcons name="pencil-outline" size={14} color={Palette.textSecondary} style={{ marginLeft: 6 }} />}
            </TouchableOpacity>
          )}
        </View>

        {mode === 'edit' && !hideSaveBtn && (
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
        )}
      </View>
      
      {/* Editor Area */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.editorWrapper}>
        {loading ? (
          <ActivityIndicator color={Palette.primary} style={{ marginTop: 24 }} />
        ) : mode === 'diff' ? (
           <FlashList
             data={renderData}
             renderItem={renderDiffItem}
             {...{ estimatedItemSize: 20 } as any}
             contentContainerStyle={{ paddingBottom: 20 }}
             keyExtractor={(_, i) => i.toString()}
           />
        ) : mode === 'view' ? (
           <View style={{ flex: 1, flexDirection: 'row' }}>
              <View style={styles.lineNumbers}>
                <FlashList
                  data={renderData}
                  {...{ estimatedItemSize: 20 } as any}
                  renderItem={({ item }: { item: any }) => <Text style={[styles.lineNumberText, { textAlign: 'right', paddingRight: 8, height: 20 }]}>{item.lineNum}</Text>}
                  showsVerticalScrollIndicator={false}
                  scrollEnabled={false} 
                />
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1, paddingLeft: 10, paddingTop: 10 }}>
                <Animated.View entering={FadeIn}>
                  <SyntaxHighlighter 
                    language={language} 
                    style={atomOneDark}
                    customStyle={styles.syntaxOverride}
                    fontSize={13}
                  >
                    {content}
                  </SyntaxHighlighter>
                </Animated.View>
              </ScrollView>
           </View>
        ) : (
          <View style={{ flex: 1, flexDirection: 'row' }}>
            <View style={styles.lineNumbers}>
               <ScrollView showsVerticalScrollIndicator={false}>
                 {renderData.map((_, i) => <Text key={i} style={[styles.lineNumberText, { textAlign: 'right', paddingRight: 8, paddingBottom: 2 }]}>{i + 1}</Text>)}
               </ScrollView>
            </View>
            <ScrollView horizontal style={{ flex: 1 }}>
              <TextInput
                style={[styles.textInput, { minWidth: Math.max(width * 2, 800) }]}
                multiline
                textAlignVertical="top"
                value={content}
                onChangeText={handleChangeContent}
                placeholder="Type your code here..."
                placeholderTextColor={Palette.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
              />
            </ScrollView>
          </View>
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
  editorWrapper: { flex: 1, backgroundColor: Palette.background, borderRadius: 12, borderWidth: 1, borderColor: Palette.border, overflow: 'hidden' },
  textInput: { flex: 1, padding: 10, color: Palette.textPrimary, fontFamily: Typography.mono, fontSize: 13, lineHeight: 20 },
  lineNumbers: { width: 44, backgroundColor: Palette.surface, paddingTop: 10, borderRightWidth: 1, borderRightColor: Palette.border },
  lineNumberText: { color: Palette.textSecondary || '#484f58', fontSize: 12, fontFamily: Typography.mono, lineHeight: 20 },
  syntaxOverride: { backgroundColor: 'transparent', padding: 0, margin: 0, fontFamily: Typography.mono },
});