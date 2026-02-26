import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Palette, Typography } from '../../../../Theme';
import { CodeBlock } from './CodeBlock';

interface ConflictCardProps {
    type: 'ours' | 'theirs';
    fileName: string;
    content: string;
    conflictCount: number;
    branchName: string;
    onAccept: () => void;
    onKeepBoth?: () => void;
    isActive: boolean;
}

export const ConflictCard: React.FC<ConflictCardProps> = ({
    type,
    fileName,
    content,
    conflictCount,
    branchName,
    onAccept,
    onKeepBoth,
    isActive
}) => {
    const isOurs = type === 'ours';
    const bgColor = isOurs ? Palette.conflictOurs : Palette.conflictTheirs;
    const accentColor = isOurs ? Palette.added : Palette.accentBlue;
    const hlColor = isOurs ? '#23863633' : '#58a6ff33';
    const label = isOurs ? 'Ours' : 'Theirs';

    return (
        <View style={[
            styles.card,
            { backgroundColor: bgColor },
        ]}>
            {/* Top stripe — 2px color indicator */}
            <View style={[styles.stripe, { backgroundColor: accentColor }]} />

            {/* Header: label + branch + badge all on one line */}
            <View style={styles.header}>
                <View style={[styles.labelPill, { borderColor: accentColor + '55' }]}>
                    <MaterialCommunityIcons
                        name={isOurs ? 'arrow-up-circle' : 'arrow-down-circle'}
                        size={12}
                        color={accentColor}
                    />
                    <Text style={[styles.labelText, { color: accentColor }]}>{label}</Text>
                </View>

                <View style={styles.branchTag}>
                    <MaterialCommunityIcons name="source-branch" size={11} color={Palette.textSecondary} />
                    <Text style={styles.branchTagText} numberOfLines={1}>{branchName}</Text>
                </View>

                <View style={styles.spacer} />

                {/* Action buttons — tight, pill-shaped */}
                <View style={styles.actions}>
                    <TouchableOpacity
                        onPress={onAccept}
                        style={[styles.btn, { backgroundColor: accentColor, borderColor: accentColor }]}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.btnText}>Keep {label}</Text>
                    </TouchableOpacity>
                    {isOurs && onKeepBoth && (
                        <TouchableOpacity
                            onPress={onKeepBoth}
                            style={[styles.btn, styles.btnOutline, { borderColor: Palette.accentPurple }]}
                            activeOpacity={0.8}
                        >
                            <Text style={[styles.btnText, { color: Palette.accentPurple }]}>Both</Text>
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {/* File path */}
            <Text style={styles.filePath} numberOfLines={1}>
                {fileName}
            </Text>

            {/* Code */}
            <View style={styles.codeWrap}>
                <CodeBlock
                    code={content}
                    highlightLines={Array.from({ length: content.split('\n').length }, (_, i) => i)}
                    highlightColor={hlColor}
                    prefix={isOurs ? '−' : '+'}
                    prefixColor={isOurs ? '#ff7b72' : '#3fb950'}
                />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        marginHorizontal: 16,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: Palette.border,
        marginBottom: 12,
        overflow: 'hidden',
    },
    activeGlow: {
        // Removed bad gradients/shadows as per user request
    },
    stripe: {
        height: 3,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 10,
        gap: 8,
        backgroundColor: Palette.surface,
    },
    labelPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        borderWidth: 1,
    },
    labelText: {
        fontSize: 11,
        fontWeight: '800',
        textTransform: 'uppercase',
    },
    branchTag: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: Palette.elevated,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        maxWidth: 140,
    },
    branchTagText: {
        color: Palette.textSecondary,
        fontSize: 11,
        fontFamily: Typography.mono,
        fontWeight: '500',
    },
    spacer: { flex: 1 },
    actions: {
        flexDirection: 'row',
        gap: 8,
    },
    btn: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 6,
        borderWidth: 1,
    },
    btnOutline: {
        backgroundColor: 'transparent',
    },
    btnText: {
        color: '#ffffff',
        fontSize: 11,
        fontWeight: '700',
    },
    filePath: {
        color: Palette.textSecondary,
        fontSize: 11,
        fontFamily: Typography.mono,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: Palette.surface,
        borderTopWidth: 1,
        borderTopColor: Palette.border,
    },
    codeWrap: {
        maxHeight: 180,
        borderTopWidth: 1,
        borderTopColor: Palette.border,
    },
});
