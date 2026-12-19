package com.servicedesk.api.domain.service;

import java.util.regex.Pattern;

/** Patrones compartidos con el frontend (new-user.validator.js y password.validator.js). */
public final class ValidationPatterns {

    public static final String EMAIL_REGEX = "^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$";
    public static final String PASSWORD_REGEX = "^(?=.*[A-Z])(?=.*[^a-zA-Z0-9\\s]).{6,}$";
    public static final String CATALOG_NAME_REGEX = "[A-Za-z][A-Za-z0-9_]{0,49}";

    public static final Pattern EMAIL_PATTERN = Pattern.compile(EMAIL_REGEX);
    public static final Pattern PASSWORD_PATTERN = Pattern.compile(PASSWORD_REGEX);
    public static final Pattern CATALOG_NAME_PATTERN = Pattern.compile(CATALOG_NAME_REGEX);

    public static final String EMAIL_MESSAGE = "El correo no tiene un formato válido";
    public static final String PASSWORD_MESSAGE =
            "La contraseña debe tener mínimo 6 caracteres, una mayúscula y un carácter especial";

    private ValidationPatterns() {
    }

    public static boolean isValidEmail(String value) {
        return value != null && EMAIL_PATTERN.matcher(value).matches();
    }

    public static boolean isValidPassword(String value) {
        return value != null && PASSWORD_PATTERN.matcher(value).matches();
    }
}
