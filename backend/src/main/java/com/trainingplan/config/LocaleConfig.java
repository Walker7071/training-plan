package com.trainingplan.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.LocaleResolver;
import org.springframework.web.servlet.i18n.AcceptHeaderLocaleResolver;

import java.util.List;
import java.util.Locale;

/** English is the default language; Polish is served only when the client asks for it via {@code Accept-Language}. */
@Configuration
public class LocaleConfig {
    @Bean
    LocaleResolver localeResolver() {
        AcceptHeaderLocaleResolver r = new AcceptHeaderLocaleResolver();
        r.setDefaultLocale(Locale.ENGLISH);
        r.setSupportedLocales(List.of(Locale.ENGLISH, Locale.forLanguageTag("pl")));
        return r;
    }
}
