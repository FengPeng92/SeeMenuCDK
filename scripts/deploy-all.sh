#!/bin/bash

# Complete deployment script for SeeMenu
# Usage: ./scripts/deploy-all.sh [environment] [openai-api-key]

set -e

ENVIRONMENT=${1:-dev}
OPENAI_API_KEY=$2

if [ -z "$OPENAI_API_KEY" ]; then
  echo "Error: OpenAI API key is required"
  echo "Usage: ./scripts/deploy-all.sh [environment] [openai-api-key]"
  exit 1
fi

echo "================================="
echo "SeeMenu Deployment - ${ENVIRONMENT}"
echo "================================="

# Step 1: Build backend
echo ""
echo "[1/4] Building Spring Boot backend..."
cd ../SeeMenu/backend
mvn clean package -DskipTests
cd ../../SeeMenuCDK

# Step 2: Build CDK app
echo ""
echo "[2/4] Building CDK app..."
npm run build

# Step 3: Deploy infrastructure
echo ""
echo "[3/4] Deploying infrastructure to AWS..."
npx cdk deploy \
  -c environment=$ENVIRONMENT \
  -c openaiApiKey=$OPENAI_API_KEY \
  --require-approval never

# Get the API Gateway URL from CloudFormation outputs
echo ""
echo "[4/4] Deploying frontend..."

# Get the backend API URL
BACKEND_API_URL=$(aws cloudformation describe-stacks \
  --stack-name SeeMenu-${ENVIRONMENT} \
  --query "Stacks[0].Outputs[?OutputKey=='BackendApiUrl'].OutputValue" \
  --output text)

echo "Backend API URL: $BACKEND_API_URL"

# Update frontend environment
cd ../SeeMenu/frontend
cat > .env.production << EOF
NEXT_PUBLIC_API_URL=$BACKEND_API_URL
EOF

# Build frontend
npm run build

# Deploy to S3
cd ../../SeeMenuCDK
./scripts/deploy-frontend.sh $ENVIRONMENT

echo ""
echo "================================="
echo "Deployment Complete!"
echo "================================="
echo ""
echo "Frontend URL: https://$(aws cloudformation describe-stacks \
  --stack-name SeeMenu-${ENVIRONMENT} \
  --query "Stacks[0].Outputs[?OutputKey=='FrontendUrl'].OutputValue" \
  --output text | cut -d'/' -f3)"
echo "Backend API: $BACKEND_API_URL"
echo ""
echo "Test your backend:"
echo "curl ${BACKEND_API_URL}api/menu/health"
echo ""
