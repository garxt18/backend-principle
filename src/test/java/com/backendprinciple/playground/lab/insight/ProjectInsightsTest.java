package com.backendprinciple.playground.lab.insight;

import static org.assertj.core.api.Assertions.assertThat;

import com.backendprinciple.playground.lab.FileClassifier;
import com.backendprinciple.playground.lab.ProjectStack;
import com.backendprinciple.playground.lab.ZipProjectImporter.ImportedFile;
import com.backendprinciple.playground.lab.insight.ProjectInsights.Insights;
import com.backendprinciple.playground.lab.insight.ProjectInsights.Source;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** Small projects shaped like real ones: Next.js + Prisma, Next.js server actions + Drizzle, Vite + Supabase, Spring, Express. */
class ProjectInsightsTest {

    private static Insights analyze(Map<String, String> files) {
        List<ImportedFile> imported = files.entrySet().stream().map(e -> new ImportedFile(e.getKey(), e.getValue())).toList();
        ProjectStack stack = ProjectStack.detect(imported);
        List<Source> sources = new ArrayList<>();
        int i = 0;
        for (ImportedFile f : imported) {
            sources.add(new Source("id" + i++, f.path(), f.content(), FileClassifier.layer(f.path(), f.content(), stack)));
        }
        return ProjectInsights.analyze(sources, stack);
    }

    @Test
    void nextJsWithPrismaApiRoutesNeonAndVercelCron() {
        Map<String, String> f = new LinkedHashMap<>();
        f.put("package.json", "{\"dependencies\":{\"next\":\"16.4.5\",\"react\":\"19\",\"@prisma/client\":\"6.19\",\"bcryptjs\":\"3\"}}");
        f.put(".gitignore", "node_modules\n.next\n.env*\n");
        f.put(".env.example", "DATABASE_URL=\nSESSION_SECRET=\nNEXT_PUBLIC_SITE_URL=\n");
        f.put(".env", "DATABASE_URL=postgresql://user:supersecret@ep-x.neon.tech/db\n");
        f.put("vercel.json", "{\"crons\":[{\"path\":\"/api/cron/audit\",\"schedule\":\"30 0 * * *\"}]}");
        f.put("prisma/schema.prisma", """
                datasource db {
                  provider = "postgresql"
                  url      = env("DATABASE_URL")
                }
                model Order {
                  id      String @id @default(cuid())
                  total   Int
                  tableId String
                  table   Table  @relation(fields: [tableId], references: [id])
                }
                model Table {
                  id     String  @id
                  name   String
                  orders Order[]
                }
                """);
        f.put("lib/db.ts", "import { PrismaClient } from '@prisma/client';\nexport const prisma = new PrismaClient();\n");
        f.put("app/api/orders/route.ts", """
                import { prisma } from '@/lib/db';
                export async function GET() { return Response.json(await prisma.order.findMany()); }
                export async function POST(req: Request) { const s = process.env.SESSION_SECRET; return Response.json({}); }
                """);
        f.put("app/api/orders/[id]/route.ts", "export async function DELETE() { return new Response(null); }\n");
        f.put("app/orders/page.tsx", """
                'use client';
                export default function OrdersPage() {
                  const load = () => fetch('/api/orders');
                  const remove = (id: string) => fetch(`/api/orders/${id}`, { method: 'DELETE' });
                  return null;
                }
                """);

        Insights in = analyze(f);
        assertThat(in.stack()).isEqualTo("NEXTJS");
        assertThat(in.services()).extracting(ProjectInsights.Service::name).contains("Vercel", "Vercel Cron Jobs");
        assertThat(in.database().engine()).isEqualTo("PostgreSQL");
        assertThat(in.database().tables()).extracting(ProjectInsights.Table::name).containsExactly("Order", "Table");
        assertThat(in.database().relations()).anySatisfy(r -> {
            assertThat(r.from()).isEqualTo("Order");
            assertThat(r.to()).isEqualTo("Table");
            assertThat(r.via()).isEqualTo("tableId");
        });
        assertThat(in.endpoints()).extracting(e -> e.method() + " " + e.path())
                .contains("GET /api/orders", "POST /api/orders", "DELETE /api/orders/[id]");
        assertThat(in.apiCalls()).anySatisfy(c -> {
            assertThat(c.method()).isEqualTo("DELETE");
            assertThat(c.endpointFile()).isEqualTo("app/api/orders/[id]/route.ts");
        });
        assertThat(in.envVars()).anySatisfy(v -> {
            assertThat(v.name()).isEqualTo("SESSION_SECRET");
            assertThat(v.secret()).isTrue();
            assertThat(v.documented()).isTrue();
            assertThat(v.usedIn()).contains("app/api/orders/route.ts");
        });
        assertThat(in.envVars()).anySatisfy(v -> {
            assertThat(v.name()).isEqualTo("NEXT_PUBLIC_SITE_URL");
            assertThat(v.publicToBrowser()).isTrue();
        });
        // The real .env is flagged, and its values never appear anywhere in the result.
        assertThat(in.git().secretFiles()).containsExactly(".env");
        assertThat(in.git().ignoresEnv()).isTrue();
        assertThat(in.toString()).doesNotContain("supersecret");
        // Architecture: the page calls the route over HTTP, the route imports the db client.
        assertThat(in.architecture().edges()).anySatisfy(e -> {
            assertThat(e.from()).isEqualTo("app/orders/page.tsx");
            assertThat(e.kind()).isEqualTo("http");
        });
        assertThat(in.architecture().edges()).anySatisfy(e -> {
            assertThat(e.from()).isEqualTo("app/api/orders/route.ts");
            assertThat(e.to()).isEqualTo("lib/db.ts");
        });
    }

