#!/bin/bash

# Deploy frontend to S3 and invalidate CloudFront cache
# Usage: ./scripts/deploy-frontend.sh [environment]

set -e

ENVIRONMENT=${1:-dev}
SEEMENU_DIR="../SeeMenu"
FRONTEND_DIR="$SEEMENU_DIR/frontend"

echo "Deploying frontend for environment: $ENVIRONMENT"

# Get AWS region
AWS_REGION=$(aws configure get region)
if [ -z "$AWS_REGION" ]; then
  AWS_REGION="us-east-1"
fi

# Get S3 bucket name from CloudFormation stack output
BUCKET_NAME=$(aws cloudformation describe-stacks \
  --stack-name SeeMenu-${ENVIRONMENT} \
  --query "Stacks[0].Outputs[?OutputKey=='FrontendBucketName'].OutputValue" \
  --output text \
  --region $AWS_REGION)

if [ -z "$BUCKET_NAME" ]; then
  echo "Error: Could not find S3 bucket name from stack outputs"
  exit 1
fi

echo "S3 Bucket: $BUCKET_NAME"

# Check if frontend is already built
if [ ! -d "$FRONTEND_DIR/out" ]; then
  echo "Building frontend..."
  cd $FRONTEND_DIR
  npm run build
  cd -
fi

# Deploy to S3
echo "Deploying to S3..."
aws s3 sync $FRONTEND_DIR/out/ s3://$BUCKET_NAME/ --delete --region $AWS_REGION

# Get CloudFront distribution ID and invalidate cache
DISTRIBUTION_DOMAIN=$(aws cloudformation describe-stacks \
  --stack-name SeeMenu-${ENVIRONMENT} \
  --query "Stacks[0].Outputs[?OutputKey=='FrontendUrl'].OutputValue" \
  --output text \
  --region $AWS_REGION | cut -d'/' -f3)

DISTRIBUTION_ID=$(aws cloudfront list-distributions \
  --query "DistributionList.Items[?DomainName=='${DISTRIBUTION_DOMAIN}'].Id" \
  --output text)

if [ -n "$DISTRIBUTION_ID" ]; then
  echo "Invalidating CloudFront cache..."
  aws cloudfront create-invalidation \
    --distribution-id $DISTRIBUTION_ID \
    --paths "/*" > /dev/null
  echo "CloudFront invalidation created"
fi

echo ""
echo "Frontend deployed successfully!"
echo "URL: https://$DISTRIBUTION_DOMAIN"
