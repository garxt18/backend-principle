package com.backendprinciple.playground.planner;

import com.backendprinciple.playground.common.security.AuthUser;
import com.backendprinciple.playground.common.security.CurrentUser;
import com.backendprinciple.playground.planner.PlannerService.SubtaskInput;
import com.backendprinciple.playground.planner.PlannerService.TaskDto;
import com.backendprinciple.playground.planner.PlannerService.TaskInput;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/planner")
public class PlannerController {

    private final PlannerService planner;

    public PlannerController(PlannerService planner) {
        this.planner = planner;
    }

    public record SubtaskBody(@NotBlank @Size(max = 200) String title, boolean done) {
    }

    /** The link may only be http(s) or a page of this app, so a saved "javascript:" address can never run. */
    public record TaskBody(@NotBlank @Size(max = 200) String title,
                           @Size(max = 2000) String notes,
                           @Size(max = 500) @Pattern(regexp = "^$|^https?://\\S+$|^/[^/\\\\]\\S*$", message = "must start with https://") String link,
                           @NotNull LocalDate dueDate,
                           LocalTime dueTime,
                           @Size(max = 30) List<@Valid @NotNull SubtaskBody> subtasks) {
        TaskInput input() {
            return new TaskInput(title, notes, link, dueDate, dueTime, subtasks == null ? List.of()
                    : subtasks.stream().map(s -> new SubtaskInput(s.title(), s.done())).toList());
        }
    }

    public record DoneBody(boolean done) {
    }

    /** Tasks of the given days, plus unfinished older ones. */
    @GetMapping
    public List<TaskDto> list(@CurrentUser AuthUser me, @RequestParam LocalDate from, @RequestParam LocalDate to) {
        return planner.list(me.id(), from, to);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TaskDto create(@CurrentUser AuthUser me, @Valid @RequestBody TaskBody body) {
        return planner.create(me.id(), body.input());
    }

    @PutMapping("/{id}")
    public TaskDto update(@CurrentUser AuthUser me, @PathVariable Long id, @Valid @RequestBody TaskBody body) {
        return planner.update(me.id(), id, body.input());
    }

    @PutMapping("/{id}/done")
    public TaskDto done(@CurrentUser AuthUser me, @PathVariable Long id, @RequestBody DoneBody body) {
        return planner.setDone(me.id(), id, body.done());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@CurrentUser AuthUser me, @PathVariable Long id) {
        planner.delete(me.id(), id);
    }
}
