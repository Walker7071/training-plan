package com.trainingplan.infra;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.trainingplan.domain.AuditEntry;
import com.trainingplan.repo.AuditRepository;
import com.trainingplan.repo.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.Duration;

/**
 * Access log (GDPR): records who viewed another user's data and when.
 * An entry is written in a separate transaction, so it also works in read-only requests, and its failure never breaks the request.
 */
@Service
@Slf4j
public class AuditService {
    private final AuditRepository repo;
    private final UserRepository users;
    private final TransactionTemplate tx;
    /** The same access within a short time is recorded once – so that one view opening does not produce ten entries. */
    private final Cache<String, Boolean> recent = Caffeine.newBuilder().expireAfterWrite(Duration.ofMinutes(5)).maximumSize(50_000).build();

    public AuditService(AuditRepository repo, UserRepository users, PlatformTransactionManager tm) {
        this.repo = repo;
        this.users = users;
        this.tx = new TransactionTemplate(tm);
        this.tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    /** Access to someone else's data (e.g. a trainer opens a client's data). */
    public void recordAccess(Long actorId, Long subjectId, String detail) {
        if (actorId == null || actorId.equals(subjectId)) return;
        String key = actorId + ":" + subjectId + ":" + detail;
        if (recent.asMap().putIfAbsent(key, Boolean.TRUE) != null) return;
        record(actorId, subjectId, "DATA_ACCESS", detail);
    }

    public void record(Long actorId, Long subjectId, String action, String detail) {
        try {
            tx.executeWithoutResult(s -> {
                AuditEntry e = new AuditEntry();
                e.setActor(actorId == null ? null : users.getReferenceById(actorId));
                e.setSubject(subjectId == null ? null : users.getReferenceById(subjectId));
                e.setAction(action);
                e.setDetail(detail == null ? null : detail.substring(0, Math.min(detail.length(), 300)));
                repo.save(e);
            });
        } catch (Exception ex) {
            log.warn("Could not write audit entry ({}): {}", action, ex.getMessage());
        }
    }

    /** Method + path of the current HTTP request (without query parameters – they may contain data). */
    public static String currentRequest() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes a) {
            HttpServletRequest r = a.getRequest();
            return r.getMethod() + " " + r.getRequestURI();
        }
        return null;
    }
}
