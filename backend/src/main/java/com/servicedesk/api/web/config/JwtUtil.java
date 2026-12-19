package com.servicedesk.api.web.config;

import com.auth0.jwt.JWT;
import com.auth0.jwt.JWTVerifier;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.exceptions.JWTVerificationException;
import java.time.Instant;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

/** Emisión y verificación de JWT HMAC256 con emisor y expiración configurables. */
@Component
@EnableConfigurationProperties(JwtProperties.class)
public class JwtUtil {

    private final JwtProperties properties;
    private final Algorithm algorithm;
    private final JWTVerifier verifier;

    public JwtUtil(JwtProperties properties) {
        this.properties = properties;
        this.algorithm = Algorithm.HMAC256(properties.secret());
        this.verifier = JWT.require(algorithm).withIssuer(properties.issuer()).build();
    }

    public String create(String username) {
        Instant now = Instant.now();
        return JWT.create()
                .withSubject(username)
                .withIssuer(properties.issuer())
                .withIssuedAt(now)
                .withExpiresAt(now.plus(properties.expiration()))
                .sign(algorithm);
    }

    /**
     * Verifica firma, emisor y expiración.
     *
     * @return el {@code subject} (username canónico)
     * @throws JWTVerificationException si el token es inválido, expiró o es de otro emisor
     */
    public String verify(String token) {
        return verifier.verify(token).getSubject();
    }

    public boolean isValid(String token) {
        try {
            verify(token);
            return true;
        } catch (JWTVerificationException ex) {
            return false;
        }
    }
}
