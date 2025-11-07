# Custom Domain Setup Guide

This guide will help you set up **www.seemenuai.com** for your SeeMenu application.

## Overview

After setup, your application will be accessible at:
- **Frontend**: https://www.seemenuai.com (and https://seemenuai.com)
- **Backend API**: https://api.seemenuai.com

## Prerequisites

- AWS Account with appropriate permissions
- AWS CLI configured
- Domain name: seemenuai.com

## Step 1: Register Domain in Route 53

### Option A: Register New Domain through AWS

**Using AWS Console** (Recommended):
1. Go to [Route 53 Console](https://console.aws.amazon.com/route53/)
2. Click "Registered domains" → "Register domain"
3. Search for "seemenuai.com"
4. Follow the registration wizard (costs ~$13/year for .com)
5. Complete contact information and payment

**Using AWS CLI**:
```bash
# Check if domain is available
aws route53domains check-domain-availability \
  --domain-name seemenuai.com \
  --region us-east-1

# Register domain (replace with your contact info)
aws route53domains register-domain \
  --domain-name seemenuai.com \
  --duration-in-years 1 \
  --region us-east-1 \
  --admin-contact FirstName=John,LastName=Doe,ContactType=PERSON,Email=your@email.com,PhoneNumber=+1.1234567890,City=Seattle,State=WA,CountryCode=US,ZipCode=98101,AddressLine1="123 Main St" \
  --registrant-contact FirstName=John,LastName=Doe,ContactType=PERSON,Email=your@email.com,PhoneNumber=+1.1234567890,City=Seattle,State=WA,CountryCode=US,ZipCode=98101,AddressLine1="123 Main St" \
  --tech-contact FirstName=John,LastName=Doe,ContactType=PERSON,Email=your@email.com,PhoneNumber=+1.1234567890,City=Seattle,State=WA,CountryCode=US,ZipCode=98101,AddressLine1="123 Main St"
```

### Option B: Use Existing Domain from Another Registrar

If you already own seemenuai.com elsewhere (GoDaddy, Namecheap, etc.):

1. **Create a hosted zone in Route 53**:
```bash
aws route53 create-hosted-zone \
  --name seemenuai.com \
  --caller-reference $(date +%s)
```

2. **Get the nameservers**:
```bash
aws route53 list-hosted-zones-by-name \
  --dns-name seemenuai.com \
  --query "HostedZones[0].Id" \
  --output text
```

Then get the NS records:
```bash
aws route53 list-resource-record-sets \
  --hosted-zone-id YOUR_ZONE_ID \
  --query "ResourceRecordSets[?Type=='NS'].ResourceRecords[*].Value" \
  --output table
```

3. **Update nameservers at your domain registrar** to point to Route 53's nameservers (from step 2)

**Wait 24-48 hours** for nameserver propagation.

---

## Step 2: Request SSL Certificate (IMPORTANT!)

**The certificate MUST be in the `us-east-1` region** for CloudFront to use it.

### Using AWS Console (Recommended):

1. Switch to **US East (N. Virginia)** region (us-east-1)
2. Go to [Certificate Manager](https://console.aws.amazon.com/acm/home?region=us-east-1)
3. Click "Request certificate" → "Request a public certificate"
4. Add domain names:
   - `seemenuai.com`
   - `*.seemenuai.com` (wildcard for subdomains)
5. Select "DNS validation"
6. Click "Request"
7. **Important**: Click "Create records in Route 53" button to auto-validate
8. Wait 5-30 minutes for validation to complete
9. **Copy the Certificate ARN** (looks like `arn:aws:acm:us-east-1:123456789012:certificate/...`)

### Using AWS CLI:

```bash
# Request certificate in us-east-1 (REQUIRED for CloudFront)
CERT_ARN=$(aws acm request-certificate \
  --domain-name seemenuai.com \
  --subject-alternative-names "*.seemenuai.com" "www.seemenuai.com" \
  --validation-method DNS \
  --region us-east-1 \
  --query CertificateArn \
  --output text)

echo "Certificate ARN: $CERT_ARN"

# Get validation records
aws acm describe-certificate \
  --certificate-arn $CERT_ARN \
  --region us-east-1 \
  --query "Certificate.DomainValidationOptions[0].ResourceRecord"

# Get the hosted zone ID
HOSTED_ZONE_ID=$(aws route53 list-hosted-zones-by-name \
  --dns-name seemenuai.com \
  --query "HostedZones[0].Id" \
  --output text | cut -d'/' -f3)

# Auto-create DNS validation records (if domain is in Route 53)
# Note: This requires parsing the certificate details, easier via console
```

**Save the Certificate ARN** - you'll need it for deployment!

---

## Step 3: Configure Domain Settings (One-time)

The domain name and certificate ARN are stored in `cdk.json` so you don't need to pass them every time:

```json
{
  "context": {
    "domainName": "seemenuai.com",
    "certificateArn": "arn:aws:acm:us-east-1:993399330820:certificate/85fb126a-c079-45c9-9604-fad357ba0618"
  }
}
```

**These are already configured for seemenuai.com.** If you're using a different domain, edit `cdk.json` and update these values.

---

## Step 4: Deploy with Custom Domain

Once the certificate is **validated** (status: "Issued"), deploy your stack:

```bash
cd /Users/fengpeng/workspace/SeeMenuCDK

# Build the CDK app
npm run build

# Deploy (domain and certificate automatically loaded from cdk.json)
npx cdk deploy --require-approval never
```

**Or** if you also need to update the OpenAI key:
```bash
npx cdk deploy -c openaiApiKey=sk-your-key-here --require-approval never
```

The deployment will:
1. Configure CloudFront with custom domain certificates
2. Create API Gateway custom domain
3. Create Route 53 A records pointing to CloudFront and API Gateway
4. Deploy your application

**Deployment takes about 10-15 minutes** (CloudFront distribution creation is slow).

---

## Step 5: Verify Your Deployment

### Check Stack Outputs

```bash
aws cloudformation describe-stacks \
  --stack-name SeeMenu \
  --query "Stacks[0].Outputs" \
  --output table
```

You should see:
- `BackendApiUrl`: https://api.seemenuai.com
- `CustomDomainUrl`: https://www.seemenuai.com
- `ApiCustomDomainUrl`: https://api.seemenuai.com

### Test the Frontend

```bash
# Test www domain
curl -I https://www.seemenuai.com
# Should return 200 OK

# Test apex domain
curl -I https://seemenuai.com
# Should return 200 OK
```

### Test the Backend API

```bash
# Test API with custom domain
curl https://api.seemenuai.com/api/menu/health

# Should return: {"status":"ok"} or similar
```

### Test in Browser

Visit https://www.seemenuai.com and verify:
- Site loads correctly
- SSL certificate is valid (green padlock)
- API calls work

---

## Step 6: Update Frontend Configuration

If your frontend has hardcoded API URLs, update them to use the custom domain:

```bash
# In your frontend code, change API_URL from:
# https://xxx.execute-api.us-east-1.amazonaws.com/prod
# To:
# https://api.seemenuai.com
```

After updating, redeploy:
```bash
cd /Users/fengpeng/workspace/SeeMenu/frontend
npm run build

cd /Users/fengpeng/workspace/SeeMenuCDK
./scripts/deploy-frontend.sh
```

---

## Troubleshooting

### Certificate Validation Stuck

**Symptom**: Certificate status shows "Pending validation" for >30 minutes

**Solution**:
1. Check Route 53 has the CNAME validation record
2. Verify domain nameservers are pointing to Route 53
3. Use `dig` to verify DNS propagation:
```bash
dig _xxx.seemenuai.com CNAME
```

### "No hosted zone found" Error

**Symptom**: CDK fails with "No hosted zone found for domain seemenuai.com"

**Solution**:
1. Verify hosted zone exists:
```bash
aws route53 list-hosted-zones-by-name --dns-name seemenuai.com
```

2. If missing, create it:
```bash
aws route53 create-hosted-zone \
  --name seemenuai.com \
  --caller-reference $(date +%s)
```

### CloudFront Returns 403 Error

**Symptom**: Domain works but shows 403 Forbidden

**Possible causes**:
1. CloudFront cache needs clearing:
```bash
DISTRIBUTION_ID=$(aws cloudformation describe-stacks \
  --stack-name SeeMenu \
  --query "Stacks[0].Outputs[?OutputKey=='CloudFrontDistributionId'].OutputValue" \
  --output text)

aws cloudfront create-invalidation \
  --distribution-id $DISTRIBUTION_ID \
  --paths "/*"
```

2. Certificate domain mismatch - verify certificate includes both `seemenuai.com` and `*.seemenuai.com`

### API Gateway Custom Domain Not Working

**Symptom**: `https://api.seemenuai.com` returns errors

**Solution**:
1. Check certificate validation status in ACM (us-east-1)
2. Verify A record exists in Route 53:
```bash
aws route53 list-resource-record-sets \
  --hosted-zone-id YOUR_ZONE_ID \
  --query "ResourceRecordSets[?Name=='api.seemenuai.com.']"
```

3. Wait for DNS propagation (up to 48 hours, usually minutes)

### DNS Propagation Check

```bash
# Check from your location
nslookup www.seemenuai.com

# Check globally
dig www.seemenuai.com @8.8.8.8
dig api.seemenuai.com @8.8.8.8
```

---

## Cost Estimate with Custom Domain

| Service | Monthly Cost |
|---------|--------------|
| Route 53 Hosted Zone | $0.50 |
| Route 53 Queries | $0.40/million (negligible) |
| ACM Certificate | **FREE** |
| Domain Registration | $13/year (~$1.08/month) |
| **Total Additional** | **~$1.60/month** |

Plus existing infrastructure costs (~$5-10/month).

---

## Updating Domain Configuration Later

### To update certificate (e.g., renewal):
Edit `cdk.json` and update the `certificateArn`:
```json
{
  "context": {
    "certificateArn": "arn:aws:acm:us-east-1:ACCOUNT_ID:certificate/NEW_CERT_ID"
  }
}
```
Then deploy:
```bash
npx cdk deploy --require-approval never
```

### To remove custom domain:
Remove or comment out the `domainName` and `certificateArn` from `cdk.json`:
```json
{
  "context": {
    // "domainName": "seemenuai.com",
    // "certificateArn": "arn:aws:acm:us-east-1:..."
  }
}
```
Then deploy:
```bash
npx cdk deploy --require-approval never
```

The stack will fall back to CloudFront and API Gateway default URLs.

---

## Security Notes

1. **HTTPS Only**: Both CloudFront and API Gateway redirect HTTP → HTTPS
2. **TLS 1.2+**: Enforced on both frontend and backend
3. **Certificate Auto-Renewal**: ACM automatically renews certificates
4. **DNSSEC**: Consider enabling in Route 53 for additional security

---

## Next Steps

After setup, consider:
1. **SEO**: Submit sitemap to Google Search Console
2. **Analytics**: Add Google Analytics or similar
3. **Monitoring**: Set up CloudWatch alarms for errors
4. **Email**: Configure SES for transactional emails from @seemenuai.com
5. **CDN**: Optimize CloudFront caching policies for better performance

---

## Support

If you encounter issues:
1. Check CloudWatch logs: `aws logs tail /aws/lambda/seemenu-backend --follow`
2. Verify certificate status in ACM (us-east-1 region)
3. Check Route 53 records are created correctly
4. Use `dig` and `nslookup` to verify DNS configuration

## Quick Reference

**Configuration File:**
Domain and certificate are stored in `cdk.json`:
```json
{
  "context": {
    "domainName": "seemenuai.com",
    "certificateArn": "arn:aws:acm:us-east-1:993399330820:certificate/85fb126a-c079-45c9-9604-fad357ba0618"
  }
}
```

**Key Commands:**
```bash
# Deploy (reads domain/certificate from cdk.json)
npx cdk deploy --require-approval never

# Check certificate status
aws acm describe-certificate \
  --certificate-arn arn:aws:acm:us-east-1:993399330820:certificate/85fb126a-c079-45c9-9604-fad357ba0618 \
  --region us-east-1

# View stack outputs
aws cloudformation describe-stacks \
  --stack-name SeeMenu \
  --query "Stacks[0].Outputs"
```
