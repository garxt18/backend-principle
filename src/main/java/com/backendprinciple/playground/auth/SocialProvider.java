package com.backendprinciple.playground.auth;

/** Who can vouch for a person's email address instead of a password. */
public enum SocialProvider {
    GOOGLE("Google"), GITHUB("GitHub");

    private final String label;

    SocialProvider(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
