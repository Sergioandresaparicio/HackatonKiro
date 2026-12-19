package com.servicedesk.api.web.config;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;

/** Cuerpo JSON uniforme de errores: {@code { status, error, message, path, timestamp, errors? }}. */
public final class ApiErrorResponses {

    private ApiErrorResponses() {
    }

    public static Map<String, Object> body(HttpStatus status, String message, String path, Map<String, String> errors) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", status.value());
        body.put("error", status.getReasonPhrase());
        body.put("message", message);
        body.put("path", path);
        body.put("timestamp", Instant.now().toString());
        if (errors != null && !errors.isEmpty()) {
            body.put("errors", errors);
        }
        return body;
    }
}
