package com.trainingplan.config;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.web.servlet.config.annotation.AsyncSupportConfigurer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Generating PDF/DOCX is expensive (CPU, memory), so it does not block servlet threads: controllers return
 * a {@code Callable} and the work goes to a bounded pool. When the pool and queue are full the client gets 503 instead of
 * overloading the whole application. (With many instances and very large files the next step is an external job queue.)
 */
@Configuration
public class AsyncConfig {

    @Bean(name = "exportExecutor")
    ThreadPoolTaskExecutor exportExecutor() {
        ThreadPoolTaskExecutor ex = new ThreadPoolTaskExecutor();
        ex.setThreadNamePrefix("export-");
        ex.setTaskDecorator(task -> {
            var ctx = org.springframework.context.i18n.LocaleContextHolder.getLocaleContext();
            return () -> {
                var previous = org.springframework.context.i18n.LocaleContextHolder.getLocaleContext();
                org.springframework.context.i18n.LocaleContextHolder.setLocaleContext(ctx);
                try {
                    task.run();
                } finally {
                    org.springframework.context.i18n.LocaleContextHolder.setLocaleContext(previous);
                }
            };
        });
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
