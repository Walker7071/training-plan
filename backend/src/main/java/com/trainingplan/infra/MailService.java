package com.trainingplan.infra;

import com.trainingplan.i18n.I18n;
import com.trainingplan.config.AppProperties;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Sending e-mails. With {@code app.mail.enabled=false} (the dev default) messages only go to the log
 * and to the {@link #outbox()} buffer, so the whole flow (e.g. password reset) works without an SMTP server.
 * SMTP delivery runs in a separate pool – a slow mail server does not block HTTP requests.
 */
@Service
@Slf4j
public class MailService {
    public record Mail(String to, String subject, String html, Instant at) {}

    private static final int OUTBOX_LIMIT = 200;

    private final AppProperties props;
    private final ObjectProvider<JavaMailSender> sender;
    private final MeterRegistry metrics;
    private final Deque<Mail> outbox = new ConcurrentLinkedDeque<>();
    private final ExecutorService pool = Executors.newFixedThreadPool(2, r -> {
        Thread t = new Thread(r, "mail-sender");
        t.setDaemon(true);
        return t;
    });

    public MailService(AppProperties props, ObjectProvider<JavaMailSender> sender, MeterRegistry metrics) {
        this.props = props;
        this.sender = sender;
        this.metrics = metrics;
    }

    public void send(String to, String subject, String html) {
        Mail mail = new Mail(to, subject, html, Instant.now());
        outbox.addLast(mail);
        while (outbox.size() > OUTBOX_LIMIT) outbox.pollFirst();

        JavaMailSender mailSender = sender.getIfAvailable();
        if (!props.mail().enabled() || mailSender == null) {
            log.info("[mail disabled] to={} subject=\"{}\"", to, subject);
            metrics.counter("tp_emails_total", "result", "skipped").increment();
            return;
        }
        pool.execute(() -> {
            try {
                MimeMessage msg = mailSender.createMimeMessage();
                MimeMessageHelper h = new MimeMessageHelper(msg, false, StandardCharsets.UTF_8.name());
                h.setFrom(props.mail().from());
                h.setTo(to);
                h.setSubject(subject);
                h.setText(html, true);
                mailSender.send(msg);
                metrics.counter("tp_emails_total", "result", "sent").increment();
            } catch (Exception e) {
                metrics.counter("tp_emails_total", "result", "failed").increment();
                log.warn("Could not send e-mail to {}: {}", to, e.getMessage());
            }
        });
    }

    /** Most recent messages (for tests and dev-mode inspection). */
    public List<Mail> outbox() {
        return new ArrayList<>(outbox);
    }

    public Mail lastTo(String to) {
        List<Mail> all = outbox();
        for (int i = all.size() - 1; i >= 0; i--) if (all.get(i).to().equalsIgnoreCase(to)) return all.get(i);
        return null;
    }

    /** Simple, responsive message template. */
    public static String layout(String lang, String heading, String paragraph, String buttonLabel, String url, String footer) {
        String button = buttonLabel == null ? "" : """
                <p style="margin:28px 0"><a href="%s" style="background:#c19a46;color:#09090c;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600;display:inline-block">%s</a></p>
                <p style="color:#77746c;font-size:12px;word-break:break-all">%s %s</p>
                """.formatted(HtmlUtils.htmlEscape(url), HtmlUtils.htmlEscape(buttonLabel),
                HtmlUtils.htmlEscape(I18n.tl(lang, "If the button does not work, copy this address:")), HtmlUtils.htmlEscape(url));
        return """
                <div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px 24px;color:#131317">
                  <div style="font-size:13px;letter-spacing:.2em;text-transform:uppercase;color:#a8812f;font-weight:700">Training Plan</div>
                  <h1 style="font-family:Georgia,serif;font-weight:500;font-size:26px;margin:14px 0 12px">%s</h1>
                  <p style="font-size:15px;line-height:1.6">%s</p>
                  %s
                  <hr style="border:none;border-top:1px solid #e7e4dc;margin:28px 0 14px">
                  <p style="color:#9d998f;font-size:12px">%s</p>
                </div>
                """.formatted(HtmlUtils.htmlEscape(heading), paragraph, button, HtmlUtils.htmlEscape(footer));
    }
}
