package com.trainingplan.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.trainingplan.i18n.I18n;
import org.junit.jupiter.api.Test;

import java.io.InputStream;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

class I18nTest {
    @Test
    void englishIsTheDefaultAndPolishIsOptIn() {
        assertThat(I18n.t("Access denied")).isEqualTo("Access denied");
        assertThat(I18n.tl("pl", "Access denied")).isEqualTo("Brak uprawnień");
        assertThat(I18n.tl("de", "Access denied")).isEqualTo("Access denied");
        assertThat(I18n.tl("pl", "Some text without a translation")).isEqualTo("Some text without a translation");
    }

    @Test
    void formatsArguments() {
        assertThat(I18n.tl("en", "A plan can have at most %s days", 14)).isEqualTo("A plan can have at most 14 days");
        assertThat(I18n.tl("pl", "A plan can have at most %s days", 14)).isEqualTo("Plan może mieć maksymalnie 14 dni");
        assertThat(I18n.tl("pl", "%s not found", I18n.tl("pl", "Workout"))).isEqualTo("Trening nie istnieje");
    }

    @Test
    void polishDictionaryKeepsTheSamePlaceholders() throws Exception {
        Map<String, String> dict;
        try (InputStream in = getClass().getResourceAsStream("/i18n/pl.json")) {
            dict = new ObjectMapper().readValue(in, new TypeReference<>() {});
        }
        Pattern p = Pattern.compile("%(?:\\.\\d+)?[sdf]");
        dict.forEach((en, pl) -> assertThat(count(p, pl)).as("placeholders of \"%s\"", en).isEqualTo(count(p, en)));
        assertThat(dict).isNotEmpty();
    }

    private static long count(Pattern p, String s) {
        Matcher m = p.matcher(s);
        long n = 0;
        while (m.find()) n++;
        return n;
    }
}
