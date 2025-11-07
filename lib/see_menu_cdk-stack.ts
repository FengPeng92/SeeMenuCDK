import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as targets from 'aws-cdk-lib/aws-route53-targets';
import * as path from 'path';
import { execSync } from 'child_process';

export interface SeeMenuCdkStackProps extends cdk.StackProps {
  /**
   * OpenAI API Key - pass as context variable
   * Example: cdk deploy -c openaiApiKey=sk-...
   */
  openaiApiKey?: string;

  /**
   * Domain name for the application
   * Example: seemenuai.com
   */
  domainName?: string;

  /**
   * Certificate ARN for CloudFront (must be in us-east-1)
   * Example: arn:aws:acm:us-east-1:123456789012:certificate/...
   */
  certificateArn?: string;
}

export class SeeMenuCdkStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: SeeMenuCdkStackProps) {
    super(scope, id, props);

    // ============================================
    // Secrets Manager - Store OpenAI API Key
    // ============================================
    // Only create/update secret if API key is provided
    // Otherwise, reference existing secret
    let openaiApiKeySecret: secretsmanager.ISecret;

    if (props?.openaiApiKey) {
      // Create or update the secret with new key
      openaiApiKeySecret = new secretsmanager.Secret(this, 'OpenAIApiKey', {
        secretName: 'seemenu/prod/openai-api-key',
        description: 'OpenAI API key for SeeMenu backend',
        secretStringValue: cdk.SecretValue.unsafePlainText(props.openaiApiKey),
      });
    } else {
      // Reference existing secret (no updates)
      openaiApiKeySecret = secretsmanager.Secret.fromSecretNameV2(
        this,
        'OpenAIApiKey',
        'seemenu/prod/openai-api-key'
      );
    }

