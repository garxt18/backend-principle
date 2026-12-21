package com.backendprinciple.playground.lab;

import java.util.HashSet;
import java.util.Set;

/**
 * Reads Java/Kotlin text one character at a time, just far enough to tell code from comments and strings. One pass
 * per file, so a project with a thousand classes is analysed in milliseconds instead of minutes.
 */
public final class JavaText {

    private JavaText() {
    }

    /** The same text with every comment replaced by spaces (line breaks and positions stay the same). */
    public static String withoutComments(String code) {
        return blank(code, false);
    }

    /** Every name used in the code: not in comments, strings, imports or the package line. */
    public static Set<String> identifiers(String code) {
        String text = blank(code, true);
        Set<String> names = new HashSet<>();
        int i = 0;
        boolean lineStart = true;
        while (i < text.length()) {
            char c = text.charAt(i);
            if (Character.isJavaIdentifierStart(c)) {
                int from = i;
                while (i < text.length() && Character.isJavaIdentifierPart(text.charAt(i))) {
                    i++;
                }
                String name = text.substring(from, i);
                if (lineStart && (name.equals("import") || name.equals("package"))) {
                    int end = text.indexOf('\n', i);
                    i = end < 0 ? text.length() : end;
                } else {
                    names.add(name);
                }
                lineStart = false;
            } else {
                lineStart = c == '\n' || lineStart && Character.isWhitespace(c);
                i++;
            }
        }
        return names;
    }

    private static String blank(String code, boolean stringsToo) {
        char[] out = code.toCharArray();
        int i = 0;
        while (i < out.length) {
            int end;
            boolean blank = true;
            if (code.startsWith("//", i)) {
                end = endOf(code, "\n", i, 0);
            } else if (code.startsWith("/*", i)) {
                end = endOf(code, "*/", i + 2, 2);
            } else if (code.startsWith("\"\"\"", i)) {
                end = endOf(code, "\"\"\"", i + 3, 3);
                blank = stringsToo;
            } else if (out[i] == '"' || out[i] == '\'') {
                end = endOfLiteral(code, i);
                blank = stringsToo;
            } else {
                i++;
                continue;
            }
            if (blank) {
                for (int j = i; j < end; j++) {
                    if (out[j] != '\n') {
                        out[j] = ' ';
                    }
                }
            }
            i = end;
        }
        return new String(out);
    }

    private static int endOf(String code, String marker, int from, int markerLength) {
        int at = code.indexOf(marker, from);
        return at < 0 ? code.length() : at + markerLength;
    }

    /** The position after the closing quote, or the end of the line when the quote is never closed. */
    private static int endOfLiteral(String code, int start) {
        char quote = code.charAt(start);
        for (int i = start + 1; i < code.length(); i++) {
            char c = code.charAt(i);
            if (c == '\\') {
                i++;
            } else if (c == quote) {
                return i + 1;
            } else if (c == '\n') {
                return i;
            }
        }
        return code.length();
    }
}
