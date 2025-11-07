# SeeMenu CDK - Serverless Infrastructure

Simple, cost-effective AWS infrastructure for the SeeMenu application using serverless architecture.

**Cost: ~$5-10/month** with light to medium traffic.

## Architecture

```
Internet
    │
    ├─→ CloudFront → S3 (Frontend - Next.js static files)
    │
    └─→ API Gateway → Lambda (Backend - Spring Boot)
                        │
                        └─→ Secrets Manager (OpenAI API Key)
```

### What's Included

**Backend:**
- **AWS Lambda** (Java 17) - Serverless Spring Boot application
- **API Gateway** - REST API endpoint with CORS support
- **Secrets Manager** - Secure storage for OpenAI API key

**Frontend:**
- **S3** - Static file hosting for Next.js build
- **CloudFront** - Global CDN with HTTPS and custom error pages

**Benefits:**
- ✅ Auto-scaling (Lambda scales to zero and up automatically)
- ✅ Pay only for what you use
- ✅ No servers to manage
- ✅ Automatic builds and deployments
- ✅ HTTPS by default

## Prerequisites

1. **AWS Account** with appropriate permissions
2. **AWS CLI** configured with credentials
   ```bash
   aws configure
   aws sts get-caller-identity  # Verify
   ```
3. **Node.js** (v18+) and npm
4. **Java 17** and Maven 3.6+
5. **SeeMenu Backend** with Lambda modifications (see below)

## Quick Start

### Step 1: Prepare Backend for Lambda

Ensure your SeeMenu backend has the Lambda handler:

```bash
cd ../SeeMenu/backend

# Verify these dependencies exist in pom.xml:
# - aws-serverless-java-container-springboot3
# - secretsmanager (AWS SDK)

# Verify StreamLambdaHandler.java exists
ls src/main/java/com/seemenu/StreamLambdaHandler.java

# Build
mvn clean package
```

See `backend-lambda-setup/BACKEND_MODIFICATIONS.md` for detailed setup instructions.

### Step 2: Bootstrap CDK (One-time)

```bash
cd SeeMenuCDK
npm install
npx cdk bootstrap
```

### Step 3: Deploy Everything

**Single command deployment:**

```bash
./scripts/deploy-all.sh dev YOUR-OPENAI-API-KEY
```

This script will:
1. Build the Spring Boot backend (Maven)
2. Build the CDK app (TypeScript)
3. Deploy infrastructure (Lambda, API Gateway, S3, CloudFront, Secrets Manager)
4. Build and deploy frontend (Next.js static export)
5. Output your deployment URLs

**Or deploy manually:**

```bash
# Build CDK app
npm run build

# Deploy with OpenAI key (first time only)
npx cdk deploy -c openaiApiKey=YOUR-OPENAI-API-KEY --require-approval never

# Subsequent deployments (key and domain already configured)
npx cdk deploy --require-approval never

# Note: Domain name and certificate are stored in cdk.json
# No need to pass them on every deployment
```

### Step 4: Test Your Deployment

```bash
# Get your API URL from CloudFormation outputs
API_URL=$(aws cloudformation describe-stacks \
  --stack-name SeeMenu \
  --query "Stacks[0].Outputs[?OutputKey=='BackendApiUrl'].OutputValue" \
  --output text)

# Test health endpoint
curl ${API_URL}api/menu/health

# Frontend URL will be in the CloudFormation outputs as "FrontendUrl"
```

## Project Structure

```
SeeMenuCDK/
├── bin/
│   └── see_menu_cdk.ts              # CDK app entry point
├── lib/
│   └── see_menu_cdk-stack.ts        # Infrastructure stack definition
├── backend-lambda-setup/
│   ├── StreamLambdaHandler.java     # Lambda handler template
│   ├── BACKEND_MODIFICATIONS.md     # Backend setup guide
│   └── apply-lambda-changes.sh      # Helper script
├── scripts/
│   ├── deploy-all.sh                # Complete deployment script
│   ├── update-backend.sh            # Update Lambda function only
│   └── deploy-frontend.sh           # Update frontend only
├── test/
│   └── see_menu_cdk.test.ts         # CDK stack tests
└── README.md                        # This file
```

## Updating Your Application

### Update Backend Code

```bash
cd ../SeeMenu/backend
# Make your changes...
mvn clean package

cd ../../SeeMenuCDK
./scripts/update-backend.sh
```

### Update Frontend Code

```bash
cd ../SeeMenu/frontend
# Make your changes...
npm run build

cd ../../SeeMenuCDK
./scripts/deploy-frontend.sh
```

