package com.trainingplan.web;

import com.trainingplan.infra.PushService;
import com.trainingplan.security.AuthUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/push")
@RequiredArgsConstructor
public class PushController {
    private final PushService push;

    public record SubscribeRequest(@NotBlank @Size(max = 600) String endpoint, @NotBlank @Size(max = 200) String p256dh,
                                   @NotBlank @Size(max = 100) String auth) {}

    public record UnsubscribeRequest(@NotBlank String endpoint) {}

    @PostMapping("/subscribe")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void subscribe(@Valid @RequestBody SubscribeRequest req, @AuthenticationPrincipal AuthUser me) {
        if (!push.enabled()) throw ApiException.badRequest("Powiadomienia push nie są skonfigurowane na serwerze");
        if (!req.endpoint().startsWith("https://")) throw ApiException.badRequest("Nieprawidłowy adres subskrypcji");
        push.subscribe(me.id(), req.endpoint(), req.p256dh(), req.auth());
    }

    @PostMapping("/unsubscribe")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unsubscribe(@Valid @RequestBody UnsubscribeRequest req, @AuthenticationPrincipal AuthUser me) {
        push.unsubscribe(me.id(), req.endpoint());
    }
}
