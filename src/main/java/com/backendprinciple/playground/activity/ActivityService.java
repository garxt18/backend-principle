package com.backendprinciple.playground.activity;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * A small log of what each learner opens and finishes, for the admin dashboard.
 *
 * <p>Privacy by design: the browser only sends the address of the page, and {@link #describe} turns that into one of
 * a few fixed sections. Notes, code, project names and share links can therefore never end up in this table.
 * Page visits are deleted after 90 days.
 */
@Service
public class ActivityService {

    /** TOPIC is only found in old rows, from the time the site had a roadmap. */
    public enum Kind { VISIT, TOPIC, IMPORT, TASK }

    static final Duration KEEP_VISITS = Duration.ofDays(90);
    /** Reloading or going back and forth is one visit, not many. */
    private static final Duration SAME_VISIT = Duration.ofMinutes(10);

    private static final Map<Pattern, String> SECTIONS = new LinkedHashMap<>();

    static {
        SECTIONS.put(Pattern.compile("/"), "Home");
        SECTIONS.put(Pattern.compile("/dry-run/([a-z0-9-]{1,100})"), "Dry Run");
        SECTIONS.put(Pattern.compile("/dry-run"), "Dry Run");
        SECTIONS.put(Pattern.compile("/playground/p/[0-9a-f-]{36}"), "Project overview");
        SECTIONS.put(Pattern.compile("/playground/c/[0-9a-f-]{36}/[0-9a-f-]{36}"), "Compare projects");
        SECTIONS.put(Pattern.compile("/playground/s/[0-9a-f-]{36}"), "Studying a file");
        SECTIONS.put(Pattern.compile("/playground/f/[0-9a-f-]{36}"), "Retyping a file");
        SECTIONS.put(Pattern.compile("/playground"), "Playground");
        SECTIONS.put(Pattern.compile("/settings"), "Settings");
    }

    private final JdbcClient jdbc;
    private final Clock clock;

    public ActivityService(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    record Visit(String section, String detail) {
    }

    /** The known section behind a page address, or empty for anything else (which is then not recorded). */
    static Optional<Visit> describe(String path) {
        if (path == null) {
            return Optional.empty();
        }
        for (Map.Entry<Pattern, String> e : SECTIONS.entrySet()) {
            Matcher m = e.getKey().matcher(path);
            if (m.matches()) {
                return Optional.of(new Visit(e.getValue(), m.groupCount() > 0 ? m.group(1) : null));
            }
        }
        return Optional.empty();
    }

    @Transactional
    public void visit(UUID userId, String path) {
        describe(path).ifPresent(v -> {
            Instant now = clock.instant();
            boolean again = jdbc.sql("""
                            select exists(select 1 from user_activity where user_id = :user and kind = 'VISIT'
                              and section = :section and detail is not distinct from cast(:detail as varchar) and at > :since)""")
                    .param("user", userId).param("section", v.section()).param("detail", v.detail())
                    .param("since", Timestamp.from(now.minus(SAME_VISIT))).query(Boolean.class).single();
            if (!again) {
                insert(userId, Kind.VISIT, v.section(), v.detail(), now);
            }
        });
    }

    /** @param detail a public name such as where a project came from; never something the learner wrote */
    @Transactional
    public void record(UUID userId, Kind kind, String section, String detail) {
        insert(userId, kind, section, detail, clock.instant());
    }

    private void insert(UUID userId, Kind kind, String section, String detail, Instant at) {
        String safe = detail == null || detail.length() <= 160 ? detail : detail.substring(0, 160);
        jdbc.sql("insert into user_activity (user_id, kind, section, detail, at) values (:user, :kind, :section, :detail, :at)")
                .param("user", userId).param("kind", kind.name()).param("section", section).param("detail", safe)
                .param("at", Timestamp.from(at)).update();
    }

    // ---- admin dashboard --------------------------------------------------------------------------

    public record DayCount(LocalDate day, long people) {
    }

    public record SectionCount(String section, long visits, long people) {
    }

    public record PersonRow(UUID id, String displayName, String email, Instant joined, Instant lastSeen, long visitsLast7Days,
                            long projects, long tasksDone, String lastSection) {
    }

    public record Dashboard(List<DayCount> activePerDay, List<SectionCount> sections, List<PersonRow> people) {
    }

    @Transactional(readOnly = true)
    public long peopleActiveSince(Instant from) {
        return jdbc.sql("select count(distinct user_id) from user_activity where at >= :from")
                .param("from", Timestamp.from(from)).query(Long.class).single();
    }

    @Transactional(readOnly = true)
    public Dashboard dashboard(ZoneId zone) {
        LocalDate today = LocalDate.now(clock.withZone(zone));
        LocalDate first = today.minusDays(13);
        Instant from = first.atStartOfDay(zone).toInstant();
        Map<LocalDate, Long> found = new LinkedHashMap<>();
        jdbc.sql("""
                        select cast(at at time zone :zone as date) as day, count(distinct user_id) as people
                        from user_activity where at >= :from group by 1""")
                .param("zone", zone.getId().equals("Z") ? "UTC" : zone.getId()).param("from", Timestamp.from(from))
                .query((rs, i) -> new DayCount(rs.getObject("day", LocalDate.class), rs.getLong("people")))
                .list().forEach(d -> found.put(d.day(), d.people()));
        List<DayCount> days = new ArrayList<>();
        for (LocalDate d = first; !d.isAfter(today); d = d.plusDays(1)) {
            days.add(new DayCount(d, found.getOrDefault(d, 0L)));
        }
        List<SectionCount> sections = jdbc.sql("""
                        select section, count(*) as visits, count(distinct user_id) as people from user_activity
                        where kind = 'VISIT' and at >= :from group by section order by visits desc""")
                .param("from", Timestamp.from(from))
                .query((rs, i) -> new SectionCount(rs.getString("section"), rs.getLong("visits"), rs.getLong("people"))).list();
        List<PersonRow> people = jdbc.sql("""
                        select u.id, u.display_name, u.email, u.created_at, last.at as last_seen, last.section as last_section,
                          (select count(*) from user_activity a where a.user_id = u.id and a.kind = 'VISIT' and a.at >= :week) as visits,
                          (select count(*) from lab_projects p where p.owner_id = u.id) as projects,
                          (select count(*) from planner_tasks k where k.user_id = u.id and k.done_at is not null) as tasks
                        from users u
                        left join lateral (select at, section from user_activity a where a.user_id = u.id order by at desc limit 1) last on true
                        order by last.at desc nulls last, u.created_at desc limit 200""")
                .param("week", Timestamp.from(clock.instant().minus(Duration.ofDays(7))))
                .query((rs, i) -> new PersonRow(rs.getObject("id", UUID.class), rs.getString("display_name"), rs.getString("email"),
                        rs.getTimestamp("created_at").toInstant(),
                        rs.getTimestamp("last_seen") == null ? null : rs.getTimestamp("last_seen").toInstant(),
                        rs.getLong("visits"), rs.getLong("projects"), rs.getLong("tasks"),
                        rs.getString("last_section"))).list();
        return new Dashboard(days, sections, people);
    }

    public record Event(Kind kind, String section, String detail, Instant at) {
    }

    @Transactional(readOnly = true)
    public List<Event> latest(UUID userId, int limit) {
        return jdbc.sql("select kind, section, detail, at from user_activity where user_id = :user order by at desc, id desc limit :limit")
                .param("user", userId).param("limit", limit)
                .query((rs, i) -> new Event(Kind.valueOf(rs.getString("kind")), rs.getString("section"), rs.getString("detail"),
                        rs.getTimestamp("at").toInstant())).list();
    }

    @Scheduled(cron = "0 41 3 * * *")
    @Transactional
    public void purgeOldVisits() {
        jdbc.sql("delete from user_activity where kind = 'VISIT' and at < :before")
                .param("before", Timestamp.from(clock.instant().minus(KEEP_VISITS))).update();
    }
}
