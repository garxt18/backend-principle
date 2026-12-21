package com.backendprinciple.playground.activity;

import com.backendprinciple.playground.common.security.AuthUser;
import com.backendprinciple.playground.common.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/activity")
public class ActivityController {

    private final ActivityService activity;

    public ActivityController(ActivityService activity) {
        this.activity = activity;
    }

    public record VisitBody(@NotNull @Size(max = 300) String path) {
    }

    /** The browser reports which page was opened; unknown addresses are ignored. */
    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void visit(@CurrentUser AuthUser me, @Valid @RequestBody VisitBody body) {
        activity.visit(me.id(), body.path());
    }

    /** Everybody can see exactly what is stored about them. */
    @GetMapping
    public List<ActivityService.Event> mine(@CurrentUser AuthUser me) {
        return activity.latest(me.id(), 100);
    }
}
