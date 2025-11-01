# SeeMenu - 10 Minute Deployment Guide

Get your SeeMenu application running on AWS in 10 minutes.

## Step 1: Prepare Backend (5 minutes)

```bash
cd /Users/fengpeng/workspace/SeeMenu/backend
```

### Add Lambda Dependencies to pom.xml

Add these dependencies inside the `<dependencies>` section:

```xml
<!-- AWS Serverless Java Container -->
<dependency>
    <groupId>com.amazonaws.serverless</groupId>
    <artifactId>aws-serverless-java-container-springboot3</artifactId>
    <version>2.0.3</version>
</dependency>

<!-- AWS SDK for Secrets Manager -->
<dependency>
    <groupId>software.amazon.awssdk</groupId>
    <artifactId>secretsmanager</artifactId>
    <version>2.20.0</version>
</dependency>
```

### Add Lambda Handler

```bash
# Copy the Lambda handler
cp ../../SeeMenuCDK/backend-lambda-setup/StreamLambdaHandler.java \
   src/main/java/com/seemenu/
```

### Build

```bash
mvn clean package
```

## Step 2: Configure AWS (1 minute)

```bash
# If not already configured
aws configure

# Verify
aws sts get-caller-identity
```

## Step 3: Bootstrap CDK (1 minute, one-time only)

```bash
cd /Users/fengpeng/workspace/SeeMenuCDK
npm install
npx cdk bootstrap
```

## Step 4: Deploy Everything (3 minutes)

```bash
./scripts/deploy-all.sh dev sk-YOUR-OPENAI-API-KEY-HERE
```

This will:
- ✅ Deploy Lambda function with your Spring Boot app
- ✅ Create API Gateway
- ✅ Deploy frontend to S3 + CloudFront
- ✅ Store OpenAI key in Secrets Manager

## Step 5: Test (30 seconds)

```bash
# Your URLs will be shown after deployment

# Test backend
curl YOUR_API_URL/api/menu/health

# Open frontend in browser
open YOUR_CLOUDFRONT_URL
```

## That's It!

Your application is now live on AWS for ~$5-10/month.

## Next Steps

### Update Backend Code

```bash
cd /Users/fengpeng/workspace/SeeMenu/backend
# Make your changes
mvn clean package

cd ../../SeeMenuCDK
./scripts/update-backend.sh dev
```

### Update Frontend Code

```bash
cd /Users/fengpeng/workspace/SeeMenu/frontend
# Make your changes
npm run build

cd ../../SeeMenuCDK
./scripts/deploy-frontend.sh dev
```

### View Logs

```bash
aws logs tail /aws/lambda/seemenu-backend-dev --follow
```

### Delete Everything

```bash
npx cdk destroy -c environment=dev
```

## Costs

With light usage (< 10,000 requests/month):
- Lambda: ~$1-2
- API Gateway: ~$1
- S3: <$1
- CloudFront: ~$1
- Secrets Manager: $0.40
- **Total: ~$5/month**

## Troubleshooting

### "Module not found" error in Lambda

Make sure you added all dependencies to pom.xml and ran `mvn clean package`.

### Timeout errors

Increase Lambda timeout in `lib/see_menu_cdk-stack.ts`:
```typescript
timeout: cdk.Duration.seconds(60),
```

### Cold start too slow

First request takes 5-10 seconds (cold start). This is normal for Lambda with Java.
Subsequent requests are fast (~100-300ms).

### Need help?

Check the detailed README: `README.simple.md`