    @Test
    void nextJsServerActionsWithDrizzleAndPostgis() {
        Map<String, String> f = new LinkedHashMap<>();
        f.put("package.json", "{\"dependencies\":{\"next\":\"16.5.1\",\"drizzle-orm\":\"1\",\"pg\":\"8\",\"zod\":\"4\",\"@vercel/blob\":\"1\"}}");
        f.put("src/db/schema.ts", """
                import { pgTable, text, integer } from 'drizzle-orm/pg-core';
                export const products = pgTable('products', {
                  id: text('id').primaryKey(),
                  price: integer('price'),
                });
                """);
        f.put("drizzle/0001_init.sql", "CREATE EXTENSION IF NOT EXISTS postgis;\nCREATE TABLE delivery_zones (id serial PRIMARY KEY, area geometry);\n");
        f.put("src/app/actions/orders.ts", """
                'use server';
                import { db } from '@/db';
                export async function placeOrder(input: unknown) { return 1; }
                export async function cancelOrder(id: string) { return 2; }
                """);
        f.put("src/proxy.ts", "export function proxy() {}\n");

        Insights in = analyze(f);
        assertThat(in.endpoints()).extracting(e -> e.method() + " " + e.path()).contains("ACTION placeOrder()", "ACTION cancelOrder()");
        assertThat(in.database().tables()).extracting(ProjectInsights.Table::name).contains("products", "delivery_zones");
        assertThat(in.database().objects()).anySatisfy(o -> {
            assertThat(o.kind()).isEqualTo("EXTENSION");
            assertThat(o.name()).isEqualTo("postgis");
        });
        assertThat(in.database().access()).contains("Drizzle ORM");
        assertThat(in.services()).extracting(ProjectInsights.Service::name).contains("Vercel Blob");
    }

