package com.backendprinciple.playground.lab;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Collections;
import java.util.List;
import java.util.Random;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class LineDiffTest {

    private static String show(List<String> a, List<String> b) {
        StringBuilder out = new StringBuilder();
        LineDiff.diff(a, b).forEach(l -> out.append(switch (l.type()) {
            case SAME -> ' ';
            case ADDED -> '+';
            case REMOVED -> '-';
        }).append(l.text()));
        return out.toString();
    }

    @Test
    void showsAddedRemovedAndUnchangedLines() {
        assertThat(show(List.of("a", "b", "c", "d"), List.of("a", "x", "c", "d", "e"))).isEqualTo(" a-b+x c d+e");
        assertThat(show(List.of(), List.of("a"))).isEqualTo("+a");
        assertThat(show(List.of("a"), List.of())).isEqualTo("-a");
        assertThat(show(List.of("a", "a"), List.of("a", "a"))).isEqualTo(" a a");
    }

    @Test
    void theResultAlwaysContainsBothVersionsCompletely() {
        Random random = new Random(7);
        for (int round = 0; round < 300; round++) {
            List<String> a = lines(random);
            List<String> b = lines(random);
            List<LineDiff.Line> diff = LineDiff.diff(a, b);
            assertThat(diff.stream().filter(l -> l.before() != null).map(LineDiff.Line::text)).containsExactlyElementsOf(a);
            assertThat(diff.stream().filter(l -> l.after() != null).map(LineDiff.Line::text)).containsExactlyElementsOf(b);
            diff.stream().filter(l -> l.before() != null).forEach(l -> assertThat(a.get(l.before() - 1)).isEqualTo(l.text()));
            diff.stream().filter(l -> l.after() != null).forEach(l -> assertThat(b.get(l.after() - 1)).isEqualTo(l.text()));
        }
    }

    @Test
    void hugeDifferentFilesStillGiveAnAnswer() {
        assertThat(LineDiff.diff(Collections.nCopies(30_000, "old"), Collections.nCopies(30_000, "new"))).hasSize(60_000);
    }

    private static List<String> lines(Random random) {
        return IntStream.range(0, random.nextInt(12)).mapToObj(i -> String.valueOf((char) ('a' + random.nextInt(4)))).toList();
    }
}
