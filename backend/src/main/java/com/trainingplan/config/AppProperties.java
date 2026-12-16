package com.trainingplan.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties(prefix = "app")
public record AppProperties(String publicUrl, String privacyVersion, Jwt jwt, List<String> corsOrigins, Bootstrap bootstrap,
                            Auth auth, RateLimit rateLimit, Mail mail, Storage storage, Push push, Billing billing) {

    public record Jwt(String secret, long accessTtlMinutes, long refreshTtlDays) {}

    public record Bootstrap(String adminEmail, String adminPassword, boolean seedDemo) {}

    public record Auth(boolean requireVerifiedEmail, int maxFailedLogins, int lockMinutes) {}

    public record RateLimit(boolean enabled, int loginPerMinute, int registerPerMinute, int passwordResetPerMinute, int apiPerMinute) {}

    public record Mail(String from, boolean enabled) {}

    public record Storage(String type, String localDir, S3 s3) {
        public record S3(String endpoint, String region, String bucket, String accessKey, String secretKey,
                         boolean pathStyle, String publicUrl) {}
    }

    public record Push(String publicKey, String privateKey, String subject) {
        public boolean enabled() {
            return publicKey != null && !publicKey.isBlank() && privateKey != null && !privateKey.isBlank();
        }
    }

    public record Billing(String stripeSecretKey, String stripeWebhookSecret, String stripePriceId, int freeClientLimit) {
        public boolean enabled() {
            return stripeSecretKey != null && !stripeSecretKey.isBlank();
        }
    }
}
