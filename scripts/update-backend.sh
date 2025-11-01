#!/bin/bash

# Update Lambda function with new backend code
# Usage: ./scripts/update-backend.sh [environment]

set -e

ENVIRONMENT=${1:-dev}

echo "Updating backend Lambda function for environment: $ENVIRONMENT"

# Build backend
echo "Building backend..."
cd ../SeeMenu/backend
mvn clean package -DskipTests

cd ../../SeeMenuCDK

# Get function name
FUNCTION_NAME="seemenu-backend-${ENVIRONMENT}"

echo "Updating Lambda function: $FUNCTION_NAME"

# Update function code
aws lambda update-function-code \
  --function-name $FUNCTION_NAME \
  --zip-file fileb://../SeeMenu/backend/target/seemenu-backend-0.0.1-SNAPSHOT.jar

echo "Waiting for update to complete..."
aws lambda wait function-updated \
  --function-name $FUNCTION_NAME

echo "Backend updated successfully!"
