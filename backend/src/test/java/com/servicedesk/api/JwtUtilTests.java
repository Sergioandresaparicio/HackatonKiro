package com.servicedesk.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.auth0.jwt.JWT;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.exceptions.TokenExpiredException;
import com.auth0.jwt.interfaces.DecodedJWT;
import com.servicedesk.api.web.config.JwtProperties;
import com.servicedesk.api.web.config.JwtUtil;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class JwtUtilTests {

    private static final String SECRET = "unit-test-secret-for-service-desk";
    private static final String ISSUER = "servicedesk-tests";

    private final JwtUtil jwtUtil = new JwtUtil(new JwtProperties(SECRET, ISSUER, Duration.ofMinutes(30)));

    @Test
    void createsTokenWithValidSignatureIssuerAndExpiration() {
        String token = jwtUtil.create("superadmin");

        assertThat(jwtUtil.verify(token)).isEqualTo("superadmin");
        assertThat(jwtUtil.isValid(token)).isTrue();

        DecodedJWT decoded = JWT.require(Algorithm.HMAC256(SECRET)).withIssuer(ISSUER).build().verify(token);
        assertThat(decoded.getIssuer()).isEqualTo(ISSUER);
        assertThat(decoded.getExpiresAtAsInstant())
                .isAfter(Instant.now().plus(Duration.ofMinutes(29)))
                .isBefore(Instant.now().plus(Duration.ofMinutes(31)));
    }

    @Test
    void rejectsExpiredForeignIssuerAndMalformedTokens() {
        Instant past = Instant.now().minus(Duration.ofHours(2));
        String expired = JWT.create().withSubject("superadmin").withIssuer(ISSUER)
                .withIssuedAt(past).withExpiresAt(past.plusSeconds(60)).sign(Algorithm.HMAC256(SECRET));
        String foreignIssuer = JWT.create().withSubject("superadmin").withIssuer("other-api")
                .withExpiresAt(Instant.now().plusSeconds(600)).sign(Algorithm.HMAC256(SECRET));
        String wrongSignature = JWT.create().withSubject("superadmin").withIssuer(ISSUER)
                .withExpiresAt(Instant.now().plusSeconds(600)).sign(Algorithm.HMAC256("another-secret"));

        assertThatThrownBy(() -> jwtUtil.verify(expired)).isInstanceOf(TokenExpiredException.class);
        assertThatThrownBy(() -> jwtUtil.verify(foreignIssuer)).isInstanceOf(JWTVerificationException.class);
        assertThatThrownBy(() -> jwtUtil.verify(wrongSignature)).isInstanceOf(JWTVerificationException.class);
        assertThatThrownBy(() -> jwtUtil.verify("not-a-jwt")).isInstanceOf(JWTVerificationException.class);
        assertThat(jwtUtil.isValid(expired)).isFalse();
        assertThat(jwtUtil.isValid("not-a-jwt")).isFalse();
    }
}
