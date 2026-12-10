# Backend: Kotlin/JVM + Ktor (B-001)
FROM gradle:9.9.3-jdk21 AS builder
WORKDIR /home/gradle/project
COPY . .
RUN gradle build --no-daemon -x test

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=builder /home/gradle/project/build/libs/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
