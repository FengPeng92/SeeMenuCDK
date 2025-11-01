# SeeMenu Deployment Guide

## Quick Deployment

Deploy everything with a single command:

```bash
# First time deployment (with OpenAI API key)
npx cdk deploy -c openaiApiKey=YOUR_OPENAI_API_KEY --require-approval never

# Subsequent deployments (no API key needed!)
npx cdk deploy --require-approval never
```

**Note:** After the first deployment, the OpenAI API key is stored in AWS Secrets Manager. You only need to pass it again if you want to update the key.

This automatically:
- ✅ Builds the backend JAR
- ✅ Deploys Lambda function
- ✅ Builds the frontend (Next.js)
- ✅ Uploads frontend to S3
- ✅ Invalidates CloudFront cache
- ✅ Updates API Gateway

## What's Deployed

### Backend
- **AWS Lambda** (Java 17) - Spring Boot application
- **API Gateway** - REST API endpoint
- **Secrets Manager** - OpenAI API key storage

### Frontend
- **S3** - Static file hosting
- **CloudFront** - Global CDN with HTTPS

## Update Backend

1. Make changes to `/Users/fengpeng/workspace/SeeMenu/backend/`
2. Run:
```bash
cd /Users/fengpeng/workspace/SeeMenu/backend
mvn clean package -DskipTests
cd ../../SeeMenuCDK
npx cdk deploy --require-approval never
```

## Update Frontend

1. Make changes to `/Users/fengpeng/workspace/SeeMenu/frontend/`
2. Run:
```bash
npx cdk deploy --require-approval never
```

The frontend is **automatically built and deployed** during CDK deployment!

## Deployment URLs

- **Frontend**: https://dt9p4u6u027m0.cloudfront.net
- **Backend API**: https://pea41p50hh.execute-api.us-east-1.amazonaws.com/prod/

## Architecture

```
┌─────────────────┐
│   CloudFront    │ ← Frontend (HTTPS)
└────────┬────────┘
         │
    ┌────▼────┐
    │   S3    │ ← Static Files (Auto-deployed)
    └─────────┘

┌─────────────────┐
│  API Gateway    │ ← Backend API
└────────┬────────┘
         │
    ┌────▼────────┐
    │   Lambda    │ ← Spring Boot (Java 17)
    │   Function  │
    └─────┬───────┘
          │
    ┌─────▼─────────┐
    │    Secrets    │ ← OpenAI API Key
    │    Manager    │
    └───────────────┘
```

## Cost Estimate

**~$5/month** (mostly Free Tier)

- Lambda: $1-2 (Free Tier: 1M requests)
- API Gateway: $1 (Free Tier: 1M requests)
- S3: <$1
- CloudFront: ~$1
- Secrets Manager: $0.40

## Delete Everything

```bash
npx cdk destroy
```

## How It Works

The CDK stack (`lib/see_menu_cdk-stack.ts`) includes:

1. **Auto-build**: Executes `npm run build` in frontend directory during CDK synthesis
2. **BucketDeployment**: Uses `aws-cdk-lib/aws-s3-deployment` to:
   - Upload built files from `frontend/out/` to S3
   - Invalidate CloudFront cache automatically
   - Clean up old files (prune: true)

## Troubleshooting

### Frontend not updating?
CloudFront cache takes 1-2 minutes to invalidate. Check S3 directly:
```bash
aws s3 ls s3://seemenu-frontend-993399330820/index.html
```

### Backend errors?
Check Lambda logs:
```bash
aws logs tail /aws/lambda/seemenu-backend --follow
```

### Cold starts slow?
First request: ~6-8 seconds (Lambda cold start)
Subsequent requests: <1 second

To reduce cold starts:
- Increase Lambda memory (more CPU)
- Use Provisioned Concurrency (costs more)

## Files Modified for Deployment

### Backend
- `pom.xml` - Added Maven Shade plugin for Lambda-compatible JAR
- `StreamLambdaHandler.java` - Lambda request handler

### Frontend
- `next.config.ts` - Enabled static export
- `app/components/MenuUpload.tsx` - Updated API URL to use API Gateway

### CDK
- `lib/see_menu_cdk-stack.ts` - Complete infrastructure as code
  - Lambda + API Gateway (replaced App Runner)
  - S3 + CloudFront
  - Auto-build and deploy frontend
