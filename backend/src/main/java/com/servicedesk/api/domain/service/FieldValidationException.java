package com.servicedesk.api.domain.service;

import java.util.Map;

/** Error de validación de negocio con detalle por campo; se traduce a HTTP 400 con {@code errors}. */
public class FieldValidationException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    private final transient Map<String, String> errors;

    public FieldValidationException(String field, String message) {
        this(Map.of(field, message));
    }

    public FieldValidationException(Map<String, String> errors) {
        super("La solicitud contiene errores de validación");
        this.errors = Map.copyOf(errors);
    }

    public Map<String, String> getErrors() {
        return errors;
    }
}