Or just redeploy everything:
```bash
./scripts/deploy-all.sh
```

## Viewing Logs

```bash
# Stream Lambda logs in real-time
aws logs tail /aws/lambda/seemenu-backend --follow

# View last 30 minutes
aws logs tail /aws/lambda/seemenu-backend --since 30m

# View specific time range
aws logs tail /aws/lambda/seemenu-backend \
  --since "2025-01-01T10:00:00" \
  --until "2025-01-01T11:00:00"
```

## Cost Breakdown

### Light Usage (< 10,000 requests/month)

| Service | Monthly Cost |
|---------|--------------|
| Lambda | $0-2 (mostly Free Tier) |
| API Gateway | $0-2 (Free Tier: 1M requests) |
| S3 | <$1 |
| CloudFront | ~$1 |
| Secrets Manager | $0.40 |
| **Total** | **~$5/month** |

### Medium Usage (100,000 requests/month)

| Service | Monthly Cost |
|---------|--------------|
| Lambda (1024MB, 3s avg) | ~$5 |
| API Gateway | ~$4 |
| S3 | <$1 |
| CloudFront | ~$2 |
| Secrets Manager | $0.40 |
| **Total** | **~$12/month** |

**Free Tier Benefits (first 12 months):**
- Lambda: 1M requests/month free
- API Gateway: 1M requests/month free
- S3: 5GB storage free
- CloudFront: 1TB transfer free

## Performance Notes

**Lambda Cold Starts:**
- First request after inactivity: ~5-10 seconds
- Subsequent requests: ~100-300ms
- Cold starts occur when Lambda has to initialize the Java runtime and Spring Boot

**Optimization Tips:**
1. **Increase Memory**: More memory = more CPU = faster cold starts
   ```typescript
   // In lib/see_menu_cdk-stack.ts
   memorySize: 2048,  // Increase from 1024
   ```

2. **Increase Timeout**: For complex operations
   ```typescript
   timeout: cdk.Duration.seconds(90),  // Increase from 60
   ```

3. **Provisioned Concurrency**: Eliminates cold starts (adds ~$10-15/month)
   ```typescript
   reservedConcurrentExecutions: 1,
   ```

4. **Keep Warm**: Use scheduled CloudWatch Events to ping every 5 minutes (adds ~$1/month)

## Useful CDK Commands

```bash
npm run build       # Compile TypeScript to JavaScript
npm run watch       # Watch for changes and compile
npm run test        # Run jest unit tests
npx cdk diff        # Compare deployed stack with current state
npx cdk synth       # Emit synthesized CloudFormation template
npx cdk deploy      # Deploy stack to AWS
npx cdk destroy     # Delete stack from AWS
```

## Monitoring Costs

```bash
# View current month costs by service
aws ce get-cost-and-usage \
  --time-period Start=2025-01-01,End=2025-01-31 \
  --granularity MONTHLY \
  --metrics BlendedCost \
  --group-by Type=SERVICE

# Set up billing alarm (alerts when cost exceeds threshold)
aws cloudwatch put-metric-alarm \
  --alarm-name "SeeMenu-Cost-Alert" \
  --alarm-description "Alert when monthly cost exceeds $20" \
  --metric-name EstimatedCharges \
  --namespace AWS/Billing \
  --statistic Maximum \
  --period 86400 \
  --evaluation-periods 1 \
  --threshold 20 \
  --comparison-operator GreaterThanThreshold
```

## Troubleshooting

### Lambda Timeout Errors

**Symptom:** API returns 504 Gateway Timeout

**Solution:** Increase timeout in `lib/see_menu_cdk-stack.ts`:
```typescript
timeout: cdk.Duration.seconds(90),  // Increase from 60
```

### Out of Memory Errors

**Symptom:** Lambda logs show "OutOfMemory" or crashes

**Solution:** Increase memory in `lib/see_menu_cdk-stack.ts`:
```typescript
memorySize: 2048,  // Increase from 1024
```

### Cold Starts Too Slow

**Symptom:** First request takes 10+ seconds

**Options:**
1. Accept it (only affects first request after inactivity)
2. Increase memory for more CPU
3. Use Provisioned Concurrency (costs more)
4. Keep Lambda warm with scheduled pings

### Frontend Not Updating

**Symptom:** Changes not visible on CloudFront URL

**Cause:** CloudFront cache

