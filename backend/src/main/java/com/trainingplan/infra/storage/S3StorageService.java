package com.trainingplan.infra.storage;

import com.trainingplan.config.AppProperties;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import java.net.URI;

/** S3-compatible storage (AWS S3, MinIO, Cloudflare R2). Objects are publicly readable through the bucket/CDN. */
@Service
@ConditionalOnProperty(name = "app.storage.type", havingValue = "s3")
public class S3StorageService implements StorageService {
    private final S3Client client;
    private final AppProperties.Storage.S3 cfg;

    public S3StorageService(AppProperties props) {
        this.cfg = props.storage().s3();
        var builder = S3Client.builder()
                .region(Region.of(cfg.region()))
                .serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(cfg.pathStyle()).build());
        if (cfg.endpoint() != null && !cfg.endpoint().isBlank()) builder.endpointOverride(URI.create(cfg.endpoint()));
        if (cfg.accessKey() != null && !cfg.accessKey().isBlank()) {
            builder.credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(cfg.accessKey(), cfg.secretKey())));
        }
        this.client = builder.build();
    }

    @Override
    public void put(String key, byte[] data, String contentType) {
        client.putObject(PutObjectRequest.builder().bucket(cfg.bucket()).key(key).contentType(contentType)
                .cacheControl("public, max-age=31536000, immutable").build(), RequestBody.fromBytes(data));
    }

    @Override
    public void delete(String key) {
        client.deleteObject(DeleteObjectRequest.builder().bucket(cfg.bucket()).key(key).build());
    }

    @Override
    public String publicUrl(String key) {
        String base = cfg.publicUrl() != null && !cfg.publicUrl().isBlank()
                ? cfg.publicUrl()
                : (cfg.endpoint() == null ? "" : cfg.endpoint()) + "/" + cfg.bucket();
        return base.replaceAll("/+$", "") + "/" + key;
    }
}
