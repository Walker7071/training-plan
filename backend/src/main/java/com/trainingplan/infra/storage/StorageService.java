package com.trainingplan.infra.storage;

/** File storage (exercise photos). Implementations: local disk (dev) and S3/MinIO/R2 (production). */
public interface StorageService {
    void put(String key, byte[] data, String contentType);

    void delete(String key);

    /** The address from which the browser fetches the object (CDN / bucket / application endpoint). */
    String publicUrl(String key);
}