**Solution:**
```bash
# The deployment automatically invalidates cache, but you can do it manually:
DISTRIBUTION_ID=$(aws cloudformation describe-stacks \
  --stack-name SeeMenu \
  --query "Stacks[0].Outputs[?OutputKey=='CloudFrontDistributionId'].OutputValue" \
  --output text)

aws cloudfront create-invalidation \
  --distribution-id $DISTRIBUTION_ID \
  --paths "/*"
```

### Backend Returns 502 Bad Gateway

**Symptom:** API Gateway returns 502

**Cause:** Lambda function error or timeout

**Solution:**
```bash
# Check Lambda logs
aws logs tail /aws/lambda/seemenu-backend --follow

# Common causes:
# 1. Missing dependencies in JAR
# 2. StreamLambdaHandler not found
# 3. Spring Boot startup error
# 4. Timeout (increase duration)
```

### "Secret not found" Error

**Symptom:** Lambda can't access OpenAI API key

**Solution:**
```bash
# Verify secret exists
aws secretsmanager describe-secret \
  --secret-id seemenu/prod/openai-api-key

# Update secret if needed
aws secretsmanager update-secret \
  --secret-id seemenu/prod/openai-api-key \
  --secret-string "YOUR-NEW-API-KEY"
```

## Clean Up

To delete all resources:

```bash
npx cdk destroy
```

This will remove:
- Lambda function
- API Gateway
- S3 bucket (and all contents)
- CloudFront distribution
- Secrets Manager secret (after 30-day recovery window)

## Security Best Practices

1. **Secrets Management**: OpenAI API key stored in AWS Secrets Manager
2. **IAM Least Privilege**: Lambda has minimal permissions (read secret only)
3. **HTTPS Enforced**: CloudFront redirects HTTP to HTTPS
4. **CORS Configured**: API Gateway has proper CORS headers
5. **No Public Access**: S3 bucket blocks public access (CloudFront OAC only)
6. **Encryption**:
   - S3 uses SSE-S3 encryption
   - Secrets Manager encrypts at rest
   - CloudFront uses TLS 1.2+

## When to Scale Up

If your side project grows beyond serverless limits:

1. **Add a Database**:
   - DynamoDB (serverless, pay-per-request)
   - Aurora Serverless (managed PostgreSQL/MySQL)

2. **Add Caching**:
   - API Gateway cache
   - CloudFront edge caching (already enabled)
   - ElastiCache (Redis/Memcached)

3. **Enable Provisioned Concurrency**: Eliminate cold starts

4. **Set up CI/CD**: GitHub Actions → automatic deployments

5. **Add Monitoring**:
   - CloudWatch Alarms
   - X-Ray distributed tracing
   - CloudWatch Insights for log analysis

6. **Consider ECS/Fargate**: If cold starts become unacceptable (costs ~$50-100/month)

## FAQ

**Q: Why Lambda instead of ECS?**
A: For low to medium traffic, Lambda is simpler, cheaper, and requires zero server management. You only pay for actual request time.

**Q: What about the 10-second cold start?**
A: It only happens on the first request after inactivity. For a side project with continuous traffic, most users won't notice.

**Q: Can I add a database later?**
A: Yes! You can add DynamoDB (serverless) or RDS/Aurora whenever needed.

**Q: Is this production-ready?**
A: For side projects and startups, yes. For business-critical applications requiring SLAs and <100ms response times, consider ECS/Fargate.

**Q: How do I set up a custom domain?**
A: See `CUSTOM_DOMAIN_SETUP.md` for detailed instructions. The domain configuration is stored in `cdk.json` so you don't need to pass it on every deployment.

**Q: Can I use this for APIs other than Spring Boot?**
A: Yes! Replace the Lambda code with any Java, Node.js, Python, Go, or .NET application.

## Additional Resources

- [AWS CDK Documentation](https://docs.aws.amazon.com/cdk/)
- [AWS Lambda Best Practices](https://docs.aws.amazon.com/lambda/latest/dg/best-practices.html)
- [Spring Boot on Lambda](https://github.com/awslabs/aws-serverless-java-container)
- [CloudFront Documentation](https://docs.aws.amazon.com/cloudfront/)
- [API Gateway Documentation](https://docs.aws.amazon.com/apigateway/)

## Support

For issues:
1. Check CloudWatch logs: `aws logs tail /aws/lambda/seemenu-backend --follow`
2. Review `backend-lambda-setup/BACKEND_MODIFICATIONS.md`
3. Check Lambda function configuration in AWS Console
4. Verify CDK diff: `npx cdk diff`

## License

Same as parent SeeMenu project.
