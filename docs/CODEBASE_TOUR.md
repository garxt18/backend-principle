# Codebase Tour: where each backend concept lives

This repository is itself a study resource. Open it in the app itself (the **Backend Playground** example) or
in IntelliJ and use this map to find working, tested examples of each level of the [learning path](LEARNING_PATH.md).

| Level | Concept | Where to look |
|---|---|---|
| L0/L2 | Records, enums, streams, `Optional`, `Collectors.groupingBy` | `leetcode/LeetCodeClient.java`, `activity/ActivityService.java`, `lab/JavaFileModel.java` |
| L2 | Thread safety, `synchronized`, concurrent caches | `common/ratelimit/TokenBucket.java`, `common/ratelimit/RateLimiter.java` |
| L2 | Pure algorithms (greedy scheduling, topological sort, Kahn's algorithm) | `lab/BuildOrderPlanner.java` |
| L2 | A small hand-written scanner, and why one pass beats a regex per class | `lab/JavaText.java` |
| L3 | Dependency injection (constructor injection everywhere), `@Configuration` + `@Bean` | `common/config/AppConfig.java`, `auth/SecurityConfig.java` |
| L2 | Strategy by enum (one classifier, two stacks), regex-based parsing | `lab/ProjectStack.java`, `lab/FileLayer.java#label(ProjectStack)`, `lab/FileClassifier.java#nextLayer`, `lab/ScriptExplainer.java` |
| L3 | Type-safe config with validation | `auth/JwtProperties.java`, `lab/LabProperties.java`, `application.yml` |
| L3 | REST controllers, `ResponseEntity`, status codes, `Cache-Control` | `leetcode/LeetCodeController.java`, `auth/AuthController.java` |
| L3 | Entities, relationships, `@Version`, lifecycle callbacks | `user/User.java`, `lab/LabProject.java` |
| L3 | Spring Data: derived queries, JPQL, fetch joins, DTO projections, `@Modifying` | `lab/LabFileRepository.java`, `auth/RefreshTokenRepository.java` |
| L3 | Transactions: `readOnly`, `noRollbackFor`, dirty checking | `auth/RefreshTokenService.java#rotate`, `user/UserService.java` |
| L3 | Validation + global error handling (RFC 9457) | `common/error/GlobalExceptionHandler.java`, `*Controller` request records |
| L3 | Actuator health probes | `application.yml` (`management.*`) |
| L4 | Pagination, idempotent PUT, 201/204/404/409/429 | `admin/AdminController.java`, `planner/PlannerController.java` |
| L4 | Rate limiting (token bucket, `Retry-After`) | `common/ratelimit/RateLimitFilter.java` |
| L4 | OpenAPI / Swagger | `common/config/AppConfig.java` -> http://localhost:8080/swagger-ui.html |
| L5 | Schema design, constraints, partial unique index, cascades | `src/main/resources/db/migration/V1__init_schema.sql` |
| L5 | Versioned migrations (never edit an applied one), partial indexes, CHECK constraints ("exactly one of two columns") | `db/migration/V2__dsa_sheet_planly_line_notes.sql`, `db/migration/V3__playlist_roadmap_personal_resources.sql` |
| L5 | Keeping seed data in sync with the database (insert once, update the wording, delete what left the list) | `lab/TemplateSeeder.java` |
| L6 | JWT (OAuth2 Resource Server), BCrypt, refresh-token rotation and reuse detection | `auth/*` |
| L6 | Password reset by email: one-time hashed tokens, no account enumeration, logout everywhere | `auth/PasswordResetService.java`, `auth/ResetMailer.java`, `db/migration/V7__password_reset_tokens.sql` |
| L6 | OAuth 2.0 + OpenID Connect login (Google and GitHub), a second security filter chain, safe account linking | `auth/SocialLoginConfig.java`, `auth/GitHubUserService.java`, `auth/AuthService.java` |
| L6 | HttpOnly/SameSite cookies, CORS, CSP headers, timing-safe login | `auth/AuthController.java`, `auth/SecurityConfig.java`, `auth/AuthService.java#login` |
| L6 | Authorization: roles, ownership checks, 404-not-403 | `lab/LabService.java#visibleProject` |
| L6 | Hostile-upload handling (zip slip, zip bomb), only-http(s) user links | `lab/ZipProjectImporter.java`, `planner/PlannerController.java` |
| L6 | Secrets: random tokens stored as hashes, `.env` values removed before saving | `common/security/SecureTokens.java`, `lab/EnvRedactor.java` |
| L6 | Fetching from another site safely: one fixed address, no redirects, a size and time limit | `lab/GitHubDownloader.java`, `leetcode/LeetCodeClient.java` |
| L6 | Share links: one random token per project, joined by the reader, removable | `lab/LabShareService.java` |
| L5 | Parent and child rows saved together, ordered lists | `planner/*`, `db/migration/V9__github_sharing_planner_activity.sql` |
| L2 | Comparing two texts line by line (longest common subsequence) | `lab/LineDiff.java` |
| L4 | File download (`Content-Disposition`) and multipart upload endpoints | `lab/LabController.java` (`/progress/export`, `/progress/import`), `lab/LabSyncService.java` |
| L7 | Unit tests (pure functions), parameterized tests | `src/test/.../lab`, `.../common` |
| L7 | Integration tests with Testcontainers + MockMvc | `AbstractIntegrationTest.java`, `ApiFlowIntegrationTest.java` |
| L7 | Parsing tests for config helpers | `common/config/DatabaseUrlEnvironmentPostProcessorTest.java` |
| L8 | Cache-aside with `@Cacheable` / `@CacheEvict`, and keeping answers of another site for a short time | `lab/LabService.java`, `leetcode/LeetCodeController.java` (Caffeine; swap to Redis as an exercise) |
| L12 | Multi-stage Dockerfile, non-root user, compose with health checks, HTTPS reverse proxy | `Dockerfile`, `docker-compose.yml`, `docker-compose.prod.yml`, `deploy/Caddyfile` |
| L12 | 12-factor config: one `DATABASE_URL` from the platform | `common/config/DatabaseUrlEnvironmentPostProcessor.java`, `render.yaml` |
| L13 | CI pipeline | `.github/workflows/ci.yml` |
| L14 | Correlation ids, structured logs, Prometheus metrics | `common/web/CorrelationIdFilter.java`, `application.yml` (`logging.structured`, `management`) |
| L4 | Serving a single-page app: hashed assets cached for a year, deep links fall back to index.html | `common/config/SpaConfig.java` |
| Frontend | React + TypeScript: routing, auth context, TanStack Query caching and optimistic updates | `frontend/src/lib/*`, `frontend/src/pages/*` |
| Frontend | Work in a Web Worker with a time limit, so a wrong input never freezes the page | `frontend/src/dryrun/play.ts`, `worker.ts` |

## Exercises that extend this codebase

1. **L8** - Replace Caffeine with Redis (`spring-boot-starter-data-redis`, `spring.cache.type=redis`) and move
   the rate limiter's buckets into Redis so several app instances share limits.
2. **L9** - Publish a `ProjectImported` event after an import and consume it to send a weekly summary.
3. **L10** - Extract the project reader (`lab`) into its own service behind an API gateway.
4. **L13** - Write Kubernetes manifests using `/actuator/health/readiness` and `/liveness` as probes.
5. **L14** - Add Grafana dashboards for `http_server_requests_seconds` (p95 latency, error rate).
6. **Spring AI (bonus)** - Add an optional "explain this line" button backed by a free local Ollama model.
