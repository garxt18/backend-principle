package com.backendprinciple.playground.contact;

import com.backendprinciple.playground.common.error.ApiException;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

/** What the site says about its owner, and the messages that visitors leave for them. */
@Service
public class ContactService {

    /** Far more than anybody reads; it keeps a robot from filling the database. */
    static final int MAX_MESSAGES = 2000;

    /** Everything is optional: what is null is simply not shown. */
    public record Profile(String name, String headline, String about, String email, String github, String linkedin,
                          String website) {
        static final Profile EMPTY = new Profile(null, null, null, null, null, null, null);
    }

    public record Message(long id, String name, String email, String message, Instant createdAt, boolean read) {
    }

    private final JdbcClient jdbc;
    private final ContactMailer mailer;
    private final Clock clock;

    public ContactService(JdbcClient jdbc, ContactMailer mailer, Clock clock) {
        this.jdbc = jdbc;
        this.mailer = mailer;
        this.clock = clock;
    }

    public Profile profile() {
        return jdbc.sql("SELECT name, headline, about, email, github, linkedin, website FROM contact_profile")
                .query(Profile.class).optional().orElse(Profile.EMPTY);
    }

    public Profile saveProfile(Profile p) {
        jdbc.sql("""
                        INSERT INTO contact_profile (id, name, headline, about, email, github, linkedin, website)
                        VALUES (1, :name, :headline, :about, :email, :github, :linkedin, :website)
                        ON CONFLICT (id) DO UPDATE SET name = excluded.name, headline = excluded.headline,
                            about = excluded.about, email = excluded.email, github = excluded.github,
                            linkedin = excluded.linkedin, website = excluded.website""")
                .param("name", clean(p.name())).param("headline", clean(p.headline())).param("about", clean(p.about()))
                .param("email", clean(p.email())).param("github", clean(p.github()))
                .param("linkedin", clean(p.linkedin())).param("website", clean(p.website()))
                .update();
        return profile();
    }

    /** Saved first, then mailed: a mail server that is down never loses a message. */
    public void receive(String name, String email, String message) {
        if (jdbc.sql("SELECT count(*) FROM contact_messages").query(Integer.class).single() >= MAX_MESSAGES) {
            throw ApiException.unavailable("The inbox is full right now. Please try again later.");
        }
        jdbc.sql("INSERT INTO contact_messages (name, email, message, created_at) VALUES (:name, :email, :message, :at)")
                .param("name", name.strip()).param("email", email.strip()).param("message", message.strip())
                .param("at", Timestamp.from(clock.instant()))
                .update();
        mailer.tellOwner(profile().email(), name.strip(), email.strip(), message.strip());
    }

    /** Newest first. */
    public List<Message> messages() {
        return jdbc.sql("SELECT * FROM contact_messages ORDER BY created_at DESC, id DESC LIMIT 200")
                .query((rs, row) -> new Message(rs.getLong("id"), rs.getString("name"), rs.getString("email"),
                        rs.getString("message"), rs.getTimestamp("created_at").toInstant(), rs.getTimestamp("read_at") != null))
                .list();
    }

    public void markRead(long id, boolean read) {
        int changed = jdbc.sql("UPDATE contact_messages SET read_at = :at WHERE id = :id")
                .param("at", read ? Timestamp.from(clock.instant()) : null, java.sql.Types.TIMESTAMP).param("id", id).update();
        if (changed == 0) {
            throw ApiException.notFound("Message");
        }
    }

    public void delete(long id) {
        if (jdbc.sql("DELETE FROM contact_messages WHERE id = :id").param("id", id).update() == 0) {
            throw ApiException.notFound("Message");
        }
    }

    private static String clean(String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }
}
