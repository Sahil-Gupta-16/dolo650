import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, FlatList, Pressable } from 'react-native';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { Palette } from '../../../../Theme';

const MOCK_BRANCHES = [
    'main',
    'develop',
    'feature/login',
    'feature/auth-v2',
    'feature/dashboard',
    'fix/crash-on-launch',
    'hotfix/payment',
];

interface BranchSelectorProps {
    fileCount: number;
    unresolvedCount: number;
    incomingBranch: string;
    onBranchChange: (branch: string) => void;
}

export const BranchSelector: React.FC<BranchSelectorProps> = ({
    fileCount,
    unresolvedCount,
    incomingBranch,
    onBranchChange,
}) => {
    const [showDropdown, setShowDropdown] = useState(false);

    return (
        <>
            <View style={styles.row}>
                {/* Conflict summary — compact chip */}
                <View style={styles.summaryChip}>
                    <MaterialCommunityIcons name="alert-circle-outline" size={13} color={Palette.modified} />
                    <Text style={styles.summaryText}>
                        <Text style={styles.summaryCount}>{unresolvedCount}</Text>
                        <Text style={styles.summaryMuted}>/{fileCount} files</Text>
                    </Text>
                </View>

                {/* Incoming branch selector */}
                <TouchableOpacity
                    style={styles.branchBtn}
                    onPress={() => setShowDropdown(true)}
                    activeOpacity={0.75}
                >
                    <MaterialCommunityIcons name="source-branch-plus" size={13} color={Palette.accentBlue} />
                    <Text style={styles.branchBtnText} numberOfLines={1}>{incomingBranch}</Text>
                    <Ionicons name="chevron-down" size={13} color={Palette.textSecondary} />
                </TouchableOpacity>
            </View>

            {/* Dropdown modal */}
            <Modal
                visible={showDropdown}
                transparent
                animationType="fade"
                onRequestClose={() => setShowDropdown(false)}
            >
                <Pressable style={styles.backdrop} onPress={() => setShowDropdown(false)}>
                    <View style={styles.sheet}>
                        <View style={styles.sheetHandle} />
                        <Text style={styles.sheetTitle}>Select Incoming Branch</Text>
                        <FlatList
                            data={MOCK_BRANCHES}
                            keyExtractor={(item) => item}
                            renderItem={({ item }) => {
                                const isActive = item === incomingBranch;
                                return (
                                    <TouchableOpacity
                                        style={[styles.branchItem, isActive && styles.branchItemActive]}
                                        onPress={() => {
                                            onBranchChange(item);
                                            setShowDropdown(false);
                                        }}
                                    >
                                        <MaterialCommunityIcons
                                            name="source-branch"
                                            size={16}
                                            color={isActive ? Palette.accentBlue : Palette.textSecondary}
                                        />
                                        <Text style={[styles.branchItemText, isActive && styles.branchItemTextActive]}>
                                            {item}
                                        </Text>
                                        {isActive && (
                                            <Ionicons name="checkmark" size={16} color={Palette.accentBlue} />
                                        )}
                                    </TouchableOpacity>
                                );
                            }}
                        />
                    </View>
                </Pressable>
            </Modal>
        </>
    );
};

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 8,
        gap: 8,
    },
    summaryChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: Palette.modified + '18',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: Palette.modified + '44',
    },
    summaryText: {
        fontSize: 12,
        fontWeight: '600',
    },
    summaryCount: {
        color: Palette.modified,
    },
    summaryMuted: {
        color: Palette.textSecondary,
    },
    branchBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: Palette.accentBlue + '18',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: Palette.accentBlue + '44',
    },
    branchBtnText: {
        flex: 1,
        color: Palette.accentBlue,
        fontSize: 12,
        fontWeight: '600',
    },
    // Modal
    backdrop: {
        flex: 1,
        backgroundColor: '#000000aa',
        justifyContent: 'flex-end',
    },
    sheet: {
        backgroundColor: Palette.surface,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        paddingBottom: 40,
        borderWidth: 1,
        borderColor: Palette.border,
        maxHeight: '60%',
    },
    sheetHandle: {
        width: 36,
        height: 4,
        backgroundColor: Palette.border,
        borderRadius: 2,
        alignSelf: 'center',
        marginTop: 10,
        marginBottom: 12,
    },
    sheetTitle: {
        color: Palette.textSecondary,
        fontSize: 12,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.8,
        paddingHorizontal: 16,
        paddingBottom: 8,
        borderBottomWidth: 1,
        borderBottomColor: Palette.border,
        marginBottom: 4,
    },
    branchItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    branchItemActive: {
        backgroundColor: Palette.accentBlue + '18',
    },
    branchItemText: {
        flex: 1,
        color: Palette.textPrimary,
        fontSize: 14,
        fontWeight: '500',
    },
    branchItemTextActive: {
        color: Palette.accentBlue,
        fontWeight: '700',
    },
});
