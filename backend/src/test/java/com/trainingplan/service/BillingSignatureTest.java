package com.trainingplan.service;

import org.junit.jupiter.api.Test;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

import static org.assertj.core.api.Assertions.assertThat;

class BillingSignatureTest {
    private static final String SECRET = "whsec_test_secret";
    private static final String PAYLOAD = "{\"type\":\"customer.subscription.updated\"}";

    private static String sign(String payload, long ts, String secret) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal((ts + "." + payload).getBytes(StandardCharsets.UTF_8)));
    }

    @Test
    void acceptsValidSignatureWithinTolerance() throws Exception {
        long now = 1_800_000_000L;
        String header = "t=" + now + ",v1=" + sign(PAYLOAD, now, SECRET);
        assertThat(BillingService.verifySignature(PAYLOAD, header, SECRET, now + 60)).isTrue();
        // Stripe może wysłać kilka podpisów (rotacja sekretu)
        assertThat(BillingService.verifySignature(PAYLOAD, "t=" + now + ",v1=deadbeef,v1=" + sign(PAYLOAD, now, SECRET), SECRET, now)).isTrue();
    }

    @Test
    void rejectsTamperedExpiredOrMalformed() throws Exception {
        long now = 1_800_000_000L;
        String header = "t=" + now + ",v1=" + sign(PAYLOAD, now, SECRET);
        assertThat(BillingService.verifySignature(PAYLOAD + " ", header, SECRET, now)).isFalse();      // zmieniona treść
        assertThat(BillingService.verifySignature(PAYLOAD, header, "inny", now)).isFalse();            // zły sekret
        assertThat(BillingService.verifySignature(PAYLOAD, header, SECRET, now + 3600)).isFalse();     // powtórka po czasie
        assertThat(BillingService.verifySignature(PAYLOAD, null, SECRET, now)).isFalse();
        assertThat(BillingService.verifySignature(PAYLOAD, "t=abc,v1=00", SECRET, now)).isFalse();
        assertThat(BillingService.verifySignature(PAYLOAD, "v1=" + sign(PAYLOAD, now, SECRET), SECRET, now)).isFalse(); // brak znacznika czasu
    }
}
