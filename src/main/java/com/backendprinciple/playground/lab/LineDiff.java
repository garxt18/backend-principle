package com.backendprinciple.playground.lab;

import java.util.ArrayList;
import java.util.List;

/** Compares two versions of a file line by line, like {@code git diff}. Pure functions, easy to test. */
public final class LineDiff {

    public enum Type { SAME, ADDED, REMOVED }

    /** @param before line number in the old version (null for added lines); after: the same for the new version */
    public record Line(Type type, Integer before, Integer after, String text) {
    }

    /** Above this many comparisons the middle part is shown as "all removed, all added" instead of matched up. */
    private static final long MAX_CELLS = 4_000_000;

    private LineDiff() {
    }

    public static List<Line> diff(List<String> a, List<String> b) {
        int start = 0;
        while (start < a.size() && start < b.size() && a.get(start).equals(b.get(start))) {
            start++;
        }
        int endA = a.size();
        int endB = b.size();
        while (endA > start && endB > start && a.get(endA - 1).equals(b.get(endB - 1))) {
            endA--;
            endB--;
        }
        List<Line> out = new ArrayList<>(a.size() + b.size());
        for (int i = 0; i < start; i++) {
            out.add(new Line(Type.SAME, i + 1, i + 1, a.get(i)));
        }
        middle(a, start, endA, b, start, endB, out);
        for (int i = endA, j = endB; i < a.size(); i++, j++) {
            out.add(new Line(Type.SAME, i + 1, j + 1, a.get(i)));
        }
        return out;
    }

    private static void middle(List<String> a, int a0, int a1, List<String> b, int b0, int b1, List<Line> out) {
        int n = a1 - a0;
        int m = b1 - b0;
        int i = 0;
        int j = 0;
        if ((long) n * m <= MAX_CELLS) {
            int[][] common = new int[n + 1][m + 1]; // longest common part of the rest of a and the rest of b
            for (int x = n - 1; x >= 0; x--) {
                for (int y = m - 1; y >= 0; y--) {
                    common[x][y] = a.get(a0 + x).equals(b.get(b0 + y)) ? common[x + 1][y + 1] + 1
                            : Math.max(common[x + 1][y], common[x][y + 1]);
                }
            }
            while (i < n && j < m) {
                if (a.get(a0 + i).equals(b.get(b0 + j))) {
                    out.add(new Line(Type.SAME, a0 + i + 1, b0 + j + 1, a.get(a0 + i)));
                    i++;
                    j++;
                } else if (common[i + 1][j] >= common[i][j + 1]) {
                    out.add(new Line(Type.REMOVED, a0 + i + 1, null, a.get(a0 + i)));
                    i++;
                } else {
                    out.add(new Line(Type.ADDED, null, b0 + j + 1, b.get(b0 + j)));
                    j++;
                }
            }
        }
        for (; i < n; i++) {
            out.add(new Line(Type.REMOVED, a0 + i + 1, null, a.get(a0 + i)));
        }
        for (; j < m; j++) {
            out.add(new Line(Type.ADDED, null, b0 + j + 1, b.get(b0 + j)));
        }
    }
}
