package com.trainingplan.config;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.web.servlet.config.annotation.AsyncSupportConfigurer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Generowanie PDF/DOCX jest kosztowne (CPU, pamięć), dlatego nie blokuje wątków serwletu: kontrolery zwracają
 * {@code Callable}, a praca idzie do ograniczonej puli. Gdy pula i kolejka są pełne, klient dostaje 503 zamiast
 * przeciążać całą aplikację. (Przy wielu instancjach i bardzo dużych plikach kolejny krok to zewnętrzna kolejka zadań.)
 */
@Configuration
public class AsyncConfig {

    @Bean(name = "exportExecutor")
    ThreadPoolTaskExecutor exportExecutor() {
        ThreadPoolTaskExecutor ex = new ThreadPoolTaskExecutor();
        ex.setThreadNamePrefix("export-");
        ex.setCorePoolSize(2);
        ex.setMaxPoolSize(4);
        ex.setQueueCapacity(40);
        ex.setWaitForTasksToCompleteOnShutdown(true);
        ex.setAwaitTerminationSeconds(20);
        return ex;
    }

    @Bean
    WebMvcConfigurer asyncSupport(@Qualifier("exportExecutor") ThreadPoolTaskExecutor executor) {
        return new WebMvcConfigurer() {
            @Override
            public void configureAsyncSupport(AsyncSupportConfigurer c) {
                c.setTaskExecutor(executor);
                c.setDefaultTimeout(30_000);
            }
        };
    }
}
