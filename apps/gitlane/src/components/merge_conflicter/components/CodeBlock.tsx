import React from 'react';
import { ScrollView, Text, StyleSheet, View } from 'react-native';
import { Palette, Typography } from '../../../../Theme';

interface CodeBlockProps {
    code: string;
    language?: string;
    highlightLines?: number[];
    highlightColor?: string;
    lineColors?: Record<number, string>; // New prop for mapping line numbers to colors
    prefix?: string;
    prefixColor?: string;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({
    code,
    highlightLines = [],
    highlightColor,
    lineColors = {},
    prefix,
    prefixColor,
}) => {
    const lines = code.split('\n');

    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            nestedScrollEnabled
            style={styles.container}
        >
            <View>
                {lines.map((line, index) => {
                    const isHighlighted = highlightLines.includes(index);
                    const backgroundColor = lineColors[index] || (isHighlighted ? highlightColor : 'transparent');

                    return (
                        <View
                            key={index}
                            style={[
                                styles.lineRow,
                                { backgroundColor }
                            ]}
                        >
                            <Text style={styles.lineNo}>{index + 1}</Text>
                            {prefix && (
                                <Text style={[
                                    styles.prefix,
                                    { color: (isHighlighted || lineColors[index]) ? (prefixColor ?? '#a5d6ff') : '#484f58' }
                                ]}>
                                    {prefix}
                                </Text>
                            )}
                            <Text style={styles.codeText}>{line || ' '}</Text>
                        </View>
                    );
                })}
            </View>
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#0d1117',
        paddingVertical: 6,
    },
    lineRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 1,
        minWidth: 300,
    },
    lineNo: {
        width: 20,
        color: '#3d444d',
        fontSize: 11,
        fontFamily: Typography.mono,
        textAlign: 'right',
        marginRight: 8,
    },
    prefix: {
        width: 10,
        fontSize: 11,
        fontFamily: Typography.mono,
        marginRight: 4,
    },
    codeText: {
        color: Palette.textPrimary,
        fontSize: 12,
        fontFamily: Typography.mono,
    },
});
