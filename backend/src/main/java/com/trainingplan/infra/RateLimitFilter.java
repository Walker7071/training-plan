package com.trainingplan.infra;

import com.trainingplan.i18n.I18n;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.trainingplan.config.AppProperties;
import com.trainingplan.security.AuthUser;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;

/**
 * Request rate limiting (token bucket) held in instance memory.
 * <ul>
 *   <li>sign-in, registration and password recovery – per IP address (protection against password guessing and e-mail spam),</li>
 *   <li>the rest of the API – per user (or IP when not signed in).</li>
 * </ul>
 * Note: the limit is counted separately in each backend instance. With many instances the effective limit grows
 * proportionally – a global limit needs shared storage (Redis) or a limit at the gateway.
 */
public class RateLimitFilter extends OncePerRequestFilter {

    static final class Bucket {
        private final double capacity;
        private final double refillPerMs;
        private double tokens;
        private long last = System.currentTimeMillis();

        Bucket(int perMinute) {
            this.capacity = perMinute;
            this.refillPerMs = perMinute / 60_000.0;
            this.tokens = perMinute;
        }

        /** @return 0 when the request is allowed, otherwise the number of seconds until a token is available */
        synchronized long tryConsume() {
            long now = System.currentTimeMillis();
            tokens = Math.min(capacity, tokens + (now - last) * refillPerMs);
            last = now;
            if (tokens >= 1) {
                tokens -= 1;
                return 0;
            }
            return (long) Math.ceil((1 - tokens) / refillPerMs / 1000.0);
        }
    }

    private final AppProperties.RateLimit cfg;
    private final ObjectMapper mapper;
    private final MeterRegistry metrics;
    private final Cache<String, Bucket> buckets = Caffeine.newBuilder().expireAfterAccess(Duration.ofMinutes(10)).maximumSize(200_000).build();

    public RateLimitFilter(AppProperties.RateLimit cfg, ObjectMapper mapper, MeterRegistry metrics) {
        this.cfg = cfg;
        this.mapper = mapper;
        this.metrics = metrics;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        return !cfg.enabled() || !req.getRequestURI().startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
        String path = req.getRequestURI();
        String ip = req.getRemoteAddr();
        String key;
        int limit;
        if (path.equals("/api/auth/login")) {
            key = "login:" + ip;
            limit = cfg.loginPerMinute();
        } else if (path.equals("/api/auth/register")) {
            key = "register:" + ip;
            limit = cfg.registerPerMinute();
        } else if (path.equals("/api/auth/forgot-password") || path.equals("/api/auth/reset-password")
                || path.equals("/api/auth/resend-verification") || path.equals("/api/auth/verify-email")) {
            key = "reset:" + ip;
            limit = cfg.passwordResetPerMinute();
        } else {
            Authentication a = SecurityContextHolder.getContext().getAuthentication();
            key = "api:" + (a != null && a.getPrincipal() instanceof AuthUser u ? "u" + u.id() : "ip" + ip);
            limit = cfg.apiPerMinute();
        }
        long retryAfter = buckets.get(key, k -> new Bucket(limit)).tryConsume();
        if (retryAfter > 0) {
            metrics.counter("tp_rate_limited_total", "bucket", key.substring(0, key.indexOf(':'))).increment();
            res.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            res.setHeader("Retry-After", String.valueOf(retryAfter));
            res.setContentType(MediaType.APPLICATION_JSON_VALUE);
            res.setCharacterEncoding("UTF-8");
            mapper.writeValue(res.getWriter(), Map.of("timestamp", Instant.now().toString(), "status", 429,
                    "message", I18n.t("Too many requests. Try again in %s s.", retryAfter)));
            return;
        }
        chain.doFilter(req, res);
    }
}
