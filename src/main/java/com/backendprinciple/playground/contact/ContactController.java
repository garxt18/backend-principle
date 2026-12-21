package com.backendprinciple.playground.contact;

import com.backendprinciple.playground.contact.ContactService.Message;
import com.backendprinciple.playground.contact.ContactService.Profile;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * /api/contact is open to everybody, also without an account; RateLimitFilter allows only a few messages an hour.
 * /api/admin/... needs ROLE_ADMIN (URL rule in SecurityConfig).
 */
@RestController
public class ContactController {

    /** Only web addresses, so a saved "javascript:" link can never run. */
    private static final String WEB = "^$|^https?://\\S+$";
    private static final String WEB_HINT = "must start with https://";

    private final ContactService contact;

    public ContactController(ContactService contact) {
        this.contact = contact;
    }

    public record ProfileBody(@Size(max = 80) String name, @Size(max = 120) String headline, @Size(max = 1000) String about,
                              @Email @Size(max = 254) String email,
                              @Size(max = 300) @Pattern(regexp = WEB, message = WEB_HINT) String github,
                              @Size(max = 300) @Pattern(regexp = WEB, message = WEB_HINT) String linkedin,
                              @Size(max = 300) @Pattern(regexp = WEB, message = WEB_HINT) String website) {
    }

    /** @param company a box that people cannot see. Robots fill it in, and give themselves away. */
    public record MessageBody(@NotBlank @Size(max = 80) String name, @NotBlank @Email @Size(max = 254) String email,
                              @NotBlank @Size(max = 4000) String message, String company) {
    }

    public record ReadBody(boolean read) {
    }

    @GetMapping("/api/contact")
    public Profile profile() {
        return contact.profile();
    }

    @PostMapping("/api/contact/messages")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void send(@Valid @RequestBody MessageBody body) {
        if (body.company() == null || body.company().isBlank()) {
            contact.receive(body.name(), body.email(), body.message());
        }
    }

    @PutMapping("/api/admin/contact")
    public Profile save(@Valid @RequestBody ProfileBody b) {
        return contact.saveProfile(new Profile(b.name(), b.headline(), b.about(), b.email(), b.github(), b.linkedin(), b.website()));
    }

    @GetMapping("/api/admin/messages")
    public List<Message> messages() {
        return contact.messages();
    }

    @PutMapping("/api/admin/messages/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void read(@PathVariable long id, @RequestBody ReadBody body) {
        contact.markRead(id, body.read());
    }

    @DeleteMapping("/api/admin/messages/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        contact.delete(id);
    }
}
