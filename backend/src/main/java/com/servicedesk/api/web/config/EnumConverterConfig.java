package com.servicedesk.api.web.config;

import com.servicedesk.api.modules.ticket.enums.TicketCategory;
import com.servicedesk.api.modules.ticket.enums.TicketPriority;
import com.servicedesk.api.modules.ticket.enums.TicketStatus;
import org.springframework.context.annotation.Configuration;
import org.springframework.format.FormatterRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Conversores de {@code @RequestParam} que aceptan valores ES/EN y los normalizan al canónico. */
@Configuration(proxyBeanMethods = false)
public class EnumConverterConfig implements WebMvcConfigurer {

    @Override
    public void addFormatters(FormatterRegistry registry) {
        registry.addConverter(String.class, TicketCategory.class, TicketCategory::fromString);
        registry.addConverter(String.class, TicketPriority.class, TicketPriority::fromString);
        registry.addConverter(String.class, TicketStatus.class, TicketStatus::fromString);
    }
}