    @Test
    void viteReactWithSupabaseMigrationsRlsAndEdgeFunctions() {
        Map<String, String> f = new LinkedHashMap<>();
        f.put("package.json", "{\"dependencies\":{\"react\":\"19\",\"@supabase/supabase-js\":\"2\",\"@tanstack/react-query\":\"5\"},\"devDependencies\":{\"vite\":\"6\"}}");
        f.put("vite.config.ts", "export default {}\n");
        f.put("src/lib/supabase.ts", "export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);\n");
        f.put("src/pages/Passes.tsx", """
                import { supabase } from '../lib/supabase';
                export default function Passes() {
                  supabase.from('passes').select('*');
                  supabase.rpc('claim_pass', { id: 1 });
                  supabase.functions.invoke('send-emails');
                  return null;
                }
                """);
        f.put("supabase/migrations/0001_init.sql", """
                create extension if not exists pg_cron;
                create table public.passes (id uuid primary key default gen_random_uuid(), owner uuid references auth_users(id), code citext not null);
                alter table public.passes enable row level security;
                create policy "own passes" on public.passes for select using (owner = auth.uid());
                create or replace function public.claim_pass(id uuid) returns void language plpgsql security definer as $$ begin end $$;
                create trigger passes_touch before update on public.passes for each row execute function touch();
                """);
        f.put("supabase/functions/send-emails/index.ts", "Deno.serve(async (req) => new Response('ok'));\n");

        Insights in = analyze(f);
        assertThat(in.stack()).isEqualTo("REACT");
        assertThat(in.services()).extracting(ProjectInsights.Service::name).contains("Supabase");
        assertThat(in.database().tables()).extracting(ProjectInsights.Table::name).contains("passes");
        assertThat(in.database().objects()).extracting(o -> o.kind() + ":" + o.name())
                .contains("EXTENSION:pg_cron", "RLS:passes", "POLICY:own passes", "FUNCTION:claim_pass", "TRIGGER:passes_touch");
        assertThat(in.endpoints()).extracting(ProjectInsights.Endpoint::path).contains("/functions/v1/send-emails");
        assertThat(in.apiCalls()).extracting(c -> c.method() + " " + c.url()).contains("TABLE passes", "RPC claim_pass()", "POST /functions/v1/send-emails");
        assertThat(in.envVars()).allSatisfy(v -> assertThat(v.secret()).isFalse()); // VITE_ variables are public, not secret
        assertThat(in.architecture().edges()).anySatisfy(e -> {
            assertThat(e.from()).isEqualTo("src/pages/Passes.tsx");
            assertThat(e.to()).isEqualTo("table:passes");
        });

        // No backend in between: the page talks to the database, guarded by row level security.
        assertThat(in.flows()).anySatisfy(fl -> {
            assertThat(fl.feature()).isEqualTo("Direct database calls");
            assertThat(fl.path()).isEqualTo("passes");
            assertThat(fl.participants()).extracting(ProjectFlows.Participant::kind).containsExactly("page", "db");
            assertThat(fl.steps().getFirst().note()).contains("row level security");
        });
        assertThat(in.flows()).anySatisfy(fl -> assertThat(fl.feature()).isEqualTo("Edge functions"));
    }

