package com.backendprinciple.playground.lab;

import com.backendprinciple.playground.lab.ZipProjectImporter.ImportedFile;
import java.util.List;
import java.util.regex.Pattern;

/** The kind of project in the Rebuild Lab; decides how files are classified, ordered and named. */
public enum ProjectStack {
    SPRING("Spring Boot"),
    NEXTJS("Next.js"),
    NODE("Node.js API"),
    REACT("React + TypeScript"),
    WEB("HTML, CSS & JavaScript");

    private static final Pattern NEXT_DEPENDENCY = Pattern.compile("\"next\"\\s*:");
    private static final Pattern NODE_SERVER = Pattern.compile("\"(express|fastify|@nestjs/core|hono|koa|@hapi/hapi)\"\\s*:");
    private static final Pattern REACT_DEPENDENCY = Pattern.compile("\"(react|vite|preact|vue|svelte|@angular/core)\"\\s*:");

    private final String label;

    ProjectStack(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }

    /** Every stack except Spring Boot is TypeScript/JavaScript and shares the JS layer names. */
    public boolean javascript() {
        return this != SPRING;
    }

    /**
     * The manifest closest to the project root decides: a root pom.xml / build.gradle makes it Spring even if a
     * Next.js app sits deeper inside (e.g. a template under src/main/resources). Among package.json files the
     * shallowest one wins: "next" makes it Next.js, a server framework (Express, Fastify, NestJS...) a Node API,
     * React/Vite a React app. A project with only HTML files is plain web. On a tie, Spring wins.
     */
    public static ProjectStack detect(List<ImportedFile> files) {
        int springDepth = Integer.MAX_VALUE;
        int nextDepth = Integer.MAX_VALUE;
        int nodeDepth = Integer.MAX_VALUE;
        int reactDepth = Integer.MAX_VALUE;
        boolean html = false;
        for (ImportedFile f : files) {
            String name = FileClassifier.fileName(f.path());
            int depth = (int) f.path().chars().filter(c -> c == '/').count();
            if (name.equals("pom.xml") || name.startsWith("build.gradle")) {
                springDepth = Math.min(springDepth, depth);
            } else if (name.startsWith("next.config.")
                    || name.equals("package.json") && NEXT_DEPENDENCY.matcher(f.content()).find()) {
                nextDepth = Math.min(nextDepth, depth);
            } else if (name.equals("package.json") && NODE_SERVER.matcher(f.content()).find()) {
                nodeDepth = Math.min(nodeDepth, depth);
            } else if (name.equals("package.json") && REACT_DEPENDENCY.matcher(f.content()).find()
                    || name.startsWith("vite.config.")) {
                reactDepth = Math.min(reactDepth, depth);
            } else if (name.endsWith(".html")) {
                html = true;
            }
        }
        int best = Math.min(Math.min(springDepth, nextDepth), Math.min(nodeDepth, reactDepth));
        if (best == Integer.MAX_VALUE) {
            return html ? WEB : SPRING;
        }
        if (springDepth == best) {
            return SPRING;
        }
        if (nextDepth == best) {
            return NEXTJS;
        }
        // A client + server repo (e.g. client/ and server/ side by side): the backend is the main track.
        return nodeDepth <= reactDepth ? NODE : REACT;
    }
}
