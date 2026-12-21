package com.backendprinciple.playground.common.validation;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;
import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.nio.charset.StandardCharsets;

/**
 * The one password rule, used by sign-up, reset and settings: at least 8 characters and at most 72 bytes.
 * The upper limit comes from BCrypt, which cannot hash more than 72 bytes (an emoji or a Hindi letter is 3-4).
 */
@Documented
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = ValidPassword.Validator.class)
public @interface ValidPassword {

    int MIN_LENGTH = 8;
    int MAX_BYTES = 72;

    String message() default "must be 8-72 characters";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};

    class Validator implements ConstraintValidator<ValidPassword, String> {
        @Override
        public boolean isValid(String password, ConstraintValidatorContext context) {
            return password != null && !password.isBlank() && password.length() >= MIN_LENGTH && fitsBcrypt(password);
        }

        public static boolean fitsBcrypt(String password) {
            return password.getBytes(StandardCharsets.UTF_8).length <= MAX_BYTES;
        }
    }
}
