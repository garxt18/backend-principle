package com.backendprinciple.playground.common.ratelimit;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.UriUtils;

/**
 * Coarse per-IP limits applied before security runs: a strict limit on login, sign-up
 * and password reset (slows down password guessing), a few contact messages an hour, and a generous one on the rest of the API.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class RateLimitFilter extends OncePerRequestFilter {

    private final RateLimiter authLimiter;
    private final RateLimiter apiLimiter;
    private final RateLimiter contactLimiter;

    public RateLimitFilter(@Value("${app.rate-limit.auth-per-minute}") int authPerMinute,
                           @Value("${app.rate-limit.api-per-minute}") int apiPerMinute,
                           @Value("${app.rate-limit.contact-per-hour}") int contactPerHour) {
        this.authLimiter = new RateLimiter(authPerMinute, Duration.ofMinutes(1));
        this.apiLimiter = new RateLimiter(apiPerMinute, Duration.ofMinutes(1));
        this.contactLimiter = new RateLimiter(contactPerHour, Duration.ofHours(1));
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = path(request);
        return !path.startsWith("/api/") && !path.startsWith("/oauth2/");
    }

    /** The decoded path, because Spring also routes on it: "/%61pi/auth/login" is "/api/auth/login". */
    private static String path(HttpServletRequest request) {
        try {
            return UriUtils.decode(request.getRequestURI(), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException malformed) {
            return request.getRequestURI(); // rejected later by Spring Security's firewall
        }
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        // With server.forward-headers-strategy=native, Tomcat rewrites getRemoteAddr() from X-Forwarded-For
        // only when the direct peer is a trusted (private-network) proxy, so clients cannot spoof their IP.
        String ip = request.getRemoteAddr();
        String path = path(request);
        // Only requests that try a password, create an account or send an email; opening the login page is free.
        boolean isAuth = path.startsWith("/api/auth/") && request.getMethod().equals("POST")
                && !path.equals("/api/auth/refresh") && !path.equals("/api/auth/logout");
        boolean isMessage = path.startsWith("/api/contact/") && request.getMethod().equals("POST");
        long wait = isAuth ? authLimiter.tryAcquire("auth:" + ip)
                : isMessage ? contactLimiter.tryAcquire("contact:" + ip) : apiLimiter.tryAcquire("api:" + ip);
        if (wait > 0) {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setHeader("Retry-After", String.valueOf(wait));
            response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
            response.getWriter().write("""
                    {"type":"https://backend-playground.dev/errors/rate_limited","title":"Too Many Requests",\
                    "status":429,"code":"rate_limited","detail":"Too many requests - try again in %d s"}"""
                    .formatted(wait));
            return;
        }
        chain.doFilter(request, response);
    }
}
