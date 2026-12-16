package com.trainingplan.i18n;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.core.io.ClassPathResource;

import java.io.InputStream;
import java.util.Locale;
import java.util.Map;

/**
 * Minimal server-side i18n. The English text is the key ({@code I18n.t("Invalid e-mail or password")}); Polish
 * translations live in {@code i18n/pl.json}. Unknown keys fall back to the English text, so a missing translation
 * never breaks a response. {@code %s}-style arguments are applied with {@link String#format}.
 * <p>
 * The language comes from the current request ({@code Accept-Language}); for e-mails and push messages use
 * {@link #tl(String, String, Object...)} with the recipient's stored language.
 */
public final class I18n {
    public static final String EN = "en";
    public static final String PL = "pl";

    private static final Map<String, String> PL_DICT = load();

    private I18n() {}

    private static Map<String, String> load() {
        try (InputStream in = new ClassPathResource("i18n/pl.json").getInputStream()) {
            return new ObjectMapper().readValue(in, new TypeReference<Map<String, String>>() {});
        } catch (Exception e) {
            throw new IllegalStateException("Cannot load i18n/pl.json", e);
        }
    }

    /** Supported language of the current request: {@code "pl"} or {@code "en"} (the default). */
    public static String lang() {
        var ctx = LocaleContextHolder.getLocaleContext();
        // No request context (tests, background jobs): always English, never the server's default locale.
        return ctx == null ? EN : normalize(ctx.getLocale());
    }

    public static String normalize(Locale locale) {
        return locale != null && PL.equals(locale.getLanguage()) ? PL : EN;
    }

    public static String normalize(String lang) {
        return lang != null && lang.toLowerCase(Locale.ROOT).startsWith(PL) ? PL : EN;
    }

    public static boolean isSupported(String lang) {
        return EN.equals(lang) || PL.equals(lang);
    }

    public static String t(String en, Object... args) {
        return tl(lang(), en, args);
    }

    public static String tl(String lang, String en, Object... args) {
        String s = PL.equals(lang) ? PL_DICT.getOrDefault(en, en) : en;
        return args.length == 0 ? s : String.format(Locale.ROOT, s, args);
    }

    /** Picks {@code pl} when the request language is Polish and a Polish value exists, otherwise the default text. */
    public static String pick(String def, String pl) {
        return PL.equals(lang()) && pl != null && !pl.isBlank() ? pl : def;
    }

    static Map<String, String> polishDictionary() {
        return PL_DICT;
    }
}
