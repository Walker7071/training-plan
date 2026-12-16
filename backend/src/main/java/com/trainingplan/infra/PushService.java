package com.trainingplan.infra;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.trainingplan.config.AppProperties;
import com.trainingplan.domain.PushSubscription;
import com.trainingplan.repo.PushSubscriptionRepository;
import com.trainingplan.repo.UserRepository;
import io.micrometer.core.instrument.MeterRegistry;
import lombok.extern.slf4j.Slf4j;
import nl.martijndwars.webpush.Notification;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.Security;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Powiadomienia Web Push (VAPID). Bez kluczy w konfiguracji usługa jest wyłączona i nic nie robi. */
@Service
@Slf4j
public class PushService {
    private final AppProperties props;
    private final PushSubscriptionRepository subs;
    private final UserRepository users;
    private final ObjectMapper mapper;
    private final MeterRegistry metrics;
    private final nl.martijndwars.webpush.PushService client;
    private final ExecutorService pool = Executors.newFixedThreadPool(2, r -> {
        Thread t = new Thread(r, "push-sender");
        t.setDaemon(true);
        return t;
    });

    public PushService(AppProperties props, PushSubscriptionRepository subs, UserRepository users, ObjectMapper mapper, MeterRegistry metrics) {
        this.props = props;
        this.subs = subs;
        this.users = users;
        this.mapper = mapper;
        this.metrics = metrics;
        nl.martijndwars.webpush.PushService c = null;
        if (props.push().enabled()) {
            try {
                if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) Security.addProvider(new BouncyCastleProvider());
                c = new nl.martijndwars.webpush.PushService(props.push().publicKey(), props.push().privateKey(), props.push().subject());
            } catch (Exception e) {
                log.error("Nieprawidłowa konfiguracja kluczy VAPID – Web Push wyłączony: {}", e.getMessage());
            }
        }
        this.client = c;
    }

    public boolean enabled() {
        return client != null;
    }

    @Transactional
    public void subscribe(Long userId, String endpoint, String p256dh, String auth) {
        PushSubscription s = subs.findByEndpoint(endpoint).orElseGet(PushSubscription::new);
        s.setUser(users.getReferenceById(userId));
        s.setEndpoint(endpoint);
        s.setP256dh(p256dh);
        s.setAuth(auth);
        subs.save(s);
    }

    @Transactional
    public void unsubscribe(Long userId, String endpoint) {
        subs.findByEndpoint(endpoint).filter(s -> s.getUser().getId().equals(userId)).ifPresent(subs::delete);
    }

    /** Wysyła powiadomienie na wszystkie urządzenia użytkownika (asynchronicznie, błędy nie wpływają na wywołującego). */
    public void notifyUser(Long userId, String title, String body, String url) {
        if (client == null) return;
        List<PushSubscription> targets = subs.findByUserId(userId);
        if (targets.isEmpty()) return;
        String payload;
        try {
            payload = mapper.writeValueAsString(Map.of("title", title, "body", body, "url", url == null ? "/" : url));
        } catch (Exception e) {
            return;
        }
        for (PushSubscription s : targets) {
            String endpoint = s.getEndpoint(), p256dh = s.getP256dh(), auth = s.getAuth();
            pool.execute(() -> {
                try {
                    var response = client.send(new Notification(endpoint, p256dh, auth, payload));
                    int code = response.getStatusLine().getStatusCode();
                    if (code == 404 || code == 410) {
                        subs.deleteByEndpoint(endpoint); // subskrypcja wygasła
                    }
                    metrics.counter("tp_push_total", "result", code < 300 ? "sent" : "rejected").increment();
                } catch (Exception e) {
                    metrics.counter("tp_push_total", "result", "failed").increment();
                    log.debug("Push nie powiódł się: {}", e.getMessage());
                }
            });
        }
    }
}
