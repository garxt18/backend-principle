package com.backendprinciple.playground.lab.insight;

import static org.assertj.core.api.Assertions.assertThat;

import com.backendprinciple.playground.lab.FileLayer;
import com.backendprinciple.playground.lab.insight.ProjectInsights.Source;
import java.util.List;
import org.junit.jupiter.api.Test;

class ProjectSymbolsTest {

    @Test
    void typescriptExportsAndTheLinesThatImportThem() {
        Source lib = new Source("1", "src/lib/cart.ts", """
                export function addItem(id: string) {}
                export const TAX = 0.18
                export type Cart = { items: string[] }
                function helper() {}
                export { helper as internalHelper }
                """, FileLayer.SERVICE);
        Source page = new Source("2", "src/pages/Cart.tsx", """
                import { addItem, TAX } from '../lib/cart'
                export default function Cart() {
                  return <button onClick={() => addItem('x')}>{TAX}</button>
                }
                """, FileLayer.SERVICE);
        Source unrelated = new Source("3", "src/other.ts", "const addItem = 1", FileLayer.SERVICE);

        ProjectSymbols.Symbols s = ProjectSymbols.symbols(List.of(lib, page, unrelated), "1");

        assertThat(s.exports()).extracting(ProjectSymbols.Export::name)
                .containsExactly("addItem", "TAX", "Cart", "internalHelper");
        ProjectSymbols.Export add = s.exports().getFirst();
        assertThat(add.kind()).isEqualTo("function");
        assertThat(add.usedIn()).singleElement().satisfies(u -> {
            assertThat(u.path()).isEqualTo("src/pages/Cart.tsx");
            assertThat(u.lines()).containsExactly(1, 3);
        });
        assertThat(s.dependents()).extracting(ProjectSymbols.Dependent::path).containsExactly("src/pages/Cart.tsx");
    }

    @Test
    void javaClassAndPublicMethodsCalledFromOtherClasses() {
        Source service = new Source("a", "src/main/java/app/TaskService.java", """
                package app;
                public class TaskService {
                    public TaskService() {}
                    public List<Task> findAll() { return List.of(); }
                    private void hidden() {}
                }
                """, FileLayer.SERVICE);
        Source controller = new Source("b", "src/main/java/app/TaskController.java", """
                package app;
                public class TaskController {
                    private final TaskService tasks;
                    List<Task> all() { return tasks.findAll(); }
                }
                """, FileLayer.CONTROLLER);

        ProjectSymbols.Symbols s = ProjectSymbols.symbols(List.of(service, controller), "a");

        assertThat(s.exports()).extracting(ProjectSymbols.Export::name).containsExactly("TaskService", "findAll");
        assertThat(s.exports().get(1).usedIn().getFirst().lines()).containsExactly(4);
        assertThat(s.exports().get(0).usedIn().getFirst().lines()).containsExactly(3);
    }
}
