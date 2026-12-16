package com.trainingplan.infra;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * Protects /actuator/prometheus. When METRICS_TOKEN is set, the header {@code Authorization: Bearer <token>} is required.
 * Without a token the endpoint is reachable only from local/private addresses (the Docker network), never from the internet
 * (the reverse proxy does not expose /actuator).
 */
@Component
public class MetricsAccessFilter extends OncePerRequestFilter {
    private final String token;

    public MetricsAccessFilter(@Value("${app.metrics-token:}") String token) {
        this.token = token;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        return !req.getRequestURI().startsWith("/actuator/prometheus");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
        boolean allowed;
        if (!token.isBlank()) {
            String h = req.getHeader("Authorization");
            allowed = h != null && h.startsWith("Bearer ")
                    && MessageDigest.isEqual(h.substring(7).getBytes(StandardCharsets.UTF_8), token.getBytes(StandardCharsets.UTF_8));
        } else {
            InetAddress a = InetAddress.getByName(req.getRemoteAddr());
            allowed = a.isLoopbackAddress() || a.isSiteLocalAddress();
        }
        if (!allowed) {
            res.setStatus(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        chain.doFilter(req, res);
    }
}
