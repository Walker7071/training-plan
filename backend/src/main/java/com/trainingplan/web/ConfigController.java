package com.trainingplan.web;

import com.trainingplan.config.AppProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Publiczna konfiguracja potrzebna klientowi (bez sekretów). */
@RestController
@RequestMapping("/api/config")
@RequiredArgsConstructor
public class ConfigController {
    private final AppProperties props;

    public record PublicConfig(String privacyVersion, boolean requireVerifiedEmail, boolean pushEnabled, String vapidPublicKey,
                               boolean billingEnabled, int freeClientLimit) {}

    @GetMapping
    public PublicConfig config() {
        return new PublicConfig(props.privacyVersion(), props.auth().requireVerifiedEmail(), props.push().enabled(),
                props.push().enabled() ? props.push().publicKey() : null, props.billing().enabled(), props.billing().freeClientLimit());
    }
}
