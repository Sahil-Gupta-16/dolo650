import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Palette, Typography } from '../../../../Theme';
import { CodeBlock } from './CodeBlock';
import { ConflictBlock } from '../types';

interface ResultPreviewProps {
    blocks: ConflictBlock[];
    currentBranch?: string;
    incomingBranch?: string;
}

export const ResultPreview: React.FC<ResultPreviewProps> = ({
    blocks,
    currentBranch = 'main',
    incomingBranch = 'feature',
}) => {
    // Process blocks into a single string and a map of line colors
    let lineColors: Record<number, string> = {};
    let fullCode = "";
    let currentLine = 0;

    blocks.forEach((block) => {
        let blockText = "";
        let color = "transparent";

        if (block.status === 'ours') {
            blockText = block.ours;
            color = Palette.conflictOurs; // Specific blue-tint for Ours
        } else if (block.status === 'theirs') {
            blockText = block.theirs;
            color = Palette.conflictTheirs; // Specific green-tint for Theirs
        } else if (block.status === 'both') {
            const oursLines = block.ours.split('\n');
            oursLines.forEach((_, i) => {
                lineColors[currentLine + i] = Palette.conflictOurs;
            });
            const theirsLines = block.theirs.split('\n');
            theirsLines.forEach((_, i) => {
                lineColors[currentLine + oursLines.length + i] = Palette.conflictTheirs;
            });
            blockText = `${block.ours}\n${block.theirs}`;
        } else {
            // Unresolved
            blockText = `<<<< ${currentBranch}\n${block.ours}\n====\n${block.theirs}\n>>>> ${incomingBranch}`;
            // Color markers for unresolved
            const lines = blockText.split('\n');
            lineColors[currentLine] = Palette.danger + '22'; // <<<<<
            lineColors[currentLine + block.ours.split('\n').length + 1] = Palette.accentPurple + '22'; // ====
            lineColors[currentLine + lines.length - 1] = Palette.accentBlue + '22'; // >>>>>
        }

        if (block.status !== 'both' && block.status !== 'unresolved') {
            const lines = blockText.split('\n');
            lines.forEach((_, i) => {
                lineColors[currentLine + i] = color;
            });
        }

        fullCode += (fullCode ? "\n\n" : "") + blockText;
        currentLine = fullCode.split('\n').length;
    });

    const hasConflicts = blocks.some(b => b.status === 'unresolved');

    return (
        <View style={styles.container}>
            {/* Section header */}
            <View style={styles.headerRow}>
                <MaterialCommunityIcons name="eye-outline" size={16} color={Palette.textSecondary} />
                <Text style={styles.title}>Result Preview</Text>
                <View style={[
                    styles.statusChip,
                    { backgroundColor: hasConflicts ? Palette.modified + '22' : Palette.added + '22' }
                ]}>
                    <View style={[
                        styles.statusDot,
                        { backgroundColor: hasConflicts ? Palette.modified : Palette.added }
                    ]} />
                    <Text style={[
                        styles.statusText,
                        { color: hasConflicts ? Palette.modified : Palette.added }
                    ]}>
                        {hasConflicts ? 'Conflicts remaining' : 'All resolved ✓'}
                    </Text>
                </View>
            </View>

            {/* Branch legend */}
            <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: Palette.added }]} />
                    <Text style={styles.legendText}>{currentBranch} (ours)</Text>
                </View>
                <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: Palette.accentBlue }]} />
                    <Text style={styles.legendText}>{incomingBranch} (theirs)</Text>
                </View>
            </View>

            <View style={styles.previewBox}>
                <CodeBlock
                    code={fullCode}
                    lineColors={lineColors}
                />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        paddingHorizontal: 16,
        paddingBottom: 24,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 8,
    },
    title: {
        color: Palette.textPrimary,
        fontSize: 15,
        fontWeight: '700',
        flex: 1,
    },
    statusChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 10,
    },
    statusDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    statusText: {
        fontSize: 11,
        fontWeight: '700',
    },
    legendRow: {
        flexDirection: 'row',
        gap: 16,
        marginBottom: 8,
    },
    legendItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    legendDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    legendText: {
        color: Palette.textSecondary,
        fontSize: 12,
        fontFamily: Typography.mono,
    },
    previewBox: {
        borderRadius: 12,
        borderWidth: 1,
        borderColor: Palette.border,
        backgroundColor: '#0d1117',
        overflow: 'hidden',
        minHeight: 180,
        maxHeight: 400,
    },
});
