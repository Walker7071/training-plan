package com.trainingplan.service;

/** Checks the file signature (magic bytes) so that the Content-Type header alone is not trusted. */
final class ImageSniffer {
    private ImageSniffer() {}

    static boolean matches(byte[] d, String ext) {
        return switch (ext) {
            case "jpg" -> d.length > 3 && (d[0] & 0xFF) == 0xFF && (d[1] & 0xFF) == 0xD8 && (d[2] & 0xFF) == 0xFF;
            case "png" -> d.length > 8 && (d[0] & 0xFF) == 0x89 && d[1] == 'P' && d[2] == 'N' && d[3] == 'G';
            case "webp" -> d.length > 12 && d[0] == 'R' && d[1] == 'I' && d[2] == 'F' && d[3] == 'F'
                    && d[8] == 'W' && d[9] == 'E' && d[10] == 'B' && d[11] == 'P';
            default -> false;
        };
    }
}
