#!/bin/bash

# Automatically apply Lambda modifications to Spring Boot backend
# Usage: ./backend-lambda-setup/apply-lambda-changes.sh

set -e

BACKEND_DIR="../SeeMenu/backend"
POM_FILE="$BACKEND_DIR/pom.xml"

echo "Applying Lambda modifications to SeeMenu backend..."

# Check if backend exists
if [ ! -d "$BACKEND_DIR" ]; then
  echo "Error: Backend directory not found at $BACKEND_DIR"
  exit 1
fi

# Copy Lambda handler
echo "[1/3] Copying Lambda handler..."
mkdir -p "$BACKEND_DIR/src/main/java/com/seemenu"
cp backend-lambda-setup/StreamLambdaHandler.java \
   "$BACKEND_DIR/src/main/java/com/seemenu/"
echo "✓ StreamLambdaHandler.java copied"

# Check if dependencies already added
if grep -q "aws-serverless-java-container" "$POM_FILE"; then
  echo "[2/3] AWS Serverless dependency already exists"
else
  echo "[2/3] Adding AWS Serverless dependency..."
  echo "Please manually add the following dependencies to $POM_FILE:"
  echo ""
  echo "<dependency>"
  echo "    <groupId>com.amazonaws.serverless</groupId>"
  echo "    <artifactId>aws-serverless-java-container-springboot3</artifactId>"
  echo "    <version>2.0.3</version>"
  echo "</dependency>"
  echo ""
fi

if grep -q "software.amazon.awssdk" "$POM_FILE"; then
  echo "[3/3] AWS SDK dependency already exists"
else
  echo "[3/3] Adding AWS SDK dependency..."
  echo "Please manually add the following dependency to $POM_FILE:"
  echo ""
  echo "<dependency>"
  echo "    <groupId>software.amazon.awssdk</groupId>"
  echo "    <artifactId>secretsmanager</artifactId>"
  echo "    <version>2.20.0</version>"
  echo "</dependency>"
  echo ""
fi

echo ""
echo "Next steps:"
echo "1. Add the dependencies shown above to $POM_FILE"
echo "2. Build: cd $BACKEND_DIR && mvn clean package"
echo "3. Deploy: ./scripts/deploy-all.sh dev YOUR_OPENAI_KEY"
echo ""
echo "For detailed instructions, see: backend-lambda-setup/BACKEND_MODIFICATIONS.md"
