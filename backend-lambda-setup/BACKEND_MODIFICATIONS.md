# Spring Boot Backend Modifications for AWS Lambda

To run your Spring Boot application on AWS Lambda, you need to make a few changes to the backend code.

## 1. Add AWS Serverless Java Container Dependency

Add this to your `backend/pom.xml` in the `<dependencies>` section:

```xml
<!-- AWS Serverless Java Container for Spring Boot -->
<dependency>
    <groupId>com.amazonaws.serverless</groupId>
    <artifactId>aws-serverless-java-container-springboot3</artifactId>
    <version>2.0.3</version>
</dependency>
```

## 2. Add Lambda Handler Class

Copy the `StreamLambdaHandler.java` file to your backend:

```bash
cp backend-lambda-setup/StreamLambdaHandler.java ../SeeMenu/backend/src/main/java/com/seemenu/
```

## 3. Update OpenAI API Key Configuration

Modify `backend/src/main/java/com/seemenu/config/OpenAIConfig.java` to fetch the API key from AWS Secrets Manager:

```java
package com.seemenu.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.secretsmanager.SecretsManagerClient;
import software.amazon.awssdk.services.secretsmanager.model.GetSecretValueRequest;
import software.amazon.awssdk.services.secretsmanager.model.GetSecretValueResponse;

@Configuration
public class OpenAIConfig {

    @Value("${OPENAI_SECRET_ARN:#{null}}")
    private String secretArn;

    @Value("${openai.api.key:#{null}}")
    private String localApiKey;

    @Bean
    public String openaiApiKey() {
        // If running on Lambda, fetch from Secrets Manager
        if (secretArn != null && !secretArn.isEmpty()) {
            try (SecretsManagerClient secretsClient = SecretsManagerClient.builder()
                    .region(Region.US_EAST_1)
                    .build()) {

                GetSecretValueRequest request = GetSecretValueRequest.builder()
                        .secretId(secretArn)
                        .build();

                GetSecretValueResponse response = secretsClient.getSecretValue(request);
                return response.secretString();
            }
        }

        // Otherwise use local configuration
        return localApiKey;
    }
}
```

## 4. Add AWS SDK Dependency for Secrets Manager

Add to `backend/pom.xml`:

```xml
<!-- AWS SDK for Secrets Manager -->
<dependency>
    <groupId>software.amazon.awssdk</groupId>
    <artifactId>secretsmanager</artifactId>
    <version>2.20.0</version>
</dependency>
```

## 5. Update Maven Shade Plugin (for creating fat JAR)

Replace the `spring-boot-maven-plugin` configuration in `backend/pom.xml` with:

```xml
<plugin>
    <groupId>org.apache.maven.plugins</groupId>
    <artifactId>maven-shade-plugin</artifactId>
    <version>3.5.0</version>
    <configuration>
        <createDependencyReducedPom>false</createDependencyReducedPom>
        <shadedArtifactAttached>true</shadedArtifactAttached>
        <shadedClassifierName>aws</shadedClassifierName>
    </configuration>
    <executions>
        <execution>
            <phase>package</phase>
            <goals>
                <goal>shade</goal>
            </goals>
        </execution>
    </executions>
</plugin>
```

## 6. Build the Application

```bash
cd ../SeeMenu/backend
mvn clean package
```

This will create a JAR file at `target/seemenu-backend-0.0.1-SNAPSHOT.jar` that's ready for Lambda.

## Quick Setup Script

Or run this script to automatically apply all changes:

```bash
# From SeeMenuCDK directory
./backend-lambda-setup/apply-lambda-changes.sh
```

## Testing Locally

You can still run the application locally with:

```bash
cd ../SeeMenu/backend
mvn spring-boot:run
```

The application will detect it's not running on Lambda and use the local configuration.

## Notes

- Cold start time: ~5-10 seconds on first request
- Subsequent requests: ~100-300ms
- Lambda timeout is set to 30 seconds (configurable in CDK)
- Memory is set to 1024MB (can be adjusted based on usage)

## Troubleshooting

**Issue**: Lambda times out
- Increase timeout in `lib/see_menu_cdk-stack.ts` (line with `timeout:`)
- Increase memory (more memory = more CPU)

**Issue**: OpenAI API key not found
- Check that the secret ARN is correctly set in Lambda environment variables
- Verify IAM permissions allow reading from Secrets Manager

**Issue**: Cold starts are too slow
- Consider using Provisioned Concurrency (costs more but eliminates cold starts)
- Or use SnapStart for Java (currently in preview)
