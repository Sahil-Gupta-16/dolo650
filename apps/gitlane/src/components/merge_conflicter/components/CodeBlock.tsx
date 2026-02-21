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

const SyntaxPalette = {
    keyword: '#ff7b72',
    string: '#a5d6ff',
    comment: '#8b949e',
    number: '#d2a8ff',
    function: '#d2a8ff',
    operator: '#79c0ff',
    default: '#c9d1d9',
};

const highlightSyntax = (text: string) => {
    if (!text) return [<Text key="0" style={{ color: SyntaxPalette.default }}> </Text>];

    const tokens = text.split(/(\s+|[{}()\[\].,;?:+\-*/%&|^!<>@=])/);

    return tokens.map((token, i) => {
        let color = SyntaxPalette.default;

        if (/^(break|case|catch|class|const|continue|debugger|default|delete|do|else|export|extends|finally|for|function|if|import|in|instanceof|new|return|super|switch|this|throw|try|typeof|var|void|while|with|yield|enum|await|implements|package|protected|static|interface|private|public|let)$/.test(token)) {
            color = SyntaxPalette.keyword;
        } else if (/^(['"].*['"])$/.test(token)) {
            color = SyntaxPalette.string;
        } else if (/^\/\/.*/.test(token)) {
            color = SyntaxPalette.comment;
        } else if (/^\d+$/.test(token)) {
            color = SyntaxPalette.number;
        } else if (/^[\+\-\*\/\%\=\!\&\|\^\>\<]+$/.test(token)) {
            color = SyntaxPalette.operator;
        }

        return (
            <Text key={i} style={{ color, fontFamily: Typography.mono }}>
                {token}
            </Text>
        );
    });
};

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
                            <View style={styles.codeLine}>
                                {highlightSyntax(line)}
                            </View>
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
        minWidth: 500,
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
    codeLine: {
        flexDirection: 'row',
    },
    codeText: {
        color: Palette.textPrimary,
        fontSize: 12,
        fontFamily: Typography.mono,
    },
});