    // ============================================
    // Lambda Function for Backend
    // ============================================
    const backendLambda = new lambda.Function(this, 'BackendFunction', {
      functionName: 'seemenu-backend',
      runtime: lambda.Runtime.JAVA_17,
      handler: 'com.seemenu.StreamLambdaHandler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../SeeMenu/backend/target/seemenu-backend-0.0.1-SNAPSHOT-aws-lambda.jar')),
      memorySize: 1024,
      timeout: cdk.Duration.seconds(60),
      environment: {
        SPRING_PROFILES_ACTIVE: 'prod',
        OPENAI_API_KEY: props?.openaiApiKey || '',
        OPENAI_SECRET_ARN: openaiApiKeySecret.secretArn,
      },
    });

    // Grant Lambda access to read the secret
    openaiApiKeySecret.grantRead(backendLambda);

    // ============================================
    // Custom Domain Setup (Optional)
    // ============================================
    let hostedZone: route53.IHostedZone | undefined;
    let certificate: acm.ICertificate | undefined;

    if (props?.domainName && props?.certificateArn) {
      // Lookup hosted zone for the domain
      hostedZone = route53.HostedZone.fromLookup(this, 'HostedZone', {
        domainName: props.domainName,
      });

      // Reference the certificate (must be in us-east-1 for CloudFront)
      certificate = acm.Certificate.fromCertificateArn(
        this,
        'Certificate',
        props.certificateArn
      );

      console.log(`Custom domain configured: ${props.domainName}`);
    }

    // ============================================
    // API Gateway
    // ============================================
    const api = new apigateway.LambdaRestApi(this, 'BackendApi', {
      restApiName: 'SeeMenu Backend API',
      handler: backendLambda,
      proxy: true,
      // Configure binary media types for file uploads
      // For REST APIs, include multipart so API Gateway base64-encodes the body to Lambda
      // The aws-serverless-java-container will automatically decode it
      binaryMediaTypes: [
        'multipart/form-data',
        'application/octet-stream',
        'image/jpeg',
        'image/png',
        'image/jpg',
        'image/webp',
        'image/*',
      ],
      deployOptions: {
        stageName: 'prod',
        throttlingRateLimit: 100,
        throttlingBurstLimit: 200,
      },
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: [
          'Content-Type',
          'X-Amz-Date',
          'Authorization',
          'X-Api-Key',
          'X-Amz-Security-Token',
          'X-Amz-User-Agent',
          'X-Requested-With',
          'X-Filename',
        ],
        exposeHeaders: [
          'Access-Control-Allow-Origin',
          'Access-Control-Allow-Headers',
        ],
      },
    });

    // API Gateway Custom Domain (if configured)
    if (hostedZone && certificate && props?.domainName) {
      const apiDomainName = `api.${props.domainName}`;

      // Create custom domain for API Gateway
      const apiCustomDomain = new apigateway.DomainName(this, 'ApiCustomDomain', {
        domainName: apiDomainName,
        certificate: certificate,
        securityPolicy: apigateway.SecurityPolicy.TLS_1_2,
      });

      // Map the API to the custom domain
      apiCustomDomain.addBasePathMapping(api, {
        basePath: '',
      });

      // Create Route 53 A record for API
      new route53.ARecord(this, 'ApiAliasRecord', {
        zone: hostedZone,
        recordName: apiDomainName,
        target: route53.RecordTarget.fromAlias(
          new targets.ApiGatewayDomain(apiCustomDomain)
        ),
      });

      new cdk.CfnOutput(this, 'ApiCustomDomainUrl', {
        value: `https://${apiDomainName}`,
        description: 'API Custom Domain URL',
      });
    }

    // ============================================
    // Frontend - S3 + CloudFront
    // ============================================
    const frontendBucket = new s3.Bucket(this, 'FrontendBucket', {
      bucketName: `seemenu-frontend-${this.account}`,
      websiteIndexDocument: 'index.html',
      websiteErrorDocument: 'index.html',
      publicReadAccess: false,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      encryption: s3.BucketEncryption.S3_MANAGED,
    });

    // CloudFront Distribution
    const distribution = new cloudfront.Distribution(this, 'FrontendDistribution', {
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(frontendBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
      defaultRootObject: 'index.html',
      errorResponses: [
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.minutes(5),
        },
        {
          httpStatus: 403,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.minutes(5),
        },
      ],
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
      // Add custom domain if configured
      domainNames: certificate && props?.domainName
        ? [`www.${props.domainName}`, props.domainName]
        : undefined,
      certificate: certificate,
    });

    // ============================================
    // Frontend Deployment - Auto build & deploy
    // ============================================
    const frontendPath = path.join(__dirname, '../../SeeMenu/frontend');
    const frontendOutPath = path.join(frontendPath, 'out');

    // Build frontend during CDK synthesis
    try {
      console.log('Building frontend...');
      execSync('npm run build', {
        cwd: frontendPath,
        stdio: 'inherit',
      });
      console.log('Frontend build complete!');
    } catch (error) {
      console.error('Frontend build failed:', error);
      throw error;
    }

    // Deploy frontend to S3 with CloudFront invalidation
    new s3deploy.BucketDeployment(this, 'DeployFrontend', {
      sources: [s3deploy.Source.asset(frontendOutPath)],
      destinationBucket: frontendBucket,
      distribution,
      distributionPaths: ['/*'],
      prune: true,
    });

    // Create Route 53 records for frontend (if configured)
    if (hostedZone && props?.domainName) {
      // Create A record for www.domain.com -> CloudFront
      new route53.ARecord(this, 'FrontendWwwAliasRecord', {
        zone: hostedZone,
        recordName: `www.${props.domainName}`,
        target: route53.RecordTarget.fromAlias(
          new targets.CloudFrontTarget(distribution)
        ),
      });

      // Create A record for domain.com -> CloudFront (apex domain)
      new route53.ARecord(this, 'FrontendApexAliasRecord', {
        zone: hostedZone,
        recordName: props.domainName,
        target: route53.RecordTarget.fromAlias(
          new targets.CloudFrontTarget(distribution)
        ),
      });

      new cdk.CfnOutput(this, 'CustomDomainUrl', {
        value: `https://www.${props.domainName}`,
        description: 'Custom Domain URL',
      });
    }

    // ============================================
    // Outputs
    // ============================================
    new cdk.CfnOutput(this, 'BackendApiUrl', {
      value: api.url,
      description: 'Backend API Gateway URL',
      exportName: 'SeeMenu-BackendApiUrl',
    });

    new cdk.CfnOutput(this, 'BackendLambdaArn', {
      value: backendLambda.functionArn,
      description: 'Backend Lambda Function ARN',
      exportName: 'SeeMenu-BackendLambdaArn',
    });

    new cdk.CfnOutput(this, 'FrontendBucketName', {
      value: frontendBucket.bucketName,
      description: 'Frontend S3 Bucket Name',
      exportName: 'SeeMenu-FrontendBucketName',
    });

    new cdk.CfnOutput(this, 'FrontendUrl', {
      value: `https://${distribution.distributionDomainName}`,
      description: 'Frontend CloudFront URL',
      exportName: 'SeeMenu-FrontendUrl',
    });

    new cdk.CfnOutput(this, 'OpenAISecretArn', {
      value: openaiApiKeySecret.secretArn,
      description: 'OpenAI API Key secret ARN',
      exportName: 'SeeMenu-OpenAISecretArn',
    });
  }
}
