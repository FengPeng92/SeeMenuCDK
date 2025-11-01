# SeeMenu CDK Infrastructure

**Simple, serverless AWS infrastructure for ~$5-10/month**

AWS CDK infrastructure code for deploying the SeeMenu application using Lambda, API Gateway, S3, and CloudFront.

---

📖 **[Read the simplified guide](README.simple.md)** for the serverless architecture.

🚀 **[Quick Start Guide](QUICKSTART.md)** - Deploy in 10 minutes!

---

## Architecture Overview

This CDK stack deploys a complete production-ready infrastructure including:

### Backend Infrastructure
- **VPC** with public, private, and isolated subnets across 2 Availability Zones
- **ECS Fargate** cluster for running containerized Spring Boot backend
- **Application Load Balancer** for distributing traffic to backend services
- **ECR Repository** for storing Docker images
- **RDS PostgreSQL** database for data persistence
- **AWS Secrets Manager** for secure credential storage (OpenAI API key, DB credentials)
- **CloudWatch Logs** for application logging

### Frontend Infrastructure
- **S3 Bucket** for hosting Next.js static files
- **CloudFront Distribution** for global content delivery with HTTPS
- **Origin Access Identity** for secure S3 access

### Security Features
- Private subnets for application and database layers
- Security groups with least-privilege access
- Secrets Manager for sensitive configuration
- IAM roles with minimal required permissions
- Database encryption at rest
- CloudFront HTTPS enforcement

## Prerequisites

1. **AWS Account** with appropriate permissions
2. **AWS CLI** configured with credentials
   ```bash
   aws configure
   ```
3. **Node.js** (v18+) and npm
4. **Docker** for building container images
5. **AWS CDK CLI**
   ```bash
   npx cdk --version
   ```

## Project Structure

```
SeeMenuCDK/
├── bin/
│   └── see_menu_cdk.ts          # CDK app entry point
├── lib/
│   └── see_menu_cdk-stack.ts    # Main infrastructure stack
├── scripts/
│   ├── build-and-push-backend.sh    # Build and push Docker image
│   ├── deploy-frontend.sh           # Deploy frontend to S3
│   └── update-backend-service.sh    # Update ECS service
├── Dockerfile.backend           # Multi-stage Dockerfile for backend
├── cdk.json                     # CDK configuration
└── package.json                 # Dependencies
```

## Deployment Guide

### Step 1: Bootstrap CDK (One-time setup)

Bootstrap your AWS account for CDK (if not already done):

```bash
npx cdk bootstrap aws://ACCOUNT-ID/REGION
```

### Step 2: Deploy Infrastructure

Deploy to development environment:

```bash
# Build TypeScript code
npm run build

# Review changes
npx cdk diff -c environment=dev

# Deploy infrastructure
npx cdk deploy -c environment=dev -c openaiApiKey=sk-your-openai-key
```

For production:

```bash
npx cdk deploy -c environment=prod -c openaiApiKey=sk-your-openai-key
```

**Note**: The stack will output important values like:
- Backend ECR Repository URI
- Backend ALB URL
- Frontend S3 Bucket Name
- Frontend CloudFront URL
- Database Endpoint
- Secret ARNs

### Step 3: Build and Push Backend Docker Image

After infrastructure is deployed, build and push the backend:

```bash
# Navigate to SeeMenuCDK directory
cd /path/to/SeeMenuCDK

# Build and push backend image
./scripts/build-and-push-backend.sh dev
```

This script will:
1. Build the Spring Boot application using Maven
2. Create a Docker image with multi-stage build
3. Tag the image appropriately
4. Push to ECR repository

### Step 4: Update ECS Service

Update the ECS service to use the Docker image:

```bash
./scripts/update-backend-service.sh dev
```

Note: Currently, you need to manually update the task definition to use the ECR image. See the "Manual Steps" section below.

### Step 5: Build and Deploy Frontend

```bash
# Build and deploy frontend
./scripts/deploy-frontend.sh dev
```

This script will:
1. Build the Next.js application
2. Upload static files to S3
3. Invalidate CloudFront cache

## Manual Steps (First Deployment)

### Update ECS Task Definition

After pushing the Docker image, you need to update the ECS task definition:

1. Go to AWS Console → ECS → Task Definitions
2. Find `seemenu-backend-dev` task definition
3. Create new revision
4. Update container image to point to your ECR repository:
   ```
   ACCOUNT.dkr.ecr.REGION.amazonaws.com/seemenu-backend-dev:latest
   ```
5. Update ECS service to use the new task definition

**Or use AWS CLI:**

```bash
# Get the current task definition
aws ecs describe-task-definition \
  --task-definition seemenu-backend-dev \
  --query 'taskDefinition' > task-def.json

# Edit task-def.json to update the image URI

# Register new task definition
aws ecs register-task-definition --cli-input-json file://task-def.json

# Update service
aws ecs update-service \
  --cluster seemenu-cluster-dev \
  --service seemenu-backend-service \
  --task-definition seemenu-backend-dev:NEW_REVISION
```

