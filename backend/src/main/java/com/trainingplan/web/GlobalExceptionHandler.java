package com.trainingplan.web;

import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
@Slf4j
public class GlobalExceptionHandler {

    public record ApiError(Instant timestamp, int status, String message, Map<String, String> errors) {}

    private ResponseEntity<ApiError> build(HttpStatus status, String msg, Map<String, String> errors) {
        return ResponseEntity.status(status).body(new ApiError(Instant.now(), status.value(), msg, errors));
    }

    @ExceptionHandler(ApiException.class)
    ResponseEntity<ApiError> api(ApiException e) {
        return build(e.status(), e.getMessage(), null);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ApiError> validation(MethodArgumentNotValidException e) {
        Map<String, String> errors = new LinkedHashMap<>();
        e.getBindingResult().getFieldErrors().forEach(f -> errors.putIfAbsent(f.getField(), f.getDefaultMessage()));
        return build(HttpStatus.BAD_REQUEST, "Błędne dane formularza", errors);
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    ResponseEntity<ApiError> unreadable(Exception e) {
        return build(HttpStatus.BAD_REQUEST, "Nieprawidłowe żądanie", null);
    }

    @ExceptionHandler({BadCredentialsException.class})
    ResponseEntity<ApiError> badCredentials(Exception e) {
        return build(HttpStatus.UNAUTHORIZED, "Nieprawidłowy e-mail lub hasło", null);
    }

    @ExceptionHandler(DisabledException.class)
    ResponseEntity<ApiError> disabled(Exception e) {
        return build(HttpStatus.FORBIDDEN, "Konto jest zablokowane", null);
    }

    @ExceptionHandler(AccessDeniedException.class)
    ResponseEntity<ApiError> denied(Exception e) {
        return build(HttpStatus.FORBIDDEN, "Brak uprawnień", null);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<ApiError> integrity(DataIntegrityViolationException e) {
        log.warn("Naruszenie integralności: {}", e.getMostSpecificCause().getMessage());
        return build(HttpStatus.CONFLICT, "Operacja narusza powiązania danych (element jest w użyciu lub duplikat)", null);
    }

    @ExceptionHandler(org.springframework.web.multipart.MaxUploadSizeExceededException.class)
    ResponseEntity<ApiError> tooLarge(Exception e) {
        return build(HttpStatus.PAYLOAD_TOO_LARGE, "Plik jest zbyt duży (maksymalnie 3 MB)", null);
    }

    @ExceptionHandler(java.util.concurrent.RejectedExecutionException.class)
    ResponseEntity<ApiError> busy(Exception e) {
        return build(HttpStatus.SERVICE_UNAVAILABLE, "Serwer jest chwilowo przeciążony generowaniem plików. Spróbuj za chwilę.", null);
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ApiError> other(Exception e) {
        log.error("Nieoczekiwany błąd", e);
        return build(HttpStatus.INTERNAL_SERVER_ERROR, "Wystąpił błąd serwera", null);
    }
}
