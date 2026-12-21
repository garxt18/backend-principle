package com.backendprinciple.playground.lab;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Removes the values from a real .env file before it is stored. The variable names are all you need to understand
 * a project; the passwords and API keys behind them must not end up in our database, an export or an AI prompt.
 * Lines we do not recognise are dropped, because they may be the rest of a secret (a private key, for example).
 */
final class EnvRedactor {

    static final String HIDDEN = "<hidden>";
    private static final Pattern ASSIGNMENT = Pattern.compile("^\\s*(#\\s*)?(?:export\\s+)?([A-Za-z_][\\w.-]*)\\s*=\\s*(.*)$");

    private EnvRedactor() {
    }

    static boolean appliesTo(String path) {
        String name = FileClassifier.fileName(path);
        return FileClassifier.isEnvFile(name) && !FileClassifier.isExampleEnv(name);
    }

    static String redact(String content) {
        StringBuilder out = new StringBuilder();
        String openQuote = null; // set while we are inside a quoted value that spans several lines
        for (String line : content.lines().toList()) {
            if (openQuote != null) {
                openQuote = line.contains(openQuote) ? null : openQuote;
                continue;
            }
            Matcher m = ASSIGNMENT.matcher(line);
            if (m.matches()) {
                String value = m.group(3).strip();
                out.append(m.group(1) == null ? "" : "# ").append(m.group(2)).append('=')
                        .append(value.isEmpty() ? "" : HIDDEN).append('\n');
                openQuote = unclosedQuote(value);
            } else if (line.isBlank() || line.strip().startsWith("#")) {
                out.append(line.strip()).append('\n');
            }
        }
        return out.toString();
    }

    private static String unclosedQuote(String value) {
        if (value.isEmpty() || "\"'`".indexOf(value.charAt(0)) < 0) {
            return null;
        }
        String quote = value.substring(0, 1);
        return value.indexOf(quote, 1) < 0 ? quote : null;
    }
}
