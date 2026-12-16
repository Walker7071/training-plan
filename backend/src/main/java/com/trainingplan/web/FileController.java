package com.trainingplan.web;

import com.trainingplan.infra.storage.LocalStorageService;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import jakarta.servlet.http.HttpServletRequest;

import java.io.IOException;
import java.nio.file.NoSuchFileException;
import java.time.Duration;
import java.util.regex.Pattern;

/** Serwuje obrazy z lokalnego magazynu (gdy nie używamy S3/CDN). */
@RestController
@RequestMapping("/api/public/files")
public class FileController {
    private static final Pattern KEY = Pattern.compile("exercises/\\d+/[a-f0-9-]{36}\\.(jpg|png|webp)");
    private final LocalStorageService storage;

    public FileController(ObjectProvider<LocalStorageService> storage) {
        this.storage = storage.getIfAvailable();
    }

    @GetMapping("/**")
    public ResponseEntity<byte[]> get(HttpServletRequest req) throws IOException {
        String key = req.getRequestURI().substring("/api/public/files/".length());
        if (storage == null || !KEY.matcher(key).matches()) return ResponseEntity.notFound().build();
        try {
            MediaType type = key.endsWith(".png") ? MediaType.IMAGE_PNG
                    : key.endsWith(".webp") ? MediaType.parseMediaType("image/webp") : MediaType.IMAGE_JPEG;
            return ResponseEntity.ok().contentType(type).cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                    .body(storage.read(key));
        } catch (NoSuchFileException e) {
            return ResponseEntity.notFound().build();
        }
    }
}
