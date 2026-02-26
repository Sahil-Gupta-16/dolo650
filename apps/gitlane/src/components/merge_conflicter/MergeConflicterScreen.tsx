import React, { useState, useMemo } from 'react';
import { View, StyleSheet, ScrollView, Text, TouchableOpacity, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Palette } from '../../../Theme';

import { PremiumHeader } from './components/PremiumHeader';
import { BranchSelector } from './components/BranchSelector';
import { FileTabs } from './components/FileTabs';
import { ConflictCard } from './components/ConflictCard';
import { ResultPreview } from './components/ResultPreview';
import { StickyFooter } from './components/StickyFooter';

import { ConflictFile, ConflictStatus } from './types';
import MOCK_DATA from './mock-conflicts.json';

const CURRENT_BRANCH = 'main';

export default function MergeConflicterScreen({ onBack }: { onBack?: () => void }) {
    const insets = useSafeAreaInsets();
    const [files, setFiles] = useState<ConflictFile[]>(MOCK_DATA as ConflictFile[]);
    const [activeFileIndex, setActiveFileIndex] = useState(0);
    const [activeBlockIndex, setActiveBlockIndex] = useState(0);
    const [incomingBranch, setIncomingBranch] = useState('feature/login');

    const currentFile = files[activeFileIndex];
    const currentBlock = currentFile.blocks[activeBlockIndex];

    const handleResolve = (status: ConflictStatus) => {
        const updatedFiles = files.map((f, fi) => ({
            ...f,
            blocks: f.blocks.map((b, bi) =>
                fi === activeFileIndex && bi === activeBlockIndex ? { ...b, status } : b
            ),
        }));
        setFiles(updatedFiles);

        // Auto-advance logic
        const nextIdx = currentFile.blocks.findIndex((b, i) => i > activeBlockIndex && b.status === 'unresolved');
        if (nextIdx !== -1) {
            setActiveBlockIndex(nextIdx);
        } else {
            // Check next files
            const nextFileIdx = files.findIndex((f, i) => i > activeFileIndex && f.blocks.some(b => b.status === 'unresolved'));
            if (nextFileIdx !== -1) {
                setActiveFileIndex(nextFileIdx);
                setActiveBlockIndex(files[nextFileIdx].blocks.findIndex(b => b.status === 'unresolved'));
            }
        }
    };

    const goToNextBlock = () => {
        if (activeBlockIndex < currentFile.blocks.length - 1) {
            setActiveBlockIndex(activeBlockIndex + 1);
        } else if (activeFileIndex < files.length - 1) {
            setActiveFileIndex(activeFileIndex + 1);
            setActiveBlockIndex(0);
        }
    };

    const goToPrevBlock = () => {
        if (activeBlockIndex > 0) {
            setActiveBlockIndex(activeBlockIndex - 1);
        } else if (activeFileIndex > 0) {
            const prevFileIdx = activeFileIndex - 1;
            setActiveFileIndex(prevFileIdx);
            setActiveBlockIndex(files[prevFileIdx].blocks.length - 1);
        }
    };

    const mergedOutput = useMemo(() => {
        return currentFile.blocks.map(b => {
            if (b.status === 'ours') return `// [Kept Ours]\n${b.ours}`;
            if (b.status === 'theirs') return `// [Kept Theirs]\n${b.theirs}`;
            if (b.status === 'both') return `// [Kept Both]\n${b.ours}\n${b.theirs}`;
            return `<<<< ${CURRENT_BRANCH}\n${b.ours}\n====\n${b.theirs}\n>>>> ${incomingBranch}`;
        }).join('\n\n');
    }, [currentFile, incomingBranch]);

    const unresolvedCount = files.reduce(
        (acc, f) => acc + f.blocks.filter(b => b.status === 'unresolved').length,
        0
    );
    const resolvedCount = currentFile.blocks.filter(b => b.status !== 'unresolved').length;

    return (
        <View style={styles.container}>
            <PremiumHeader
                currentBranch={CURRENT_BRANCH}
                incomingBranch={incomingBranch}
                safeAreaTop={insets.top}
                onBack={onBack}
            />

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 40 }}
            >
                {/* Compact branch selector + conflict count */}
                <BranchSelector
                    fileCount={files.length}
                    unresolvedCount={unresolvedCount}
                    incomingBranch={incomingBranch}
                    onBranchChange={setIncomingBranch}
                />

                <FileTabs
                    files={files}
                    activeIndex={activeFileIndex}
                    onTabPress={(idx) => {
                        setActiveFileIndex(idx);
                        setActiveBlockIndex(0);
                    }}
                />

                <View style={styles.content}>
                    {/* Progress for current file */}
                    <View style={styles.progressRow}>
                        <View style={styles.blockBadge}>
                            <Text style={styles.blockBadgeText}>
                                Block {activeBlockIndex + 1}/{currentFile.blocks.length}
                            </Text>
                        </View>
                        <Text style={styles.progressText}>
                            {resolvedCount}/{currentFile.blocks.length} resolved
                        </Text>
                    </View>

                    {currentBlock.status === 'unresolved' ? (
                        <>
                            <ConflictCard
                                type="ours"
                                fileName={currentFile.path}
                                content={currentBlock.ours}
                                conflictCount={currentFile.blocks.length}
                                branchName={CURRENT_BRANCH}
                                onAccept={() => handleResolve('ours')}
                                onKeepBoth={() => handleResolve('both')}
                                isActive={true}
                            />

                            <ConflictCard
                                type="theirs"
                                fileName={currentFile.path}
                                content={currentBlock.theirs}
                                conflictCount={currentFile.blocks.length}
                                branchName={incomingBranch}
                                onAccept={() => handleResolve('theirs')}
                                isActive={true}
                            />
                        </>
                    ) : (
                        <View style={styles.resolvedBanner}>
                            <Text style={styles.resolvedText}>✓ Conflict Resolved</Text>
                            <Text style={styles.resolvedSubtext}>You chose: {currentBlock.status}</Text>
                        </View>
                    )}

                    <View style={styles.navRow}>
                        <TouchableOpacity
                            style={[styles.navBtn, styles.prevBtn]}
                            onPress={goToPrevBlock}
                        >
                            <Text style={styles.navBtnText}>← Previous</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.navBtn, styles.nextBtn]}
                            onPress={goToNextBlock}
                        >
                            <Text style={styles.navBtnText}>Next →</Text>
                        </TouchableOpacity>
                    </View>

                    <ResultPreview
                        blocks={currentFile.blocks}
                        currentBranch={CURRENT_BRANCH}
                        incomingBranch={incomingBranch}
                    />

                    <View style={styles.footerWrap}>
                        <StickyFooter
                            disabled={unresolvedCount > 0}
                            onCancel={() => onBack?.()}
                            onConfirm={() => {
                                Alert.alert("Merged Successfully", "All conflicts have been resolved and the merge is complete.", [
                                    { text: "OK", onPress: () => onBack?.() }
                                ]);
                            }}
                        />
                    </View>
                </View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Palette.background,
    },
    content: {
        paddingTop: 12,
    },
    footerWrap: {
        marginTop: 16,
        borderTopWidth: 1,
        borderTopColor: Palette.border,
    },
    progressRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginHorizontal: 16,
        marginBottom: 10,
    },
    blockBadge: {
        backgroundColor: Palette.accentPurple + '22',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 6,
    },
    blockBadgeText: {
        color: Palette.accentPurple,
        fontSize: 12,
        fontWeight: '700',
    },
    progressText: {
        color: Palette.textSecondary,
        fontSize: 12,
    },
    navRow: {
        flexDirection: 'row',
        marginHorizontal: 16,
        gap: 12,
        marginBottom: 20,
    },
    navBtn: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 10,
        alignItems: 'center',
    },
    prevBtn: {
        backgroundColor: Palette.elevated,
        borderWidth: 1,
        borderColor: Palette.border,
    },
    nextBtn: {
        backgroundColor: Palette.accentBlue,
    },
    navBtnText: {
        color: '#ffffff',
        fontSize: 14,
        fontWeight: '700',
        letterSpacing: 0.3,
    },
    resolvedBanner: {
        backgroundColor: Palette.added + '11',
        marginHorizontal: 16,
        padding: 20,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: Palette.added + '33',
        alignItems: 'center',
        marginBottom: 20,
        borderStyle: 'dashed',
    },
    resolvedText: {
        color: Palette.added,
        fontSize: 16,
        fontWeight: '700',
        marginBottom: 4,
    },
    resolvedSubtext: {
        color: Palette.textSecondary,
        fontSize: 12,
    },
});
