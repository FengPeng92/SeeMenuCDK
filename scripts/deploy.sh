#!/bin/bash

# Complete deployment script for SeeMenu Production
# Usage: ./scripts/deploy.sh [openai-api-key]

set -e

OPENAI_API_KEY=$1

if [ -z "$OPENAI_API_KEY" ]; then
  echo "Error: OpenAI API key is required"
  echo "Usage: ./scripts/deploy.sh [openai-api-key]"
  exit 1
fi

echo "================================="
echo "SeeMenu Production Deployment"
echo "================================="

# Step 1: Build CDK app
echo ""
echo "[1/5] Building CDK app..."
npm run build

# Step 2: Deploy infrastructure (ECR, App Runner placeholder, S3, CloudFront)
echo ""
echo "[2/5] Deploying infrastructure to AWS..."
npx cdk deploy \
  -c openaiApiKey=$OPENAI_API_KEY \
  --require-approval never

# Get outputs
echo ""
echo "[3/5] Getting deployment outputs..."

ECR_REPO=$(aws cloudformation describe-stacks \
  --stack-name SeeMenu \
  --query "Stacks[0].Outputs[?OutputKey=='BackendRepositoryUri'].OutputValue" \
  --output text)

echo "ECR Repository: $ECR_REPO"

# Step 4: Build and push Docker image
echo ""
echo "[4/5] Building and pushing backend Docker image..."
cd ../SeeMenu/backend

# Login to ECR
AWS_REGION=$(aws configure get region)
if [ -z "$AWS_REGION" ]; then
  AWS_REGION="us-east-1"
fi

aws ecr get-login-password --region $AWS_REGION | \
  docker login --username AWS --password-stdin $ECR_REPO

# Build and push
docker build -t seemenu-backend .
docker tag seemenu-backend:latest $ECR_REPO:latest
docker push $ECR_REPO:latest

echo "✓ Docker image pushed to ECR"

# Step 5: Update App Runner service
echo ""
echo "[5/5] Updating App Runner service..."
cd ../../SeeMenuCDK

aws apprunner start-deployment \
  --service-arn $(aws apprunner list-services \
    --query "ServiceSummaryList[?ServiceName=='seemenu-backend'].ServiceArn" \
    --output text) \
  --region $AWS_REGION || echo "App Runner service will be created automatically"

echo ""
echo "================================="
echo "Deployment Complete!"
echo "================================="
echo ""

# Get final URLs
BACKEND_URL=$(aws cloudformation describe-stacks \
  --stack-name SeeMenu \
  --query "Stacks[0].Outputs[?OutputKey=='BackendUrl'].OutputValue" \
  --output text)

FRONTEND_URL=$(aws cloudformation describe-stacks \
  --stack-name SeeMenu \
  --query "Stacks[0].Outputs[?OutputKey=='FrontendUrl'].OutputValue" \
  --output text)

echo "Backend URL: $BACKEND_URL"
echo "Frontend URL: $FRONTEND_URL"
echo ""
echo "Note: App Runner may take 2-3 minutes to deploy. Check status with:"
echo "aws apprunner list-services"
echo ""
