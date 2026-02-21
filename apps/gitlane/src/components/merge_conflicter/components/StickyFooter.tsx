import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Palette } from '../../../../Theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface StickyFooterProps {
    onCancel: () => void;
    onConfirm: () => void;
    disabled?: boolean;
}

export const StickyFooter: React.FC<StickyFooterProps> = ({ onCancel, onConfirm, disabled = false }) => {
    const insets = useSafeAreaInsets();

    return (
        <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 14) }]}>
            <TouchableOpacity
                onPress={onCancel}
                style={styles.cancelBtn}
                activeOpacity={0.7}
            >
                <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={onConfirm}
                style={[styles.confirmBtn, disabled && styles.disabledBtn]}
                activeOpacity={disabled ? 1 : 0.85}
                disabled={disabled}
            >
                <MaterialCommunityIcons
                    name="check-all"
                    size={18}
                    color={disabled ? '#484f58' : "#ffffff"}
                    style={styles.btnIcon}
                />
                <Text style={[styles.confirmText, disabled && styles.disabledText]}>
                    Confirm Merge
                </Text>
            </TouchableOpacity>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        // Removed absolute positioning to allow it to be placed inside ScrollView
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 18,
        backgroundColor: '#0d1117',
        gap: 12,
    },
    cancelBtn: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 12,
        backgroundColor: 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
    },
    cancelText: {
        color: Palette.textSecondary,
        fontSize: 15,
        fontWeight: '600',
    },
    confirmBtn: {
        flex: 2.2,
        flexDirection: 'row',
        paddingVertical: 14,
        borderRadius: 12,
        backgroundColor: Palette.accentBlue,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: Palette.accentBlue,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 4,
    },
    btnIcon: {
        marginRight: 8,
    },
    confirmText: {
        color: '#ffffff',
        fontSize: 15,
        fontWeight: '700',
        letterSpacing: 0.3,
    },
    disabledBtn: {
        backgroundColor: '#21262d',
        shadowOpacity: 0,
        elevation: 0,
        borderColor: Palette.border,
        borderWidth: 1,
    },
    disabledText: {
        color: '#484f58',
    },
});
