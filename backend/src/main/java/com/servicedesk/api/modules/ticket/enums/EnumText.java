package com.servicedesk.api.modules.ticket.enums;

import java.text.Normalizer;
import java.util.Locale;

/** Normaliza texto de enums: recorta, quita tildes, mayúsculas y espacios/guiones a guion bajo. */
public final class EnumText {

    private EnumText() {
    }

    public static String normalize(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String withoutAccents = Normalizer.normalize(value.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "");
        return withoutAccents.toUpperCase(Locale.ROOT).replace(' ', '_').replace('-', '_');
    }
}
