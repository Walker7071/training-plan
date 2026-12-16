package com.trainingplan.config;

import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCache;
import org.springframework.cache.support.SimpleCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;
import java.util.List;

/**
 * Per-instance in-memory cache (Caffeine). Reference data (muscles) changes only through migrations,
 * and the list of approved exercises through moderation, so a short TTL + eviction on write is plenty.
 * With many instances and a need for immediate consistency, switch to Redis (the same @Cacheable annotation).
 */
@Configuration
@EnableCaching
public class CacheConfig {
    public static final String MUSCLES = "muscles";
    public static final String EXERCISE_PAGES = "exercisePages";

    @Bean
    CacheManager cacheManager() {
        SimpleCacheManager m = new SimpleCacheManager();
        m.setCaches(List.of(
                new CaffeineCache(MUSCLES, Caffeine.newBuilder().expireAfterWrite(Duration.ofHours(6)).maximumSize(10).recordStats().build()),
                new CaffeineCache(EXERCISE_PAGES, Caffeine.newBuilder().expireAfterWrite(Duration.ofMinutes(5)).maximumSize(2000).recordStats().build())));
        return m;
    }
}