### Configure Frontend API URL

Update the frontend to use the backend ALB URL:

1. Get the Backend ALB URL from stack outputs
2. Update frontend environment variables to point to the ALB URL
3. Rebuild and redeploy frontend

## Environment Variables

### Backend (Spring Boot)

The following environment variables are automatically configured:

- `SPRING_APPLICATION_NAME`: Application name
- `SERVER_PORT`: Server port (8080)
- `SPRING_PROFILES_ACTIVE`: Environment (dev/prod)
- `OPENAI_API_KEY`: From Secrets Manager
- `DB_USERNAME`: From RDS secret
- `DB_PASSWORD`: From RDS secret
- `DB_HOST`: Database endpoint
- `DB_PORT`: Database port
- `DB_NAME`: Database name

### Frontend (Next.js)

Create a `.env.production` file in the frontend directory:

```
NEXT_PUBLIC_API_URL=http://your-alb-url.amazonaws.com
```

## Useful Commands

### CDK Commands

```bash
npm run build       # Compile TypeScript to JavaScript
npm run watch       # Watch for changes and compile
npm run test        # Run jest unit tests
npx cdk diff        # Compare deployed stack with current state
npx cdk synth       # Emit synthesized CloudFormation template
npx cdk deploy      # Deploy stack to AWS
npx cdk destroy     # Delete stack from AWS
```

### Deployment Commands

```bash
# Build and push backend
./scripts/build-and-push-backend.sh [dev|prod]

# Deploy frontend
./scripts/deploy-frontend.sh [dev|prod]

# Update backend service
./scripts/update-backend-service.sh [dev|prod]
```

### AWS CLI Commands

```bash
# View CloudFormation stack outputs
aws cloudformation describe-stacks --stack-name SeeMenu-dev

# View ECS service status
aws ecs describe-services \
  --cluster seemenu-cluster-dev \
  --services seemenu-backend-service

# View recent logs
aws logs tail /ecs/seemenu-backend --follow

# Get secret value
aws secretsmanager get-secret-value \
  --secret-id seemenu/dev/openai-api-key
```

## Cost Optimization

The infrastructure is configured with cost optimization in mind:

- **Development Environment**:
  - 1 NAT Gateway (instead of 2)
  - 1 ECS task (instead of 2+)
  - t3.micro RDS instance
  - 1-day backup retention

- **Production Environment**:
  - 2+ ECS tasks for high availability
  - Multi-AZ RDS deployment
  - 7-day backup retention
  - Deletion protection enabled

### Estimated Monthly Costs (us-east-1)

**Development:**
- VPC: ~$32/month (NAT Gateway)
- ECS Fargate: ~$15/month (1 task, 0.5 vCPU, 1GB RAM)
- RDS t3.micro: ~$15/month
- ALB: ~$20/month
- CloudFront: ~$1/month (low traffic)
- S3: <$1/month
- **Total: ~$85/month**

**Production:** ~$150-200/month (with higher availability and traffic)

## Security Best Practices

1. **Secrets Management**: All sensitive data is stored in AWS Secrets Manager
2. **Network Isolation**: Backend and database run in private subnets
3. **Least Privilege**: IAM roles have minimal required permissions
4. **Encryption**: Data encrypted at rest and in transit
5. **HTTPS**: CloudFront enforces HTTPS for frontend
6. **Security Groups**: Restrict traffic to necessary ports only

## Troubleshooting

### ECS Task Failing to Start

```bash
# Check service events
aws ecs describe-services \
  --cluster seemenu-cluster-dev \
  --services seemenu-backend-service \
  --query 'services[0].events'

# Check task logs
aws logs tail /ecs/seemenu-backend --follow
```

### Frontend Not Loading

1. Check CloudFront distribution status
2. Verify S3 bucket contents
3. Check browser console for CORS errors
4. Invalidate CloudFront cache

### Database Connection Issues

1. Verify security groups allow traffic from ECS tasks
2. Check database secret contains correct credentials
3. Ensure database is in available state

## Cleanup

To delete all resources:

```bash
# Destroy the stack
npx cdk destroy -c environment=dev

# Note: RDS with deletion protection enabled (prod)
# must have it disabled first
```

## Contributing

When making infrastructure changes:

1. Update the stack code in `lib/see_menu_cdk-stack.ts`
2. Test with `npx cdk diff`
3. Deploy to dev first
4. Document any new outputs or manual steps
5. Update this README

## Additional Resources

- [AWS CDK Documentation](https://docs.aws.amazon.com/cdk/)
- [ECS Best Practices](https://docs.aws.amazon.com/AmazonECS/latest/bestpracticesguide/)
- [CloudFront Documentation](https://docs.aws.amazon.com/cloudfront/)
- [RDS Best Practices](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_BestPractices.html)

## License

Same as parent SeeMenu project