    @Test
    void springBootControllersEntitiesAndFlywayMigrations() {
        Map<String, String> f = new LinkedHashMap<>();
        f.put("pom.xml", "<project><dependency>spring-boot-starter-data-jpa</dependency><dependency>org.postgresql</dependency><dependency>flyway-core</dependency></project>");
        f.put("src/main/resources/application.yml", "spring:\n  datasource:\n    url: ${DB_URL:jdbc:postgresql://localhost/x}\napp:\n  secret: ${APP_JWT_SECRET}\n");
        f.put("src/main/resources/db/migration/V1__tasks.sql", """
                CREATE TABLE users (id UUID PRIMARY KEY, email VARCHAR(254) NOT NULL);
                CREATE TABLE tasks (
                    id BIGSERIAL PRIMARY KEY,
                    title VARCHAR(200) NOT NULL,
                    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE
                );
                """);
        f.put("src/main/java/x/task/Task.java", """
                package x.task;
                @Entity
                @Table(name = "tasks")
                public class Task {
                    @Id private Long id;
                    private String title;
                }
                """);
        f.put("src/main/java/x/task/TaskRepository.java", "package x.task;\npublic interface TaskRepository extends JpaRepository<Task, Long> {}\n");
        f.put("src/main/java/x/task/TaskService.java", "package x.task;\n@Service\npublic class TaskService { private final TaskRepository repo; public List<Task> all() { return repo.findAll(); } }\n");
        f.put("src/main/java/x/task/TaskController.java", """
                package x.task;
                @RestController
                @RequestMapping("/api/tasks")
                public class TaskController {
                    private final TaskService service;
                    @GetMapping
                    public List<Task> list() { return service.all(); }
                    @PostMapping("/{id}/done")
                    public void done(@PathVariable Long id) {}
                }
                """);

        Insights in = analyze(f);
        assertThat(in.stack()).isEqualTo("SPRING");
        assertThat(in.endpoints()).extracting(e -> e.method() + " " + e.path() + " " + e.handler())
                .containsExactly("GET /api/tasks list", "POST /api/tasks/{id}/done done");
        assertThat(in.database().tables()).extracting(ProjectInsights.Table::name).containsExactly("users", "tasks");
        assertThat(in.database().relations()).anySatisfy(r -> assertThat(r.from() + "->" + r.to()).isEqualTo("tasks->users"));
        assertThat(in.database().tables().get(1).columns()).extracting(ProjectInsights.Column::type).contains("VARCHAR(200)");
        assertThat(in.envVars()).extracting(ProjectInsights.EnvVar::name).contains("DB_URL", "APP_JWT_SECRET");
        // Controller -> service -> repository, through class references.
        assertThat(in.architecture().edges()).extracting(e -> e.from() + " > " + e.to())
                .contains("src/main/java/x/task/TaskController.java > src/main/java/x/task/TaskService.java",
                        "src/main/java/x/task/TaskService.java > src/main/java/x/task/TaskRepository.java");
        assertThat(in.files()).anySatisfy(fi -> {
            assertThat(fi.path()).endsWith("TaskController.java");
            assertThat(fi.section()).isEqualTo("BACKEND");
            assertThat(fi.summary()).contains("GET /api/tasks");
        });
        assertThat(in.files()).anySatisfy(fi -> {
            assertThat(fi.path()).endsWith("V1__tasks.sql");
            assertThat(fi.section()).isEqualTo("DATABASE");
        });

        // The request flow: page -> controller -> service -> repository -> tasks table, and back.
        ProjectFlows.Flow list = in.flows().stream().filter(fl -> fl.path().equals("/api/tasks") && fl.method().equals("GET")).findFirst().orElseThrow();
        assertThat(list.feature()).isEqualTo("Tasks");
        assertThat(list.participants()).extracting(ProjectFlows.Participant::label)
                .containsExactly("Browser / client", "TaskController.list()", "TaskService", "TaskRepository", "PostgreSQL");
        assertThat(list.steps()).extracting(st -> (st.reply() ? "<" : ">") + st.label())
                .containsExactly(">GET /api/tasks", ">service.all()", ">repo.findAll()", ">SELECT tasks", "<rows", "<result", "<result", "<JSON response");
    }

    @Test
    void expressApiWithMountedRoutersAndAReactClient() {
        Map<String, String> f = new LinkedHashMap<>();
        f.put("package.json", "{\"dependencies\":{\"express\":\"5\",\"pg\":\"8\",\"openai\":\"4\"}}");
        f.put("server/index.ts", """
                import express from 'express';
                import taskRouter from './routes/tasks';
                const app = express();
                app.use('/api/tasks', taskRouter);
                app.listen(process.env.PORT ?? 3000);
                """);
        f.put("server/routes/tasks.ts", """
                import { Router } from 'express';
                import OpenAI from 'openai';
                const router = Router();
                router.get('/', listTasks);
                router.post('/:id/summary', async (req, res) => { const ai = new OpenAI(); });
                export default router;
                """);
        f.put("client/src/App.tsx", "export function App() { fetch('/api/tasks'); return null; }\n");

        Insights in = analyze(f);
        assertThat(in.stack()).isEqualTo("NODE");
        assertThat(in.endpoints()).extracting(e -> e.method() + " " + e.path())
                .containsExactly("GET /api/tasks", "POST /api/tasks/:id/summary");
        assertThat(in.ai()).extracting(ProjectInsights.AiUse::provider).containsExactly("OpenAI");
        assertThat(in.apiCalls()).anySatisfy(c -> assertThat(c.endpointFile()).isEqualTo("server/routes/tasks.ts"));
        assertThat(in.files()).anySatisfy(fi -> {
            assertThat(fi.path()).isEqualTo("client/src/App.tsx");
            assertThat(fi.section()).isEqualTo("FRONTEND");
        });
        assertThat(in.files()).anySatisfy(fi -> {
            assertThat(fi.path()).isEqualTo("server/routes/tasks.ts");
            assertThat(fi.section()).isEqualTo("AI");
        });
    }
}
