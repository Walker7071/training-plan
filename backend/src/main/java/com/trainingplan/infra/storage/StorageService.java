package com.trainingplan.infra.storage;

/** Magazyn plików (zdjęcia ćwiczeń). Implementacje: lokalny dysk (dev) oraz S3/MinIO/R2 (produkcja). */
public interface StorageService {
    void put(String key, byte[] data, String contentType);

    void delete(String key);

    /** Adres, pod którym przeglądarka pobierze obiekt (CDN / bucket / endpoint aplikacji). */
    String publicUrl(String key);
}
