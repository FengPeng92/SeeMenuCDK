# SeeMenu CDK - Simplified Serverless Infrastructure

Simple, cost-effective AWS infrastructure for the SeeMenu side project.

## Cost: ~$5-10/month

Unlike traditional architectures costing $85+/month, this serverless approach costs:
- **Lambda**: ~$1-2/month (pay per request)
- **API Gateway**: ~$1-2/month (pay per request)
- **S3**: <$1/month
- **CloudFront**: ~$1/month
- **Secrets Manager**: $0.40/month
- **Total**: $5-10/month with light traffic

## Architecture

```
Internet
    │
    ├─→ CloudFront → S3 (Frontend - Next.js)
    │
    └─→ API Gateway → Lambda (Backend - Spring Boot)
                        │
                        └─→ Secrets Manager (OpenAI API Key)
```

**What's NOT included** (to save cost):
- ❌ VPC ($32/month saved)
- ❌ NAT Gateway ($32/month saved)
- ❌ ECS/Fargate ($15/month saved)
- ❌ ALB ($20/month saved)
- ❌ RDS Database ($15/month saved)

## Quick Start

### 1. Prerequisites

```bash
# Install and configure AWS CLI
aws configure

# Verify you have:
- Node.js 18+
- Java 17+
- Maven 3.6+
```

### 2. Prepare Your Backend for Lambda

```bash
cd SeeMenuCDK

# Follow the instructions in this file:
cat backend-lambda-setup/BACKEND_MODIFICATIONS.md

# Key steps:
# - Add AWS Serverless Java Container dependency
# - Add StreamLambdaHandler.java
# - Add Secrets Manager SDK dependency
```

### 3. Bootstrap AWS CDK (One-time)

```bash
npx cdk bootstrap
```

### 4. Deploy Everything

```bash
# One command to deploy it all!
./scripts/deploy-all.sh dev sk-your-openai-api-key-here
```

That's it! The script will:
1. Build your Spring Boot backend
2. Deploy infrastructure (Lambda, API Gateway, S3, CloudFront)
3. Build and deploy frontend
4. Output your URLs

## Update Backend Code

After changing backend code:

```bash
./scripts/update-backend.sh dev
```

## Update Frontend

After changing frontend code:

```bash
cd ../SeeMenu/frontend
npm run build
cd ../../SeeMenuCDK
./scripts/deploy-frontend.sh dev
```

## View Logs

```bash
# Stream Lambda logs
aws logs tail /aws/lambda/seemenu-backend-dev --follow

# Last 10 minutes
aws logs tail /aws/lambda/seemenu-backend-dev --since 10m
```

## Test Your API

```bash
# Get your API URL
API_URL=$(aws cloudformation describe-stacks \
  --stack-name SeeMenu-dev \
  --query "Stacks[0].Outputs[?OutputKey=='BackendApiUrl'].OutputValue" \
  --output text)

# Test health endpoint
curl ${API_URL}api/menu/health
```

## Clean Up

```bash
npx cdk destroy -c environment=dev
```

## Performance Notes

**Lambda Cold Starts:**
- First request: ~5-10 seconds (cold start)
- Subsequent requests: ~100-300ms

**How to improve:**
- Increase memory (more memory = more CPU)
- Use Provisioned Concurrency (eliminates cold starts, but costs more)
- Consider SnapStart for Java (when available in your region)

## Cost Breakdown

### Development/Light Usage (< 10,000 requests/month)

| Service | Monthly Cost |
|---------|--------------|
| Lambda | $0-2 (mostly free tier) |
| API Gateway | $0-2 |
| S3 | <$1 |
| CloudFront | ~$1 |
| Secrets Manager | $0.40 |
| **Total** | **~$5/month** |

### Medium Usage (100,000 requests/month)

| Service | Monthly Cost |
|---------|--------------|
| Lambda | ~$5 |
| API Gateway | ~$4 |
| S3 | <$1 |
| CloudFront | ~$2 |
| Secrets Manager | $0.40 |
| **Total** | **~$12/month** |

## Monitoring Costs

```bash
# View current month AWS costs
aws ce get-cost-and-usage \
  --time-period Start=2025-10-01,End=2025-10-31 \
  --granularity MONTHLY \
  --metrics BlendedCost \
  --group-by Type=SERVICE
```

## Troubleshooting

### Lambda timeout
```bash
# Increase timeout in lib/see_menu_cdk-stack.ts
timeout: cdk.Duration.seconds(60),  // Change from 30 to 60
```

### Out of memory
```bash
# Increase memory in lib/see_menu_cdk-stack.ts
memorySize: 2048,  // Change from 1024 to 2048
```

### Cold starts too slow
Options:
1. Keep it warm with scheduled pings (adds $1-2/month)
2. Use Provisioned Concurrency (adds $10-15/month)
3. Accept the cold start (it's only on first request)

## Project Structure

```
SeeMenuCDK/
├── lib/
│   └── see_menu_cdk-stack.ts       # Infrastructure (Lambda, API GW, S3, etc)
├── backend-lambda-setup/
│   ├── StreamLambdaHandler.java    # Lambda handler for Spring Boot
│   └── BACKEND_MODIFICATIONS.md    # Instructions for backend changes
├── scripts/
│   ├── deploy-all.sh               # Deploy everything
│   ├── update-backend.sh           # Update Lambda function
│   └── deploy-frontend.sh          # Update frontend
└── README.simple.md                # This file
```

## When to Scale Up

If your side project takes off:

1. **Add a database**: DynamoDB (serverless) or RDS (managed)
2. **Add caching**: ElastiCache or DynamoDB DAX
3. **Enable Provisioned Concurrency**: Eliminate cold starts
4. **Add CloudWatch Alarms**: Get notified of issues
5. **Set up CI/CD**: GitHub Actions → automatic deployments

But start simple! 99% of side projects don't need more than this.

## Comparison: Simple vs Complex

| Feature | Simple (Lambda) | Complex (ECS) |
|---------|----------------|---------------|
| Monthly Cost | $5-10 | $85+ |
| Cold Start | 5-10s first request | None |
| Scaling | Automatic | Manual setup |
| Maintenance | Minimal | Regular updates |
| Setup Time | 10 minutes | 1+ hour |
| Best For | Side projects | Production apps |

## FAQ

**Q: Why Lambda instead of ECS?**
A: For a side project with low/medium traffic, Lambda is simpler and cheaper. You only pay for what you use.

**Q: What about the 10-second cold start?**
A: It only happens on the first request after inactivity. For a side project, this is acceptable. Users won't notice if there's continuous traffic.

**Q: Can I add a database later?**
A: Yes! You can add DynamoDB (serverless, pay-per-request) or RDS (managed database) whenever you need it.

**Q: Is this production-ready?**
A: For a side project, yes. For a business-critical application with SLAs, consider the complex architecture.

**Q: How do I monitor it?**
A: CloudWatch Logs automatically capture all output. Use `aws logs tail` to view them.

## Support

For issues:
1. Check CloudWatch logs: `aws logs tail /aws/lambda/seemenu-backend-dev --follow`
2. Review `backend-lambda-setup/BACKEND_MODIFICATIONS.md`
3. Check Lambda function configuration in AWS Console

Happy deploying! 🚀
