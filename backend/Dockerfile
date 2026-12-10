# Backend: Kotlin/JVM + Ktor (B-001)
FROM gradle:9.9.3-jdk21 AS builder
WORKDIR /home/gradle/project
COPY . .
# Clear any build output copied in from a local context so removed migrations
# cannot leak into the packaged runtime JAR.
RUN gradle clean installDist --no-daemon -x test

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=builder /home/gradle/project/build/install/pogodzinach-backend/ ./
EXPOSE 8080
ENTRYPOINT ["sh", "bin/pogodzinach-backend"]
